// Warna rasa untuk tampilan menu, keranjang, dan pesanan. Ini aksen produk (Brand Guidelines:
// "Product owns appetite"), bukan palet brand baru. Tiga warna pertama sama dengan BestSellers di
// beranda supaya kartu yang sama terlihat sama di semua halaman.
// Foto hanya untuk menu yang punya foto produk resmi (static/images/assortment); menu lain memakai
// tanda cup resmi dengan nada warna rasanya.

export interface Flavour {
	/** Bidang warna lembut di belakang produk. */
	field: string;
	/** Nada pekat untuk tanda cup dan aksen teks. */
	tone: string;
	/** Nama dasar foto produk resmi, tanpa ukuran: /images/assortment/<image>-480.webp */
	image?: string;
}

const AVOCADO: Flavour = { field: '#cde48d', tone: '#33570c' };
const MANGO: Flavour = { field: '#ffd56b', tone: '#b83c0a' };
const CHOCO: Flavour = { field: '#efcbb0', tone: '#6b3a1f' };
const DRAGON: Flavour = { field: '#ffc1dd', tone: '#a10d55' };
const STRAWBERRY: Flavour = { field: '#ffc4c4', tone: '#b0172b' };
const DURIAN: Flavour = { field: '#f3e4a0', tone: '#6e5a0c' };
const APPLE: Flavour = { field: '#d9ee9f', tone: '#3f6a12' };
const ORANGE: Flavour = { field: '#ffd29a', tone: '#b4480a' };
const MELON: Flavour = { field: '#cdeec3', tone: '#2c6a3a' };
const BANANA: Flavour = { field: '#fbe58c', tone: '#7a5800' };
const LEMON: Flavour = { field: '#f6eda0', tone: '#6c6100' };
const MIXED: Flavour = { field: '#ffd6e8', tone: '#b80057' };

// Menu dengan foto resmi.
const PHOTO: Record<string, Flavour> = {
	'jus-alpukat': { ...AVOCADO, image: 'avocado' },
	'hero-signature': { ...CHOCO, image: 'avocado-chocolate' },
	'jus-mangga': { ...MANGO, image: 'mango' }
};

// Urutan penting: kata pertama yang cocok di slug menentukan warnanya (alpukat-mix-durian = alpukat).
const BY_WORD: [string, Flavour][] = [
	['milo', CHOCO],
	['alpukat', AVOCADO],
	['avocado', AVOCADO],
	['mangga', MANGO],
	['mango', MANGO],
	['naga', DRAGON],
	['dragon', DRAGON],
	['stroberi', STRAWBERRY],
	['durian', DURIAN],
	['apel', APPLE],
	['jeruk', ORANGE],
	['melon', MELON],
	['pisang', BANANA],
	['lemon', LEMON]
];

export function flavourFor(slug: string): Flavour {
	if (PHOTO[slug]) return PHOTO[slug];
	const words = slug.split('-');
	for (const word of words) {
		const hit = BY_WORD.find(([key]) => key === word);
		if (hit) return hit[1];
	}
	return MIXED;
}
