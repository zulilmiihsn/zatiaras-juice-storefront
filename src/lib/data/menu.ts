// Nama hero resmi dari Brand Identity Guidelines. Harga ikut data operasional final.
// ADR 2026-09-25: harga/availability resolve lewat outlet (OutletMenuOffering).
import type { Availability, OutletId } from '$lib/core/contracts';
import { MENU } from './menu-items';

export type OutletAvailabilityMap = Record<OutletId, Availability>;

// Kategori jualan (urutan = prioritas bisnis). Dipakai section beranda "Jus Apa Aja Ada"
// dan filter /menu?kategori=. Hanya fakta dari pemilik; tanpa klaim kesehatan.
export const CATEGORIES = [
	{
		slug: 'buah-sayur',
		name: 'Jus Buah & Sayur',
		blurb: 'Buah dan sayur segar, diblender saat dipesan.'
	},
	{
		slug: 'mix-jus',
		name: 'Mix Jus',
		blurb: 'Beberapa buah dalam satu cup. Cocok buat yang susah pilih satu.'
	},
	{ slug: 'kocok', name: 'Kocok', blurb: 'Alpukat kental dikocok, manisnya pas.' },
	{
		slug: 'baby',
		name: 'Baby',
		blurb: 'Smoothies buah dengan whipped cream dan topping potongan buah.'
	},
	{ slug: 'non-jus', name: 'Non Jus', blurb: 'Pilihan minuman selain jus.' }
] as const;
export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export interface PublicMenuItem {
	slug: string;
	name: string;
	category: CategorySlug;
	description: string;
	price: number; // harga referensi; konteks outlet yang menentukan harga final
	hero?: boolean;
	availability: OutletAvailabilityMap;
	/** ID produk POS tetap per outlet. Bila ada, dipakai menggantikan pencocokan nama. */
	posProductIds?: Partial<Record<OutletId, string>>;
}

// Harga reguler dari daftar menu resmi 2026-06-18 (seed POS), sama di semua outlet.
// Pesan online tetap tertutup selama AVAILABILITY_VERIFIED false.
export const MENU_VERIFIED = true;
// Outlet states below include legacy/demo values, not a published live feed.
export const AVAILABILITY_VERIFIED = false;

export { MENU };

export function getMenuItem(slug: string): PublicMenuItem | undefined {
	return MENU.find((m) => m.slug === slug);
}

export function priceFor(item: PublicMenuItem, outletId: OutletId): number {
	// V1: harga global terverifikasi sama; hook ini tempat override per-outlet kelak.
	// Jangan fabricate perbedaan harga tanpa data operasional.
	void outletId;
	return item.price;
}

export function availabilityFor(item: PublicMenuItem, outletId: OutletId): Availability {
	return item.availability[outletId] ?? 'AVAILABLE';
}

export function isOrderable(item: PublicMenuItem, outletId: OutletId): boolean {
	return availabilityFor(item, outletId) !== 'SOLD_OUT';
}
