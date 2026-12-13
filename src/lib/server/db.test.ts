// Menguji SQL D1 sungguhan lewat node:sqlite (Node 22.13+/24). Tanpa mock logika, hanya shim antarmuka D1.
import { describe, expect, it, vi } from 'vitest';
import { GET as getMenu } from '../../routes/api/menu/+server';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { GET as getPosOrders } from '../../routes/api/pos/orders/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { clearMenuCache } from './pos-menu';
import { createRequire } from 'node:module';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
import { readFileSync } from 'node:fs';
import { createOrder, getPublicOrder, listActive, moveState, staffCanMove } from './orders-db';
import { signSession, verifySession, safeEqual } from './staff-session';

// Shim D1 minimal di atas node:sqlite, cukup untuk menguji SQL sungguhan.
function d1() {
	const db = new DatabaseSync(':memory:');
	for (const file of ['0001_orders.sql', '0002_unique_code.sql', '0003_queue_number.sql']) {
		db.exec(readFileSync(new URL(`../../../migrations/${file}`, import.meta.url), 'utf8'));
	}
	const stmt = (sql: string, args: unknown[] = []) => ({
		bind: (...a: unknown[]) => stmt(sql, a),
		first: async () => (db.prepare(sql).get(...(args as never[])) as never) ?? null,
		all: async () => ({ results: db.prepare(sql).all(...(args as never[])) as never[] }),
		run: async () => ({
			meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) }
		}),
		_run: () => db.prepare(sql).run(...(args as never[]))
	});
	return {
		prepare: (sql: string) => stmt(sql),
		batch: async (list: { _run: () => unknown }[]) => list.map((s) => s._run())
	} as unknown as D1Database;
}

const items = [{ menuItemId: 'jus-alpukat', name: 'Jus Alpukat', qty: 1, unitPrice: 22000 }];
const mk = (db: D1Database, now: number, outletId = 'juanda') =>
	createOrder(db, { outletId, name: 'Iil', pickupNote: 'Secepatnya', total: 22000, items }, now);

describe('orders-db (SQL sungguhan)', () => {
	it('alur kasir penuh dan status publik tanpa nama', async () => {
		const db = d1();
		const r = await mk(db, 1000);
		expect(r.ok).toBe(true);
		const id = (r as { id: string }).id;
		expect((await getPublicOrder(db, id, 1500))?.state).toBe('AWAITING_CASHIER');
		expect(await getPublicOrder(db, id, 1500)).not.toHaveProperty('name');
		for (const to of ['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'] as const)
			expect(await moveState(db, id, 'juanda', to, 2000)).toBe('ok');
		expect((await getPublicOrder(db, id, 2500))?.state).toBe('COMPLETED');
	});

	it('menolak loncat status, outlet lain, dan target non-kasir', async () => {
		const db = d1();
		const id = ((await mk(db, 1000)) as { id: string }).id;
		expect(await moveState(db, id, 'juanda', 'READY', 2000)).toBe('illegal');
		expect(await moveState(db, id, 'juanda', 'PAID', 2000)).toBe('illegal');
		expect(await moveState(db, id, 'wahid-hasyim', 'CONFIRMED', 2000)).toBe('not_found');
		expect(staffCanMove('AWAITING_CASHIER', 'PAID')).toBe(false);
	});

	it('daftar kasir: hanya outlet sendiri, pesanan menggantung kedaluwarsa', async () => {
		const db = d1();
		const now = 100 * 86400e3;
		const a = ((await mk(db, now - 61 * 60e3)) as { id: string }).id; // menggantung > 30 menit
		const b = ((await mk(db, now - 60e3)) as { id: string }).id;
		await mk(db, now - 60e3, 'merah-delima');
		const list = await listActive(db, 'juanda', now);
		expect(list.map((o) => o.id)).toEqual([b]);
		expect((await getPublicOrder(db, a, now))?.state).toBe('EXPIRED');
	});

	it('masa simpan 60 hari: pesanan baru menghapus data lama di semua outlet', async () => {
		const db = d1();
		const now = 100 * 86400e3;
		const old = ((await mk(db, now - 61 * 86400e3, 'merah-delima')) as { id: string }).id;
		await moveState(db, old, 'merah-delima', 'CANCELLED', now - 61 * 86400e3);
		const keep = ((await mk(db, now - 59 * 86400e3)) as { id: string }).id;
		expect(await getPublicOrder(db, old, now)).not.toBeNull(); // belum ada pesanan baru, belum dibersihkan
		await mk(db, now); // pesanan baru memicu pembersihan
		expect(await getPublicOrder(db, old, now)).toBeNull();
		expect(await getPublicOrder(db, keep, now)).not.toBeNull();
		const left = await db
			.prepare('SELECT COUNT(*) AS n FROM order_events WHERE order_id = ?')
			.bind(old)
			.first<{ n: number }>();
		expect(left?.n).toBe(0);
	});

	it('nomor antrean POS: tersimpan sekali, hanya untuk outlet pemilik, tampil di status publik', async () => {
		const db = d1();
		const id = ((await mk(db, 1000)) as { id: string }).id;
		expect((await getPublicOrder(db, id, 1500))?.queueNumber).toBeNull();
		expect(await moveState(db, id, 'merah-delima', 'CONFIRMED', 2000, 99)).toBe('not_found');
		expect(await moveState(db, id, 'juanda', 'READY', 2000, 98)).toBe('illegal');
		expect((await getPublicOrder(db, id, 2500))?.queueNumber).toBeNull();
		expect(await moveState(db, id, 'juanda', 'CONFIRMED', 2000, 12)).toBe('ok');
		expect(await moveState(db, id, 'juanda', 'CONFIRMED', 3000, 13)).toBe('illegal');
		expect((await getPublicOrder(db, id, 3500))?.queueNumber).toBe(12);
		expect((await listActive(db, 'juanda', 3500))[0]?.queueNumber).toBe(12);
	});

	it('pembatas laju: 20 pesanan per menit per outlet', async () => {
		const db = d1();
		for (let i = 0; i < 20; i++) expect((await mk(db, 5000)).ok).toBe(true);
		expect(await mk(db, 5000)).toEqual({ ok: false, error: 'rate_limited' });
	});

	it('pesanan kedaluwarsa tidak bisa dikonfirmasi dan tidak diberi nomor antrean', async () => {
		const db = d1();
		const created = 1_000_000;
		const expiredNow = created + 31 * 60 * 1000;
		const id = ((await mk(db, created)) as { id: string }).id;
		expect(await moveState(db, id, 'juanda', 'CONFIRMED', expiredNow, 7)).toBe('illegal');
		const pub = await getPublicOrder(db, id, expiredNow);
		expect(pub?.state).toBe('EXPIRED');
		expect(pub?.queueNumber).toBeNull();
	});
});

