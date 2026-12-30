# ARCHITECTURE.md — Multi-City V1

**Cut-off:** 2026-09-25. Extends 2026-09-15 pack; geography superseded.

## Prepayment inventory reservations

Deploy the POS branch backends and gateway before enabling this checkout version. For tracked
inventory, checkout sends all server-priced lines to `POST /api/public/web-orders/stock?outlet=...`
using the existing server bearer credential. The payload excludes names, phone numbers and notes.
The POS checks shared ingredients and add-ons together. Each open cart in `held` has a matching
order ID at the same index in `heldIds`, so POS counts each order once.

Before regular and kiosk checkout, the server generates an order ID and sends
`reservation: { orderId, token, expiresAt }`. The POS reserves inventory against web and walk-in
sales until the payment deadline (30 minutes, expressed as epoch milliseconds). The server requires
`available: true` and a matching `reservedOrderId` before saving the payable order. Group submission
only checks stock. Approval repeats the check with a reservation for the existing ID. Only an
explicitly ignored stock mode skips this protocol.

If another order entered the outlet after the check, the conditional insert retries with fresh carts.
For a known failed insert, failed approval or duplicate checkout, the losing attempt sends
`{ release: { orderId, token } }` using its own random token. If a commit outcome is unknown or
release fails, the reservation expires automatically. A replay returns the original payment deadline.

## Domain model

- `City { id, name }`: samarinda / berau / balikpapan.
- `Outlet { id, name, city, cityId, address, hours, load, acceptsWebOrders, verified }`.
- Optional `Outlet.coordinates { latitude, longitude, verified, source, verifiedAt }`
  is an independent map-verification gate; legacy `verified` does not create pins.
- Menu price/availability resolve per outlet through `priceFor` / `availabilityFor`.
- `Order { outletId, ... }` (V1 pickup only; future delivery not exposed).
- `Cart` session: `{ lines, outletId }` + `lastSelectedOutlet` persistence.
- `LocationSource: remembered | ip | manual | browser-geolocation`.

See `src/lib/core/contracts.ts`, `src/lib/core/outlets.ts`, `src/lib/data/menu.ts`,
`src/lib/location/suggest.ts`, `src/lib/stores/cart-logic.ts`.

## Location pipeline

`readRememberedOutlet()` → `suggestFromCf(cf)` (Cloudflare city/region → city
suggestion, never outlet lock) → manual `OutletSelector` → explicit browser geo
(on `/locations`, coordinates select the nearest city only, never an outlet).

## Cart invariant

Pure `revalidateForOutlet(lines, targetOutlet)` returns kept/removed/priceChanged;
store `switchOutletWithRevalidation` persists + remembers outlet. UI confirms first.

## Stack

SvelteKit + Cloudflare (`wrangler.jsonc`, `wrangler.production.jsonc`, adapter-cloudflare), TypeScript/Zod-style
contracts, Vitest. SSR/prerender for brand/city/outlet/menu factual content.
The Worker entry `worker/order-events.ts` hosts the `OrderEvents` Durable Object for live
order and menu updates. A daily cron (03:00 WITA) deletes orders older than 60 days.
`src/lib/server/orders-db/visitor-limit.ts` limits orders per visitor. `src/hooks.server.ts`
and `/_headers` send security headers (`frame-ancestors 'self'`, `nosniff`).

Homepage map: lazy MapLibre GL JS + dedicated Vite worker, static
`/maps/zatiaras.json`, OpenFreeMap vector tiles/glyphs/sprites. No API key or
precise browser geolocation. Native map controls/camera; inline outlet information and actions.
North-up 2D camera (pitch/maxPitch 0); native city/outlet selects preview outlet
context without persistence. The inset map sits behind a city panel and outlet-card shelf;
desktop cards use native radios and mobile adds a native outlet select. Discovery stays
on the map without a separate list mode. `/menu?outlet=...` carries order intent to the existing menu
outlet-change handler; validation, populated-cart confirmation and revalidation stay there.
The finder measures viewport/header/card bounds with ResizeObserver and passes camera
padding to OutletMap. The map owns canvas resizing and selected-point framing. A short
unobstructed area hides redundant pin text and overview controls. Native style uses only the upstream
sprite and source geometry. The 3D layers, material generator, sprite assets and related
QA were removed when the user selected the 2D direction on 2026-10-16.
Cooperative touch gestures preserve page scrolling; no scroll-wheel zoom capture.
Dispose map, markers, observer, media listeners, startup timer and tweens on unmount.
Provider failure or missing WebGL leaves outlet selectors/navigation available.

