import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST as postOrder } from '../../routes/api/orders/+server';
import { POST as webhook } from '../../routes/api/payment/webhook/+server';
import { POST as postPosState } from '../../routes/api/pos/orders/[id]/state/+server';
import { d1 } from './d1-fixture';
import { getPublicOrder, listAwaiting } from './orders-db';
import { clearMenuCache } from './pos-menu';
import { gatewayConfig, simulationEnabled } from './qris';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-11-16T11:00:00+08:00'));
});
afterEach(() => vi.useRealTimers());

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

it.each([false, true])(
	'QRIS: checkout ID POS, pembayaran server, notifikasi palsu, dan pengiriman ulang (grup %s)',
	async (group) => {
		const db = d1();
		const qty = group ? 20 : 1;
		const total = qty * 10000;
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
			gross_amount: total.toFixed(2),
			currency: 'IDR',
			payment_type: 'qris',
			fraud_status: 'accept'
		};
		let statusAmount = event.gross_amount;
		let charges = 0;
		const references = new Set<string>();
		let qrIssued = false;
		let allowSettlement = false;
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			if (url === 'https://pos.test/api/public/menu?outlet=kutilang')
				return Response.json({
					ok: true,
					stockMode: 'ignored',
					outletId: 'kutilang',
					items: [{ id: 'juice', name: 'Jus Uji', price: 10000, available: true }]
				});
			expect(new Headers(init?.headers).get('authorization')).toBe(
				'Basic ' + btoa(env.MIDTRANS_SERVER_KEY + ':')
			);
			if (url === 'https://api.sandbox.midtrans.com/v2/charge') {
				charges++;

				const charge = JSON.parse(String(init?.body));
				expect(charge.payment_type).toBe('qris');
				expect(charge.transaction_details.gross_amount).toBe(total);
				event.order_id = charge.transaction_details.order_id;
				references.add(event.order_id);
				if (group && charges === 1) throw new Error('timeout');
				if (qrIssued) return Response.json({ status_code: '406' }, { status: 406 });
				qrIssued = true;
				return Response.json({ ...event, transaction_status: 'pending', status_code: '201' });
			}
			expect(url).toBe('https://api.sandbox.midtrans.com/v2/' + event.order_id + '/status');
			if (group && !allowSettlement)
				return Response.json({ ...event, transaction_status: 'pending', status_code: '201' });
			return Response.json({ ...event, gross_amount: statusAmount });
		});
		const key = crypto.randomUUID();
		const pickupAt = Math.floor(Date.now() / 60000) * 60000 + 3600000;
		const send = () =>
			postOrder({
				platform,
				request: new Request('http://localhost/api/orders', {
					method: 'POST',
					headers: { 'idempotency-key': key },
					body: JSON.stringify({
						outletId: 'kutilang',
						name: 'Kasir Uji',
						...(group
							? { group: { pickupAt, whatsapp: '081234567890' } }
							: { pickupChoiceId: 'now' }),
						items: [{ posProductId: 'juice', qty, expectedUnitPrice: 10000 }]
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
			if (group) {
				expect(charges).toBe(0);
				const review = () =>
					postPosState({
						params: { id: order.id },
						platform,
						request: new Request('http://localhost/api/pos/orders/' + order.id + '/state', {
							method: 'POST',
							headers: { authorization: 'Bearer ' + env.POS_API_TOKEN },
							body: JSON.stringify({ outletId: 'kutilang', to: 'APPROVED' })
						})
					} as unknown as Parameters<typeof postPosState>[0]);
				expect((await review()).status).toBe(503);
				expect(await listAwaiting(db, 'kutilang', Date.now())).toMatchObject([
					{ group: { retryPayment: true } }
				]);
				expect((await Promise.all([review(), review()])).map((r) => r.status)).toEqual([200, 200]);
				expect((await review()).status).toBe(200);
				await send();
			}
			expect(charges).toBe(group ? 3 : 1);
			expect(references.size).toBe(1);
			allowSettlement = true;
			expect(await getPublicOrder(db, order.id)).toMatchObject({
				state: 'PENDING_PAYMENT',
				paymentMode: 'GATEWAY',
				payTotal: total,
				qrUrl: 'https://api.sandbox.midtrans.com/v2/qris/sandbox-transaction-1/qr-code'
			});
			expect((await notify('a'.repeat(128))).status).toBe(403);
			const hash = await crypto.subtle.digest(
				'SHA-512',
				new TextEncoder().encode(
					event.order_id + event.status_code + event.gross_amount + env.MIDTRANS_SERVER_KEY
				)
			);
			const signature = Array.from(new Uint8Array(hash), (b) =>
				b.toString(16).padStart(2, '0')
			).join('');
			statusAmount = '9999.00';
			expect((await notify(signature)).status).toBe(403);
			expect(await listAwaiting(db, 'kutilang', Date.now())).toHaveLength(0);
			statusAmount = event.gross_amount;
			expect(await (await notify(signature)).json()).toEqual({ result: 'applied' });
			expect(await (await notify(signature)).json()).toEqual({ result: 'duplicate' });
			expect(await listAwaiting(db, 'kutilang', Date.now())).toMatchObject([
				{ id: order.id, state: 'PAID', uniqueCode: 0 }
			]);
			expect(
				await db.prepare("SELECT COUNT(*) AS n FROM order_events WHERE to_state='PAID'").first()
			).toMatchObject({ n: 1 });
			event.transaction_status = 'refund';
			expect(await (await notify(signature)).json()).toEqual({ result: 'applied' });
			expect(await listAwaiting(db, 'kutilang', Date.now())).toHaveLength(0);
			expect((await getPublicOrder(db, order.id))?.state).toBe('REFUNDED');
			expect(await (await notify(signature)).json()).toEqual({ result: 'duplicate' });
		} finally {
			vi.unstubAllGlobals();
			clearMenuCache();
		}
	}
);
