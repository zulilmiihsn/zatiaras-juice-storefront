// Bentuk menu hidup dari POS. Murni (tanpa I/O) agar dipakai perhitungan harga dan server sama-sama.
export interface PosMenuItem {
	name: string;
	price: number;
	jumboPrice: number | null;
	available: boolean;
}

export interface PosCatalogItem extends PosMenuItem {
	id: string;
	category: string | null;
	imageKey?: string;
}

export const isPosImageKey = (value: unknown): value is string =>
	typeof value === 'string' && /^produk\/[a-z0-9_-]+\/[0-9a-f-]+\.(?:jpg|png|webp)$/i.test(value);

export const posImagePath = (key: string | undefined): string | undefined =>
	key ? `/api/menu/image?key=${encodeURIComponent(key)}` : undefined;

export interface LiveMenu {
	outletId: string;
	fetchedAt: number;
	/** Kunci = nama menu ternormalisasi. null = nama ganda di POS (ambigu, tidak boleh dipilih diam-diam). */
	items: Map<string, PosMenuItem | null>;
	/** Versi POS yang mengirim ID produk mendukung daftar lengkap, termasuk nama ganda. */
	catalog?: PosCatalogItem[];
}

/** Nama menu dibandingkan tanpa beda huruf besar/kecil dan spasi ganda. */
export function menuKey(name: string): string {
	return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
