import { describe, expect, it } from 'vitest';
import { checkoutGate } from './checkout-gate';

describe('checkoutGate', () => {
	it('terbuka hanya bila menu, ketersediaan, dan QRIS outlet semuanya siap', () => {
		expect(checkoutGate({ menuVerified: true, availabilityVerified: true, hasQris: true }).open).toBe(true);
		expect(checkoutGate({ menuVerified: true, availabilityVerified: false, hasQris: true })).toEqual({
			open: false,
			reason: 'availability_unverified'
		});
		expect(checkoutGate({ menuVerified: true, availabilityVerified: true, hasQris: false }).reason).toBe('no_qris');
		expect(checkoutGate({ menuVerified: false, availabilityVerified: true, hasQris: true }).reason).toBe(
			'menu_unverified'
		);
	});
});

import { hasQrisOrSim, qrisSimEnabled } from './checkout-gate';

describe('simulasi QRIS staging', () => {
	const base = { menuVerified: true, availabilityVerified: true };
	it('flag absen => gerbang tetap no_qris', () => {
		for (const f of [undefined, '', '0', 'true', 'yes']) {
			const hasQris = hasQrisOrSim(undefined, qrisSimEnabled(f));
			expect(checkoutGate({ ...base, hasQris })).toEqual({ open: false, reason: 'no_qris' });
		}
	});
	it('flag "1" => gerbang terbuka', () => {
		expect(checkoutGate({ ...base, hasQris: hasQrisOrSim(undefined, qrisSimEnabled('1')) }).open).toBe(true);
	});
	it('flag tidak melewati verifikasi menu', () => {
		expect(checkoutGate({ menuVerified: false, availabilityVerified: true, hasQris: true }).reason).toBe('menu_unverified');
	});
});
