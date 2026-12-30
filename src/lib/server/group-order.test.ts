import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatPickup, pickupTimestamp, witaDate } from '$lib/group/schedule';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { d1 } from './d1-fixture';
import { getPublicOrder, listAwaiting } from './orders-db';
import * as qrisAssets from '$lib/core/static-qris';
import { clearMenuCache } from './pos-menu';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

describe('group-order (SQL sungguhan)', () => {
	it('jadwal ambil WITA tetap sama di zona lain dan menolak tanggal semu', () => {
		const ms = pickupTimestamp('2027-01-01', '00:05');
		expect(ms).toBe(Date.parse('2026-12-31T16:05:00Z'));
		expect(witaDate(ms)).toBe('2027-01-01');
		expect(formatPickup(ms)).toContain('00:05 WITA');
		expect(pickupTimestamp('2027-02-29', '12:00')).toBeNaN();
		expect(pickupTimestamp('2027-01-01', '24:00')).toBeNaN();
	});

	it('pesan rame-rame: validasi, isolasi outlet, persetujuan dan penolakan sebelum transaksi', async () => {
		const db = d1();
		const token = 'fixture-token-for-local-integration';
		const platform = {
			env: { DB: db, POS_API_TOKEN: token, POS_MENU_URL: 'https://pos.test', STAGING_QRIS_SIM: '1' }
		};
		const now = Math.floor(Date.now() / 60000) * 60000;
		const pickupAt = now + 4 * 3600000;
		const phone = '081234567890';
		const body = {
			outletId: 'juanda',
			name: 'Grup uji',
			group: { whatsapp: phone, pickupAt },
			items: [{ posProductId: 'juice', qty: 99, expectedUnitPrice: 10000 }]
		};
		const submit = (input: unknown, key: string = crypto.randomUUID()) =>
			postOrder({
				platform,
				request: new Request('http://localhost/api/orders', {
					method: 'POST',
					headers: { 'idempotency-key': key },
					body: JSON.stringify(input)
				})
			} as unknown as Parameters<typeof postOrder>[0]);
		const review = (id: string, to: string, outletId = 'juanda', secret = token) =>
			postPosState({
				platform,
				params: { id },
				request: new Request('http://localhost/api/pos/orders/' + id + '/state', {
					method: 'POST',
					headers: { authorization: 'Bearer ' + secret },
					body: JSON.stringify({ outletId, to })
				})
			} as unknown as Parameters<typeof postPosState>[0]);
		let price = 10000;
		vi.setSystemTime(now);
		vi.stubGlobal('fetch', async () =>
			Response.json({
				ok: true,
				stockMode: 'ignored',
				outletId: 'juanda',
				items: [{ id: 'juice', name: 'Jus Uji', price, available: true }]
			})
		);
		try {
			for (const group of [
				{ whatsapp: 'junk', pickupAt },
				{ whatsapp: phone, pickupAt: now },
				{ whatsapp: phone, pickupAt: pickupAt + 1 }
			]) {
				expect((await submit({ ...body, group })).status).toBe(400);
			}
			expect((await submit({ ...body, items: [{ ...body.items[0], qty: 100 }] })).status).toBe(400);
			expect(
				(
					await submit({
						...body,
						items: [{ slug: 'jus-alpukat', qty: 1, expectedUnitPrice: 10000 }]
					})
				).status
			).toBe(400);
			const belowMinimum = {
				...body,
				items: [{ ...body.items[0], qty: 19 }]
			};
			const denied = await submit(belowMinimum);
			expect(denied.status).toBe(400);
			expect(await denied.json()).toEqual({ error: 'group_minimum_not_met' });
			expect(await listAwaiting(db, 'juanda', now)).toEqual([]);

			const atMinimum = { ...body, items: [{ ...body.items[0], qty: 20 }] };
			const key = crypto.randomUUID();
			const [one, two] = await Promise.all([submit(atMinimum, key), submit(atMinimum, key)]);
			const order = (await one.json()) as { id: string };
			expect(order).toMatchObject({
				state: 'PENDING_APPROVAL',
				total: 200000,
				uniqueCode: 0,
				payTotal: 200000,
				pickupNote: formatPickup(pickupAt)
			});
			const { id } = order;
			expect(await two.json()).toEqual(order);
			expect(
				(await submit({ ...atMinimum, group: { ...body.group, pickupAt: pickupAt + 60000 } }, key))
					.status
			).toBe(409);
			expect(await listAwaiting(db, 'juanda', now)).toMatchObject([
				{ id, group: { pickupAt, whatsapp: '6281234567890' } }
			]);
			expect(await listAwaiting(db, 'kutilang', now)).toEqual([]);
			expect(JSON.stringify(await getPublicOrder(db, id))).not.toMatch(
				/whatsapp|81234567890|Grup uji/i
			);
			expect((await review(id, 'APPROVED', 'kutilang')).status).toBe(404);
			expect((await review(id, 'APPROVED', 'juanda', 'invalid')).status).toBe(401);
			for (const action of ['CANCELLED', 'CONFIRMED', 'PREPARING'])
				expect((await review(id, action)).status).toBe(409);
			price = 12000;
			expect((await review(id, 'APPROVED')).status).toBe(409);
			price = 10000;
			vi.setSystemTime(now + 3600000);
			const outcomes = await Promise.all([review(id, 'APPROVED'), review(id, 'APPROVED')]);
			expect(outcomes.map((r) => r.status)).toEqual([200, 200]);
			const approved = await getPublicOrder(db, id);
			expect(approved).toMatchObject({ state: 'AWAITING_CASHIER', expiresAt: now + 5400000 });
			expect(approved?.uniqueCode).toBeGreaterThan(0);
			expect(approved?.uniqueCode).toBeLessThanOrEqual(50);
			expect((await review(id, 'REJECTED')).status).toBe(409);
			expect(await (await submit(atMinimum, key)).json()).toMatchObject({
				id,
				uniqueCode: approved?.uniqueCode,
				state: 'AWAITING_CASHIER'
			});
			expect(
				await db
					.prepare(
						"SELECT COUNT(*) AS n FROM order_events WHERE order_id=? AND from_state='PENDING_APPROVAL'"
					)
					.bind(id)
					.first()
			).toMatchObject({ n: 1 });
			expect((await review(id, 'CONFIRMED')).status).toBe(200);
			const rejected = (await (await submit(body)).json()) as { id: string };
			expect((await review(rejected.id, 'REJECTED')).status).toBe(200);
			expect((await review(rejected.id, 'APPROVED')).status).toBe(409);
			expect(await getPublicOrder(db, rejected.id)).toMatchObject({
				state: 'REJECTED',
				uniqueCode: 0
			});
			const late = (await (await submit(body)).json()) as { id: string };
			vi.setSystemTime(pickupAt);
			expect((await review(late.id, 'APPROVED')).status).toBe(409);
			expect(await getPublicOrder(db, late.id)).toMatchObject({
				state: 'EXPIRED',
				reviewExpired: true
			});
		} finally {
			vi.unstubAllGlobals();
			clearMenuCache();
		}
	});

	it('QRIS statis produksi berlaku per outlet untuk pickup dan saat grup disetujui', async () => {
		const db = d1();
		const origin = 'https://zatiarasjuice.id';
		const token = 'fixture-token-for-local-integration';
		const platform = {
			env: { DB: db, POS_API_TOKEN: token, POS_MENU_URL: 'https://pos.test', STAGING_QRIS_SIM: '1' }
		};
		const image = vi
			.spyOn(qrisAssets, 'staticQrisImage')
			.mockImplementation((outlet) => (outlet?.id === 'juanda' ? '/qris/juanda.png' : undefined));
		const submit = (outletId: string, group = false, whatsapp?: string) =>
			postOrder({
				platform,
				request: new Request(origin + '/api/orders', {
					method: 'POST',
					headers: { 'idempotency-key': crypto.randomUUID() },
					body: JSON.stringify({
						outletId,
						name: 'Pesanan uji',
						whatsapp,
						...(group
							? { group: { whatsapp: '081234567890', pickupAt: Date.now() + 3600000 } }
							: { pickupChoiceId: 'now' }),
						items: [{ posProductId: 'juice', qty: group ? 20 : 1, expectedUnitPrice: 10000 }]
					})
				})
			} as unknown as Parameters<typeof postOrder>[0]);
		const approve = (id: string) =>
			postPosState({
				platform,
				params: { id },
				request: new Request(origin + '/api/pos/orders/' + id + '/state', {
					method: 'POST',
					headers: { authorization: 'Bearer ' + token },
					body: JSON.stringify({ outletId: 'juanda', to: 'APPROVED' })
				})
			} as unknown as Parameters<typeof postPosState>[0]);
		let webOrderIntake = false;
		let stock = true;
		const checks: { reservation?: unknown; heldIds: string[] }[] = [];
		const outlet = { ok: true, outletId: 'juanda' };
		vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
			if (new URL(url).pathname === '/api/public/web-orders/stock') {
				const check = JSON.parse(String(init?.body));
				checks.push(check);
				if (check.reservation) vi.setSystemTime(Date.now() + 60000);
				const reservedOrderId = check.reservation?.orderId;
				return Response.json({ ...outlet, available: stock, reservedOrderId });
			}
			return Response.json({
				...outlet,
				stockMode: 'tracked',
				webOrderIntake,
				items: [{ id: 'juice', name: 'Jus Uji', price: 10000, available: true }]
			});
		});
		try {
			for (const group of [false, true]) {
				const denied = await submit('kutilang', group);
				expect(denied.status).toBe(503);
				expect(await denied.json()).toEqual({ error: 'payment_unavailable' });
			}
			expect(await (await submit('juanda')).json()).toEqual({ error: 'ordering_closed' });
			webOrderIntake = true;
			stock = false;
			expect(await (await submit('juanda')).json()).toEqual({ error: 'item_sold_out' });
			stock = true;
			const invalid = await submit('juanda', false, '123');
			expect(await invalid.json()).toEqual({ error: 'whatsapp_invalid' });
			const pickup = (await (await submit('juanda', false, '0812-3456-7890')).json()) as {
				id: string;
				uniqueCode: number;
				payTotal: number;
			};
			expect(pickup).toMatchObject({
				state: 'AWAITING_CASHIER',
				paymentMode: 'CASHIER',
				total: 10000
			});
			expect(pickup.uniqueCode).toBeGreaterThan(0);
			expect(pickup.payTotal).toBe(10000 + pickup.uniqueCode);
			expect(pickup).not.toHaveProperty('whatsapp');
			expect(await getPublicOrder(db, pickup.id)).not.toHaveProperty('whatsapp');
			expect(await listAwaiting(db, 'juanda', Date.now())).toContainEqual(
				expect.objectContaining({ id: pickup.id, whatsapp: '6281234567890' })
			);
			expect(await listAwaiting(db, 'kutilang', Date.now())).toEqual([]);
			const group = (await (await submit('juanda', true)).json()) as { id: string };
			expect(checks.at(-1)?.reservation).toBeUndefined();
			expect(checks.at(-1)?.heldIds).toEqual([pickup.id]);
			expect(group).toMatchObject({
				state: 'PENDING_APPROVAL',
				paymentMode: 'CASHIER',
				uniqueCode: 0
			});
			webOrderIntake = false;
			expect((await approve(group.id)).status).toBe(409);
			webOrderIntake = true;
			stock = false;
			expect((await approve(group.id)).status).toBe(409);
			expect((await getPublicOrder(db, group.id))?.state).toBe('PENDING_APPROVAL');
			stock = true;
			image.mockReturnValueOnce(undefined);
			expect((await approve(group.id)).status).toBe(503);
			expect(await getPublicOrder(db, group.id)).toMatchObject({
				state: 'PENDING_APPROVAL',
				uniqueCode: 0
			});
			expect((await approve(group.id)).status).toBe(200);
			const approved = await getPublicOrder(db, group.id);
			expect(approved?.state).toBe('AWAITING_CASHIER');
			const expected = { orderId: group.id, expiresAt: approved?.expiresAt };
			expect(checks.at(-1)?.reservation).toMatchObject(expected);
			const count = checks.length;
			expect((await approve(group.id)).status).toBe(200);
			expect(checks).toHaveLength(count);
			expect(approved?.uniqueCode).toBeGreaterThan(0);
			expect(approved?.payTotal).toBe(200000 + approved!.uniqueCode);
			const awaiting = { id: group.id, expiresAt: approved?.expiresAt, group: expect.any(Object) };
			expect(await listAwaiting(db, 'juanda', Date.now())).toContainEqual(
				expect.objectContaining(awaiting)
			);
		} finally {
			image.mockRestore();
			vi.unstubAllGlobals();
			clearMenuCache();
		}
	});
});
