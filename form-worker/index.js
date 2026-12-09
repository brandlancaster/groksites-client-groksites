// gs-groksites-form — backend for the groksites.com contact form.
// Reached only through the service binding from the gs-groksites Pages worker (no public URL).
// Sends each valid submission to the verified destination fixed on the EMAIL binding.

const TO = "brandlancaster@gmail.com";
const FROM = { email: "forms@groksites.com", name: "Grok Sites website" };
const MAX_BYTES = 20 * 1024;

const LIMITS = { name: 100, business: 150, email: 254, phone: 40, url: 300, msg: 5000 };
const TYPES = ["", "Trades & home services", "Beauty & wellness", "Auto", "Food & drink", "Retail", "Professional services", "Other"];
const PLANS = { "": "Not sure yet", monthly: "Build + monthly hosting & care", annual: "Build included with annual hosting", build: "Website build" };
const CURRENT = { "": "Not answered", none: "No website", refresh: "Yes, needs a refresh", listing: "Just a listing / social page" };

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const clean = (v, max) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max + 1);

const EMAIL_RE = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]{2,}$/;

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/contact") return json(404, { ok: false, error: "Not found" });
    if (request.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const ctype = (request.headers.get("content-type") || "").toLowerCase();
    if (!ctype.includes("application/json")) return json(415, { ok: false, error: "Unsupported content type" });

    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > MAX_BYTES) return json(413, { ok: false, error: "Your message is too long. Please shorten it." });
    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_BYTES) return json(413, { ok: false, error: "Your message is too long. Please shorten it." });

    let data;
    try {
      data = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return json(400, { ok: false, error: "Invalid request" });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return json(400, { ok: false, error: "Invalid request" });

    // Honeypot: bots fill the hidden field. Pretend success, send nothing.
    if (clean(data.company_website, 200)) return json(200, { ok: true });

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

    const subject = `New website brief: ${f.business} (${f.name})`.replace(/[\r\n]+/g, " ").replace(/[\u2012-\u2015]/g, "-");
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
      "New contact form submission from groksites.com\n\n" +
      rows.map(([k, v]) => `${k}: ${v}`).join("\n") +
      `\n\nMessage:\n${f.msg || "—"}\n\nReply to this email to answer ${f.name} directly.`;
    const html =
      `<h2 style="font-family:sans-serif">New contact form submission from groksites.com</h2>` +
      `<table style="font-family:sans-serif;border-collapse:collapse">` +
      rows.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${esc(k)}</b></td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("") +
      `</table><p style="font-family:sans-serif"><b>Message:</b></p><p style="font-family:sans-serif;white-space:pre-wrap">${esc(f.msg || "—")}</p>` +
      `<p style="font-family:sans-serif;color:#555">Reply to this email to answer ${esc(f.name)} directly.</p>`;

    try {
      const res = await env.EMAIL.send({
        to: TO,
        from: FROM,
        replyTo: { email: f.email, name: f.name.replace(/[\r\n"]/g, " ") },
        subject,
        text,
        html,
      });
      return json(200, { ok: true, messageId: res && res.messageId ? res.messageId : undefined });
    } catch (e) {
      console.log("send failed", e && e.code, e && e.message);
      return json(502, { ok: false, error: "We couldn't send your message right now. Please email us at hello@groksites.com." });
    }
  },
};
