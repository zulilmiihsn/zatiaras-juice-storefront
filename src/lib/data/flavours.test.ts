import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flavourFor } from './flavours';

describe('flavourFor', () => {
	it('matches known menu slugs and respects first-word priority', () => {
		expect(flavourFor('jus-alpukat')).toMatchObject({ field: '#cde48d', tone: '#33570c' });
		expect(flavourFor('alpukat-mix-durian')).toMatchObject({ field: '#cde48d', tone: '#33570c' });
		expect(flavourFor('jus-mangga')).toMatchObject({ field: '#ffd56b', tone: '#b83c0a' });
		expect(flavourFor('jus-naga')).toMatchObject({ field: '#ffc1dd', tone: '#a10d55' });
	});

	it('gives every flavour an existing placeholder cup', () => {
		for (const name of [
			'alpukat',
			'matcha',
			'pir',
			'kelapa',
			'blueberry',
			'milo',
			'wortel',
			'tidak-dikenal'
		])
			for (const size of ['', '-lg'])
				expect(existsSync(`static/images/placeholder/${flavourFor(name).cup}${size}.webp`)).toBe(
					true
				);
	});

	it('maps hero-signature to CHOCO palette', () => {
		expect(flavourFor('hero-signature')).toMatchObject({ field: '#efcbb0', tone: '#6b3a1f' });
		expect(flavourFor('unknown', 'hero-signature')).toMatchObject({
			field: '#efcbb0',
			tone: '#6b3a1f'
		});
	});

	it('falls back to POS-only item name when slug has no keyword match', () => {
		expect(flavourFor('pos:item-1', 'Es Sirsak Segar')).toMatchObject({
			field: '#e9efd9',
			tone: '#3d5a34'
		});
		expect(flavourFor('pos:item-2', 'Jus Jambu Merah')).toMatchObject({
			field: '#ffc7cb',
			tone: '#b82132'
		});
		expect(flavourFor('pos:item-3', 'Honey Lemon Dingin')).toMatchObject({
			field: '#f6eda0',
			tone: '#6c6100'
		});
	});

	it('falls back to MIXED when neither slug nor name matches', () => {
		const mixed = { field: '#ffd6e8', tone: '#b80057' };
		expect(flavourFor('pos:custom-drink', 'Minuman Rahasia')).toMatchObject(mixed);
		expect(flavourFor('tidak-dikenal')).toMatchObject(mixed);
		expect(flavourFor('')).toMatchObject(mixed);
	});
});