it('mengalirkan harga menu Juanda ke checkout, antrean POS, dan status pickup', async () => {
	const token = 'fixture-token-for-local-integration';
	const platform = { env: { DB: d1(), POS_API_TOKEN: token, POS_MENU_URL: 'https://pos.test' } };
	const auth = { authorization: `Bearer ${token}` };
	const posFetch = vi.fn(async () =>
		Response.json({
			ok: true,
			outletId: 'juanda',
			items: [{ name: 'Jus Alpukat', price: 24700, jumboPrice: 31000, available: true }]
		})
	);
	vi.stubGlobal('fetch', posFetch);
	try {
		const url = new URL('https://web.test/api/menu?outlet=juanda');
		const menu = await getMenu({ url, platform } as unknown as Parameters<typeof getMenu>[0]);
		expect(await menu.json()).toMatchObject({
			live: true,
			items: expect.arrayContaining([
				{
					slug: 'jus-alpukat',
					name: 'Jus Alpukat',
					price: 24700,
					jumboPrice: 31000,
					available: true
				}
			])
		});
		expect(posFetch).toHaveBeenCalledWith(
			'https://pos.test/api/public/menu?outlet=juanda',
			expect.objectContaining({ headers: expect.objectContaining(auth) })
		);
		const created = await postOrder({
			request: new Request('https://web.test/api/orders', {
				method: 'POST',
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Pelanggan Uji',
					pickupChoiceId: 'now',
					items: [{ slug: 'jus-alpukat', qty: 2 }]
				})
			}),
			platform
		} as unknown as Parameters<typeof postOrder>[0]);
		expect(created.status).toBe(200);
		const { id, total } = (await created.json()) as { id: string; total: number };
		expect(total).toBe(49400);
		const queueUrl = new URL('https://web.test/api/pos/orders?outlet=juanda');
		const queued = await getPosOrders({
			url: queueUrl,
			request: new Request(queueUrl, { headers: auth }),
			platform
		} as unknown as Parameters<typeof getPosOrders>[0]);
		expect(await queued.json()).toMatchObject({
			outletId: 'juanda',
			orders: [{ id, total, state: 'AWAITING_CASHIER' }]
		});
		for (const to of ['CONFIRMED', 'PREPARING', 'READY']) {
			const updated = await postPosState({
				params: { id },
				request: new Request(`https://web.test/api/pos/orders/${id}/state`, {
					method: 'POST',
					headers: auth,
					body: JSON.stringify({
						outletId: 'juanda',
						to,
						queueNumber: to === 'CONFIRMED' ? 12 : undefined
					})
				}),
				platform
			} as unknown as Parameters<typeof postPosState>[0]);
			expect(updated.status).toBe(200);
		}
		expect(await getPublicOrder(platform.env.DB, id)).toMatchObject({
			state: 'READY',
			queueNumber: 12
		});
	} finally {
		vi.unstubAllGlobals();
		clearMenuCache();
	}
});

describe('staff-session', () => {
	it('token sah, kedaluwarsa, dan dipalsukan', async () => {
		const t = await signSession('rahasia', 'juanda', 1000);
		expect(await verifySession('rahasia', t, 2000)).toBe('juanda');
		expect(await verifySession('rahasia', t, 1000 + 13 * 3600e3)).toBeNull();
		expect(await verifySession('lain', t, 2000)).toBeNull();
		expect(await verifySession('rahasia', t.replace('juanda', 'berau'), 2000)).toBeNull();
		expect(await verifySession('rahasia', undefined, 2000)).toBeNull();
		expect(safeEqual('1234', '1234')).toBe(true);
		expect(safeEqual('1234', '12345')).toBe(false);
	});
});
