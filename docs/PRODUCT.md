# PRODUCT.md — Zatiaras Web V1 (multi-city)

**Cut-off:** 2026-09-25. Supersedes Samarinda-only product assumptions (DEC-002 SUPERSEDED).

## Product definition

Zatiaras Web V1 is a mobile-first, multi-city, multi-outlet owned digital storefront and
public discovery web application for Zatiaras Juice.

It allows customers to discover products and locations, select a Zatiaras outlet, browse
the relevant menu, build an order, pay, track order progress, receive human support if
fulfillment fails, and pick up the order.

V1 fulfillment is pickup-first. The architecture remains compatible with future delivery
without pretending delivery currently exists.

## Primary customer job

"I want juice. Help me quickly find a suitable Zatiaras outlet, understand the available
menu, order, pay safely, know what is happening, and receive my order without unnecessary friction."

## Geography (V1 launch scope)

- Samarinda: Juanda (07:00–23:00), Wahid Hasyim 1 / M Yamin (07:00–22:00; web orders closed
  until POS mapping).
- Berau: Merah Delima (07:00–22:00).
- Balikpapan: Kutilang (07:00–23:30).

All open daily (WITA). Addresses and phones: `src/lib/core/outlets.ts`.

City/outlet are discovery context, fulfillment context, pricing context, availability
context, and pickup-capacity context.

## Channel role

Owned digital center complementing outlet, social, Maps, WhatsApp, marketplaces.
Flow: Discovery → Web → Outlet understanding → Self-order pickup → Payment → Outlet
fulfillment → Pickup → Support/Feedback → Repeat → First-party data.

## V1 scope

Public site, brand homepage, menu + product pages, city + branch pages, outlet selection
(with IP suggestion + remembered outlet + manual + explicit browser-geo), outlet-aware
cart, guest checkout, pickup slot, server-verified payment, tracking, WhatsApp exception
handoff, feedback, group-order request (outlet-aware, approval-gated),
availability + busy/pause, multi-city SEO. Order handling by crew lives in ZatiarasPOS.

## Non-goals

Native app, courier fleet, exact omnichannel inventory, marketplace API integration,
full CRM, loyalty, AI chatbot, ERP, mandatory accounts.
