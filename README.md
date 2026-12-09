# Grok Sites — business website (groksites.com)

Static, mobile-first marketing site for **Grok Sites**, a small-business web design studio.
Plain HTML/CSS/JS — **no build step, no dependencies**. Launched Dec 8, 2026: indexable by search engines (only `404.html` is `noindex`).

Live: https://groksites.com (Cloudflare Pages project `gs-groksites`; `groksites.com` and `www.groksites.com` are attached).
`_worker.js` 301-redirects `www.groksites.com` and `gs-groksites.pages.dev` to `https://groksites.com`, keeping path and query.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home — hero, value strip, services, how it works, featured work, pricing teaser, CTA |
| `services.html` | What we build — sites, mobile-first, static/fast, booking & embeds, search basics, care plan |
| `pricing.html` | Build, monthly care, annual offer, "what counts as a small update", pricing FAQ (`#annual`, `#updates`) |
| `work.html` | Demo gallery — 12 live fictional demo cards with category filters |
| `process.html` | Brief → Demo → Approve → Launch → Care timeline + what we ask for |
| `about.html` | Studio story and approach (no names, stats or client claims) |
| `faq.html` | Grouped FAQ (`details`/`summary`) |
| `contact.html` | Get started form (posts to `/api/contact`; sends an email to the owner). Supports `?plan=monthly|annual|build` |
| `404.html` | Custom not-found page (Cloudflare Pages serves it automatically) |
| `styles.css` | All styles. Theme colors are CSS variables in `:root` |
| `pricing.js` | **Single source for prices** (see below) |
| `script.js` | Mobile menu, work filters, contact form submit, scroll reveal, footer year |
| `images/hero/` | Home hero photo: `hero-owner-1280.webp` (desktop, 1280×720) and `hero-owner-800.webp` (mobile crop, 800×600), served with `<picture>`. AI-generated image of a fictional person (not a real customer). Alternates are kept outside the repo. |
| `favicon.svg`, `favicon-32.png`, `favicon.ico`, `apple-touch-icon.png`, `og-image.png` | Lumen G favicon set and 1200×630 social preview image |
| `images/brand/` | Lumen logo lockups (on-dark and on-light) |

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

