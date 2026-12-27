# Zatiaras Web V1 — Owned Digital Storefront

**Cut-off:** 2026-12-27
**Scope:** Multi-city V1 — Samarinda (Juanda, Wahid Hasyim 1) · Berau (Merah Delima) · Balikpapan (Kutilang)
**Status:** Multi-city architecture implemented; all four outlets have verified addresses and pins.

> Supersession note: scope "Samarinda pilot, Juanda + Slamet Riyadi" (baseline 2026-09-15,
> `ZATIARAS_WEB_V1_SOURCE_OF_TRUTH_2026-09-15/`, DEC-002) is SUPERSEDED for website product
> scope by `docs/adr/ADR_MULTI_CITY_MULTI_OUTLET_V1_2026-09-25.md`. Older human PDFs stating
> "Samarinda pilot" are stale on geography/scope; official brand PDFs remain authoritative
> for visual identity.

## Product

Mobile-first, multi-city, multi-outlet owned digital storefront + public discovery app.
Customers discover products/locations, select an outlet, browse menu, order, pay, track,
get human support on failure, and pick up. V1 fulfillment is pickup-first (`Pesan Sekarang`
→ outlet context → pickup). Architecture stays delivery-compatible without exposing delivery.

## Source authority

- Product scope: this repo's `docs/` + ADR above (newest owner direction).
- Brand visuals: official brand PDFs + `docs/BRAND_REFERENCES.md`. Never redraw logo/Z-Flow.
- Behavior truth: executable contracts/tests (`src/lib/core/contracts.ts`, `*-logic.test.ts`).
- Historical pack: `ZATIARAS_WEB_V1_SOURCE_OF_TRUTH_2026-09-15/` preserved; stale on geography.

## Reading order

`AGENTS.md` → `docs/PRODUCT.md` → `docs/SPEC_V1.md` → `docs/UX.md` → `docs/UI_SYSTEM.md` →
`docs/ARCHITECTURE.md` / `docs/CONTRACTS.md` → `docs/BRAND_REFERENCES.md` →
`docs/QUALITY.md` → `docs/SEO_AI_DISCOVERY.md` → code + tests.

## Routes (IA)

`/`, `/menu`, `/menu/[slug]`, `/locations`, `/samarinda`, `/samarinda/juanda`,
`/samarinda/wahid-hasyim`, `/berau`, `/berau/merah-delima`, `/balikpapan`,
`/balikpapan/kutilang`, `/menu/pilihan/[kategori]`, `/cart`, `/checkout`, `/order/[id]`,
`/track`, `/feedback`, `/about`, `/group`, `/group/[id]`, `/kiosk`, `/kiosk/[outlet]`, `/privacy`, `/terms`. Unknown routes use the
branded SvelteKit error page (`src/routes/+error.svelte`).

## Develop

```sh
bun install
bun run dev
bun run test
bun run check
bun run lint
bun run build
```

QA screenshots: `bun run dev --port 5199` (satu shell), lalu `node scripts/shots.mjs`
di shell lain. Memakai `playwright-core` + chromium bawaan Playwright yang sudah
terinstal; hasil ke `scratch/shots/`. `scratch/` hanya lokal dan tidak di-track git.

CI (`.github/workflows/ci.yml`) runs lint, check, test and build on pull requests and on
pushes to `main`/`development`.

## Deploy (production)

```sh
bun run build
bun x wrangler d1 migrations apply DB --remote -c wrangler.production.jsonc  # only with new migrations
bun x wrangler deploy -c wrangler.production.jsonc
```

A daily Cloudflare cron (03:00 WITA) deletes orders older than 60 days.

## Operational-data gaps (not fabricated)

Outlet addresses, hours, phones and Maps pins live in `src/lib/core/outlets.ts`
(owner-confirmed, latest 2026-12-22).

Still open:

- Web orders for Wahid Hasyim 1 stay closed until its POS branch is mapped.
- Juanda has a static QRIS image (`qrisImage`) and accepts online orders; outlets without one stay closed for checkout.
- Outlet availability (`AVAILABILITY_VERIFIED=false`).
- Payment provider, group threshold, slot capacity.

Until current outlet menu/price/availability is verified (`MENU_VERIFIED` and
`AVAILABILITY_VERIFIED`), site stays browseable but add-to-cart/checkout are held with
a clear notice; seeded prices/statuses are not shown as real offers.
