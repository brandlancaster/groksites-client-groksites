// Contact-form backend Worker (reusable for client sites).
// Reached only through the service binding from the site's Pages worker (no public URL).
// Sends each valid submission to the verified destination fixed on the EMAIL binding.
//
// Spam protections, in order: size limit -> per-IP rate limit -> honeypot -> timing check
// -> field validation -> content filters -> Turnstile siteverify (fail closed) -> send email.
// Silent drops (honeypot, timing, content) return the same {"ok":true} as a real send.

// ============================== CONFIG (edit per site) ==============================
const CONFIG = {
  siteName: "Grok Sites",
  siteDomain: "groksites.com",
  contactEmail: "hello@groksites.com",

  // Outgoing notification email. TO must match the EMAIL binding's destination_address.
  to: "brandlancaster@gmail.com",
  from: { email: "forms@groksites.com", name: "Grok Sites website" },
  subjectPrefix: "New website brief",

  maxBytes: 20 * 1024,

  // Per-IP rate limit, ~5 submissions per 10 minutes:
  //  - RL_BURST: Workers rate limiting binding, 5 per 60 s (approximate, per Cloudflare location).
  //  - Cache API sliding window: 5 per 600 s (per Cloudflare location, best effort).
  rateLimit: { enabled: true, windowMax: 5, windowMs: 10 * 60 * 1000 },

  // Timing check: submissions sooner than this after the form loaded are silently dropped.
  minFillMs: 3000,
  // Loaded-time stamps older than this (stale/replayed pages) are silently dropped too.
  maxFillMs: 24 * 60 * 60 * 1000,

  // Turnstile.
  turnstile: {
    enabled: true,
    action: "contact",
    // Production frontend hostnames only. Never add localhost / 127.0.0.1 here.
    hostnames: ["groksites.com"],
  },

  // Content filters (silently dropped).
  content: {
    maxUrls: 2, // more than this many links across all fields => drop
    dropHtmlOrBbcodeLinks: true,
  },
};

// Common spam phrases (case-insensitive, matched on word boundaries). Keep this list in one place.
const SPAM_PHRASES = [
  "seo", "seo services", "seo expert", "search engine optimization", "rank your website",
  "rank higher", "google ranking", "first page of google", "top of google",
  "backlink", "backlinks", "link building", "guest post", "guest posts", "guest posting",
  "sponsored post", "domain authority", "increase your traffic", "website traffic",
  "crypto", "cryptocurrency", "bitcoin", "forex", "binary options", "nft",
  "loan", "loans", "payday", "casino", "online casino", "betting", "slot games",
  "viagra", "cialis", "escorts", "porn",
  "buy followers", "cheap followers", "web design services at", "outsourced development",
];

// Field rules for this site's form.
const LIMITS = { name: 100, business: 150, email: 254, phone: 40, url: 300, msg: 5000 };
const TYPES = ["", "Trades & home services", "Beauty & wellness", "Auto", "Food & drink", "Retail", "Professional services", "Other"];
const PLANS = { "": "Not sure yet", monthly: "Build + monthly hosting & care", annual: "Build included with annual hosting", build: "Website build" };
const CURRENT = { "": "Not answered", none: "No website", refresh: "Yes, needs a refresh", listing: "Just a listing / social page" };
// ====================================================================================

const json = (status, body, extraHeaders = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
const ok = () => json(200, { ok: true });

const clean = (v, max) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max + 1);

const EMAIL_RE = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]{2,}$/;

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ---- Rate limit -------------------------------------------------------------------
const rlCacheKey = (ip) => new Request(`https://form-rate-limit.internal/contact/${encodeURIComponent(ip || "unknown")}`);

