import { describe, expect, it } from 'vitest';
import {
	isFoodCategory,
	isPosImageKey,
	matchPosItem,
	menuKey,
	posImagePath,
	posLineId,
	type LiveMenu,
	type PosMenuItem
} from './live-menu';

describe('live-menu', () => {
	it('recognises the snack categories of every outlet as food', () => {
		expect(isFoodCategory('Camilan')).toBe(true);
		expect(isFoodCategory(' Camilan  dan Pencuci Mulut')).toBe(true);
		expect(isFoodCategory('Aneka Jus Mix')).toBe(false);
		expect(isFoodCategory(null)).toBe(false);
	});

	it('builds encoded posLineId', () => {
		expect(posLineId('abc-123')).toBe('pos:abc-123');
		expect(posLineId('item/1 with space')).toBe('pos:item%2F1%20with%20space');
	});

	it('validates isPosImageKey strictly', () => {
		expect(isPosImageKey('produk/outlet_1/550e8400-e29b-41d4-a716-446655440000.webp')).toBe(true);
		expect(isPosImageKey('produk/juanda/abc123.jpg')).toBe(true);
		expect(isPosImageKey('produk/juanda/abc123.PNG')).toBe(true);

		expect(isPosImageKey('produk/juanda/abc123.gif')).toBe(false);
		expect(isPosImageKey('produk/juanda/abc123.svg')).toBe(false);
		expect(isPosImageKey('other/juanda/abc123.jpg')).toBe(false);
		expect(isPosImageKey('produk/../abc123.jpg')).toBe(false);
		expect(isPosImageKey('produk/juanda/not_hex_zz.jpg')).toBe(false);
		expect(isPosImageKey(null)).toBe(false);
		expect(isPosImageKey(undefined)).toBe(false);
		expect(isPosImageKey(42)).toBe(false);
	});

	it('encodes posImagePath when key is present', () => {
		expect(posImagePath(undefined)).toBeUndefined();
		expect(posImagePath('')).toBeUndefined();
		expect(posImagePath('produk/juanda/123.webp')).toBe(
			'/api/menu/image?key=produk%2Fjuanda%2F123.webp'
		);
	});

	it('normalizes menuKey by trimming, lowercasing, and collapsing whitespace', () => {
		expect(menuKey('  Jus   Alpukat\tSpesial  ')).toBe('jus alpukat spesial');
		expect(menuKey('ALPUKAT KOCOK')).toBe('alpukat kocok');
	});

	it('matches POS items by posProductId first without falling back to name', () => {
		const byName: PosMenuItem = {
			name: 'Jus Alpukat',
			price: 22000,
			jumboPrice: 30000,
			available: true
		};
		const byIdItem: PosMenuItem = {
			id: 'pos-1',
			name: 'Jus Alpukat Baru',
			price: 24000,
			jumboPrice: null,
			available: true
		};
		const live: LiveMenu = {
			outletId: 'juanda',
			fetchedAt: 1000,
			items: new Map<string, PosMenuItem | null>([
				['jus alpukat', byName],
				['duplikat', null]
			]),
			byId: new Map<string, PosMenuItem | null>([['pos-1', byIdItem]])
		};

		expect(matchPosItem(live, { name: 'Jus Alpukat' }, 'pos-1')).toBe(byIdItem);
		expect(matchPosItem(live, { name: 'Jus Alpukat' }, 'missing-id')).toBeUndefined();
		expect(matchPosItem(live, { name: '  jus   alpukat ' })).toBe(byName);
		expect(matchPosItem(live, { name: 'Duplikat' })).toBeNull();
		expect(matchPosItem(live, { name: 'Tidak Ada' })).toBeUndefined();
	});
});
