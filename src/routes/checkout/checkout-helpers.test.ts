import { afterEach, describe, expect, it, vi } from 'vitest';
import { getOutlet } from '$lib/core/outlets';
import type { Line } from '$lib/stores/cart-logic';

vi.mock('$app/environment', () => ({ browser: true }));

import {
	getCheckoutErrorMessage,
	postCheckoutOrder,
	saveServerCheckoutOrder,
	validateCheckoutSubmission,
	type CheckoutPayload,
	type ServerOrderResponse
} from './checkout-helpers';

const sampleLine: Line = {
	menuItemId: 'jus-alpukat',
	posProductId: 'pos-1',
	name: 'Jus Alpukat',
	price: 22000,
	qty: 2,
	outletId: 'juanda',
	availability: 'AVAILABLE',
	size: 'REG',
	sweet: 'NORMAL',
	ice: 'NORMAL'
};

function stubBrowserStorage() {
	const local = new Map<string, string>();
	const session = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => local.get(k) ?? null,
		setItem: (k: string, v: string) => local.set(k, v),
		removeItem: (k: string) => local.delete(k)
	});
	vi.stubGlobal('sessionStorage', {
		getItem: (k: string) => session.get(k) ?? null,
		setItem: (k: string, v: string) => session.set(k, v),
		removeItem: (k: string) => session.delete(k)
	});
	return { local, session };
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('checkout-helpers', () => {
	it('validates submission rules including the 20-line limit without requiring WhatsApp', () => {
		const juanda = getOutlet('juanda')!;
		expect(validateCheckoutSubmission('Budi', juanda, 'now', [sampleLine])).toEqual([]);
		expect(
			validateCheckoutSubmission('Budi', juanda, 'now', [sampleLine], '0812 3456 7890')
		).toEqual([]);
		expect(validateCheckoutSubmission('Budi', juanda, 'now', [sampleLine], '123')).toContain(
			'whatsapp_invalid'
		);

		const twenty = Array.from({ length: 20 }, (_, i) => ({
			...sampleLine,
			menuItemId: `item-${i}`
		}));
		expect(validateCheckoutSubmission('Budi', juanda, 'now', twenty)).toEqual([]);

		const twentyOne = [...twenty, { ...sampleLine, menuItemId: 'item-20' }];
		expect(validateCheckoutSubmission('Budi', juanda, 'now', twentyOne)).toContain(
			'too_many_lines'
		);

		const errs = validateCheckoutSubmission('', { ...juanda, load: 'PAUSED' }, '', []);
		expect(errs).toContain('name_required');
		expect(errs).toContain('slot_required');
		expect(errs).toContain('cart_empty');
		expect(errs).toContain('outlet_paused');
		expect(errs).not.toContain('whatsapp_invalid');
	});

	it('saves server checkout order into localStorage for CASHIER and GATEWAY modes', () => {
		const { local } = stubBrowserStorage();
		const server: ServerOrderResponse = {
			id: 'ZT-SVR234',
			state: 'AWAITING_CASHIER',
			paymentMode: 'CASHIER',
			total: 44000,
			items: [{ menuItemId: 'jus-alpukat', posProductId: 'pos-1', qty: 2, unitPrice: 22000 }],
			pickupNote: '15 menit lagi',
			uniqueCode: 23,
			payTotal: 44023,
			expiresAt: 1_900_000_000_000
		};

		const cashierOrder = saveServerCheckoutOrder({
			outletId: 'juanda',
			name: 'Rina',
			slotId: 'now',
			lines: [sampleLine],
			pickupLabel: 'Sekarang',
			note: 'Tanpa sedotan',
			server
		});
		expect(cashierOrder.id).toBe('ZT-SVR234');
		expect(cashierOrder.state).toBe('AWAITING_CASHIER');
		expect(cashierOrder.payTotal).toBe(44023);

		const gatewayOrder = saveServerCheckoutOrder({
			outletId: 'juanda',
			name: 'Rina',
			slotId: 'now',
			lines: [sampleLine],
			pickupLabel: 'Sekarang',
			note: '',
			server: { ...server, id: 'ZT-GW9999', paymentMode: 'GATEWAY', state: 'PENDING_PAYMENT' }
		});
		expect(gatewayOrder.state).toBe('PENDING_PAYMENT');
		expect(JSON.parse(local.get('z-orders') ?? '[]')).toHaveLength(2);
	});

	it('returns user-facing Indonesian messages for known checkout error codes', () => {
		expect(getCheckoutErrorMessage('note_too_long')).toContain('Catatan terlalu panjang');
		expect(getCheckoutErrorMessage('add_on_unavailable')).toContain('Tambahan berubah');
		expect(getCheckoutErrorMessage('too_many_lines')).toContain('20');
		expect(getCheckoutErrorMessage('name_required')).toContain('Nama');
		expect(getCheckoutErrorMessage('slot_required')).toContain('waktu ambil');
		expect(getCheckoutErrorMessage('cart_empty')).toContain('kosong');
		expect(getCheckoutErrorMessage('single_outlet_only')).toContain('satu outlet');
		expect(getCheckoutErrorMessage('outlet_mismatch')).toContain('satu outlet');
		expect(getCheckoutErrorMessage('soldout_blocked')).toContain('stoknya habis');
		expect(getCheckoutErrorMessage('outlet_paused')).toContain('jeda');
		expect(getCheckoutErrorMessage('qty_invalid')).toContain('20');
		expect(getCheckoutErrorMessage('unknown_code')).toContain('periksa kembali');
	});

	it('posts checkout orders and handles success, retries, errors, and offline states', async () => {
		const { session } = stubBrowserStorage();
		const payload: CheckoutPayload = {
			outletId: 'juanda',
			name: 'Budi',
			pickupChoiceId: 'now',
			note: 'Es sedikit',
			items: [
				{
					slug: undefined,
					posProductId: 'pos-1',
					qty: 2,
					size: 'REG',
					sweet: 'NORMAL',
					ice: 'NORMAL',
					expectedUnitPrice: 22000
				}
			]
		};
		const server: ServerOrderResponse = {
			id: 'ZT-OK2345',
			state: 'AWAITING_CASHIER',
			paymentMode: 'CASHIER',
			total: 44000,
			items: [{ menuItemId: 'jus-alpukat', qty: 2, unitPrice: 22000 }],
			pickupNote: 'Sekarang',
			uniqueCode: 11,
			payTotal: 44011,
			expiresAt: 1_900_000_000_000
		};

		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(new Response(JSON.stringify(server), { status: 200 }))
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ error: 'payment_expired' }), { status: 409 })
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ error: 'pickup_outside_hours' }), { status: 400 })
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ error: 'price_changed' }), { status: 409 })
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ error: 'note_too_long' }), { status: 400 })
			)
			.mockResolvedValueOnce(new Response('bad', { status: 429 }))
			.mockResolvedValueOnce(new Response('down', { status: 503 }))
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ error: 'item_sold_out' }), { status: 409 })
			)
			.mockRejectedValueOnce(new Error('network down'));
		vi.stubGlobal('fetch', fetchMock);

		const okRes = await postCheckoutOrder(payload);
		expect(okRes).toEqual({ ok: true, key: expect.stringMatching(/^[a-f0-9-]{36}$/), server });
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/orders',
			expect.objectContaining({
				method: 'POST',
				headers: expect.objectContaining({
					'content-type': 'application/json',
					'idempotency-key': okRes.ok ? okRes.key : ''
				})
			})
		);
		expect(session.has('z-pending-checkout')).toBe(true);

		const expiredRes = await postCheckoutOrder(payload);
		expect(expiredRes).toMatchObject({ ok: false, kind: 'error', reviewCart: false });
		expect(session.has('z-pending-checkout')).toBe(false);

		expect(await postCheckoutOrder(payload)).toEqual({ ok: false, kind: 'pickup_invalid' });
		expect(await postCheckoutOrder(payload)).toMatchObject({
			ok: false,
			kind: 'error',
			reviewCart: true
		});
		expect(await postCheckoutOrder(payload)).toEqual({
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: getCheckoutErrorMessage('note_too_long')
		});
		expect(await postCheckoutOrder(payload)).toMatchObject({
			ok: false,
			kind: 'error',
			reviewCart: false
		});
		expect(await postCheckoutOrder(payload)).toMatchObject({
			ok: false,
			kind: 'error',
			reviewCart: false
		});
		expect(await postCheckoutOrder(payload)).toMatchObject({
			ok: false,
			kind: 'error',
			reviewCart: true
		});
		expect(await postCheckoutOrder(payload)).toMatchObject({
			ok: false,
			kind: 'error',
			reviewCart: false
		});
	});
});
