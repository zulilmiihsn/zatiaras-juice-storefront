// Kode pesanan yang mudah dibaca: tanpa huruf dan angka yang mirip (I, L, O, 0, 1).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomCode(prefix: 'ZT' | 'GR', existing: string[]): string {
	const taken = new Set(existing);
	let code: string;
	do {
		const random = crypto.getRandomValues(new Uint32Array(6));
		code = `${prefix}-${Array.from(random, (n) => ALPHABET[n % ALPHABET.length]).join('')}`;
	} while (taken.has(code));
	return code;
}

export const makeOrderCode = (existing: string[] = []) => randomCode('ZT', existing);
export const makeGroupCode = (existing: string[] = []) => randomCode('GR', existing);

// Bentuk kode pesanan ZT-XXXXXX; lihat qris.ts dan worker untuk regex yang lebih ketat.
export const isOrderCode = (value: string) => /^ZT-[A-Z2-9]{6}$/.test(value);
