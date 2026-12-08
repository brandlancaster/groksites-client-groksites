// 301-redirect alternate hosts (www and the pages.dev alias) to the canonical https://groksites.com,
// keeping the path and query string. Every other host is served from the static assets as usual.
const CANONICAL_HOST = "groksites.com";
const REDIRECT_HOSTS = new Set(["www.groksites.com", "gs-groksites.pages.dev"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (REDIRECT_HOSTS.has(url.hostname.toLowerCase())) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
