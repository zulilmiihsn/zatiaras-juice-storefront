import { describe, expect, it } from 'vitest';
import { AVAILABILITY_VERIFIED, MENU, MENU_VERIFIED, getMenuItem } from './menu';
import { canonical, productJsonLd, localBusinessJsonLd } from '../seo';
import { getOutlet } from '../core/outlets';

describe('discovery data', () => {
	it('harga terverifikasi, ketersediaan belum', () => {
		expect(MENU.length).toBeGreaterThan(0);
		expect(getMenuItem('hero-signature')?.hero).toBe(true);
		expect(MENU_VERIFIED).toBe(true);
		expect(AVAILABILITY_VERIFIED).toBe(false);
	});

	it('canonical + jsonld valid', () => {
		expect(canonical('/menu')).toContain('/menu');
		expect(() =>
			JSON.parse(
				productJsonLd({
					name: 'x',
					description: 'y',
					url: canonical('/menu/x'),
					offer: { price: 1, availability: 'InStock' }
				})
			)
		).not.toThrow();
		expect(() => JSON.parse(localBusinessJsonLd(getOutlet('juanda')!))).not.toThrow();
	});
});
