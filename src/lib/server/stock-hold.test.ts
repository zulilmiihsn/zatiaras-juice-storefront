import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../routes/api/orders/+server';
import { d1 } from './d1-fixture';
import * as qrisAssets from '$lib/core/static-qris';
import { AWAITING_TTL_MS } from './orders-db';
import { clearMenuCache } from './pos-menu';
import { issueKioskSession } from './kiosk-session';

type Line = { productId: string; qty: number };
type Hold = { orderId: string; token: string; expiresAt: number };

describe('pesanan web terbuka memegang stok', () => {
	let db: ReturnType<typeof d1>;
	let stock: number;
	let stockMode: string;
	let checks: { items: Line[]; held: Line[][]; heldIds: string[]; reservation: Hold }[];
	let releases: Omit<Hold, 'expiresAt'>[];
	let reply: 'match' | 'missing' | 'different' | 'lost';
	let gate: (() => Promise<void>) | undefined;

	const order = async (qty = 1, key: string = crypto.randomUUID()) => {
		const response = await POST({
			platform: {
				env: {
					DB: db,
					POS_API_TOKEN: 'fixture-token-for-local-stock-hold-tests',
					POS_MENU_URL: 'https://pos.test'
				}
			},
			request: new Request('https://zatiarasjuice.id/api/orders', {
				method: 'POST',
				headers: { 'idempotency-key': key },
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Pesanan uji',
					pickupChoiceId: 'now',
					items: [{ posProductId: 'juice', qty, expectedUnitPrice: 10000 }]
				})
			})
		} as unknown as Parameters<typeof POST>[0]);
		return {
			status: response.status,
			body: (await response.json()) as { error?: string; id: string; expiresAt: number }
		};
	};

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-29T03:00:00Z') });
		clearMenuCache();
		db = d1();
		stock = 1;
		stockMode = 'tracked';
		checks = [];
		releases = [];
		reply = 'match';
		gate = undefined;
		vi.spyOn(qrisAssets, 'staticQrisImage').mockReturnValue('/qris/juanda.png');
		vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
			if (new URL(url).pathname !== '/api/public/web-orders/stock')
				return Response.json({
					ok: true,
					stockMode,
					outletId: 'juanda',
					webOrderIntake: true,
					items: [{ id: 'juice', name: 'Jus Uji', price: 10000, available: true }]
				});
			const sent = JSON.parse(String(init?.body));
			if (sent.release) {
				releases.push(sent.release);
				return Response.json({ ok: true, outletId: 'juanda', available: true });
			}
			checks.push(sent);
			await gate?.();
			if (reply === 'lost') throw new DOMException('timeout', 'TimeoutError');
			const wanted = [...sent.held.flat(), ...sent.items].reduce((sum, line) => sum + line.qty, 0);
			const reservedOrderId =
				reply === 'match'
					? sent.reservation.orderId
					: reply === 'missing'
						? undefined
						: 'ZT-ABCD23';
			return Response.json({
				ok: true,
				outletId: 'juanda',
				available: wanted <= stock,
				reservedOrderId
			});
		});
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		clearMenuCache();
	});

	function waitForBothChecks() {
		// Kedua pemeriksaan pertama selesai sebelum salah satu pesanan tersimpan.
		let release = () => {};
		const both = new Promise<void>((resolve) => (release = resolve));
		gate = async () => {
			if (checks.length >= 2) release();
			await both;
		};
	}

	it('hanya satu dari dua pembeli bersamaan yang mendapat porsi terakhir', async () => {
		waitForBothChecks();
		const results = await Promise.all([order(), order()]);
		expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
		expect(results.find((r) => r.status === 409)?.body.error).toBe('item_sold_out');
		expect(checks.slice(0, 2).every((check) => check.held.length === 0)).toBe(true);
		expect(checks[2].held).toHaveLength(1);
		const winner = results.find((result) => result.status === 200)!.body;
		expect(checks[2].heldIds).toEqual([winner.id]);
		expect(releases).toHaveLength(1);
		expect(releases[0].orderId).not.toBe(winner.id);
		const saved = await db.prepare('SELECT COUNT(*) AS n FROM orders').first<{ n: number }>();
		expect(saved?.n).toBe(1);
	});

	it('menahan stok kios sebelum order D1 muncul, tanpa data pribadi', async () => {
		const origin = 'http://127.0.0.1:5173';
		const secret = 'kiosk-session-fixture-only-for-local-tests';
		const session = await issueKioskSession(secret, 'juanda', false, Date.now());
		gate = async () => {
			expect(await db.prepare('SELECT id FROM orders').first()).toBeNull();
		};
		const response = await POST({
			platform: {
				env: {
					DB: db,
					KIOSK_SESSION_SECRET: secret,
					POS_API_TOKEN: 'fixture-token-for-local-stock-hold-tests',
					POS_MENU_URL: 'https://pos.test'
				}
			},
			cookies: { get: () => session.token },
			request: new Request(origin + '/api/orders', {
				method: 'POST',
				headers: { origin, 'x-kiosk-session': session.id },
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Pelanggan uji',
					items: [{ posProductId: 'juice', qty: 1, expectedUnitPrice: 10000, note: 'Pisah' }]
				})
			})
		} as unknown as Parameters<typeof POST>[0]);
		const result = (await response.json()) as { id: string; expiresAt: number };
		expect(result).toMatchObject({ paymentMode: 'KIOSK_QRIS', state: 'AWAITING_CASHIER' });
		expect(checks[0].reservation).toMatchObject({
			orderId: result.id,
			expiresAt: result.expiresAt
		});
		expect(result.expiresAt).toBe(Date.now() + AWAITING_TTL_MS);
		expect(JSON.stringify(checks)).not.toMatch(/Pelanggan|Pisah/);
		expect(JSON.stringify(result)).not.toContain(checks[0].reservation.token);
	});

	it.each(['missing', 'different', 'lost'] as const)(
		'menutup pembayaran dan melepas tahanan bila konfirmasi POS %s',
		async (mode) => {
			reply = mode;
			expect(await order()).toMatchObject({ status: 503, body: { error: 'ordering_closed' } });
			expect(await db.prepare('SELECT id FROM orders').first()).toBeNull();
			const { orderId, token } = checks[0].reservation;
			expect(releases).toEqual([{ orderId, token }]);
		}
	);

	it('retry bersamaan hanya melepas token percobaan yang kalah', async () => {
		waitForBothChecks();
		stock = 5;
		const key = crypto.randomUUID();
		const [a, b] = await Promise.all([order(1, key), order(1, key)]);
		expect(a.status).toBe(200);
		expect(b).toEqual(a);
		expect(checks).toHaveLength(2);
		const winner = checks.find((c) => c.reservation.orderId === a.body.id)!.reservation;
		const loser = checks.find((c) => c.reservation.orderId !== a.body.id)!.reservation;
		expect(winner.token).not.toBe(loser.token);
		expect(releases).toEqual([{ orderId: loser.orderId, token: loser.token }]);
		expect(await order(1, key)).toEqual(a);
		expect(checks).toHaveLength(2);
	});

	it('tidak melepas stok bila hasil commit D1 tidak diketahui', async () => {
		const batch = db.batch.bind(db);
		let lost = false;
		vi.spyOn(db, 'batch').mockImplementation(async (statements) => {
			const response = await batch(statements);
			// Putuskan balasan tepat setelah pesanan tersimpan, bukan saat memproses kedaluwarsa.
			if (!lost && (await db.prepare('SELECT id FROM orders').first())) {
				lost = true;
				throw new Error('D1 response lost');
			}
			return response;
		});
		const result = await order();
		expect(lost).toBe(true);
		expect(result.body.id).toBe(checks[0].reservation.orderId);
		expect(releases).toHaveLength(0);
	});

	it('melepas stok pesanan yang tidak dibayar setelah 30 menit', async () => {
		expect((await order()).status).toBe(200);
		expect((await order()).body.error).toBe('item_sold_out');
		vi.setSystemTime(Date.now() + AWAITING_TTL_MS + 1);
		expect((await order()).status).toBe(200);
	});

	it('tetap menerima pesanan bersamaan saat stok cukup', async () => {
		waitForBothChecks();
		stock = 5;
		const results = await Promise.all([order(), order(2)]);
		expect(results.map((r) => r.status)).toEqual([200, 200]);
	});

	it('tidak memegang atau memeriksa stok saat Monitoring Stok mati', async () => {
		stockMode = 'ignored';
		expect((await order()).status).toBe(200);
		expect((await order()).status).toBe(200);
		expect(checks).toHaveLength(0);
	});
});
