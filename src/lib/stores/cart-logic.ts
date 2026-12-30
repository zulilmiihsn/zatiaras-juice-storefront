// Logika cart murni. FR-CART-001/002/003. Satu outlet per order.
// ADR 2026-09-25: satu cart normal = satu outlet; pindah outlet wajib revalidasi.
import type { AddOn, Availability, OutletId } from '$lib/core/contracts';
import { posLineId, type PosCatalogItem } from '$lib/core/live-menu';
import {
	MAX_LINE_QTY,
	MAX_ORDER_LINES,
	addOnTotal,
	jumboEligible,
	unitPrice,
	type Ice,
	type Size,
	type Sweetness
} from '$lib/core/options';
import type { CategorySlug, PublicMenuItem } from '$lib/data/menu';
import {
	AVAILABILITY_VERIFIED,
	MENU_VERIFIED,
	availabilityFor,
	getMenuItem,
	priceFor
} from '$lib/data/menu';

export interface Line {
	addOns?: AddOn[];
	note?: string;
	menuItemId: string;
	posProductId?: string;
	name: string;
	price: number; // harga satuan final (sudah termasuk selisih Jumbo bila ada)
	qty: number;
	outletId: string;
	availability: Availability;
	// Opsi cup. Opsional supaya baris lama tanpa opsi tetap valid.
	size?: Size;
	sweet?: Sweetness;
	ice?: Ice;
	basePrice?: number; // harga Reguler, untuk menghitung ulang saat ukuran berubah
	jumboPrice?: number | null;
	category?: CategorySlug;
}

// Kunci baris: item yang sama dengan opsi berbeda adalah baris berbeda.
// Tanpa opsi, kunci = menuItemId (kompatibel dengan pemakaian lama).
export function lineKey(
	l: Pick<Line, 'menuItemId' | 'posProductId' | 'size' | 'sweet' | 'ice' | 'addOns' | 'note'>
): string {
	const id = l.posProductId ? posLineId(l.posProductId) : l.menuItemId;
	if (l.addOns?.length || l.note?.trim())
		return JSON.stringify([
			id,
			l.size ?? 'REG',
			l.sweet ?? 'NORMAL',
			l.ice ?? 'NORMAL',
			l.addOns?.map((a) => a.id).sort() ?? [],
			l.note?.trim() ?? ''
		]);
	if (!l.size && !l.sweet && !l.ice) return id;
	return [id, l.size ?? '', l.sweet ?? '', l.ice ?? ''].join('|');
}

export type AddLineStatus = 'added' | 'sold-out' | 'outlet-conflict' | 'limit-reached';

// Periksa ketersediaan, konflik outlet, dan batas pesanan sebelum mutasi.
export function tryAddLine(lines: Line[], next: Line): { status: AddLineStatus; lines: Line[] } {
	if (next.availability === 'SOLD_OUT' || !Number.isInteger(next.qty) || next.qty <= 0) {
		return { status: 'sold-out', lines };
	}
	if (lines.length > 0 && lines[0].outletId !== next.outletId) {
		return { status: 'outlet-conflict', lines };
	}
	const key = lineKey(next);
	const i = lines.findIndex((l) => lineKey(l) === key);
	const qty = (lines[i]?.qty ?? 0) + next.qty;
	if (qty > MAX_LINE_QTY || (i < 0 && lines.length >= MAX_ORDER_LINES)) {
		return { status: 'limit-reached', lines };
	}
	return {
		status: 'added',
		lines: i < 0 ? [...lines, next] : lines.with(i, { ...next, qty })
	};
}

// Beda outlet, habis, atau melewati batas: kembalikan `lines` yang sama supaya pemanggil tahu item ditolak.
export function addLine(lines: Line[], next: Line): Line[] {
	return tryAddLine(lines, next).lines;
}

// key = lineKey(baris). Menerima menuItemId polos untuk baris tanpa opsi.
export function setQty(lines: Line[], key: string, qty: number): Line[] {
	if (qty <= 0) return lines.filter((l) => lineKey(l) !== key);
	return lines.map((l) => (lineKey(l) === key ? { ...l, qty } : l));
}

