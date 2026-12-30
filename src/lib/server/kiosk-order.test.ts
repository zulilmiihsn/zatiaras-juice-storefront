import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { load as loadKiosk } from '../../routes/kiosk/[outlet]/+page.server';
import { d1 } from './d1-fixture';
import { issueKioskSession, KIOSK_LINK_TTL_MS, kioskSecret } from './kiosk-session';
import { getPublicOrder, listAwaiting, moveState } from './orders-db';
import { clearMenuCache } from './pos-menu';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

describe('Pesan di outlet', () => {
	const origin = 'http://127.0.0.1:5173';
	const secret = 'kiosk-session-fixture-only-for-local-tests';
	const body = {
		outletId: 'juanda',
		name: 'Pelanggan uji',
		items: [
			{ posProductId: 'juice', qty: 2, expectedUnitPrice: 11000, addOnIds: ['milk'], note: 'Pisah' }
		]
	};
	function setup(simulation = true, intake = true) {
		const db = d1();
		const env = {
			DB: db,
			POS_MENU_URL: 'https://pos.test',
			POS_API_TOKEN: 'fixture-token-for-local-integration',
			...(simulation ? { STAGING_QRIS_SIM: '1' } : {}),
			KIOSK_SESSION_SECRET: secret
		};
		vi.stubGlobal('fetch', async (url: string | URL) =>
			Response.json({
				ok: true,
				stockMode: 'ignored',
				webOrderIntake: intake,
				outletId: new URL(url).searchParams.get('outlet'),
				items: [
					{
						id: 'juice',
						name: 'Jus Uji',
						price: 10000,
						available: true,
						addOns: [{ id: 'milk', name: 'Susu', price: 1000 }]
					}
				]
			})
		);
		const submit = (
			session: { id: string; token: string; menuProof?: string },
			input: unknown = body,
			source = origin
		) =>
			postOrder({
				platform: { env },
				cookies: { get: () => session.token },
				request: new Request(origin + '/api/orders', {
					method: 'POST',
					headers: {
						origin: source,
						'x-kiosk-session': session.id,
						...(session.menuProof ? { 'x-kiosk-menu': session.menuProof } : {})
					},
					body: JSON.stringify(input)
				})
			} as unknown as Parameters<typeof postOrder>[0]);
		const open = (session: { id: string; token: string }, tablet = false) =>
			loadKiosk({
				platform: { env },
				params: { outlet: 'juanda' },
				cookies: { get: () => session.token },
				setHeaders: () => undefined,
				url: new URL(origin + '/kiosk/juanda?s=' + session.id + (tablet ? '&tablet=1' : ''))
			} as unknown as Parameters<typeof loadKiosk>[0]);
		return { db, submit, env, open };
	}
	afterEach(() => {
		vi.unstubAllGlobals();
		clearMenuCache();
	});

	it.each(['juanda', 'merah-delima', 'kutilang'] as const)(
		'satu sesi, satu pesanan dan nominal pas di %s',
		async (outletId) => {
			const { db, submit } = setup(false);
			const session = await issueKioskSession(secret, outletId, false, Date.now());
			const submitHere = () => submit(session, { ...body, outletId });
			const [a, b] = await Promise.all([submitHere(), submitHere()]);
			const order = (await a.json()) as { id: string };
			expect(order).toMatchObject({
				state: 'AWAITING_CASHIER',
				paymentMode: 'KIOSK_QRIS',
				total: 22000,
				uniqueCode: 0,
				payTotal: 22000,
				pickupNote: 'Di outlet'
			});
			expect(await b.json()).toEqual(order);
			expect((await submit(session, { ...body, outletId, name: 'Berbeda' })).status).toBe(409);
			expect(await listAwaiting(db, outletId, Date.now())).toMatchObject([
				{
					id: order.id,
					channel: 'KIOSK',
					name: body.name,
					uniqueCode: 0,
					payTotal: 22000,
					items: [{ posProductId: 'juice', qty: 2, note: 'Pisah' }]
				}
			]);
			expect(
				await listAwaiting(db, outletId === 'juanda' ? 'kutilang' : 'juanda', Date.now())
			).toEqual([]);
			expect(await db.prepare('SELECT count(*) AS n FROM order_events').first()).toMatchObject({
				n: 1
			});
			vi.setSystemTime(session.expiresAt + 1);
			expect(await (await submitHere()).json()).toEqual(order);
			expect(await moveState(db, order.id, outletId, 'CONFIRMED', Date.now(), 45)).toBe('ok');
			expect(await getPublicOrder(db, order.id)).toMatchObject({
				queueNumber: 45,
				state: 'CONFIRMED',
				uniqueCode: 0
			});
			expect(await getPublicOrder(db, order.id)).not.toHaveProperty('name');
		}
	);

	it('keeps regular web checkout closed for outlets without static QRIS while production kiosk QRIS is enabled', async () => {
		const { db, env } = setup(false);
		const result = await postOrder({
			platform: { env },
			cookies: { get: () => undefined },
			request: new Request(origin + '/api/orders', {
				method: 'POST',
				headers: { origin },
				body: JSON.stringify({ ...body, outletId: 'merah-delima' })
			})
		} as unknown as Parameters<typeof postOrder>[0]);

		expect(result.status).toBe(503);
		expect(await result.json()).toEqual({ error: 'payment_unavailable' });
		expect(await db.prepare('SELECT count(*) AS n FROM orders').first()).toMatchObject({ n: 0 });
	});

	it('menolak sesi palsu, beda outlet, lintas origin, campuran jadwal dan sesi lewat lima menit', async () => {
		const { db, submit, env } = setup();
		const session = await issueKioskSession(secret, 'juanda', true, Date.now());
		expect(session.expiresAt - Date.now()).toBe(300000);
		expect(
			kioskSecret({ ...env, KIOSK_SESSION_SECRET: undefined }, new URL('https://shop.example.test'))
		).toBeNull();
		expect((await submit({ ...session, token: session.token + 'a' })).status).toBe(403);
		expect((await submit({ ...session, id: crypto.randomUUID() })).status).toBe(403);
		expect((await submit(session, body, 'https://example.test')).status).toBe(403);
		expect((await submit(session, { ...body, outletId: 'kutilang' })).status).toBe(403);
		expect((await submit(session, { ...body, pickupChoiceId: 'now' })).status).toBe(400);
		expect((await submit(session, { ...body, group: {} })).status).toBe(400);
		expect(
			(await submit(session, { ...body, items: [{ ...body.items[0], expectedUnitPrice: 1 }] }))
				.status
		).toBe(409);
		vi.setSystemTime(Date.now() + KIOSK_LINK_TTL_MS);
		expect((await submit(session)).status).toBe(410);
		expect(await listAwaiting(db, 'juanda', Date.now())).toEqual([]);
	});

	it.each([false, true])(
		'tautan berakhir setelah lima menit, menu yang dibuka bisa lanjut (tablet %s)',
		async (tablet) => {
			const { submit, open, db } = setup();
			const start = Date.now();
			const session = await issueKioskSession(secret, 'juanda', tablet, start);
			const menu = await open(session, tablet);
			if (menu?.view !== 'menu') throw new Error('Menu belum terbuka');
			const other = await issueKioskSession(secret, 'juanda', tablet, start);
			vi.setSystemTime(start + KIOSK_LINK_TTL_MS - 1);
			expect(await open(session, tablet)).toMatchObject({ view: 'menu' });
			vi.setSystemTime(start + KIOSK_LINK_TTL_MS);
			expect(await open(session, tablet)).toMatchObject({ view: 'expired' });
			expect((await submit(session)).status).toBe(410);
			expect((await submit({ ...session, menuProof: 'palsu' })).status).toBe(410);
			expect((await submit({ ...other, menuProof: menu.menuProof })).status).toBe(410);
			vi.setSystemTime(start + 45 * 60_000);
			const active = { ...session, menuProof: menu.menuProof };
			const result = await submit(active);
			expect(result.status).toBe(200);
			expect(await result.json()).toMatchObject({
				paymentMode: 'KIOSK_QRIS',
				uniqueCode: 0,
				payTotal: 22000
			});
			expect((await submit(active, { ...body, name: 'Orang lain' })).status).toBe(409);
			expect(await listAwaiting(db, 'juanda', Date.now())).toHaveLength(1);
		}
	);

	it('bukti dari menu yang belum dikirim berakhir saat outlet tutup, termasuk saat buka esok hari', async () => {
		const { submit, open, db } = setup();
		const session = await issueKioskSession(secret, 'juanda', false, Date.now());
		const menu = await open(session);
		if (menu?.view !== 'menu') throw new Error('Menu belum terbuka');
		const active = { ...session, menuProof: menu.menuProof };
		for (const time of ['2026-11-16T23:00:00+08:00', '2026-11-17T09:00:00+08:00']) {
			vi.setSystemTime(new Date(time));
			expect((await submit(active)).status).toBe(410);
			expect(await open(session)).toMatchObject({ view: 'expired' });
		}
		expect(await listAwaiting(db, 'juanda', Date.now())).toEqual([]);
	});

	it('tetap melayani di outlet menjelang tutup, lalu menolak pesanan setelah tutup', async () => {
		const { submit } = setup();
		vi.setSystemTime(new Date('2026-11-16T22:59:00+08:00'));
		const session = await issueKioskSession(secret, 'juanda', true, Date.now());
		expect((await submit(session)).status).toBe(200);
		vi.setSystemTime(new Date('2026-11-16T23:00:00+08:00'));
		expect(
			await (await submit(await issueKioskSession(secret, 'juanda', true, Date.now()))).json()
		).toEqual({ error: 'pickup_closed' });
	});

	it('memberi tahu kasir saat konfirmasi terlambat untuk pesanan di outlet', async () => {
		const { env, submit } = setup();
		const session = await issueKioskSession(secret, 'juanda', false, Date.now());
		const order = (await (await submit(session)).json()) as { id: string; expiresAt: number };
		vi.setSystemTime(order.expiresAt + 1);
		const result = await postPosState({
			platform: { env },
			params: { id: order.id },
			request: new Request(origin + '/api/pos/orders/' + order.id + '/state', {
				method: 'POST',
				headers: { authorization: 'Bearer ' + env.POS_API_TOKEN },
				body: JSON.stringify({ outletId: 'juanda', to: 'CONFIRMED', queueNumber: 42 })
			})
		} as unknown as Parameters<typeof postPosState>[0]);
		expect(result.status).toBe(410);
		expect(await getPublicOrder(env.DB, order.id)).toMatchObject({
			state: 'EXPIRED',
			queueNumber: null
		});
	});

	it('menutup kiosk jika POS hanya tersambung untuk katalog', async () => {
		const { db, submit, open } = setup(false, false);
		const session = await issueKioskSession(secret, 'juanda', false, Date.now());
		expect(await open(session)).toMatchObject({ view: 'unavailable' });
		expect((await submit(session)).status).toBe(503);
		expect(await db.prepare('SELECT COUNT(*) AS n FROM orders').first()).toMatchObject({ n: 0 });
	});

	it('tablet mengutamakan nomor antrean yang diterbitkan POS', async () => {
		const { db, open, submit } = setup();
		const session = await issueKioskSession(secret, 'juanda', true, Date.now());
		const order = (await (await submit(session)).json()) as { id: string };
		expect(await open(session, true)).toMatchObject({
			view: 'receipt',
			order: { id: order.id, queueLabel: null }
		});
		expect(await moveState(db, order.id, 'juanda', 'CONFIRMED', Date.now(), 7)).toBe('ok');
		expect(await open(session, true)).toMatchObject({
			view: 'receipt',
			order: { id: order.id, queueLabel: '007' }
		});
	});

	it('tidak menerbitkan tiket tambahan saat antrean POS penuh', async () => {
		const { db, submit } = setup();
		await db
			.prepare(
				`WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<99)
			INSERT INTO orders (id,outlet_id,state,customer_name,total,items_json,created_at,updated_at)
			SELECT 'test-'||n,'juanda','AWAITING_CASHIER','uji',10000,'[]',?,? FROM seq`
			)
			.bind(Date.now() - 120000, Date.now())
			.run();
		const tickets = await Promise.all(
			[true, false].map(async (tablet) =>
				submit(await issueKioskSession(secret, 'juanda', tablet, Date.now()))
			)
		);
		expect(tickets.map((r) => r.status).sort()).toEqual([200, 503]);
		expect(await db.prepare('SELECT count(*) AS n FROM order_events').first()).toMatchObject({
			n: 1
		});
		expect(await listAwaiting(db, 'juanda', Date.now())).toHaveLength(100);
	});
});