async function rateLimited(env, ip) {
  const rl = CONFIG.rateLimit;
  if (!rl.enabled) return false;

  // 1) Native rate limiting binding (burst: 5 per 60 s).
  if (env.RL_BURST && typeof env.RL_BURST.limit === "function") {
    try {
      const { success } = await env.RL_BURST.limit({ key: `contact:${ip || "unknown"}` });
      if (!success) return true;
    } catch (e) {
      console.log("rate limiter error", e && e.message);
    }
  }

  // 2) Sliding window via the Cache API (windowMax per windowMs).
  try {
    const cache = caches.default;
    const key = rlCacheKey(ip);
    const now = Date.now();
    let stamps = [];
    const hit = await cache.match(key);
    if (hit) {
      try { stamps = await hit.json(); } catch { stamps = []; }
    }
    if (!Array.isArray(stamps)) stamps = [];
    stamps = stamps.filter((t) => typeof t === "number" && now - t < rl.windowMs);
    if (stamps.length >= rl.windowMax) return true;
    stamps.push(now);
    await cache.put(
      key,
      new Response(JSON.stringify(stamps), {
        headers: { "content-type": "application/json", "cache-control": `max-age=${Math.ceil(rl.windowMs / 1000)}` },
      }),
    );
  } catch (e) {
    console.log("cache rate limit error", e && e.message);
  }
  return false;
}

