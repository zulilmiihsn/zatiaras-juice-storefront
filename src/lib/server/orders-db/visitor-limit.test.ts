import { describe, expect, it } from 'vitest';
import { d1 } from '../d1-fixture';
import { AWAITING_TTL_MS } from './types';
import { admitVisitor } from './visitor-limit';

describe('batas pesanan per pengunjung', () => {
	const now = Date.parse('2026-11-16T03:00:00Z');
	const many = async (
		db: D1Database,
		ip: string,
		times: number,
		channel: 'WEB' | 'KIOSK' = 'WEB'
	) => {
		let admitted = 0;
		for (let i = 0; i < times; i++)
			if (await admitVisitor(db, 'rahasia-uji', ip, channel, now)) admitted++;
		return admitted;
	};

	it('menahan satu pengunjung tanpa memblokir yang lain, lalu pulih setelah 30 menit', async () => {
		const db = d1();
		expect(await many(db, '203.0.113.7', 35)).toBe(30);
		expect(await many(db, '203.0.113.8', 1)).toBe(1);
		expect(await many(db, '203.0.113.7', 45, 'KIOSK')).toBe(40);
		expect(await admitVisitor(db, 'rahasia-uji', '203.0.113.7', 'WEB', now + AWAITING_TTL_MS)).toBe(
			true
		);
	});

	it('menganggap satu blok IPv6 /64 sebagai satu pengunjung dan tidak menyimpan alamat', async () => {
		const db = d1();
		expect(await many(db, '2001:db8:1:2:aaaa::1', 30)).toBe(30);
		expect(await many(db, '2001:db8:1:2:bbbb:0:0:9', 1)).toBe(0);
		expect(await many(db, '2001:db8:1:3::1', 1)).toBe(1);
		// Penulisan singkat alamat yang sama tidak memberi jatah baru.
		expect(await many(db, '2001:db8:1::1', 30)).toBe(30);
		expect(await many(db, '2001:0db8:1:0:a::1', 1)).toBe(0);
		const { results } = await db.prepare('SELECT visitor FROM order_visitors').all();
		expect(JSON.stringify(results)).not.toContain('2001');
	});
});
