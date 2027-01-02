import { hmac } from '../secrets';
import { AWAITING_TTL_MS } from './types';

// Pesanan yang belum dibayar memegang kode unik dan tempat antrean selama AWAITING_TTL_MS.
// Batas kios lebih longgar karena pelanggan di outlet bisa berbagi satu Wi-Fi.
const MAX_OPEN_WINDOW = { WEB: 30, KIOSK: 40, FEEDBACK: 5 } as const;

// Satu pelanggan IPv6 biasanya mendapat blok /64 dan bisa berganti alamat di dalamnya.
function network(ip: string): string {
	if (!ip.includes(':')) return ip;
	const [head, tail] = ip.split('::').map((part) => (part ? part.split(':') : []));
	const zeros = tail ? Math.max(0, 8 - head.length - tail.length) : 0;
	const groups = [...head, ...Array<string>(zeros).fill('0'), ...(tail ?? [])];
	return groups
		.slice(0, 4)
		.map((group) => parseInt(group, 16).toString(16))
		.join(':');
}

/** Catat satu pesanan atau masukan pengunjung. False bila jatah 30 menit terakhir sudah habis. */
export async function admitVisitor(
	db: D1Database,
	secret: string,
	ip: string,
	channel: keyof typeof MAX_OPEN_WINDOW,
	now: number
): Promise<boolean> {
	const visitor = await hmac(secret, `visitor:${channel}:${network(ip)}`);
	const [, inserted] = await db.batch([
		db.prepare('DELETE FROM order_visitors WHERE at <= ?').bind(now - AWAITING_TTL_MS),
		// Hitung dan catat dalam satu perintah supaya kiriman bersamaan tidak lolos batas.
		db
			.prepare(
				`INSERT INTO order_visitors (visitor, at)
				 SELECT ?, ? WHERE (SELECT COUNT(*) FROM order_visitors WHERE visitor = ?) < ?`
			)
			.bind(visitor, now, visitor, MAX_OPEN_WINDOW[channel])
	]);
	return inserted.meta.changes > 0;
}
