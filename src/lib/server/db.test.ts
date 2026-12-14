// Menguji SQL D1 sungguhan lewat node:sqlite (Node 22.13+/24). Tanpa mock logika, hanya shim antarmuka D1.
import { describe, expect, it, vi } from 'vitest';
import { GET as getMenu } from '../../routes/api/menu/+server';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { POST as webhook } from '../../routes/api/payment/webhook/+server';
import { GET as getPosOrders } from '../../routes/api/pos/orders/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { clearMenuCache } from './pos-menu';
import { gatewayConfig, simulationEnabled } from './qris';
import { createRequire } from 'node:module';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
import { readFileSync } from 'node:fs';
import {
	createOrder,
	getPublicOrder,
	listActive,
	listAwaiting,
	listReconciliation,
	moveState,
	staffCanMove
} from './orders-db';
import { signSession, verifySession, safeEqual } from './staff-session';

// Shim D1 minimal di atas node:sqlite, cukup untuk menguji SQL sungguhan.
function d1() {
	const db = new DatabaseSync(':memory:');
	for (const file of [
		'0001_orders.sql',
		'0002_unique_code.sql',
		'0003_queue_number.sql',
		'0004_pos_product_binding.sql',
		'0005_checkout_idempotency.sql',
		'0006_qris_confirmation.sql'
	]) {
		db.exec(readFileSync(new URL(`../../../migrations/${file}`, import.meta.url), 'utf8'));
	}
	const stmt = (sql: string, args: unknown[] = []) => ({
		bind: (...a: unknown[]) => stmt(sql, a),
		first: async () => (db.prepare(sql).get(...(args as never[])) as never) ?? null,
		all: async () => ({ results: db.prepare(sql).all(...(args as never[])) as never[] }),
		run: async () => ({
			meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) }
		}),
		_run: () => ({ meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } })
	});
	return {
		prepare: (sql: string) => stmt(sql),
		batch: async (list: { _run: () => unknown }[]) => {
			db.exec('BEGIN');
			try {
				const results = list.map((s) => s._run());
				db.exec('COMMIT');
				return results;
			} catch (error) {
				db.exec('ROLLBACK');
				throw error;
			}
		}
	} as unknown as D1Database;
}

const items = [{ menuItemId: 'jus-alpukat', name: 'Jus Alpukat', qty: 1, unitPrice: 22000 }];

it('memisahkan kredensial dan simulasi pembayaran antar lingkungan', () => {
	const production = new URL('https://shop.example.test');
	const staging = new URL('https://zatiarasjuice-staging.zulilmiihsn.workers.dev');
	const env = {
		MIDTRANS_ENVIRONMENT: 'production',
		MIDTRANS_SERVER_KEY: 'production-fixture',
		MIDTRANS_MERCHANT_ID: 'test',
		POS_MENU_URL: 'https://zatiaraspos.pages.dev',
		PAYMENT_PUBLIC_ORIGIN: production.origin
	};
	expect(gatewayConfig(env, staging)).toBeNull();
	expect(
		gatewayConfig(
			{ ...env, MIDTRANS_ENVIRONMENT: 'sandbox', MIDTRANS_SERVER_KEY: 'SB-fixture' },
			production
		)
	).toBeNull();
	expect(gatewayConfig({ ...env, STAGING_QRIS_SIM: '1' }, production)).toBeNull();
	expect(simulationEnabled({ STAGING_QRIS_SIM: '1' }, production.hostname)).toBe(false);
	expect(simulationEnabled({ STAGING_QRIS_SIM: '1' }, staging.hostname)).toBe(true);
});

