# SEO_AI_DISCOVERY.md — Multi-City Local Discovery

**Cut-off:** 2026-09-25. Samarinda-only SEO superseded.

## Entity hierarchy

The homepage represents Zatiaras Juice. City pages link to Juanda and M. Yamin in
Samarinda, Merah Delima in Berau, and Kutilang in Balikpapan.

## Implementation

- SSR/prerender factual content; per-page title/description/canonical.
- Per-outlet `FoodEstablishment` JSON-LD (name, city, hours/address only when verified —
  `localBusinessJsonLd` omits unverified fields rather than fabricating).
- `Organization.areaServed = [Samarinda, Berau, Balikpapan]`.
- Sitemap includes `/`, `/menu`, `/menu/*`, `/locations`, 3 city + 4 outlet pages,
  `/about`, `/group`, `/feedback`.
- Breadcrumb JSON-LD on hub/detail pages. No mass low-quality geo pages; no fake
  "best juice" claims; product `Offer` uses outlet-context availability.
- `/menu` and `/menu/*` render POS prices and availability in the initial HTML, because most AI
  crawlers do not run JavaScript. `displayMenu` serves a cached copy (at most one hour old) and
  refreshes it in the background; the browser and checkout always re-read the live menu.
- Product pages list the price at every outlet that sells the item and link to related products.
- The Worker redirects `http://www` to HTTPS and sends `X-Robots-Tag: noindex` on every other host,
  including staging.

## Domain and old storefront URLs

`https://www.zatiarasjuice.biz.id` is the canonical host. The
`sc-domain:zatiarasjuice.biz.id` property receives `/sitemap.xml` in Google Search
Console.

Cloudflare Single Redirects preserve links published by `archive/v1-landing`.
`/home` redirects to `/`. Old `/samarinda` and `/berau` paths ending in
`/menu` or `/pesan` select Juanda or Merah Delima on `/menu`. Old
`/contact` paths point to the corresponding outlet, and `/overview` paths
point to the corresponding city. These redirects preserve query parameters
and run before the separate apex redirect.
