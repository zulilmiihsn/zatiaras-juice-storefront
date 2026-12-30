import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pickupTimestamp, witaDate } from '$lib/group/schedule';
import { GET as getMenu } from '../../routes/api/menu/+server';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { GET as getPosOrders } from '../../routes/api/pos/orders/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { d1 } from './d1-fixture';
import { getPublicOrder, listAwaiting, listActiveContacts, moveState } from './orders-db';
import { clearMenuCache } from './pos-menu';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

it.each(['now', 'custom'])(
	'mengembalikan respons checkout %s yang hilang dan menolak perubahan payload',
	async (pickupChoiceId) => {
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
				stockMode: 'ignored',
				outletId: 'juanda',
				items: [{ id: 'p-avocado', name: 'Jus Alpukat', price: 24500, available: true }]
			})
		);
		vi.stubGlobal('fetch', posFetch);
		const scheduled = pickupTimestamp(witaDate(Date.now()), '12:00');
		const send = (qty: number, pickupAt = scheduled, whatsapp?: string) =>
			postOrder({
				platform,
				request: new Request('http://localhost/api/orders', {
					method: 'POST',
					headers: { 'idempotency-key': key },
					body: JSON.stringify({
						outletId: 'juanda',
						name: 'Pelanggan Uji',
						whatsapp,
						pickupChoiceId,
						...(pickupChoiceId === 'custom' ? { pickupAt } : {}),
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
			expect((await send(1, scheduled, '081234567890')).status).toBe(409);
			if (pickupChoiceId === 'custom') expect((await send(1, scheduled + 60_000)).status).toBe(409);
			expect(posFetch).toHaveBeenCalledTimes(1);
		} finally {
			vi.unstubAllGlobals();
			clearMenuCache();
		}
	}
);

it('mengunci tambahan dan catatan pada retry tanpa memaparkannya di status publik', async () => {
	const db = d1();
	const platform = {
		env: {
			DB: db,
			POS_API_TOKEN: 'fixture-token-for-local-integration',
			POS_MENU_URL: 'https://pos.test',
			STAGING_QRIS_SIM: '1'
		}
	};
	const key = crypto.randomUUID();
	const addOns = [
		{ id: 'milk', name: 'Susu', price: 1000 },
		{ id: 'jelly', name: 'Jelly', price: 2000 }
	];
	vi.stubGlobal('fetch', async () =>
		Response.json({
			ok: true,
			stockMode: 'ignored',
			outletId: 'juanda',
			items: [{ id: 'juice', name: 'Jus Alpukat', price: 22000, available: true, addOns }]
		})
	);
	const send = (ids: string[], note: string) =>
		postOrder({
			platform,
			request: new Request('http://localhost/api/orders', {
				method: 'POST',
				headers: { 'idempotency-key': key },
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Uji',
					pickupChoiceId: 'now',
					items: [{ posProductId: 'juice', qty: 1, addOnIds: ids, note }]
				})
			})
		} as unknown as Parameters<typeof postOrder>[0]);
	try {
		const first = await send(['jelly', 'milk'], 'Es terpisah');
		expect(first.status).toBe(200);
		const data = (await first.json()) as { id: string; total: number };
		expect(data.total).toBe(25000);
		expect(await (await send(['milk', 'jelly'], 'Es terpisah')).json()).toEqual(data);
		expect((await send(['milk'], 'Es terpisah')).status).toBe(409);
		expect((await send(['milk', 'jelly'], 'Pakai es')).status).toBe(409);
		expect(await listAwaiting(db, 'juanda', Date.now())).toMatchObject([
			{ id: data.id, items: [{ note: 'Es terpisah', addOns }] }
		]);
		expect(await getPublicOrder(db, data.id)).not.toHaveProperty('items');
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
			stockMode: 'ignored',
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
					whatsapp: '081234567890',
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
		expect(await listActiveContacts(platform.env.DB, 'juanda')).toEqual([
			{ id, outletId: 'juanda', whatsapp: '6281234567890' }
		]);
		expect(await listActiveContacts(platform.env.DB, 'merah-delima')).toEqual([]);
		expect(await moveState(platform.env.DB, id, 'juanda', 'COMPLETED', Date.now())).toBe('ok');
		expect(await listActiveContacts(platform.env.DB, 'juanda')).toEqual([]);
		await Promise.all(tasks);
		expect(notified).toEqual([id, id, id]);
	} finally {
		vi.unstubAllGlobals();
		clearMenuCache();
	}
});

it('membuka checkout web Juanda lewat QRIS statis tanpa simulasi', async () => {
	const platform = {
		env: {
			DB: d1(),
			POS_API_TOKEN: 'fixture-token-for-local-integration',
			POS_MENU_URL: 'https://pos.test'
		}
	};
	vi.stubGlobal('fetch', async () =>
		Response.json({
			ok: true,
			stockMode: 'ignored',
			outletId: 'juanda',
			webOrderIntake: true,
			items: [{ id: 'juice', name: 'Jus Uji', price: 11000, available: true }]
		})
	);
	try {
		const res = await postOrder({
			platform,
			request: new Request('http://localhost/api/orders', {
				method: 'POST',
				body: JSON.stringify({
					outletId: 'juanda',
					name: 'Uji',
					pickupChoiceId: 'custom',
					pickupAt: Date.parse('2026-11-16T12:00:00+08:00'),
					items: [{ posProductId: 'juice', qty: 1, expectedUnitPrice: 11000 }]
				})
			})
		} as unknown as Parameters<typeof postOrder>[0]);
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({
			state: 'AWAITING_CASHIER',
			paymentMode: 'CASHIER',
			total: 11000
		});
	} finally {
		vi.unstubAllGlobals();
		clearMenuCache();
	}
});
