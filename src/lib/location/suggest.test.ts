import { describe, expect, it } from 'vitest';
import {
	CITIES,
	OUTLETS,
	getOutlet,
	getOutletsByCity,
	suggestCityFromLabel
} from '$lib/core/outlets';
import {
	haversineKm,
	nearestCityFromCoords,
	resolveSuggestedCityId,
	suggestFromCf
} from '$lib/location/suggest';

describe('multi-city outlets', () => {
	it('4 outlet aktif di 3 kota', () => {
		expect(OUTLETS.map((o) => o.id).sort()).toEqual(
			['juanda', 'kutilang', 'merah-delima', 'wahid-hasyim'].sort()
		);
		expect(CITIES.map((c) => c.id).sort()).toEqual(['balikpapan', 'berau', 'samarinda'].sort());
	});

	it('grouping kota benar', () => {
		expect(
			getOutletsByCity('samarinda')
				.map((o) => o.id)
				.sort()
		).toEqual(['juanda', 'wahid-hasyim'].sort());
		expect(getOutletsByCity('berau').map((o) => o.id)).toEqual(['merah-delima']);
		expect(
			getOutletsByCity('balikpapan')
				.map((o) => o.id)
				.sort()
		).toEqual(['kutilang']);
	});

	it('semua outlet punya alamat dan jam buka terverifikasi', () => {
		expect(getOutlet('kutilang')?.hours).toBe('Mon-Sun 07:00-23:30');
		expect(getOutlet('kutilang')?.verified).toBe(true);
		expect(getOutlet('kutilang')?.address).toContain('Kutilang Raya');
		expect(getOutlet('wahid-hasyim')?.hours).toBe('Mon-Sun 07:00-22:00');
		expect(getOutlet('wahid-hasyim')?.address).toContain('Jl. M. Yamin');
		expect(getOutlet('wahid-hasyim')?.address).toContain('Widya Gama Mahakam');
	});

	it('outlet terverifikasi punya fakta operasional (research 2026-09-25)', () => {
		const md = getOutlet('merah-delima');
		expect(md?.verified).toBe(true);
		expect(md?.address).toContain('Merah Delima');
		expect(md?.hours).toContain('22:00');
		const juanda = getOutlet('juanda');
		expect(juanda?.address).toContain('Juanda');
		expect(juanda?.address).toContain('Air Hitam');
	});

	it('saran IP tidak lock outlet, hanya kota', () => {
		const s = suggestFromCf({ city: 'Balikpapan' });
		expect(s?.city?.id).toBe('balikpapan');
		expect(s?.outlets.map((o) => o.id).sort()).toEqual(['kutilang']);
		expect(suggestCityFromLabel('Tanjung Redeb')).toBeDefined();
		expect(suggestFromCf({ city: 'Jakarta' })?.outlets).toEqual([]);
	});

	it('kota awal dari IP, null bila tidak dikenal', () => {
		const none = new URLSearchParams();
		expect(resolveSuggestedCityId(none, 'Balikpapan', 'East Kalimantan')).toBe('balikpapan');
		expect(resolveSuggestedCityId(none, 'Tanjung Redeb', null)).toBe('berau');
		expect(resolveSuggestedCityId(none, 'Jakarta', 'Jakarta')).toBeNull();
		expect(resolveSuggestedCityId(none, null, null)).toBeNull();
	});

	it('haversine wajar samarinda-berau', () => {
		const d = haversineKm(-0.5021, 117.1536, 2.1406, 117.5186);
		expect(d).toBeGreaterThan(250);
		expect(d).toBeLessThan(350);
	});

	it('koordinat kasar -> saran kota, bukan outlet', () => {
		expect(nearestCityFromCoords(-0.5, 117.15)?.id).toBe('samarinda');
		expect(nearestCityFromCoords(2.14, 117.52)?.id).toBe('berau');
		expect(nearestCityFromCoords(-2.19, 117.37)?.id).not.toBe('berau');
		expect(nearestCityFromCoords(-1.265, 116.83)?.id).toBe('balikpapan');
	});

	it('di luar kalimantan -> null, fallback manual', () => {
		expect(nearestCityFromCoords(-6.2, 106.8)).toBeUndefined();
	});
});
