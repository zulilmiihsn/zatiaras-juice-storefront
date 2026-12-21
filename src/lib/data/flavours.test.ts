import { describe, expect, it } from 'vitest';
import { flavourFor } from './flavours';

describe('flavourFor', () => {
	it('matches known menu slugs and respects first-word priority', () => {
		expect(flavourFor('jus-alpukat')).toEqual({ field: '#cde48d', tone: '#33570c' });
		expect(flavourFor('alpukat-mix-durian')).toEqual({ field: '#cde48d', tone: '#33570c' });
		expect(flavourFor('jus-mangga')).toEqual({ field: '#ffd56b', tone: '#b83c0a' });
		expect(flavourFor('jus-naga')).toEqual({ field: '#ffc1dd', tone: '#a10d55' });
	});

	it('maps hero-signature to CHOCO palette', () => {
		expect(flavourFor('hero-signature')).toEqual({ field: '#efcbb0', tone: '#6b3a1f' });
		expect(flavourFor('unknown', 'hero-signature')).toEqual({ field: '#efcbb0', tone: '#6b3a1f' });
	});

	it('falls back to POS-only item name when slug has no keyword match', () => {
		expect(flavourFor('pos:item-1', 'Es Sirsak Segar')).toEqual({
			field: '#e9efd9',
			tone: '#3d5a34'
		});
		expect(flavourFor('pos:item-2', 'Jus Jambu Merah')).toEqual({
			field: '#ffc7cb',
			tone: '#b82132'
		});
		expect(flavourFor('pos:item-3', 'Honey Lemon Dingin')).toEqual({
			field: '#f6eda0',
			tone: '#6c6100'
		});
	});

	it('falls back to MIXED when neither slug nor name matches', () => {
		const mixed = { field: '#ffd6e8', tone: '#b80057' };
		expect(flavourFor('pos:custom-drink', 'Minuman Rahasia')).toEqual(mixed);
		expect(flavourFor('tidak-dikenal')).toEqual(mixed);
		expect(flavourFor('')).toEqual(mixed);
	});
});
