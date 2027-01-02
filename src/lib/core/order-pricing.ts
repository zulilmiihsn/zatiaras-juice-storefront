// Server menghitung ulang harga dari data menu. Harga dari browser tidak dipercaya.
import type { OrderItem } from './contracts';
import { canAcceptWebOrders, getOutlet } from './outlets';
import {
	ICE,
	MAX_ADD_ONS,
	MAX_LINE_QTY,
	MAX_ORDER_LINES,
	MAX_ITEM_NOTE,
	addOnTotal,
	SWEETNESS,
	SIZES,
	jumboEligible,
	unitPrice,
	type Ice,
	type Size,
	type Sweetness
} from './options';
import { MAX_GROUP_LINES, MAX_GROUP_QTY } from '$lib/group/limits';
import {
	formatPickup,
	outletWindow,
	sameDayPickupWindow,
	MAX_PICKUP_DELAY_MS
} from '$lib/group/schedule';
import { orderWhatsapp, PICKUP_CHOICES, orderNoteLimit } from './format';
import {
	AVAILABILITY_VERIFIED,
	MENU_VERIFIED,
	availabilityFor,
	getMenuItem,
	priceFor
} from '$lib/data/menu';
import {
	isFoodCategory,
	matchPosItem,
	posLineId,
	type LiveMenu,
	type PosMenuItem
} from './live-menu';

export interface OrderRequestItem {
	slug?: string;
	addOnIds?: string[];
	note?: string;
	posProductId?: string;
	expectedUnitPrice?: number;
	qty: number;
	size?: Size;
	sweet?: Sweetness;
	ice?: Ice;
}

export interface GroupPickup {
	whatsapp: string;
	pickupAt: number;
}