it('QRIS: checkout ID POS, pembayaran server, notifikasi palsu, dan pengiriman ulang', async () => {
	const db = d1();
	const env = {
		DB: db,
		POS_API_TOKEN: 'fixture-token-for-local-integration',
		POS_MENU_URL: 'https://pos.test',
		MIDTRANS_ENVIRONMENT: 'sandbox',
		MIDTRANS_SERVER_KEY: 'SB-fixture-only',
		MIDTRANS_MERCHANT_ID: 'merchant-test'
	};
	const platform = { env };
	const event = {
		order_id: '',
		transaction_id: 'sandbox-transaction-1',
		status_code: '200',
		merchant_id: env.MIDTRANS_MERCHANT_ID,
		transaction_status: 'settlement',
		gross_amount: '10000.00',
		currency: 'IDR',
		payment_type: 'qris',
		fraud_status: 'accept'
	};
	let statusAmount = '10000.00';
	let charges = 0;
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		if (url === 'https://pos.test/api/public/menu?outlet=juanda')
			return Response.json({
				ok: true,
				outletId: 'juanda',
				items: [{ id: 'juice', name: 'Jus Uji', price: 10000, available: true }]
			});
		expect(new Headers(init?.headers).get('authorization')).toBe(
			'Basic ' + btoa(env.MIDTRANS_SERVER_KEY + ':')
		);
		if (url === 'https://api.sandbox.midtrans.com/v2/charge') {
			charges++;
			const charge = JSON.parse(String(init?.body));
			expect(charge.payment_type).toBe('qris');
			expect(charge.transaction_details.gross_amount).toBe(10000);
			event.order_id = charge.transaction_details.order_id;
			return Response.json({ ...event, transaction_status: 'pending', status_code: '201' });
		}
		expect(url).toBe('https://api.sandbox.midtrans.com/v2/' + event.order_id + '/status');
		return Response.json({ ...event, gross_amount: statusAmount });
	});
	const key = crypto.randomUUID();
	const send = () =>
		postOrder({
			platform,
			request: new Request('http://localhost/api/orders', {
				method: 'POST',
				headers: { 'idempotency-key': key },
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Kasir Uji',
					pickupChoiceId: 'now',
					items: [{ posProductId: 'juice', qty: 1, expectedUnitPrice: 10000 }]
				})
			})
		} as unknown as Parameters<typeof postOrder>[0]);
	const notify = (signature: string) =>
		webhook({
			platform,
			request: new Request('http://localhost/api/payment/webhook', {
				method: 'POST',
				body: JSON.stringify({ ...event, signature_key: signature })
			})
		} as unknown as Parameters<typeof webhook>[0]);
	try {
		const created = await send();
		expect(created.status).toBe(200);
		const order = (await created.json()) as { id: string };
		expect(await (await send()).json()).toEqual(order);
		expect(charges).toBe(1);
		expect(await getPublicOrder(db, order.id)).toMatchObject({
			state: 'PENDING_PAYMENT',
			paymentMode: 'GATEWAY',
			payTotal: 10000,
			qrUrl: 'https://api.sandbox.midtrans.com/v2/qris/sandbox-transaction-1/qr-code'
		});
		expect((await notify('a'.repeat(128))).status).toBe(403);
		const hash = await crypto.subtle.digest(
			'SHA-512',
			new TextEncoder().encode(
				event.order_id + event.status_code + event.gross_amount + env.MIDTRANS_SERVER_KEY
			)
		);
		const signature = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join(
			''
		);
		statusAmount = '9999.00';
		expect((await notify(signature)).status).toBe(403);
		expect(await listAwaiting(db, 'juanda', Date.now())).toHaveLength(0);
		statusAmount = event.gross_amount;
		expect(await (await notify(signature)).json()).toEqual({ result: 'applied' });
		expect(await (await notify(signature)).json()).toEqual({ result: 'duplicate' });
		expect(await listAwaiting(db, 'juanda', Date.now())).toMatchObject([
			{ id: order.id, state: 'PAID', uniqueCode: 0 }
		]);
		expect(
			await db.prepare("SELECT COUNT(*) AS n FROM order_events WHERE to_state='PAID'").first()
		).toMatchObject({ n: 1 });
		event.transaction_status = 'refund';
		expect(await (await notify(signature)).json()).toEqual({ result: 'applied' });
		expect(await listAwaiting(db, 'juanda', Date.now())).toHaveLength(0);
		expect((await getPublicOrder(db, order.id))?.state).toBe('REFUNDED');
		expect(await (await notify(signature)).json()).toEqual({ result: 'duplicate' });
	} finally {
		vi.unstubAllGlobals();
		clearMenuCache();
	}
});
const mk = (db: D1Database, now: number, outletId = 'juanda') =>
	createOrder(db, { outletId, name: 'Iil', pickupNote: 'Secepatnya', total: 22000, items }, now);

describe('orders-db (SQL sungguhan)', () => {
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

it('mengembalikan respons checkout yang hilang sebelum membaca ulang POS dan menolak perubahan payload', async () => {
	const platform = {
		env: {
			DB: d1(),
			POS_API_TOKEN: 'fixture-token-for-local-integration',
			POS_MENU_URL: 'https://pos.test',
			STAGING_QRIS_SIM: '1'
		}
	};
	const key = crypto.randomUUID();
	const posFetch = vi.fn(async () =>
		Response.json({
			ok: true,
			outletId: 'juanda',
			items: [{ id: 'p-avocado', name: 'Jus Alpukat', price: 24500, available: true }]
		})
	);
	vi.stubGlobal('fetch', posFetch);
	const send = (qty: number) =>
		postOrder({
			platform,
			request: new Request('http://localhost/api/orders', {
				method: 'POST',
				headers: { 'idempotency-key': key },
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Pelanggan Uji',
					pickupChoiceId: 'now',
					items: [{ slug: 'jus-alpukat', qty }]
				})
			})
		} as unknown as Parameters<typeof postOrder>[0]);
	try {
		const first = await send(1);
		expect(first.status).toBe(200);
		clearMenuCache();
		posFetch.mockRejectedValue(new Error('POS sedang offline'));
		const retry = await send(1);
		expect(retry.status).toBe(200);
		expect(await retry.json()).toEqual(await first.json());
		expect((await send(2)).status).toBe(409);
		expect(posFetch).toHaveBeenCalledTimes(1);
	} finally {
		vi.unstubAllGlobals();
		clearMenuCache();
	}
});

it('mengalirkan harga menu Juanda ke checkout, antrean POS, dan status pickup', async () => {
	const token = 'fixture-token-for-local-integration';
	const tasks: Promise<unknown>[] = [];
	const notified: string[] = [];
	const platform = {
		ctx: { waitUntil: (task: Promise<unknown>) => tasks.push(task) },
		env: {
			DB: d1(),
			POS_API_TOKEN: token,
			POS_MENU_URL: 'https://pos.test',
			STAGING_QRIS_SIM: '1',
			ORDER_EVENTS: {
				getByName: (id: string) => ({
					fetch: async () => {
						notified.push(id);
						return new Response(null, { status: 204 });
					}
				})
			}
		}
	};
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
			request: new Request('http://localhost/api/orders', {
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
		await Promise.all(tasks);
		expect(posFetch).toHaveBeenCalledWith(
			new URL('https://pos.test/api/public/web-orders/notify?outlet=juanda'),
			expect.objectContaining({ method: 'POST', headers: auth, redirect: 'manual' })
		);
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
		await Promise.all(tasks);
		expect(notified).toEqual([id, id, id]);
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
