// Bentuk menu hidup dari POS. Murni (tanpa I/O) agar dipakai perhitungan harga dan server sama-sama.
import type { AddOn } from './contracts';

export interface PosMenuItem {
	addOns?: AddOn[];
	id?: string;
	name: string;
	price: number;
	jumboPrice: number | null;
	available: boolean;
}

export interface PosCatalogItem extends PosMenuItem {
	id: string;
	websiteSlug?: string | null;
	category: string | null;
	imageKey?: string;
}

/** ID lokal keranjang untuk produk POS tanpa slug editorial. */
export function posLineId(productId: string): string {
	return `pos:${encodeURIComponent(productId)}`;
}

export const isPosImageKey = (value: unknown): value is string =>
	typeof value === 'string' && /^produk\/[a-z0-9_-]+\/[0-9a-f-]+\.(?:jpg|png|webp)$/i.test(value);

export const posImagePath = (key: string | undefined): string | undefined =>
	key ? `/api/menu/image?key=${encodeURIComponent(key)}` : undefined;

export interface LiveMenu {
	stockMode?: 'ignored' | 'tracked';
	webOrderIntake?: boolean;
	outletId: string;
	fetchedAt: number;
	/** Kunci = nama menu ternormalisasi. null = nama ganda di POS (ambigu, tidak boleh dipilih diam-diam). */
	items: Map<string, PosMenuItem | null>;
	/** Versi POS yang mengirim ID produk mendukung daftar lengkap, termasuk nama ganda. */
	catalog?: PosCatalogItem[];
	byId?: Map<string, PosMenuItem | null>;
	/** Batas unit per produk untuk checkout server. Katalog browser hanya memuat status tersedia. */
	trackedStockById?: ReadonlyMap<string, number>;
}

/** Nama menu dibandingkan tanpa beda huruf besar/kecil dan spasi ganda. */
export function menuKey(name: string): string {
	return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Kategori POS "Camilan" dan "Camilan dan Pencuci Mulut" berisi makanan, bukan minuman. */
export const isFoodCategory = (category: string | null | undefined): boolean =>
	menuKey(category ?? '').startsWith('camilan');

/**
 * Cocokkan item web ke produk POS. ID POS tetap (bila dipetakan) menang atas nama, jadi mengganti
 * nama produk di POS tidak memutus kecocokan. Tanpa pemetaan ID: jatuh ke nama (perilaku lama).
 * ID terpetakan tapi tak ada di menu hidup = tidak cocok (jangan diam-diam pindah ke nama).
 */
export function matchPosItem(
	live: LiveMenu,
	menu: { name: string },
	posProductId?: string
): PosMenuItem | null | undefined {
	return posProductId ? live.byId?.get(posProductId) : live.items.get(menuKey(menu.name));
}
