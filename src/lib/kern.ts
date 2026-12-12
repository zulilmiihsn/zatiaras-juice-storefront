// Baseline kerning map Zatiaras Display V1.2-RC4 ExtraBold (metrik identik RC1).
// Ukur fontkit, target alas 0. Titik/koma/tanya/seru tak dikoreksi (desain gantung).
// Zatiaras Display tampil KAPITAL (`.font-display` memakai text-transform: uppercase), jadi huruf
// kecil di teks sumber dirender sebagai kapital: KERN_MAP dan KERN_PAIRS mengikuti kapital.
// Pengecualian: nama produk (kelas normal-case) tampil sesuai penulisannya dan memakai KERN_MAP_CASED.
import { KERN_PAIRS as RAW_PAIRS } from './kern-pairs';

const UPPER_MAP: Record<string, number> = {
	A: 0.009,
	B: 0.009,
	C: 0.004,
	D: 0.009,
	E: 0.013,
	F: 0.009,
	G: 0.004,
	H: 0.009,
	I: 0.009,
	J: 0.009,
	K: 0.009,
	L: 0.009,
	M: 0.009,
	N: 0.009,
	O: 0,
	P: 0.004,
	Q: -0.022,
	R: 0.004,
	S: 0,
	T: 0.004,
	U: 0,
	V: 0.004,
	W: 0.004,
	X: 0.004,
	Y: 0.004,
	Z: 0.004,
	'0': 0,
	'1': 0.004,
	'2': 0.004,
	'3': -0.004,
	'4': 0.004,
	'5': 0,
	'6': -0.004,
	'7': 0.004,
	'8': -0.004,
	'9': -0.004
};

// Huruf kecil asli, untuk nama produk yang boleh tampil campuran (keputusan pemilik 2026-11-28).
const LOWER_MAP: Record<string, number> = {
	a: -0.026,
	b: -0.022,
	c: -0.022,
	d: -0.022,
	e: -0.026,
	f: -0.022,
	g: 0,
	h: -0.017,
	i: -0.022,
	j: -0.022,
	k: -0.017,
	l: -0.017,
	m: -0.022,
	n: -0.022,
	o: 0,
	p: 0,
	q: 0,
	r: 0.004,
	s: -0.004,
	t: 0,
	u: 0,
	v: 0.004,
	w: 0,
	x: 0.004,
	y: 0,
	z: 0.004
};

const up = (ch: string): string => (ch.length === 1 ? ch.toUpperCase() : ch);

/** Untuk teks Zatiaras Display tanpa text-transform (nama produk): huruf kecil memakai ukurannya sendiri. */
export const KERN_MAP_CASED: Record<string, number> = { ...UPPER_MAP, ...LOWER_MAP };

export const KERN_MAP: Record<string, number> = Object.fromEntries(
	[...Object.keys(UPPER_MAP), ...'abcdefghijklmnopqrstuvwxyz'].map((ch) => [ch, UPPER_MAP[up(ch)]])
);

// Kerning optik pasangan huruf (hilang saat tiap huruf jadi inline-block); dibuat oleh scripts/gen-kern-pairs.mjs.
// Pasangan disusun ulang dari pasangan KAPITAL, lalu dipasang juga di kunci huruf kecilnya.
function capitalPairs(raw: Record<string, Record<string, number>>) {
	const out: Record<string, Record<string, number>> = {};
	for (const [left, row] of Object.entries(raw)) {
		if (left !== left.toUpperCase()) continue;
		const capRow: Record<string, number> = {};
		for (const [right, value] of Object.entries(row)) {
			if (right !== right.toUpperCase()) continue;
			capRow[right] = value;
			capRow[right.toLowerCase()] = value;
		}
		out[left] = capRow;
		out[left.toLowerCase()] = capRow;
	}
	return out;
}

export const KERN_PAIRS = capitalPairs(RAW_PAIRS);
