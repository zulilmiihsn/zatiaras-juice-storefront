import { afterEach, describe, expect, it, vi } from 'vitest';
import { FINAL_ORDER_STATES } from '$lib/core/order-machine';
import { outletRouteUrl } from '$lib/location/map';
import type { Order, Outlet } from '$lib/core/contracts';
import { getOutlet } from '$lib/core/outlets';
import {
	orderWatchStatus,
	ORDER_STEPS,
	fetchPublicOrder,
	formatTimeLeft,
	fromPublicOrder,
	stageForState,
	type PublicOrder
} from './order-helpers';

afterEach(() => vi.restoreAllMocks());

describe('order-helpers', () => {
	it('keeps expired cashier payments observable while POS receipts can arrive', () => {
		const order = { state: 'EXPIRED', paymentMode: 'CASHIER', expiresAt: 1000 } as const;
		expect(orderWatchStatus(order, 2000)).toBe('reconcile');
		expect(orderWatchStatus({ ...order, paymentMode: 'KIOSK_QRIS' }, 2000)).toBe('reconcile');
		expect(orderWatchStatus(order, 90_000_000)).toBe('manual');
		expect(orderWatchStatus({ ...order, reviewExpired: true }, 2000)).toBe(true);
		expect(orderWatchStatus({ ...order, paymentMode: 'GATEWAY' }, 2000)).toBe(true);
		expect(orderWatchStatus({ ...order, state: 'PREPARING' }, 2000)).toBe(false);
	});
	it('maps order states to customer-facing progress stages', () => {
		expect(ORDER_STEPS).toEqual(['Bayar', 'Dibuat', 'Siap diambil']);
		expect(FINAL_ORDER_STATES).toEqual([
			'COMPLETED',
			'REJECTED',
			'CANCELLED',
			'EXPIRED',
			'REFUNDED'
		]);
		expect(stageForState(undefined)).toBe(-1);
		expect(stageForState('AWAITING_CASHIER')).toBe(0);
		expect(stageForState('PENDING_PAYMENT')).toBe(0);
		expect(stageForState('PAID')).toBe(1);
		expect(stageForState('CONFIRMED')).toBe(1);
		expect(stageForState('PREPARING')).toBe(1);
		expect(stageForState('READY')).toBe(2);
		expect(stageForState('COMPLETED')).toBe(3);
		expect(stageForState('CANCELLED')).toBe(-1);
		expect(stageForState('EXPIRED')).toBe(-1);
	});

	it('hydrates an Order from PublicOrder with and without local fallback data', () => {
		const pub: PublicOrder = {
			id: 'ZT-ABC234',
			paymentMode: 'CASHIER',
			outletId: 'juanda',
			state: 'CONFIRMED',
			total: 44000,
			uniqueCode: 17,
			payTotal: 44017,
			pickupNote: null,
			expiresAt: 1_800_000_000_000,
			queueNumber: null
		};

		expect(fromPublicOrder(pub)).toEqual({
			id: 'ZT-ABC234',
			outletId: 'juanda',
			paymentMode: 'CASHIER',
			state: 'CONFIRMED',
			total: 44000,
			uniqueCode: 17,
			payTotal: 44017,
			expiresAt: 1_800_000_000_000,
			queueNumber: undefined,
			pickupNote: undefined,
			contact: { name: '', whatsapp: '' },
			items: [],
			pickupSlotId: '',
			note: undefined
		});

		const local: Order = {
			id: 'ZT-ABC234',
			outletId: 'juanda',
			state: 'AWAITING_CASHIER',
			total: 44000,
			queueNumber: 4,
			pickupNote: '15 menit lagi',
			contact: { name: 'Rina', whatsapp: '+628123456789' },
			items: [{ menuItemId: 'jus-alpukat', qty: 2, unitPrice: 22000 }],
			pickupSlotId: 'juanda-now',
			note: 'Sedikit es'
		};

		expect(fromPublicOrder(pub, local)).toMatchObject({
			queueNumber: 4,
			pickupNote: '15 menit lagi',
			contact: local.contact,
			items: local.items,
			pickupSlotId: 'juanda-now',
			note: 'Sedikit es'
		});

		expect(
			fromPublicOrder({ ...pub, queueNumber: 12, pickupNote: 'Siap sekarang' }, local)
		).toMatchObject({
			queueNumber: 12,
			pickupNote: 'Siap sekarang'
		});
	});

	it('fetches public order safely across ok, HTTP error, and network failure', async () => {
		const payload: PublicOrder = {
			id: 'ZT-ABC234',
			paymentMode: 'CASHIER',
			outletId: 'juanda',
			state: 'READY',
			total: 22000,
			uniqueCode: 5,
			payTotal: 22005,
			pickupNote: 'Sekarang',
			expiresAt: 1000,
			queueNumber: 9
		};
		const fetchSpy = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(new Response(JSON.stringify(payload), { status: 200 }))
			.mockResolvedValueOnce(new Response(null, { status: 404 }))
			.mockResolvedValueOnce(new Response(null, { status: 503 }))
			.mockRejectedValueOnce(new Error('offline'));

		const controller = new AbortController();
		await expect(fetchPublicOrder('ZT-ABC234/x', controller.signal)).resolves.toEqual({
			kind: 'ok',
			order: payload
		});
		expect(fetchSpy).toHaveBeenCalledWith(
			'/api/orders/ZT-ABC234%2Fx',
			expect.objectContaining({ cache: 'no-store' })
		);
		await expect(fetchPublicOrder('ZT-MISSING', controller.signal)).resolves.toEqual({
			kind: 'missing'
		});
		await expect(fetchPublicOrder('ZT-BUSY', controller.signal)).resolves.toEqual({
			kind: 'offline'
		});
		await expect(fetchPublicOrder('ZT-OFFLINE', controller.signal)).resolves.toEqual({
			kind: 'offline'
		});
	});

	it('computes Google Maps route URLs and formats countdown timers', () => {
		const juanda = getOutlet('juanda')!;
		expect(outletRouteUrl(juanda)).toBe(
			'https://www.google.com/maps/dir/?api=1&destination=-0.4760393,117.1375474'
		);

		const unverifiedWithFallback: Outlet = {
			...juanda,
			coordinates: undefined,
			mapsUrl: 'https://maps.example.test/juanda'
		};
		expect(outletRouteUrl(unverifiedWithFallback)).toBe('https://maps.example.test/juanda');
		expect(
			outletRouteUrl({ ...juanda, coordinates: undefined, mapsUrl: undefined })
		).toBeUndefined();
		expect(outletRouteUrl(undefined)).toBeUndefined();

		expect(formatTimeLeft(125_001, 0)).toBe('2:06');
		expect(formatTimeLeft(65_000, 0)).toBe('1:05');
		expect(formatTimeLeft(5_000, 10_000)).toBe('0:00');
		expect(formatTimeLeft(undefined, 10_000)).toBe('0:00');
	});
});