function jumboForLine(line: Line): number | null {
	if (line.size !== 'REG' || line.basePrice === undefined) return null;
	const jumbo =
		line.posProductId || line.jumboPrice !== undefined
			? line.jumboPrice
			: jumboEligible(line.category)
				? unitPrice(line.basePrice, 'JUMBO')
				: null;
	return jumbo ? jumbo + addOnTotal(line.addOns) : null;
}

// Tawaran naik ukuran: Reguler jadi Jumbo. Baris yang sudah sama dengan Jumbo digabung
// selama jumlahnya tidak melewati batas.
export function upsizeLine(lines: Line[], key: string): Line[] {
	const target = lines.find((l) => lineKey(l) === key);
	if (!target) return lines;
	const price = jumboForLine(target);
	if (!price) return lines;
	const upsized: Line = {
		...target,
		size: 'JUMBO',
		price
	};
	const rest = lines.filter((l) => lineKey(l) !== key);
	const j = rest.findIndex((l) => lineKey(l) === lineKey(upsized));
	if (j >= 0) {
		const qty = rest[j].qty + upsized.qty;
		return qty > MAX_LINE_QTY ? lines : rest.with(j, { ...rest[j], qty });
	}
	// Pertahankan posisi baris di keranjang.
	const idx = lines.findIndex((l) => lineKey(l) === key);
	const out = [...lines];
	out[idx] = upsized;
	return out;
}

// Tambahan yang diperoleh bila baris dinaikkan ke Jumbo. 0 bila tidak memenuhi syarat.
export function upsizeGain(line: Line): number {
	const price = jumboForLine(line);
	return price ? Math.max(0, price - line.price) * line.qty : 0;
}

export function subtotal(lines: Line[]): number {
	return lines.reduce((s, l) => s + l.price * l.qty, 0);
}

export function checkoutLines(lines: readonly Line[]) {
	return lines.map((line) => ({
		slug: line.posProductId && line.menuItemId.startsWith('pos:') ? undefined : line.menuItemId,
		posProductId: line.posProductId,
		...(line.addOns?.length ? { addOnIds: line.addOns.map((extra) => extra.id) } : {}),
		...(line.note ? { note: line.note } : {}),
		qty: line.qty,
		size: line.size,
		sweet: line.sweet,
		ice: line.ice,
		expectedUnitPrice: line.price
	}));
}

export type RevalidateStatus = 'unchanged' | 'price-changed' | 'unavailable';

export interface RevalidatedLine extends Line {
	status: RevalidateStatus;
	oldPrice?: number;
}

export interface RevalidationResult {
	lines: RevalidatedLine[];
	removed: RevalidatedLine[];
	priceChanged: RevalidatedLine[];
	unchanged: RevalidatedLine[];
}

export interface LiveOutletResolver {
	verified: boolean;
	availabilityFor: (item: PublicMenuItem) => Availability;
	priceFor: (item: PublicMenuItem) => number;
	jumboPriceFor?: (item: PublicMenuItem) => number | null;
	productIdFor?: (item: PublicMenuItem) => string | undefined;
	nameFor?: (item: PublicMenuItem) => string;
	productById?: (id: string) => PosCatalogItem | undefined;
}

