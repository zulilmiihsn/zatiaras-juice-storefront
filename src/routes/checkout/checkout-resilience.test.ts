import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Line } from '$lib/stores/cart-logic';

vi.mock('$app/environment', () => ({ browser: true }));

import {
	CHECKOUT_INVALID_RESPONSE_MESSAGE,
	CHECKOUT_STORAGE_ERROR_MESSAGE,
	buildCheckoutSubmissionSnapshot,
	postCheckoutOrder,
	type CheckoutPayload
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

const samplePayload: CheckoutPayload = {
	outletId: 'juanda',
	name: 'Dina',
	pickupChoiceId: 'now',
	note: '',
	items: [
		{
			slug: undefined,
			posProductId: 'pos-1',
			qty: 1,
			size: 'REG',
			sweet: 'NORMAL',
			ice: 'NORMAL',
			expectedUnitPrice: 22000
		}
	]
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.resetModules();
});

describe('checkout resilience: snapshot & storage error separation', () => {
	it('snapshot checkout terisolasi dari mutasi keranjang, ekstra, dan catatan saat POST berjalan', () => {
		const lines: Line[] = [
			{ ...sampleLine, addOns: [{ id: 'j', name: 'Jelly', price: 2000 }], note: 'Es dipisah' }
		];
		const snap = buildCheckoutSubmissionSnapshot({
			cartRevision: 'rev-1',
			outletId: 'juanda',
			slotId: 'juanda-now',
			name: '  Rina  ',
			whatsapp: '6281234567890',
			pickupChoiceId: 'now',
			pickupLabel: 'Sekarang',
			note: 'Catatan awal',
			lines
		});
		lines[0].qty = 9;
		lines[0].addOns![0].price = 9999;
		lines.push({ ...sampleLine, menuItemId: 'jus-mangga' });

		expect(snap).toMatchObject({ cartRevision: 'rev-1', name: 'Rina', note: 'Catatan awal' });
		expect(snap.lines).toHaveLength(1);
		expect(snap.lines[0]).toMatchObject({
			qty: 2,
			addOns: [{ id: 'j', name: 'Jelly', price: 2000 }]
		});
		expect(snap.payload.items).toHaveLength(1);
		expect(snap.payload.items[0].qty).toBe(2);
	});

	it('menjaga kunci idempotensi yang sama saat sessionStorage kuota penuh dan membedakan error JSON dari jaringan', async () => {
		vi.stubGlobal('sessionStorage', {
			getItem: () => null,
			setItem: () => {
				throw new DOMException('quota', 'QuotaExceededError');
			},
			removeItem: () => {}
		});
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockRejectedValueOnce(new Error('timeout'))
			.mockResolvedValueOnce(new Response('not-json', { status: 200 }));
		vi.stubGlobal('fetch', fetchMock);

		const first = await postCheckoutOrder(samplePayload);
		expect(first).toMatchObject({ ok: false, kind: 'error', reviewCart: false });
		const second = await postCheckoutOrder(samplePayload);
		expect(second).toEqual({
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: CHECKOUT_INVALID_RESPONSE_MESSAGE
		});
		const keyAt = (i: number) =>
			(fetchMock.mock.calls[i][1]?.headers as Record<string, string>)['idempotency-key'];
		expect(keyAt(0)).toMatch(/^[a-f0-9-]{36}$/);
		expect(keyAt(1)).toBe(keyAt(0));
	});

	it('melaporkan gangguan penyimpanan tersendiri bila beginCheckout gagal sebelum fetch', async () => {
		vi.resetModules();
		vi.doMock('$lib/stores/pending-checkout', () => ({
			beginCheckout: () => {
				throw new DOMException('quota', 'QuotaExceededError');
			},
			finishCheckout: vi.fn()
		}));
		const fetchMock = vi.fn<typeof fetch>();
		vi.stubGlobal('fetch', fetchMock);
		const mod = await import('./checkout-helpers');
		const res = await mod.postCheckoutOrder(samplePayload);
		expect(res).toEqual({
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: CHECKOUT_STORAGE_ERROR_MESSAGE
		});
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