All four outlets have verified coordinates from owner-provided Google Maps pins
(2026-12-22, see `src/lib/core/outlets.ts`). Source geography for overview cameras
remains the existing `CITY_CENTROIDS`; centroids never become outlet markers.
Balikpapan's overview/coarse city reference uses the OSM `place=city` feature
https://api.openstreetmap.org/api/0.6/node/2417847197.json:
`-1.2398711, 116.8593379` (checked 2026-10-17). This replaces the coastal camera
reference `-1.2654, 116.8312` so wide map views prioritize the urban area. Branch
coordinate verification remains independent; this city reference never creates pins.
Berau's legacy overview reference incorrectly used southern latitude. Corrected
to `2.1406 N, 117.5186 E` from the official Kelurahan Tanjung Redeb profile
https://kel-tanjungredeb.beraukab.go.id/profil (checked 2026-10-12). This is a
city-area reference for overview and coarse suggestions, not Merah Delima's pin.

## POS integration (pickup)

- Web server reads `GET /api/public/menu?outlet=<outletId>` from ZatiarasPOS via
  `POS_MENU_URL`. The browser reads the website's `/api/menu?outlet=<outletId>` and never
  receives the server token. When the POS feed provides product IDs, `/menu` shows the complete
  active outlet catalog, grouped by POS category (known labels retain the existing deep links).
  The outlet-specific POS product ID identifies a purchase. Editorial slugs add descriptions
  and detail pages, including for products renamed after the initial name match.
  POS products with an approved R2 image key show it on menu cards and linked detail pages via
  the website's `/api/menu/image` proxy; editorial images and the cup mark remain fallbacks.
  Available products without editorial data can be ordered directly by ID.
- POS uses `WEB_ORDERS_URL` to list waiting orders (`GET /api/pos/orders`) and post progress
  (`POST /api/pos/orders/[id]/state`). Checkout writes one POS sale per web order code. The POS
  daily queue number is recorded together with `CONFIRMED` and exposed for customer tracking.
- For staging, bind an isolated web `DB` with all `migrations/`, use isolated POS
  D1 databases for Juanda, Merah Delima and Kutilang, and set the same staging-only secret as
  `POS_API_TOKEN` (web) and `WEB_ORDERS_TOKEN` (POS). Check catalog price, checkout total,
  retry of POS acceptance, and `READY` with the same queue number in tracking.
- Keep simulation isolated to staging. The Balikpapan POS branch maps to the current `kutilang`
  web outlet; verify additional branch-to-outlet mappings before expanding.

## In-store self-ordering

Open `/kiosk` on the storefront to choose the outlet. The printed ordering QR always
points to `/kiosk/{outletId}`. The QRIS payment code stays at the cashier. For a shared
tablet, open `/kiosk/{outletId}?tablet=1` in a dedicated browser profile. Each customer
starts with a blank cart and the tablet returns to its start screen on completion, after
cashier confirmation or after at most one minute on the receipt screen.

Each scan or tablet start opens a browser-bound entry link for five minutes. A new scan
replaces the previous session in that browser. Loading the menu within the entry window
provides a separate signed proof for checkout. The page keeps it in memory and submits
it with the signed HttpOnly cookie. An open menu can submit until that day's outlet
closing time in WITA. Opening an expired link cannot start a new order. Shared tablets
warn after 4 minutes 30 seconds of inactivity and clear the session at 5 minutes.

The server checks current menu prices. One session maps to one unique checkout key.
Retrying the same payload can recover the original order even after the entry link
expires. The 30-minute cashier deadline begins at checkout. The printed URL can be
copied and used to request a fresh session from anywhere. Cashiers must confirm the
customer is physically present before accepting an in-store order.

The POS must support `channel: KIOSK` before testing the storefront. New in-store orders
use `KIOSK_QRIS`, `AWAITING_CASHIER`, zero surcharge and a payable amount equal to the
verified menu total. Match the order code and customer receipt against the merchant's
QRIS record, including its transaction reference, before accepting. A receipt image alone
cannot confirm settlement. When the POS reports a sync conflict after a sale, reconcile
the existing transaction before taking further action.

Use the isolated QRIS simulation environment described above. Configure a dedicated
random `KIOSK_SESSION_SECRET` of at least 32 characters on the staging Worker. Loopback
development can use the local POS token for domain-separated signing. Test printing
from the HTTPS staging origin so the phone can reach the URL. Loopback links only work
on the computer running the site. Keep production disabled until payment verification
is available for this channel.

## Checkout and payment operations

The menu may use a cached catalog. Checkout fetches the selected outlet's current POS catalog.
Products without an editorial slug use `posProductId` directly. The server validates the product,
quantity, variant and price. A stale quote requires cart review. The website sends one
`Idempotency-Key` per checkout attempt, including retries. A reused key with a different request
returns HTTP 409. Retain the original key after network errors.