// Pindah outlet: revalidasi harga + ketersediaan. Jangan diam-diam buang intent customer.
export function revalidateForOutlet(
	lines: Line[],
	targetOutlet: OutletId,
	live?: LiveOutletResolver
): RevalidationResult {
	const dataVerified = MENU_VERIFIED && (live ? live.verified : AVAILABILITY_VERIFIED);
	// Tanpa data outlet yang disetujui, jangan pernah mengubah atau membuang item pelanggan berdasarkan nilai
	// harga/ketersediaan demo. Simpan niat pelanggan dan wajibkan verifikasi operator nanti.
	if (!dataVerified) {
		const kept: RevalidatedLine[] = [];
		const removed: RevalidatedLine[] = [];
		for (const line of lines) {
			const switched = line.outletId !== targetOutlet;
			if (switched && (line.menuItemId.startsWith('pos:') || line.addOns?.length)) {
				removed.push({ ...line, outletId: targetOutlet, status: 'unavailable' });
				continue;
			}
			kept.push({
				...line,
				posProductId: switched ? undefined : line.posProductId,
				jumboPrice: switched ? null : line.jumboPrice,
				outletId: targetOutlet,
				status: 'unchanged'
			});
		}
		return { lines: kept, removed, priceChanged: [], unchanged: kept };
	}

	const kept: RevalidatedLine[] = [];
	const removed: RevalidatedLine[] = [];
	const priceChanged: RevalidatedLine[] = [];
	const unchanged: RevalidatedLine[] = [];

	for (const l of lines) {
		const match = resolveLine(l, targetOutlet, live);
		if (!match || match.availability === 'SOLD_OUT') {
			removed.push({
				...l,
				outletId: targetOutlet,
				availability: 'SOLD_OUT',
				status: 'unavailable'
			});
			continue;
		}
		const drinkPrice = l.size === 'JUMBO' ? match.jumboPrice : match.basePrice;
		// Extra berlaku per cabang. ID yang sama di tempat lain bisa berarti topping berbeda.
		const offers =
			l.addOns?.length && match.posProductId && l.outletId === targetOutlet
				? live?.productById?.(match.posProductId)?.addOns
				: undefined;
		const selected =
			offers?.filter((extra) =>
				l.addOns?.some((chosen) => chosen.id === extra.id && chosen.name === extra.name)
			) ?? [];
		if (!drinkPrice || selected.length !== (l.addOns?.length ?? 0)) {
			removed.push({ ...l, outletId: targetOutlet, status: 'unavailable' });
			continue;
		}
		const price = drinkPrice + addOnTotal(selected);
		const current: RevalidatedLine = {
			...l,
			...(selected.length ? { addOns: selected } : {}),
			...match,
			outletId: targetOutlet,
			price,
			status: price === l.price ? 'unchanged' : 'price-changed'
		};
		kept.push(current);
		if (current.status === 'price-changed') {
			current.oldPrice = l.price;
			priceChanged.push(current);
		} else unchanged.push(current);
	}

	return { lines: kept, removed, priceChanged, unchanged };
}

function resolveLine(line: Line, target: OutletId, live?: LiveOutletResolver) {
	if (line.menuItemId.startsWith('pos:')) {
		// ID produk berlaku di satu cabang. Outlet lain bisa memakai ID yang sama untuk produk lain.
		if (line.outletId !== target || !line.posProductId) return;
		const pos = live?.productById?.(line.posProductId);
		if (!pos?.available) return;
		return {
			name: pos.name,
			basePrice: pos.price,
			jumboPrice: pos.jumboPrice,
			posProductId: pos.id,
			availability: 'AVAILABLE' as const
		};
	}
	const item = getMenuItem(line.menuItemId);
	if (!item) return;
	const basePrice = live ? live.priceFor(item) : priceFor(item, target);
	const posProductId = live?.productIdFor?.(item);
	if (line.outletId === target && line.posProductId && line.posProductId !== posProductId) return;
	return {
		name: live?.nameFor?.(item) ?? item.name,
		basePrice,
		jumboPrice: live?.jumboPriceFor ? live.jumboPriceFor(item) : unitPrice(basePrice, 'JUMBO'),
		posProductId,
		availability: live ? live.availabilityFor(item) : availabilityFor(item, target)
	};
}

export const CART_TTL_MS = 2 * 60 * 60 * 1000;

/** Keranjang kedaluwarsa 2 jam setelah perubahan terakhir. Tanpa catatan waktu dianggap lama. */
export function cartExpired(savedAt: string | null, now: number): boolean {
	return !(now - Number(savedAt) < CART_TTL_MS);
}
