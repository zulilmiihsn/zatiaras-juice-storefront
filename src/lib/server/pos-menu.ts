// Menu hidup dari ZatiarasPOS (harga dan ketersediaan per outlet), dibaca server ke server.
// Sumber kebenaran tetap POS; di sini hanya pembaca dengan cache supaya bacaan D1 POS hemat:
// satu pengambilan per outlet tiap FRESH_MS, dan hasil lama boleh dipakai sampai STALE_MS bila POS
// tidak terjangkau. Lewat STALE_MS tanpa data = null, dan pemesanan ditutup (kasir pun tak bisa Terima).
import {
	isPosImageKey,
	menuKey,
	type LiveMenu,
	type PosCatalogItem,
	type PosMenuItem
} from '$lib/core/live-menu';
import { isValidOutletId } from '$lib/core/outlets';
import { makeOrderCode } from '$lib/core/order-code';
import { AWAITING_TTL_MS } from './orders-db/types';
import type { AddOn, OrderItem } from '$lib/core/contracts';

export { menuKey };
export type { LiveMenu, PosMenuItem };

export interface MenuEnv {
	POS_MENU_URL?: string; // alamat HTTPS ZatiarasPOS, mis. https://pos.contoh.id
	POS_API_TOKEN?: string; // rahasia bersama (sama dengan WEB_ORDERS_TOKEN di POS)
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export const FRESH_MS = 2 * 60 * 1000;
export const STALE_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 4000;
const MIN_TOKEN = 24;

// Cache per-isolate. Cukup untuk menahan lonjakan kunjungan; isolate baru hanya mengambil ulang.
const memory = new Map<string, { menu: LiveMenu; revision?: string }>();
const inFlight = new Map<string, Promise<LiveMenu | null>>();

export function clearMenuCache(outletId?: string): void {
	if (!outletId) {
		memory.clear();
		inFlight.clear();
		return;
	}
	memory.delete(outletId);
	for (const key of inFlight.keys()) if (key.includes(`|${outletId}|`)) inFlight.delete(key);
}

export function posMenuConfig(env: MenuEnv | undefined): { base: string; token: string } | null {
	const token = env?.POS_API_TOKEN?.trim() ?? '';
	if (!env?.POS_MENU_URL || token.length < MIN_TOKEN) return null;
	try {
		const url = new URL(env.POS_MENU_URL);
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
		return { base: url.origin, token };
	} catch {
		return null;
	}
}

function parseAddOns(input: unknown): AddOn[] | null {
	if (input === undefined) return [];
	if (!Array.isArray(input)) return null;
	const offers = new Map<string, AddOn>();
	for (const row of input) {
		if (!row || typeof row !== 'object') return null;
		const { id, name, price } = row;
		if (
			typeof id !== 'string' ||
			!id ||
			id !== id.trim() ||
			id.length > 128 ||
			offers.has(id) ||
			typeof name !== 'string' ||
			!name.trim() ||
			!Number.isSafeInteger(price) ||
			price < 0
		)
			return null;
		offers.set(id, { id, name, price });
	}
	return [...offers.values()];
}

function parse(outletId: string, payload: unknown, now: number): LiveMenu | null {
	if (typeof payload !== 'object' || payload === null) return null;
	const {
		ok,
		outletId: actualOutlet,
		items: raw,
		stockMode,
		webOrderIntake
	} = payload as Record<string, unknown>;
	if (ok !== true || actualOutlet !== outletId || !Array.isArray(raw)) return null;
	const items = new Map<string, PosMenuItem | null>();
	const catalog = new Map<string, PosCatalogItem>();
	let completeCatalog = true;
	const byId = new Map<string, PosMenuItem | null>();
	const trackedStockById = new Map<string, number>();
	for (const entry of raw) {
		if (typeof entry !== 'object' || entry === null) continue;
		const e = entry as Record<string, unknown>;
		const price = Number(e.price);
		if (typeof e.name !== 'string' || !Number.isSafeInteger(price) || price <= 0) continue;
		const jumbo = Number(e.jumboPrice);
		const key = menuKey(e.name);
		if (!key) continue;
		const id =
			typeof e.id === 'string' && e.id && e.id === e.id.trim() && e.id.length <= 128
				? e.id
				: undefined;
		const addOns = parseAddOns(e.addOns);
		if (!addOns) return null;
		const qty = e.availableQty;
		if (qty !== undefined) {
			if (!id || typeof qty !== 'number' || !Number.isSafeInteger(qty) || qty < 0) return null;
			trackedStockById.set(id, qty);
		}
		const item: PosMenuItem = {
			...(id && addOns.length ? { addOns } : {}),
			...(id ? { id } : {}),
			name: e.name,
			price,
			jumboPrice: Number.isSafeInteger(jumbo) && jumbo > 0 ? jumbo : null,
			available: e.available === true
		};
		items.set(key, items.has(key) ? null : item);
		if (id) byId.set(id, byId.has(id) ? null : item);
		if (!id || catalog.has(id)) {
			completeCatalog = false;
			continue;
		}
		catalog.set(id, {
			...item,
			id,
			...(isPosImageKey(e.imageKey) ? { imageKey: e.imageKey } : {}),
			category: typeof e.category === 'string' ? e.category.trim() || null : null
		});
	}
	for (const [key, item] of items) {
		if (item?.id && byId.get(item.id) === null) items.set(key, null);
	}
	return {
		outletId,
		stockMode: stockMode === 'ignored' ? 'ignored' : 'tracked',
		webOrderIntake: webOrderIntake === true && completeCatalog && catalog.size > 0,
		fetchedAt: now,
		items,
		byId,
		trackedStockById,
		catalog: completeCatalog ? [...catalog.values()] : undefined
	};
}

/** Menu hidup outlet, atau null bila belum tersambung / POS tak terjangkau dan cache sudah basi. */
export async function getLiveMenu(
	env: MenuEnv | undefined,
	outletId: string,
	opts: {
		fetchImpl?: FetchLike;
		now?: number;
		forCheckout?: boolean;
		refresh?: boolean;
		revision?: string;
	} = {}
): Promise<LiveMenu | null> {
	if (!isValidOutletId(outletId)) return null;
	const cfg = posMenuConfig(env);
	if (!cfg) return null;
	const now = opts.now ?? Date.now();
	// Checkout selalu butuh quote baru, termasuk saat cache untuk browsing masih segar.
	const entry = opts.forCheckout ? undefined : memory.get(outletId);
	const cached =
		opts.revision === undefined || opts.revision === entry?.revision ? entry?.menu : undefined;
	if (cached && now - cached.fetchedAt < (opts.refresh ? 10_000 : FRESH_MS)) return cached;
	const load = async (): Promise<LiveMenu | null> => {
		try {
			const response = await (opts.fetchImpl ?? fetch)(
				`${cfg.base}/api/public/menu?outlet=${encodeURIComponent(outletId)}`,
				{
					headers: { authorization: `Bearer ${cfg.token}`, accept: 'application/json' },
					redirect: 'manual',
					signal: AbortSignal.timeout(TIMEOUT_MS)
				}
			);
			if (response.ok) {
				const fresh = parse(outletId, await response.json().catch(() => null), now);
				if (fresh) {
					if ((memory.get(outletId)?.menu.fetchedAt ?? -1) <= now)
						memory.set(outletId, { menu: fresh, revision: opts.revision });
					return fresh;
				}
			}
			console.warn('[pos-menu] respons menu POS tidak dipakai', response.status);
		} catch (error) {
			console.warn('[pos-menu] gagal mengambil menu POS', error);
		}
		return null;
	};
	let fresh: LiveMenu | null;
	if (opts.forCheckout) fresh = await load();
	else {
		const flightKey = `${cfg.base}|${outletId}|${opts.revision ?? ''}`;
		let pending = inFlight.get(flightKey);
		if (!pending) {
			pending = load().finally(() => {
				if (inFlight.get(flightKey) === pending) inFlight.delete(flightKey);
			});
			inFlight.set(flightKey, pending);
		}
		fresh = await pending;
	}
	return fresh ?? (!opts.refresh && cached && now - cached.fetchedAt < STALE_MS ? cached : null);
}

const stockLines = (items: OrderItem[]) =>
	items.map((item) => ({
		productId: item.posProductId,
		qty: item.qty,
		unitPrice: item.unitPrice,
		portion: item.size === 'JUMBO' ? 'jumbo' : 'reguler',
		addOnIds: item.addOns?.map((extra) => extra.id) ?? []
	}));

export function stockReservation(paymentStartedAt: number, orderId = makeOrderCode()) {
	return { orderId, token: crypto.randomUUID(), expiresAt: paymentStartedAt + AWAITING_TTL_MS };
}

type Reservation = ReturnType<typeof stockReservation>;

async function postStock(
	env: MenuEnv | undefined,
	outletId: string,
	payload: object,
	fetchImpl: FetchLike = fetch
): Promise<Record<string, unknown> | null> {
	const cfg = posMenuConfig(env);
	if (!cfg) return null;
	try {
		const r = await fetchImpl(
			`${cfg.base}/api/public/web-orders/stock?outlet=${encodeURIComponent(outletId)}`,
			{
				method: 'POST',
				headers: { authorization: `Bearer ${cfg.token}`, 'content-type': 'application/json' },
				body: JSON.stringify(payload),
				redirect: 'manual',
				signal: AbortSignal.timeout(TIMEOUT_MS)
			}
		);
		if (!r.ok) return null;
		const body = (await r.json()) as Record<string, unknown>;
		return body?.ok === true && body.outletId === outletId ? body : null;
	} catch {
		return null;
	}
}

/**
 * Server-to-server only. Never send personal details, notes or a customer-supplied price.
 * `held` holds the items of other open orders, which the POS counts before this cart.
 */
export async function checkCartStock(
	env: MenuEnv | undefined,
	menu: LiveMenu,
	items: OrderItem[],
	{ carts, heldIds }: { carts: OrderItem[][]; heldIds: string[] },
	reservation?: Reservation,
	fetchImpl: FetchLike = fetch
): Promise<'available' | 'sold_out' | 'unavailable'> {
	if (menu.stockMode === 'ignored') return 'available';
	if (!items.length || items.some((item) => !item.posProductId) || carts.length !== heldIds.length)
		return 'unavailable';
	const body = await postStock(
		env,
		menu.outletId,
		{
			items: stockLines(items),
			held: carts.map(stockLines),
			heldIds,
			reservation
		},
		fetchImpl
	);
	if (body?.available === false) return 'sold_out';
	if (body?.available === true && body.reservedOrderId === reservation?.orderId) return 'available';
	// The POS may have stored the hold before its reply was lost.
	if (reservation) await releaseStock(env, menu.outletId, reservation, fetchImpl);
	return 'unavailable';
}

// Only release the losing attempt. A failed release expires at the original payment deadline.
export async function releaseStock(
	env: MenuEnv | undefined,
	outletId: string,
	{ orderId, token }: Reservation,
	fetchImpl?: FetchLike
) {
	await postStock(env, outletId, { release: { orderId, token } }, fetchImpl);
}
