import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { d1, items, mk } from './d1-fixture';
import {
	createOrder,
	findCheckout,
	getPublicOrder,
	listAwaiting,
	listReconciliation,
	moveState,
	purgeOld,
	staffCanMove
} from './orders-db';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

describe('orders-db (SQL sungguhan)', () => {
	it.each(['CASHIER', 'KIOSK_QRIS', 'GROUP'] as const)(
		'retry %s mengikuti batas kedaluwarsa tanpa membuat pesanan baru',
		async (mode) => {
			const db = d1();
			const identity = { key: crypto.randomUUID(), fingerprint: 'first' };
			const now = Date.now();
			const group =
				mode === 'GROUP' ? { whatsapp: '628123456789', pickupAt: now + 3600000 } : undefined;
			const made = await createOrder(
				db,
				{
					outletId: 'juanda',
					name: 'Uji',
					pickupNote: 'Ambil',
					total: 22000,
					items,
					identity,
					group,
					paymentMode: mode === 'KIOSK_QRIS' ? mode : 'CASHIER'
				},
				now
			);
			if (!made.ok) throw new Error(made.error);
			const cutoff = group ? group.pickupAt : now + 1800001;
			expect(await findCheckout(db, identity, cutoff - 1)).toMatchObject({ state: made.state });
			vi.setSystemTime(cutoff);
			const retries = await Promise.all([findCheckout(db, identity), findCheckout(db, identity)]);
			for (const result of retries) expect(result).toMatchObject({ id: made.id, state: 'EXPIRED' });
			const expired = await db
				.prepare(
					"SELECT from_state, at FROM order_events WHERE order_id = ? AND to_state = 'EXPIRED'"
				)
				.bind(made.id)
				.all();
			expect(expired.results).toEqual([{ from_state: made.state, at: made.expiresAt }]);
			expect(await db.prepare('SELECT id, state FROM orders').all()).toMatchObject({
				results: [{ id: made.id, state: 'EXPIRED' }]
			});
		}
	);

	it('satu checkout paralel menghasilkan satu order dan satu event', async () => {
		const db = d1();
		const o = {
			outletId: 'juanda',
			name: 'Uji',
			pickupNote: 'Ambil',
			total: 22000,
			items,
			identity: { key: crypto.randomUUID(), fingerprint: 'first' }
		};
		const [first, second] = await Promise.all([createOrder(db, o, 1000), createOrder(db, o, 1500)]);
		expect(first.ok).toBe(true);
		expect(second).toEqual(first);
		expect(await listAwaiting(db, o.outletId, 2000)).toHaveLength(1);
		expect(await db.prepare('SELECT COUNT(*) AS n FROM order_events').first()).toMatchObject({
			n: 1
		});
		expect(
			await createOrder(
				db,
				{
					...o,
					outletId: 'kutilang',
					identity: { ...o.identity, fingerprint: 'changed' }
				},
				3000
			)
		).toEqual({ ok: false, error: 'idempotency_conflict' });
	});

	it('gateway: hanya order PAID masuk antrean dan tak dapat dibatalkan sebagai pembayaran kasir', async () => {
		const db = d1();
		const made = await createOrder(
			db,
			{
				outletId: 'juanda',
				name: 'Uji',
				pickupNote: 'Ambil',
				total: 22000,
				items,
				paymentMode: 'GATEWAY'
			},
			1000
		);
		expect(made).toMatchObject({ ok: true, payTotal: 22000, uniqueCode: 0 });
		if (!made.ok) throw new Error('Expected a gateway order');
		expect(await listAwaiting(db, 'juanda', 1500)).toHaveLength(0);
		expect(await moveState(db, made.id, 'juanda', 'CONFIRMED', 1600)).toBe('illegal');
		await db.prepare("UPDATE orders SET state = 'PAID' WHERE id = ?").bind(made.id).run();
		expect(await listAwaiting(db, 'juanda', 1700)).toMatchObject([{ id: made.id, state: 'PAID' }]);
		expect(await moveState(db, made.id, 'juanda', 'CANCELLED', 1750)).toBe('illegal');
		const results = await Promise.all([
			moveState(db, made.id, 'juanda', 'CONFIRMED', 1800, 3),
			moveState(db, made.id, 'juanda', 'CONFIRMED', 1800, 9)
		]);
		expect(results.sort()).toEqual(['illegal', 'ok']);
		expect(
			await db
				.prepare("SELECT COUNT(*) AS n FROM order_events WHERE to_state = 'CONFIRMED'")
				.first()
		).toMatchObject({ n: 1 });
		expect(await listReconciliation(db, 'juanda', 1900)).toMatchObject([
			{ id: made.id, state: 'CONFIRMED' }
		]);
		expect(await listReconciliation(db, 'kutilang', 1900)).toHaveLength(0);
	});

	it('rekonsiliasi merotasi kelompok pesanan melebihi 100', async () => {
		const db = d1();
		await db
			.prepare(
				`WITH RECURSIVE ids(v) AS (VALUES(1) UNION ALL SELECT v+1 FROM ids WHERE v<101)
			INSERT INTO orders(id,outlet_id,state,customer_name,total,items_json,created_at,updated_at)
			SELECT 'test-'||v,'juanda','PREPARING','Uji',1,'[]',v,v FROM ids`
			)
			.run();
		expect(await listReconciliation(db, 'juanda', 0)).toHaveLength(100);
		expect(await listReconciliation(db, 'juanda', 30000)).toMatchObject([{ id: 'test-101' }]);
	});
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
		const list = await listAwaiting(db, 'juanda', now);
		expect(list.map((o) => o.id)).toEqual([b]);
		expect((await getPublicOrder(db, a, now))?.state).toBe('EXPIRED');
	});

	it('masa simpan 60 hari: pembersihan harian menghapus data lama di semua outlet', async () => {
		const db = d1();
		const now = 100 * 86400e3;
		const old = ((await mk(db, now - 61 * 86400e3, 'merah-delima')) as { id: string }).id;
		await moveState(db, old, 'merah-delima', 'CANCELLED', now - 61 * 86400e3);
		const keep = ((await mk(db, now - 59 * 86400e3)) as { id: string }).id;
		await mk(db, now); // checkout tidak ikut membersihkan
		expect(await getPublicOrder(db, old, now)).not.toBeNull();
		await purgeOld(db, now);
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

	it('kode unik dibatasi per nominal bayar (total + kode) di satu outlet', async () => {
		const db = d1();
		const now = Date.now();
		await db
			.prepare(
				`WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<49)
				 INSERT INTO orders (id,outlet_id,state,customer_name,total,unique_code,items_json,created_at,updated_at)
				 SELECT 'p12-'||n,'juanda','AWAITING_CASHIER','uji',12000,n,'[]',?,? FROM seq`
			)
			.bind(now - 120_000, now - 120_000)
			.run();
		const base = { outletId: 'juanda', name: 'Uji', pickupNote: 'Ambil', items };
		const fiftieth = await createOrder(db, { ...base, total: 12_000 }, now);
		expect(fiftieth).toMatchObject({ ok: true, uniqueCode: 50, payTotal: 12_050 });
		expect(await createOrder(db, { ...base, total: 12_000 }, now)).toEqual({
			ok: false,
			error: 'busy'
		});
		const diffPrice = await createOrder(db, { ...base, total: 13_000 }, now);
		expect(diffPrice).toMatchObject({ ok: true, total: 13_000 });
		if (diffPrice.ok) {
			expect(diffPrice.uniqueCode).toBeGreaterThanOrEqual(1);
			expect(diffPrice.uniqueCode).toBeLessThanOrEqual(50);
			expect(diffPrice.payTotal).toBe(13_000 + diffPrice.uniqueCode);
		}
		await expect(
			db
				.prepare(
					`INSERT INTO orders (id,outlet_id,state,customer_name,total,unique_code,items_json,created_at,updated_at)
					 VALUES ('dup-pay','juanda','AWAITING_CASHIER','uji',12010,40,'[]',?,?)`
				)
				.bind(now - 120_000, now - 120_000)
				.run()
		).rejects.toThrow(/uq_orders_open_code/);
		await db.prepare("DELETE FROM orders WHERE id LIKE 'p12-%'").run();
		await db
			.prepare(
				`WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<50)
				 INSERT INTO orders (id,outlet_id,state,customer_name,total,unique_code,items_json,created_at,updated_at)
				 SELECT 'p12010-'||n,'juanda','AWAITING_CASHIER','uji',12010,n,'[]',?,? FROM seq WHERE n<>40`
			)
			.bind(now - 120_000, now - 120_000)
			.run();
		expect(await createOrder(db, { ...base, total: 12_010 }, now)).toEqual({
			ok: false,
			error: 'busy'
		});
		const otherOutlet = await createOrder(
			db,
			{ ...base, outletId: 'kutilang', total: 12_000 },
			now
		);
		expect(otherOutlet).toMatchObject({ ok: true, total: 12_000 });
	});
});
