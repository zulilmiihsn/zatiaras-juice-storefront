// Opsi pesanan per cup: ukuran, manis, es. Fakta dari pemilik (Brand Guidelines V1.2):
// Reguler 16 oz (500 ml), Jumbo 22 oz dengan selisih harga seragam. Manis dan es
// adalah pilihan pelanggan, bukan klaim produk.
import type { CategorySlug } from '$lib/data/menu';
import type { AddOn } from './contracts';

export const SIZES = ['REG', 'JUMBO'] as const;
export type Size = (typeof SIZES)[number];

export const SWEETNESS = ['NORMAL', 'LESS', 'NONE'] as const;
export type Sweetness = (typeof SWEETNESS)[number];

export const ICE = ['NORMAL', 'LESS', 'NONE'] as const;
export type Ice = (typeof ICE)[number];

// Selisih Jumbo 22 oz terhadap Reguler 16 oz. Seragam di semua menu yang punya Jumbo.
export const JUMBO_UPCHARGE = 8000;

// Semua kategori punya pilihan Jumbo 22 oz (konfirmasi owner 2026-12-07).
export const JUMBO_CATEGORIES: readonly CategorySlug[] = [
	'buah-sayur',
	'mix-jus',
	'kocok',
	'baby',
	'non-jus'
];

export const SIZE_LABEL: Record<Size, string> = { REG: 'Reguler 16 oz', JUMBO: 'Jumbo 22 oz' };
export const SWEET_LABEL: Record<Sweetness, string> = {
	NORMAL: 'Normal',
	LESS: 'Kurang manis',
	NONE: 'Tanpa gula'
};
export const ICE_LABEL: Record<Ice, string> = {
	NORMAL: 'Normal',
	LESS: 'Sedikit es',
	NONE: 'Tanpa es'
};

// Batas server untuk satu pesanan biasa. Keranjang memakai angka yang sama.
export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QTY = 20;
export const CART_LIMIT_MESSAGE = `Maksimal ${MAX_ORDER_LINES} pilihan dan ${MAX_LINE_QTY} item per pilihan.`;
export const MAX_ADD_ONS = 10;
export const MAX_ITEM_NOTE = 120;
export type DrinkExtras = {
	addOns?: AddOn[];
	note?: string;
};

export function selectedExtras(addOns: AddOn[], note: string): DrinkExtras {
	return { ...(addOns.length ? { addOns } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
}

export function addOnTotal(addOns: readonly AddOn[] = []): number {
	return addOns.reduce((total, option) => total + option.price, 0);
}

export interface ItemOptions {
	size: Size;
	sweet: Sweetness;
	ice: Ice;
}

export const DEFAULT_OPTIONS: ItemOptions = { size: 'REG', sweet: 'NORMAL', ice: 'NORMAL' };

export function jumboEligible(category: CategorySlug | undefined): boolean {
	return !!category && JUMBO_CATEGORIES.includes(category);
}

export function unitPrice(basePrice: number, size: Size): number {
	return size === 'JUMBO' ? basePrice + JUMBO_UPCHARGE : basePrice;
}

export function optionSummary(o: Partial<ItemOptions> | undefined): string {
	if (!o) return '';
	const parts: string[] = [];
	if (o.size && SIZE_LABEL[o.size]) parts.push(SIZE_LABEL[o.size]);
	if (o.sweet && SWEET_LABEL[o.sweet]) parts.push(`Manis: ${SWEET_LABEL[o.sweet]}`);
	if (o.ice && ICE_LABEL[o.ice]) parts.push(`Es: ${ICE_LABEL[o.ice]}`);
	return parts.join(' · ');
}

/** Ringkasan singkat di struk checkout dan halaman status pesanan. */
export function receiptOptions(item: Partial<ItemOptions>): string {
	return [
		item.size && SIZE_LABEL[item.size],
		item.sweet &&
			SWEET_LABEL[item.sweet] &&
			(item.sweet === 'NORMAL' ? 'Manis normal' : SWEET_LABEL[item.sweet]),
		item.ice && ICE_LABEL[item.ice] && (item.ice === 'NORMAL' ? 'Es normal' : ICE_LABEL[item.ice])
	]
		.filter(Boolean)
		.join(' · ');
}

export function isValidAddOn(value: unknown): value is AddOn {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const extra = value as Partial<AddOn>;
	return (
		typeof extra.id === 'string' &&
		typeof extra.name === 'string' &&
		typeof extra.price === 'number' &&
		Number.isFinite(extra.price) &&
		extra.price >= 0
	);
}