// ---- Content filters ----------------------------------------------------------------
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.(?:com|net|org|io|co|biz|info|xyz|ru|cn|top|site|online|shop|club|us|uk|de)\b(?:\/[^\s<>"']*)?/gi;
const EMAIL_IN_TEXT_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const MARKUP_LINK_RE = /<\s*a\b[^>]*href|\[\s*(?:url|link)\b[^\]]*\]|<\s*(?:script|iframe)\b/i;

function countUrls(text) {
  const withoutEmails = text.replace(EMAIL_IN_TEXT_RE, " ");
  const matches = withoutEmails.match(URL_RE) || [];
  return new Set(matches.map((m) => m.toLowerCase().replace(/\/$/, ""))).size;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SPAM_RE = new RegExp(`(?:^|[^a-z0-9])(?:${SPAM_PHRASES.map(escapeRe).join("|")})(?=$|[^a-z0-9])`, "i");

function contentSpamReason(fields) {
  const all = fields.join("\n");
  if (CONFIG.content.dropHtmlOrBbcodeLinks && MARKUP_LINK_RE.test(all)) return "markup-link";
  if (countUrls(all) > CONFIG.content.maxUrls) return "too-many-urls";
  if (SPAM_RE.test(all)) return "spam-phrase";
  return null;
}

// ---- Turnstile ----------------------------------------------------------------------
async function verifyTurnstile(env, token, ip) {
  const t = CONFIG.turnstile;
  if (!t.enabled) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;
  if (!env.TURNSTILE_SECRET || t.hostnames.length === 0) return false; // fail closed
  let result;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    if (ip) body.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!r.ok) throw new Error(`siteverify ${r.status}`);
    result = await r.json();
  } catch (e) {
    console.log("siteverify failed", e && e.message);
    return false; // fail closed
  }
  return result.success === true && result.action === t.action && t.hostnames.includes(result.hostname);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/contact") return json(404, { ok: false, error: "Not found" });
    if (request.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const ctype = (request.headers.get("content-type") || "").toLowerCase();
    if (!ctype.includes("application/json")) return json(415, { ok: false, error: "Unsupported content type" });

    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > CONFIG.maxBytes) return json(413, { ok: false, error: "Your message is too long. Please shorten it." });
    const raw = await request.arrayBuffer();
    if (raw.byteLength > CONFIG.maxBytes) return json(413, { ok: false, error: "Your message is too long. Please shorten it." });

    // Client IP forwarded by the Pages worker (fallbacks for direct service-binding calls).
    const ip = request.headers.get("x-client-ip") || request.headers.get("cf-connecting-ip") || "";

    let data;
    try {
      data = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return json(400, { ok: false, error: "Invalid request" });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return json(400, { ok: false, error: "Invalid request" });

    // Honeypot: bots fill the hidden field. Pretend success, send nothing.
    if (clean(data.company_website, 200)) return ok();

    // Timing check: hidden load-time field (ms since epoch, set by the page script).
    const loadedAt = Number(data.form_loaded_at);
    const elapsed = Date.now() - loadedAt;
    if (!Number.isFinite(loadedAt) || loadedAt <= 0 || elapsed < CONFIG.minFillMs || elapsed > CONFIG.maxFillMs) return ok();

    const f = {
      name: clean(data.name, LIMITS.name),
      business: clean(data.business, LIMITS.business),
      email: clean(data.email, LIMITS.email),
      phone: clean(data.phone, LIMITS.phone),
      type: clean(data.type, 60),
      plan: clean(data.plan, 20),
      current: clean(data.current, 20),
      url: clean(data.url, LIMITS.url),
      msg: clean(data.msg, LIMITS.msg),
    };

    const errors = {};
    if (!f.name) errors.name = "Please enter your name.";
    if (!f.business) errors.business = "Please enter your business name.";
    if (!f.email || !EMAIL_RE.test(f.email)) errors.email = "Please enter a valid email address.";
    for (const k of Object.keys(LIMITS)) if (f[k].length > LIMITS[k]) errors[k] = "This is too long.";
    if (!TYPES.includes(f.type)) errors.type = "Please choose from the list.";
    if (!(f.plan in PLANS)) errors.plan = "Please choose from the list.";
    if (!(f.current in CURRENT)) errors.current = "Please choose from the list.";
    if (f.url && !/^https?:\/\/\S+$/i.test(f.url) && !/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(f.url)) errors.url = "Please enter a valid web address.";
    if (Object.keys(errors).length) return json(400, { ok: false, error: "Please check the highlighted fields.", fields: errors });

    // Rate limit per client IP. Counted only for submissions that got past the honeypot and timing checks.
    if (await rateLimited(env, ip)) {
      return json(429, { ok: false, error: `Too many attempts. Please wait a few minutes and try again, or email us at ${CONFIG.contactEmail}.` }, { "retry-after": "600" });
    }

    // Content filters: silently drop.
    const spam = contentSpamReason([f.name, f.business, f.url, f.msg]);
    if (spam) {
      console.log("content filter drop", spam);
      return ok();
    }

    // Turnstile: server-side siteverify, fail closed; checks success, action and hostname.
    const token = data["cf-turnstile-response"] ?? data.turnstileToken;
    if (!(await verifyTurnstile(env, token, ip))) {
      return json(403, { ok: false, error: `Verification failed. Please complete the verification again, or email us at ${CONFIG.contactEmail}.` });
    }

    const subject = `${CONFIG.subjectPrefix}: ${f.business} (${f.name})`.replace(/[\r\n]+/g, " ").replace(/[\u2012-\u2015]/g, "-");
    const rows = [
      ["Name", f.name],
      ["Business", f.business],
      ["Email", f.email],
      ["Phone", f.phone || "—"],
      ["Type of business", f.type || "Not answered"],
      ["Plan", PLANS[f.plan]],
      ["Has a website now", CURRENT[f.current]],
      ["Current website or listing", f.url || "—"],
    ];
    const text =
      `New contact form submission from ${CONFIG.siteDomain}\n\n` +
      rows.map(([k, v]) => `${k}: ${v}`).join("\n") +
      `\n\nMessage:\n${f.msg || "—"}\n\nReply to this email to answer ${f.name} directly.`;
    const html =
      `<h2 style="font-family:sans-serif">New contact form submission from ${esc(CONFIG.siteDomain)}</h2>` +
      `<table style="font-family:sans-serif;border-collapse:collapse">` +
      rows.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${esc(k)}</b></td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("") +
      `</table><p style="font-family:sans-serif"><b>Message:</b></p><p style="font-family:sans-serif;white-space:pre-wrap">${esc(f.msg || "—")}</p>` +
      `<p style="font-family:sans-serif;color:#555">Reply to this email to answer ${esc(f.name)} directly.</p>`;

    try {
      const res = await env.EMAIL.send({
        to: CONFIG.to,
        from: CONFIG.from,
        replyTo: { email: f.email, name: f.name.replace(/[\r\n"]/g, " ") },
        subject,
        text,
        html,
      });
      return json(200, { ok: true, messageId: res && res.messageId ? res.messageId : undefined });
    } catch (e) {
      console.log("send failed", e && e.code, e && e.message);
      return json(502, { ok: false, error: `We couldn't send your message right now. Please email us at ${CONFIG.contactEmail}.` });
    }
  },
};
