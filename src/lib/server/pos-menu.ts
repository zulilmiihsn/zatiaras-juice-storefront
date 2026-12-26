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
import type { AddOn } from '$lib/core/contracts';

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

export function clearMenuCache(): void {
	memory.clear();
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
	// Checkout always needs a new quote, including when the browsing cache is still fresh.
	const entry = opts.forCheckout ? undefined : memory.get(outletId);
	const cached =
		opts.revision === undefined || opts.revision === entry?.revision ? entry?.menu : undefined;
	const freshFor = opts.refresh ? 10_000 : FRESH_MS;
	if (cached && now - cached.fetchedAt < freshFor) return cached;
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
	return !opts.refresh && cached && now - cached.fetchedAt < STALE_MS ? cached : null;
}
