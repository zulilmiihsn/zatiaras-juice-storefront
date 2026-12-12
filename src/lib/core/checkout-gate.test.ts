import { describe, expect, it } from 'vitest';
import { checkoutGate } from './checkout-gate';

const ready = { outletOpen: true, menuVerified: true, availabilityVerified: true, hasQris: true };

describe('checkoutGate', () => {
	it('terbuka hanya bila outlet, menu, ketersediaan, dan QRIS outlet semuanya siap', () => {
		expect(checkoutGate(ready).open).toBe(true);
		expect(checkoutGate({ ...ready, availabilityVerified: false })).toEqual({
			open: false,
			reason: 'availability_unverified'
		});
		expect(checkoutGate({ ...ready, hasQris: false }).reason).toBe('no_qris');
		expect(checkoutGate({ ...ready, menuVerified: false }).reason).toBe('menu_unverified');
	});

	it('outlet yang tidak menerima pesanan web tertutup lebih dulu', () => {
		expect(checkoutGate({ ...ready, outletOpen: false })).toEqual({
			open: false,
			reason: 'outlet_closed'
		});
	});
});
