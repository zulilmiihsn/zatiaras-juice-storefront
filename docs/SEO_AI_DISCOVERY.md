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
