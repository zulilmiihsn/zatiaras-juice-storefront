import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { d1, items } from './d1-fixture';
import { createOrder, getPublicOrder, listReconciliation } from './orders-db';

const origin = 'https://shop.example.test';
const env = () => ({ DB: d1(), POS_API_TOKEN: 'fixture-for-authenticated-pos-sync' });
beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

describe('POS receipt reconciliation', () => {
	const send = (
		platformEnv: ReturnType<typeof env>,
		id: string,
		sale?: unknown,
		queueNumber = 42
	) =>
		postPosState({
			platform: { env: platformEnv },
			params: { id },
			request: new Request(origin + '/api/pos/orders/' + id + '/state', {
				method: 'POST',
				headers: { authorization: 'Bearer ' + platformEnv.POS_API_TOKEN },
				body: JSON.stringify({ outletId: 'juanda', to: 'CONFIRMED', queueNumber, sale })
			})
		} as unknown as Parameters<typeof postPosState>[0]);

	const create = async (db: D1Database, paymentMode: 'KIOSK_QRIS' | 'CASHIER' = 'KIOSK_QRIS') => {
		const order = await createOrder(
			db,
			{
				outletId: 'juanda',
				name: 'Uji',
				pickupNote: 'Di outlet',
				total: 22000,
				items,
				paymentMode,
				identity: { key: crypto.randomUUID(), fingerprint: 'kiosk' }
			},
			Date.now()
		);
		if (!order.ok) throw Error('Order fixture could not be created');
		return order;
	};

	it.each(['KIOSK_QRIS', 'CASHIER'] as const)(
		'memulihkan %s sebelum tenggat hanya dengan bukti POS yang cocok',
		async (mode) => {
			const platform = env();
			const order = await create(platform.DB, mode);
			vi.setSystemTime(order.expiresAt + 1000);
			expect((await getPublicOrder(platform.DB, order.id))?.state).toBe('EXPIRED');
			expect(await listReconciliation(platform.DB, 'juanda')).toEqual([
				{ id: order.id, outletId: 'juanda', state: 'EXPIRED' }
			]);
			expect(await listReconciliation(platform.DB, 'kutilang')).toEqual([]);
			const original = { committedAt: order.expiresAt - 100, total: order.total };
			expect((await send(platform, order.id, { ...original, total: 1 })).status).toBe(410);
			expect(
				(await send(platform, order.id, { ...original, committedAt: order.expiresAt + 1 })).status
			).toBe(410);
			expect((await send(platform, order.id, original)).status).toBe(200);
			expect((await send(platform, order.id, original)).status).toBe(200);
			expect((await send(platform, order.id, original, 43)).status).toBe(409);
			expect(await getPublicOrder(platform.DB, order.id)).toMatchObject({
				state: 'CONFIRMED',
				queueNumber: 42
			});
			expect(
				await platform.DB.prepare(
					"SELECT COUNT(*) AS n FROM order_events WHERE to_state='CONFIRMED'"
				).first()
			).toMatchObject({ n: 1 });
		}
	);

	it('tidak memulihkan grup yang belum pernah disetujui', async () => {
		const platform = env();
		const order = await create(platform.DB, 'CASHIER');
		await platform.DB.prepare(
			"UPDATE orders SET state='PENDING_APPROVAL', pickup_at=?, unique_code=0, payment_started_at=NULL WHERE id=?"
		)
			.bind(Date.now(), order.id)
			.run();
		expect((await getPublicOrder(platform.DB, order.id))?.reviewExpired).toBe(true);
		expect(await listReconciliation(platform.DB, 'juanda')).toEqual([]);
		expect(
			(await send(platform, order.id, { committedAt: Date.now(), total: order.total })).ok
		).toBe(false);
	});

	it.each(['CANCELLED', 'REFUND_PENDING', 'REFUNDED'])(
		'tidak mengonfirmasi ulang %s',
		async (state) => {
			const platform = env();
			const order = await create(platform.DB);
			await platform.DB.prepare('UPDATE orders SET state=? WHERE id=?').bind(state, order.id).run();
			const result = await send(platform, order.id, {
				committedAt: Date.now(),
				total: order.total
			});
			expect(result.status).toBe(state === 'CANCELLED' ? 410 : 409);
			expect((await getPublicOrder(platform.DB, order.id))?.state).toBe(state);
		}
	);
});