For staging, run `rtk bun run build` and `rtk powershell -NoProfile -File scripts/deploy-web-staging.ps1`.
The script records the active Worker version and D1 recovery bookmark, applies additive migrations,
and deploys with simulation enabled. Exercise checkout, repeat the same submission, confirm the
order appears once in the correct branch, accept it, then check the queue number and pickup status.
The POS poll can repair missed progress on confirmed or preparing orders.

The authenticated POS menu must report `webOrderIntake: true` before the storefront
accepts new kiosk or production static QRIS orders. Older branches can still serve
their catalog. The order page directs customers to the cashier until the branch
supports intake. Tracked items share one quantity limit per product across all
customizations. Checkout checks the latest stock without reserving it.

For a delayed cashier confirmation, the POS sends its original receipt timestamp,
merchandise total and daily queue number. The merchandise total excludes the unique
payment code. Only a matching receipt issued within the original payment window
can recover an expired cashier payment. For groups this window opens at approval.
The POS queue includes eligible expired orders for 24 hours. Staff must investigate
unresolved receipts against the original order and payment record before charging again.

After a committed checkout or payment, the web Worker sends an authenticated, empty
`POST /api/public/web-orders/notify?outlet=...` to POS. The branch publishes a `web_orders`
signal. Cashiers reload their own authenticated queue, including while viewing other Antrean tabs.
The customer page subscribes to `/api/orders/{id}/events` and fetches the authoritative order
after each change and reconnect. Neither socket carries customer data. Periodic reads recover
missed signals. Deploy the Cloudflare entry point `worker/order-events.ts` with the
`ORDER_EVENTS` Durable Object binding and SQLite migration from the staging deploy script.

The same binding serves a separate room per outlet. After committing catalog or stock changes,
POS sends an authenticated `POST /api/pos/menu?outlet=...`. Each room changes its revision
before signaling browsers on `/api/menu/{outlet}/events`. Menu, cart and checkout pages
refetch the catalog on a signal, reconnect or periodic check. A changed revision invalidates
the short cache across Worker instances. Checkout still verifies prices directly with POS.

For a QRIS sandbox test use a separate test configuration with `MIDTRANS_ENVIRONMENT=sandbox`,
`MIDTRANS_MERCHANT_ID` and a sandbox `MIDTRANS_SERVER_KEY` secret. Remove `STAGING_QRIS_SIM`.
Register the HTTPS endpoint `/api/payment/webhook` with Midtrans. A gateway order stays pending
until the server verifies the signed notification and transaction status, merchant, order reference,
currency and total. Confirm successful payment, redelivery, expiry and refund in the merchant sandbox.
Check the POS ledger manually for any refund after acceptance. A refund notification cannot void a
committed sale automatically.

For remote static QRIS, operations must verify the merchant and outlet on the original QRIS
image from the payment provider. Place it in `static/qris/<outlet-id>.<ext>` (PNG, JPEG, or WebP,
lowercase extension), then set that outlet's `qrisImage` to `/qris/<outlet-id>.<ext>` in
`src/lib/core/outlets.ts`. Both the exact file and the outlet setting must be present in the
same build. This outlet uses cashier confirmation for new remote orders. The customer pays
the exact server total including its unique code. Group orders receive their code on approval.
Staff must match the amount in the outlet's merchant ledger before accepting. Kiosk customers
pay the exact item total at the counter.

For production, provision a dedicated Worker and D1, apply migrations in order and use a new
POS bearer secret. Use the production POS gateway as `POS_MENU_URL`, configure the exact HTTPS
storefront origin as `PAYMENT_PUBLIC_ORIGIN`, and keep simulation disabled. Activate
`MIDTRANS_ENVIRONMENT=production` only for an approved merchant after the sandbox checks and
production outlet mapping review. Configure the POS polling URL separately per backend.

Monitor Worker errors and the authenticated `GET /api/pos/health` endpoint. It returns 503 for
disabled payment configuration, overdue orders or unresolved partial refunds. Investigate the
reported outlet and stage against the provider status and the POS sale before replaying anything.
With the corresponding server token in the environment, run
`rtk bun scripts/check-order-integration.mjs https://zatiarasjuice-staging.zulilmiihsn.workers.dev simulation`.
For production use the configured origin and `production` (gateway) or `static` (static QRIS only).
Health lists the configured static QRIS outlets in `staticOutlets`. The check reports aggregate counts.

If a release fails, stop new checkout traffic, record pending payment references, and roll back
the Worker to the recorded version using the correct account and Worker name. Keep the additive
schema. Reconcile payments and sales before reopening orders. Restore D1 only as a separate
incident procedure after reconciling writes made after the bookmark.

## Open (do not invent)

Payment provider, group threshold, slot capacity, final menu/price, refund automation.
