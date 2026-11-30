# Grok Sites — business website (groksites.com)

Static, mobile-first marketing site for **Grok Sites**, a small-business web design studio.
Plain HTML/CSS/JS — **no build step, no dependencies**. Draft status: every page is `noindex, nofollow`.

Live draft: https://gs-groksites.pages.dev (Cloudflare Pages project `gs-groksites`).
The `groksites.com` domain is **not** attached yet.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home — hero, value strip, services, how it works, featured work, pricing teaser, CTA |
| `services.html` | What we build — sites, mobile-first, static/fast, booking & embeds, search basics, care plan |
| `pricing.html` | Build, monthly care, annual offer, "what counts as a small update", pricing FAQ (`#annual`, `#updates`) |
| `work.html` | Demo gallery — 4 live fictional demo cards + 8 "Demo coming soon" niche cards, with filters |
| `process.html` | Brief → Demo → Approve → Launch → Care timeline + what we ask for |
| `about.html` | Studio story and approach (no names, stats or client claims) |
| `faq.html` | Grouped FAQ (`details`/`summary`) |
| `contact.html` | Get started form (static; shows a sample confirmation, sends nothing). Supports `?plan=monthly|annual|build` |
| `404.html` | Custom not-found page (Cloudflare Pages serves it automatically) |
| `styles.css` | All styles. Theme colors are CSS variables in `:root` |
| `pricing.js` | **Single source for prices** (see below) |
| `script.js` | Mobile menu, work filters, sample form, scroll reveal, footer year |
| `favicon.svg`, `og-image.png` | Icon and 1200×630 social preview image. Note: `og-image.png` is binary and is deployed to Pages but may be missing from the GitHub copy (the push tool only handles text) — regenerate or add it manually if needed |

Preview locally: `python3 -m http.server 8973` then open http://127.0.0.1:8973/

## Pricing — where to change it

Current (draft, still being finalized):

- Website build: **$500** one-time
- Hosting & care: **$99/month** — hosting + up to **1 hour** of updates/month (human-equivalent time), normally up to **4** small updates
- Offer: **Build included with annual hosting** — $0 build when prepaying 12 × $99 = **$1,188**. Marked "terms may change".

1. Edit the values in **`pricing.js`** (`window.GS_PRICING`). Every `<span data-price="...">` on every page is filled from it.
2. The HTML also holds the same numbers as no-JS fallback text. Find them with
   `grep -rn 'data-price' *.html` and update to match.
3. Prose that mentions pricing terms (not just numbers): `pricing.html` (cards, `#updates`, fine-print FAQ),
   `faq.html` ("Pricing & plans"), `index.html` (pricing teaser), `contact.html` (sidebar), `about.html` (fact panel).
4. `og-image.png` and meta descriptions on `index.html`/`pricing.html` mention $500 / $99 — update if prices change.

## Placeholders / to confirm before launch

- **Email `hello@groksites.com`** — placeholder; confirm the mailbox exists (footer on every page, `contact.html`, `about.html`).
- **Contact form** — no backend. `script.js` shows a sample confirmation only. Connect a form service (e.g. Cloudflare Pages Functions, Formspree) before launch.
- **Work gallery** — 4 live demos (all fictional businesses, labeled "Fictional demo business"):
  Bowerholt Construction (gs-demo-contractor), Amberwick Coffee & Bakery (gs-demo-coffee),
  Lumbrera Cocina Costera (gs-demo-restaurant), The Larkholt Group (gs-demo-realtor). Home shows the same 4.
  Edit the cards directly in `work.html` / `index.html` (`.work-card.live`); thumbnails are `images/work/demo-*.webp` (800×500, cropped from each demo's 1280px home screenshot, lazy-loaded).
  Remaining 8 niche cards are "Demo coming soon" placeholders. Do not list prospect demos without consent.
- **Binary files not yet in GitHub**: `og-image.png`, `images/work/demo-contractor.webp`, `demo-coffee.webp`, `demo-restaurant.webp`, `demo-realtor.webp` (deployed to Pages; committed locally).
- **Policy wording to confirm**: annual offer terms; that bigger work is "scoped separately"; domain fees separate; site ownership/handoff ("confirmed in your agreement"); billing cadence ("Billed monthly"); "monitoring and fixes" in the care plan; update requests "by email".
- **No phone number, address, team names, testimonials, client logos or stats** are shown — add only real, approved ones.
- `canonical` / `og:url` / `og:image` point at `https://gs-groksites.pages.dev` — switch to `https://groksites.com` at launch.

## Launch checklist (make it indexable)

1. Remove `<meta name="robots" content="noindex, nofollow">` (and the DRAFT comment above it) from every `.html` file:
   `sed -i '/DRAFT: remove the robots/d;/name="robots"/d' *.html`
2. Replace `https://gs-groksites.pages.dev` with `https://groksites.com` in all `.html` files.
3. Optionally add `robots.txt` and `sitemap.xml`.
4. Attach the custom domain to the Pages project in Cloudflare.

## Deploy (Cloudflare Pages)

Deploy only the site files (not `_preview/`, `.git`, README optional):

```bash
tmp=$(mktemp -d) && cp *.html *.css *.js favicon.svg og-image.png "$tmp" && cd "$tmp" && mkdir -p node_modules/.cache
npx --yes wrangler@3 pages deploy . --project-name gs-groksites --branch main --commit-dirty=true
```

Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.
