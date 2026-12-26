// Warna rasa untuk tampilan menu, keranjang, dan pesanan. Ini aksen produk (Brand Guidelines:
// "Product owns appetite"), bukan palet brand baru. Tiga warna pertama sama dengan BestSellers di
// beranda supaya kartu yang sama terlihat sama di semua halaman.
// Dipakai untuk latar dan tanda cup placeholder saat produk belum punya foto dari POS.

export interface Flavour {
	/** Bidang warna lembut di belakang produk. */
	field: string;
	/** Nada pekat untuk tanda cup dan aksen teks. */
	tone: string;
	/** Cup placeholder di /images/placeholder untuk produk tanpa foto POS. */
	cup: string;
}

const AVOCADO: Flavour = { field: '#cde48d', tone: '#33570c', cup: 'alpukat' };
const MANGO: Flavour = { field: '#ffd56b', tone: '#b83c0a', cup: 'mangga' };
const CHOCO: Flavour = { field: '#efcbb0', tone: '#6b3a1f', cup: 'coklat' };
const DRAGON: Flavour = { field: '#ffc1dd', tone: '#a10d55', cup: 'naga' };
const STRAWBERRY: Flavour = { field: '#ffc4c4', tone: '#b0172b', cup: 'stroberi' };
const WATERMELON: Flavour = { field: '#ffc7cb', tone: '#b82132', cup: 'stroberi' };
const CARROT: Flavour = { field: '#ffd3ad', tone: '#b54608', cup: 'wortel' };
const SOURSOP: Flavour = { field: '#e9efd9', tone: '#3d5a34', cup: 'susu' };
const GRAPE: Flavour = { field: '#dec9f2', tone: '#5c2c82', cup: 'anggur' };
const BEET: Flavour = { field: '#f2bed2', tone: '#881349', cup: 'naga' };
const DURIAN: Flavour = { field: '#f3e4a0', tone: '#6e5a0c', cup: 'krem' };
const APPLE: Flavour = { field: '#d9ee9f', tone: '#3f6a12', cup: 'alpukat' };
const ORANGE: Flavour = { field: '#ffd29a', tone: '#b4480a', cup: 'jeruk' };
const MELON: Flavour = { field: '#cdeec3', tone: '#2c6a3a', cup: 'alpukat' };
const GREEN: Flavour = { field: '#c8e6be', tone: '#245831', cup: 'hijau' };
const BANANA: Flavour = { field: '#fbe58c', tone: '#7a5800', cup: 'krem' };
const LEMON: Flavour = { field: '#f6eda0', tone: '#6c6100', cup: 'lemon' };
const CREAM: Flavour = { field: '#f3e6cf', tone: '#7a4f25', cup: 'susu' };
const MIXED: Flavour = { field: '#ffd6e8', tone: '#b80057', cup: 'campur' };

// Urutan penting: kata pertama yang cocok pada slug/nama menentukan warnanya (alpukat-mix-durian = alpukat).
const BY_WORD: [string, Flavour][] = [
	['milo', CHOCO],
	['cokelat', CHOCO],
	['coklat', CHOCO],
	['choco', CHOCO],
	['chocolate', CHOCO],
	['kurma', CHOCO],
	['kacang', CHOCO],
	['alpukat', AVOCADO],
	['avocado', AVOCADO],
	['mangga', MANGO],
	['mango', MANGO],
	['naga', DRAGON],
	['dragon', DRAGON],
	['stroberi', STRAWBERRY],
	['strawberry', STRAWBERRY],
	['berry', STRAWBERRY],
	['semangka', WATERMELON],
	['tomat', WATERMELON],
	['jambu', WATERMELON],
	['wortel', CARROT],
	['pepaya', CARROT],
	['belimbing', CARROT],
	['bit', BEET],
	['blueberry', GRAPE],
	['anggur', GRAPE],
	['sirsak', SOURSOP],
	['kelapa', SOURSOP],
	['durian', DURIAN],
	['apel', APPLE],
	['kiwi', APPLE],
	['pear', APPLE],
	['pir', APPLE],
	['jeruk', ORANGE],
	['sunkist', ORANGE],
	['nanas', MANGO],
	['nangka', DURIAN],
	['melon', MELON],
	['timun', GREEN],
	['pakcoy', GREEN],
	['nipis', GREEN],
	['matcha', GREEN],
	['pisang', BANANA],
	['lemon', LEMON],
	['madu', LEMON],
	['honey', LEMON],
	['longan', CREAM],
	['leci', CREAM],
	['milky', CREAM]
];

function matchWords(input: string | undefined): Flavour | undefined {
	if (!input) return undefined;
	const clean = input.toLowerCase();
	if (clean === 'hero-signature') return CHOCO;
	const words = clean.split(/[^a-z0-9]+/).filter(Boolean);
	for (const word of words) {
		const hit = BY_WORD.find(([key]) => key === word);
		if (hit) return hit[1];
	}
	return undefined;
}

export function flavourFor(slug: string, name?: string): Flavour {
	return matchWords(slug) ?? matchWords(name) ?? MIXED;
}
