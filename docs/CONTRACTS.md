# CONTRACTS.md — Business/Executable Contracts (multi-city)

**Cut-off:** 2026-12-27. Executable: `src/lib/core/contracts.ts`.

- `City: Samarinda | Berau | Balikpapan`; `OutletId: juanda | wahid-hasyim | merah-delima | kutilang`.
- `Availability: AVAILABLE | LIMITED | SOLD_OUT` (no exact stock claims).
- `OutletLoad: NORMAL | BUSY | VERY_BUSY | PAUSED` (`PAUSED`/`acceptsWebOrders=false` → no new web orders; server recheck pre-payment).
- Menu price/availability resolve through outlet context: `priceFor`, `availabilityFor`.
- Cart owns `outletId`; cross-outlet add refused; switch requires explicit confirm + `revalidateForOutlet` (unchanged / price-changed / unavailable).
- `LocationSource: remembered | ip | manual | browser-geolocation`; IP = suggestion only; browser geo only after explicit intent.
- Order owns `outletId`; lifecycle: cashier path (static QRIS, the only path live now)
  `DRAFT → AWAITING_CASHIER → CONFIRMED → PREPARING → READY → COMPLETED`; gateway path
  `DRAFT → PENDING_PAYMENT → PAID → CONFIRMED → …`. Group orders start at `PENDING_APPROVAL`
  (then `AWAITING_CASHIER`/`PENDING_PAYMENT`, or `REJECTED`/`EXPIRED`). Exceptions:
  `FULFILLMENT_FAILED → REFUND_PENDING → REFUNDED`, `EXPIRED`, `CANCELLED`.
- Payment: server-verified, idempotent webhooks, no production on unverified.
- V1 fulfillment is pickup only (future delivery reserved, unexposed).
- Tests: `cart-logic.test.ts` (invariant + revalidation), `location/suggest.test.ts` (4 outlets, grouping, IP suggestion), `menu.test.ts`.
