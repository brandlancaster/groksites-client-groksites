// 301-redirect alternate hosts (www and the pages.dev alias) to the canonical https://groksites.com,
// keeping the path and query string. Every other host is served from the static assets as usual.
// POST /api/contact is forwarded to the gs-groksites-form Worker through the FORM service binding.
const CANONICAL_HOST = "groksites.com";
const REDIRECT_HOSTS = new Set(["www.groksites.com", "gs-groksites.pages.dev"]);

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (REDIRECT_HOSTS.has(url.hostname.toLowerCase())) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });
      // Only accept submissions from this site's own pages.
      const origin = request.headers.get("origin");
      if (origin && origin !== `https://${CANONICAL_HOST}`) return json(403, { ok: false, error: "Forbidden" });
      if (!env.FORM) return json(503, { ok: false, error: "The form is temporarily unavailable. Please email us at hello@groksites.com." });
      // Forward the real client IP for per-IP rate limiting. Always overwrite so a visitor can't spoof it.
      const headers = new Headers(request.headers);
      headers.set("x-client-ip", request.headers.get("cf-connecting-ip") || "");
      return env.FORM.fetch(new Request(request, { headers }));
    }
    return env.ASSETS.fetch(request);
  },
};