export interface OrderRequest {
	outletId: string;
	name: string;
	whatsapp?: string;
	pickupChoiceId?: string;
	pickupAt?: number;
	group?: GroupPickup;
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
	| 'add_on_unavailable'
	| 'note_too_long'
	| 'too_many_lines'
	| 'whatsapp_invalid'
	| 'pickup_closed'
	| 'pickup_outside_hours'
	| 'pickup_invalid';

export type PriceResult =
	| {
			ok: true;
			group?: GroupPickup;
			whatsapp?: string;
			items: OrderItem[];
			total: number;
			pickupNote: string;
			note?: string;
			name: string;
	  }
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
	resolved?: ReadonlyMap<string, PosMenuItem | null | undefined>,
	channel: 'WEB' | 'KIOSK' = 'WEB'
): PriceResult {
	if (!MENU_VERIFIED || (!AVAILABILITY_VERIFIED && !live)) return fail('ordering_closed');
	if (!req || typeof req !== 'object' || !Array.isArray(req.items)) return fail('bad_request');
	const outlet = getOutlet(String(req.outletId));
	if (!outlet) return fail('outlet_invalid');
	if (live && live.outletId !== outlet.id) return fail('outlet_invalid');
	if (!canAcceptWebOrders(outlet)) return fail('outlet_paused');
	const name = cleanText(req.name, 40);
	if (typeof req.name !== 'string' || !name) return fail('name_required');
	if (req.items.length === 0) return fail('cart_empty');
	const group = req.group;
	const contact = orderWhatsapp(req.whatsapp);
	if (req.whatsapp !== undefined && (group !== undefined || channel === 'KIOSK' || !contact))
		return fail('whatsapp_invalid');
	if (req.items.length > (group ? MAX_GROUP_LINES : MAX_ORDER_LINES)) return fail('too_many_lines');
	const choice = PICKUP_CHOICES.find((c) => c.id === req.pickupChoiceId);
	let pickupNote: string;
	let scheduled: GroupPickup | undefined;
	if (channel === 'KIOSK') {
		if (group !== undefined || req.pickupChoiceId !== undefined || req.pickupAt !== undefined)
			return fail('bad_request');
		if (!live) return fail('ordering_closed');
		const window = outletWindow(outlet.hours, now.getTime());
		if (!window || now.getTime() < window.opens || now.getTime() >= window.latest)
			return fail('pickup_closed');
		pickupNote = 'Di outlet';
	} else if (group !== undefined) {
		if (
			!group ||
			typeof group !== 'object' ||
			req.pickupChoiceId !== undefined ||
			req.pickupAt !== undefined
		)
			return fail('bad_request');
		if (!live) return fail('ordering_closed');
		const { pickupAt, whatsapp } = group;
		if (
			!Number.isSafeInteger(pickupAt) ||
			pickupAt % 60_000 !== 0 ||
			pickupAt <= now.getTime() ||
			pickupAt > now.getTime() + MAX_PICKUP_DELAY_MS
		)
			return fail('pickup_invalid');
		const phone = orderWhatsapp(whatsapp);
		if (!phone) return fail('whatsapp_invalid');
		scheduled = { pickupAt, whatsapp: phone };
		pickupNote = formatPickup(pickupAt);
	} else {
		const custom = req.pickupChoiceId === 'custom';
		if (!custom && (!choice || req.pickupAt !== undefined)) return fail('pickup_invalid');
		const window = sameDayPickupWindow(outlet.hours, now.getTime());
		if (!window) return fail('pickup_closed');
		// Client lama mungkin masih mengirim slot relatif. Terapkan juga minimum hari ini pada pesanan itu.
		const pickupAt = custom
			? req.pickupAt
			: Math.max(
					window.earliest,
					Math.ceil((now.getTime() + (choice?.minutes ?? 0) * 60_000) / 60_000) * 60_000
				);
		if (typeof pickupAt !== 'number' || !Number.isSafeInteger(pickupAt) || pickupAt % 60_000 !== 0)
			return fail('pickup_invalid');
		if (pickupAt < window.earliest || pickupAt > window.latest) return fail('pickup_outside_hours');
		pickupNote = formatPickup(pickupAt);
	}
	const items: OrderItem[] = [];
	const requestedById = new Map<string, number>();
	let total = 0;
	for (const it of req.items) {
		if (!it || typeof it !== 'object') return fail('bad_request');
		const qty = it.qty;
		if (!Number.isInteger(qty) || qty < 1 || qty > (group ? MAX_GROUP_QTY : MAX_LINE_QTY))
			return fail('bad_request');
		if (
			(group || channel === 'KIOSK') &&
			(it.posProductId === undefined || it.expectedUnitPrice === undefined)
		)
			return fail('bad_request');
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
		if (pos?.id) {
			const availableQty = live?.trackedStockById?.get(pos.id);
			if (availableQty !== undefined) {
				const requested = (requestedById.get(pos.id) ?? 0) + qty;
				if (requested > availableQty) return fail('item_sold_out');
				requestedById.set(pos.id, requested);
			}
		}
		if (!live && menu && availabilityFor(menu, outlet.id) === 'SOLD_OUT')
			return fail('item_sold_out');
		const size: Size = it.size ?? 'REG';
		const sweet: Sweetness = it.sweet ?? 'NORMAL';
		const ice: Ice = it.ice ?? 'NORMAL';
		if (!SIZES.includes(size) || !SWEETNESS.includes(sweet) || !ICE.includes(ice))
			return fail('option_invalid');
		const isFood = isFoodCategory(live?.catalog?.find((p) => p.id === pos?.id)?.category);
		if (size === 'JUMBO' && (isFood || (menu && !jumboEligible(menu.category))))
			return fail('option_invalid');
		if (size === 'JUMBO' && live && !pos?.jumboPrice) return fail('option_invalid');
		const base = pos?.price ?? (menu && priceFor(menu, outlet.id));
		if (!base) return fail('item_unknown');
		if (it.note !== undefined && typeof it.note !== 'string') return fail('bad_request');
		if ((it.note?.length ?? 0) > MAX_ITEM_NOTE) return fail('note_too_long');
		const itemNote = cleanText(it.note, MAX_ITEM_NOTE);
		const ids = it.addOnIds === undefined ? [] : it.addOnIds;
		if (
			!Array.isArray(ids) ||
			ids.length > MAX_ADD_ONS ||
			new Set(ids).size !== ids.length ||
			ids.some((id) => typeof id !== 'string' || !id || id !== id.trim() || id.length > 128)
		)
			return fail('option_invalid');
		const addOns = pos?.addOns?.filter((extra) => ids.includes(extra.id)) ?? [];
		if (addOns.length !== ids.length) return fail('add_on_unavailable');
		const drinkPrice = size === 'JUMBO' && pos?.jumboPrice ? pos.jumboPrice : unitPrice(base, size);
		const unit = drinkPrice + addOnTotal(addOns);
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
			...(addOns.length ? { addOns } : {}),
			...(itemNote ? { note: itemNote } : {}),
			...(pos?.id ? { posProductId: pos.id } : {}),
			name,
			qty,
			unitPrice: unit,
			// Camilan tidak punya ukuran, manis, atau es.
			...(isFood ? {} : { size, sweet, ice })
		});
	}
	if (req.note != null && typeof req.note !== 'string') return fail('bad_request');
	const note = cleanText(req.note, 121);

	if (note.length > orderNoteLimit(pickupNote, items[0].note)) return fail('note_too_long');
	return {
		ok: true,
		items,
		total,
		name,
		pickupNote,
		...(scheduled ? { group: scheduled } : {}),
		...(contact ? { whatsapp: contact } : {}),
		...(note ? { note } : {})
	};
}
