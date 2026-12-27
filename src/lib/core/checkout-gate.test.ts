import { describe, expect, it } from 'vitest';
import { checkoutGate, hasQrisOrSim, qrisSimEnabled } from './checkout-gate';
import { getOutlet } from './outlets';
import { staticQrisImage } from './static-qris';

it('membatasi QRIS ke berkas lokal milik outlet yang dikonfigurasi', () => {
	const files = new Set(['/static/qris/juanda.png', '/static/qris/kutilang.webp']);
	const image = (qrisImage?: string) => staticQrisImage({ id: 'juanda', qrisImage }, files);
	expect(image('/qris/juanda.png')).toBe('/qris/juanda.png');
	for (const path of [
		undefined,
		'/qris/juanda.jpeg',
		'/qris/kutilang.webp',
		'https://example.org/qris/juanda.png',
		'/qris/../qris/juanda.png'
	]) {
		expect(image(path)).toBeUndefined();
	}
});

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

describe('simulasi QRIS staging', () => {
	const base = { outletOpen: true, menuVerified: true, availabilityVerified: true };
	it('flag absen => gerbang tetap no_qris', () => {
		for (const f of [undefined, '', '0', 'true', 'yes']) {
			const hasQris = hasQrisOrSim(undefined, qrisSimEnabled(f));
			expect(checkoutGate({ ...base, hasQris })).toEqual({ open: false, reason: 'no_qris' });
		}
	});
	it('QRIS statis Juanda terikat ke berkas yang ikut di-bundle', () => {
		expect(hasQrisOrSim(getOutlet('juanda'), false)).toBe(true);
	});

	it('flag "1" => gerbang terbuka', () => {
		expect(
			checkoutGate({ ...base, hasQris: hasQrisOrSim(undefined, qrisSimEnabled('1')) }).open
		).toBe(true);
	});
	it('flag tidak melewati verifikasi menu', () => {
		expect(checkoutGate({ ...base, menuVerified: false, hasQris: true }).reason).toBe(
			'menu_unverified'
		);
	});
});
