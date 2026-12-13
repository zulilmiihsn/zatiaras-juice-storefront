// Server menghitung ulang harga dari data menu. Harga dari browser tidak dipercaya.
import type { OrderItem } from './contracts';
import { canAcceptWebOrders, getOutlet } from './outlets';
import {
	ICE,
	SWEETNESS,
	SIZES,
	jumboEligible,
	unitPrice,
	type Ice,
	type Size,
	type Sweetness
} from './options';
import { PICKUP_CHOICES, pickupText } from './whatsapp-order';
import {
	AVAILABILITY_VERIFIED,
	MENU_VERIFIED,
	availabilityFor,
	getMenuItem,
	priceFor
} from '$lib/data/menu';
import { matchPosItem, posLineId, type LiveMenu, type PosMenuItem } from './live-menu';

export interface OrderRequestItem {
	slug?: string;
	posProductId?: string;
	expectedUnitPrice?: number;
	qty: number;
	size?: Size;
	sweet?: Sweetness;
	ice?: Ice;
}

export interface OrderRequest {
	outletId: string;
	name: string;
	pickupChoiceId: string;
	note?: string;
	items: OrderRequestItem[];
}

export type PriceError =
	| 'ordering_closed'
	| 'bad_request'
	| 'outlet_invalid'
	| 'outlet_paused'
	| 'name_required'
	| 'cart_empty'
	| 'item_unknown'
	| 'item_sold_out'
	| 'price_changed'
	| 'option_invalid'
	| 'pickup_invalid';

export type PriceResult =
	| { ok: true; items: OrderItem[]; total: number; pickupNote: string; note?: string; name: string }
	| { ok: false; error: PriceError };

const fail = (error: PriceError): PriceResult => ({ ok: false, error });

// Bersihkan karakter kontrol agar nama/catatan aman di log, struk POS, dan UI.
function cleanText(raw: unknown, maxLen: number): string {
	let out = '';
	for (const ch of String(raw ?? '')) {
		const code = ch.charCodeAt(0);
		out += code < 32 || code === 127 ? ' ' : ch;
	}
	return out.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

// `live` = menu hidup dari POS untuk outlet ini. Bila ada, harga dan ketersediaan mengikuti POS
// (menu yang tidak ada di POS, nonaktif, atau habis ditolak) dan pemesanan boleh dibuka tanpa
// verifikasi manual. Tanpa `live`, perilaku lama berlaku.
// `resolved` (slug -> produk POS, dari ikatan tersimpan) menggantikan pencocokan nama bila ada.
export function priceOrder(
	req: OrderRequest,
	now: Date,
	live?: LiveMenu | null,
	resolved?: ReadonlyMap<string, PosMenuItem | null | undefined>
): PriceResult {
	if (!MENU_VERIFIED || (!AVAILABILITY_VERIFIED && !live)) return fail('ordering_closed');
	if (!req || typeof req !== 'object' || !Array.isArray(req.items)) return fail('bad_request');
	const outlet = getOutlet(String(req.outletId));
	if (!outlet) return fail('outlet_invalid');
	if (live && live.outletId !== outlet.id) return fail('outlet_invalid');
	if (!canAcceptWebOrders(outlet)) return fail('outlet_paused');
	const name = cleanText(req.name, 40);
	if (!name) return fail('name_required');
	if (req.items.length === 0) return fail('cart_empty');
	if (req.items.length > 30) return fail('bad_request');
	const choice = PICKUP_CHOICES.find((c) => c.id === req.pickupChoiceId);
	if (!choice) return fail('pickup_invalid');

	const items: OrderItem[] = [];
	let total = 0;
	for (const it of req.items) {
		if (!it || typeof it !== 'object') return fail('bad_request');
		const qty = it.qty;
		if (!Number.isInteger(qty) || qty < 1 || qty > 20) return fail('bad_request');
		const menu = typeof it.slug === 'string' ? getMenuItem(it.slug) : undefined;
		if (!menu && (it.slug !== undefined || it.posProductId === undefined))
			return fail('item_unknown');
		if (
			it.posProductId !== undefined &&
			(typeof it.posProductId !== 'string' ||
				!it.posProductId ||
				it.posProductId !== it.posProductId.trim() ||
				it.posProductId.length > 128)
		)
			return fail('bad_request');
		let pos: PosMenuItem | null | undefined;
		if (it.posProductId !== undefined) {
			pos = live?.byId?.get(it.posProductId);
			if (!pos || pos.id !== it.posProductId) return fail('item_sold_out');
			if (menu && resolved && resolved.get(menu.slug)?.id !== it.posProductId)
				return fail('item_sold_out');
		} else if (live && menu) {
			pos = resolved?.has(menu.slug)
				? resolved.get(menu.slug)
				: matchPosItem(live, menu, menu.posProductIds?.[outlet.id]);
		}
		if (live && !pos?.available) return fail('item_sold_out');
		if (!live && menu && availabilityFor(menu, outlet.id) === 'SOLD_OUT')
			return fail('item_sold_out');
		const size: Size = it.size ?? 'REG';
		const sweet: Sweetness = it.sweet ?? 'NORMAL';
		const ice: Ice = it.ice ?? 'NORMAL';
		if (!SIZES.includes(size) || !SWEETNESS.includes(sweet) || !ICE.includes(ice))
			return fail('option_invalid');
		if (size === 'JUMBO' && menu && !jumboEligible(menu.category)) return fail('option_invalid');
		if (size === 'JUMBO' && live && !pos?.jumboPrice) return fail('option_invalid');
		const base = pos?.price ?? (menu && priceFor(menu, outlet.id));
		if (!base) return fail('item_unknown');
		const unit = size === 'JUMBO' && pos?.jumboPrice ? pos.jumboPrice : unitPrice(base, size);
		if (!Number.isSafeInteger(unit) || unit <= 0 || !Number.isSafeInteger(total + unit * qty))
			return fail('item_sold_out');
		if (it.expectedUnitPrice !== undefined && it.expectedUnitPrice !== unit)
			return fail('price_changed');
		const menuItemId = menu?.slug ?? (pos?.id && posLineId(pos.id));
		const name = pos?.name ?? menu?.name;
		if (!menuItemId || !name) return fail('item_unknown');
		total += unit * qty;
		items.push({
			menuItemId,
			...(pos?.id ? { posProductId: pos.id } : {}),
			name,
			qty,
			unitPrice: unit,
			size,
			sweet,
			ice
		});
	}
	const note = cleanText(req.note, 120);
	return {
		ok: true,
		items,
		total,
		name,
		pickupNote: pickupText(choice, now),
		...(note ? { note } : {})
	};
}