- **Email `hello@groksites.com`** — live: Cloudflare Email Routing forwards it (and contact@, sales@, support@, billing@, updates@, social@) to the verified destination `brandlancaster@gmail.com`.
- **Contact form** — live. `script.js` POSTs JSON to `/api/contact`; `_worker.js` forwards it through the `FORM` service binding to the separate Worker `gs-groksites-form` (source in `/workspace/form-backend/gs-groksites-form`, no public URL). That Worker validates (honeypot `company_website`, field checks, 20 KB limit) and emails the submission via its `EMAIL` send_email binding (restricted to the verified destination) from `forms@groksites.com`, reply-to = submitter.
- **Work gallery** — 12 live demos, all fictional businesses, each labeled "Fictional demo business":
  Bowerholt Construction (gs-demo-contractor), Amberwick Coffee & Bakery (gs-demo-coffee),
  Lumbrera Cocina Costera (gs-demo-restaurant), The Larkholt Group (gs-demo-realtor),
  Kiln & Collar Barbers (gs-demo-barbershop), Axlehouse Auto Service (gs-demo-auto),
  Pellora Salon & Day Spa (gs-demo-salon), Farrowline Plumbing (gs-demo-plumbing),
  Wainyard Moving & Storage (gs-demo-storage), Wrenloam Landscape Co. (gs-demo-landscaping),
  Orren Athletics (gs-demo-fitness), Vellumcroft Accounting (gs-demo-professional).
  Home features 6: contractor, restaurant, barbershop, plumbing, fitness, realtor.
  Filters use space-separated `data-cat` values: home, food, beauty, wellness, auto, moving, realestate, pro.
  Edit the cards directly in `work.html` / `index.html` (`.work-card.live`); thumbnails are `images/work/demo-*.webp` (800×500, cropped from each demo's 1280px home screenshot, lazy-loaded).
  Do not list prospect (real-business) demos without consent.
- **Binary files** (`og-image.png`, `images/work/*.webp`) can't go through the text-only GitHub push tool; they are added to GitHub with a one-shot, self-deleting unpack workflow.
- **Policy wording to confirm**: annual offer terms; that bigger work is "scoped separately"; domain fees separate; site ownership/handoff ("confirmed in your agreement"); billing cadence ("Billed monthly"); "monitoring and fixes" in the care plan; update requests "by email".
- **No phone number, address, team names, testimonials, client logos or stats** are shown — add only real, approved ones.
- `canonical` / `og:url` / `og:image` point at `https://groksites.com`.
- `robots.txt` allows all crawlers and links `https://groksites.com/sitemap.xml`; `sitemap.xml` lists the 8 main pages (pretty URLs).
- `_worker.js` (Pages advanced mode) handles host redirects and passes everything else to `env.ASSETS.fetch(request)`. Include it in every deploy.

## Launch checklist (make it indexable) — done Dec 8, 2026

1. Removed the `noindex, nofollow` meta tags (and the DRAFT comments) from every page except `404.html`, which stays `noindex`.
2. Replaced `https://gs-groksites.pages.dev` with `https://groksites.com` in the canonical / og tags.
3. Added `robots.txt` and `sitemap.xml`.
4. Custom domains `groksites.com` and `www.groksites.com` attached; host redirects via `_worker.js`.

## Deploy (Cloudflare Pages)

Deploy only the site files (not `_preview/`, `.git`, README optional):

```bash
tmp=$(mktemp -d) && cp *.html *.css *.js _worker.js robots.txt sitemap.xml favicon.svg favicon-32.png favicon.ico apple-touch-icon.png og-image.png "$tmp" && cp -a images "$tmp/images" && cd "$tmp" && mkdir -p node_modules/.cache
npx --yes wrangler@3 pages deploy . --project-name gs-groksites --branch main --commit-dirty=true
```

Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.

### Form backend Worker (`form-worker/`)

`form-worker/` holds the source of the separate Worker `gs-groksites-form` (deploy with `npx wrangler@3 deploy` from that folder). It has no public URL (`workers_dev = false`); the Pages project `gs-groksites` reaches it through the production service binding `FORM`. Its `EMAIL` send_email binding is restricted to the verified destination `brandlancaster@gmail.com`.

## Contact form spam protection

Applies to the groksites.com contact form (Dec 9, 2026) and is reusable for client sites. Code: `form-worker/index.js`, with all settings in the `CONFIG` block and the phrase list `SPAM_PHRASES` at the top.

Request path: browser → `/api/contact` on the Pages site (`_worker.js`, origin check, overwrites `x-client-ip` with `CF-Connecting-IP`) → service binding `FORM` → `gs-groksites-form` Worker → email.

Checks, in order:

| # | Check | Rule | Response |
|---|---|---|---|
| 1 | Size limit | body > 20 KB | 413 |
| 2 | Origin (Pages `_worker.js`) | `Origin` present and not `https://groksites.com` | 403 |
| 3 | Honeypot | hidden `company_website` filled | silent drop (fake `{"ok":true}`) |
| 4 | Timing | hidden `form_loaded_at`; < 3 s after load, missing, or > 24 h old | silent drop |
| 5 | Field validation | required name/business/email, lengths, allowed select values | 400 |
| 6 | Per-IP rate limit | ~5 per 10 min: `RL_BURST` rate limiting binding (5 per 60 s) + Cache API sliding window (5 per 600 s); both per Cloudflare location, best effort | 429 + friendly message, `Retry-After: 600` |
| 7 | Content filters | > 2 URLs across name/business/url/message (emails not counted), HTML `<a href>` / BBCode `[url]`/`[link]` links, phrases in `SPAM_PHRASES` (SEO, backlinks, guest post, crypto, forex, loans, casino, …) | silent drop |
| 8 | Turnstile | siteverify server-side, fail closed; requires `success === true`, `action === "contact"`, `hostname` = `groksites.com` | 403 |

Turnstile: widget `groksites-contact` (managed), sitekey `0x4AAAAAAGoMp6ZYh429L0Jg`, domains groksites.com, localhost, 127.0.0.1. The secret is stored only as the Worker secret `TURNSTILE_SECRET` on `gs-groksites-form`; never commit it. The widget is rendered explicitly and `turnstile.reset()` runs after every submit attempt.

Reuse for a client site: copy `form-worker/`, edit `CONFIG` (site name, domain, destination, sender, thresholds, Turnstile hostnames), create a Turnstile widget for the client's domain, store its secret as `TURNSTILE_SECRET` on that Worker, add the `FORM` service binding to the client's Pages project, and add the widget container + `form_loaded_at` + honeypot to the client's form.
