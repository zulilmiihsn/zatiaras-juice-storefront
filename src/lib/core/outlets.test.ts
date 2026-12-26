import { describe, expect, it } from 'vitest';
import {
	canAcceptWebOrders,
	formatOutletHours,
	getCity,
	getOutlet,
	isValidOutletId,
	OUTLETS
} from './outlets';

describe('outlets', () => {
	it('finds known outlets and returns undefined for unknown ids', () => {
		expect(getOutlet('juanda')?.name).toBe('Juanda');
		expect(getOutlet('merah-delima')?.cityId).toBe('berau');
		expect(getOutlet('non-existent')).toBeUndefined();
	});

	it('finds known cities and returns undefined for unknown ids', () => {
		expect(getCity('samarinda')?.name).toBe('Samarinda');
		expect(getCity('berau')?.name).toBe('Berau');
		expect(getCity('balikpapan')?.name).toBe('Balikpapan');
		expect(getCity('jakarta')).toBeUndefined();
	});

	it('validates outlet ids accurately', () => {
		for (const outlet of OUTLETS) {
			expect(isValidOutletId(outlet.id)).toBe(true);
		}
		expect(isValidOutletId('slamet-riyadi')).toBe(false);
		expect(isValidOutletId('')).toBe(false);
	});

	it('formats known outlet hours and preserves custom strings', () => {
		expect(formatOutletHours('Mon-Sun 07:00-23:00')).toBe('Setiap hari · 07.00–23.00');
		expect(formatOutletHours('Mon-Sun 08:00-22:00')).toBe('Setiap hari · 08.00–22.00');
		expect(formatOutletHours('Mon-Sat 07:00-22:00; Sunday closed')).toBe(
			'Senin–Sabtu · 07.00–22.00 · Minggu libur'
		);
		expect(formatOutletHours('VERIFY pending owner confirmation')).toBe('Jam buka menyusul');
		expect(formatOutletHours('08:00-22:00 WITA')).toBe('08:00-22:00 WITA');
	});

	it('mengikat QRIS statis hanya ke outlet yang sudah terverifikasi', () => {
		expect(getOutlet('juanda')?.qrisImage).toBe('/qris/juanda.png');
		for (const outlet of OUTLETS.filter((o) => o.id !== 'juanda')) {
			expect(outlet.qrisImage).toBeUndefined();
		}
	});

	it('checks canAcceptWebOrders against acceptsWebOrders and load', () => {
		const juanda = getOutlet('juanda')!;
		const wahid = getOutlet('wahid-hasyim')!;
		expect(canAcceptWebOrders(juanda)).toBe(true);
		expect(canAcceptWebOrders({ ...juanda, load: 'BUSY' })).toBe(true);
		expect(canAcceptWebOrders({ ...juanda, load: 'PAUSED' })).toBe(false);
		expect(canAcceptWebOrders(wahid)).toBe(false);
		expect(canAcceptWebOrders({ ...wahid, acceptsWebOrders: true, load: 'PAUSED' })).toBe(false);
	});
});
