import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MENU } from '$lib/data/menu';
import type { LiveMenu, PosCatalogItem } from '$lib/core/live-menu';

const getLiveMenu = vi.hoisted(() => vi.fn());
vi.mock('./pos-menu', async (original) => ({ ...(await original<object>()), getLiveMenu }));
const { displayMenu, publicMenu } = await import('./public-menu');

const [first, second] = MENU;
const product: PosCatalogItem = {
	id: 'p-1',
	name: first.name,
	price: 15_000,
	jumboPrice: 20_000,
	available: true,
	category: 'Jus'
};
const extra: PosCatalogItem = { ...product, id: 'p-2', name: 'Produk khusus outlet' };
const live = (): LiveMenu => ({
	outletId: 'juanda',
	fetchedAt: Date.now(),
	items: new Map([[first.name.toLowerCase(), product]]),
	byId: new Map([
		['p-1', product],
		['p-2', extra]
	]),
	catalog: [product, extra]
});

function platform(cache: { match: unknown; put: unknown }) {
	const waitUntil = vi.fn();
	return {
		waitUntil,
		value: {
			env: { POS_MENU_URL: 'https://pos.test.invalid' },
			ctx: { waitUntil },
			caches: { default: cache }
		} as unknown as App.Platform
	};
}

describe('public menu', () => {
	beforeEach(() => getLiveMenu.mockReset().mockImplementation(async () => live()));
	afterEach(() => vi.restoreAllMocks());

	it('links POS products to website pages and hides items the POS does not sell', async () => {
		const menu = await publicMenu(undefined, live());
		expect(menu.items).toHaveLength(MENU.length);
		expect(menu.items.find((item) => item.slug === first.slug)).toMatchObject({
			posProductId: 'p-1',
			available: true,
			price: 15_000,
			jumboPrice: 20_000
		});
		expect(menu.items.find((item) => item.slug === second.slug)).toMatchObject({
			available: false,
			price: null
		});
		expect(menu.catalog?.map(({ id, websiteSlug }) => [id, websiteSlug])).toEqual([
			['p-1', first.slug],
			['p-2', null]
		]);
	});

	it('stores a fresh copy on a miss and returns null when the POS is unreachable', async () => {
		const put = vi.fn();
		const { value } = platform({ match: async () => undefined, put });
		expect((await displayMenu(value, 'juanda'))?.items).toHaveLength(MENU.length);
		expect(put).toHaveBeenCalledOnce();
		expect(put.mock.calls[0][0]).toContain('/juanda');
		getLiveMenu.mockResolvedValue(null);
		expect(await displayMenu(value, 'juanda')).toBeNull();
		expect(put).toHaveBeenCalledOnce();
	});

	it('serves the saved copy at once and refreshes it in the background only when old', async () => {
		const menu = { items: [], catalog: [] };
		const copy = (age: number) => async () => Response.json({ at: Date.now() - age, menu });
		const recent = platform({ match: copy(1000), put: vi.fn() });
		expect(await displayMenu(recent.value, 'juanda')).toEqual(menu);
		expect(getLiveMenu).not.toHaveBeenCalled();
		const old = platform({ match: copy(10 * 60_000), put: vi.fn() });
		expect(await displayMenu(old.value, 'juanda')).toEqual(menu);
		expect(old.waitUntil).toHaveBeenCalledOnce();
		await old.waitUntil.mock.calls[0][0];
		expect(getLiveMenu).toHaveBeenCalledOnce();
	});

	it('still answers when the cache is broken', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const fail = async () => {
			throw new Error('cache down');
		};
		const { value } = platform({ match: fail, put: fail });
		expect((await displayMenu(value, 'juanda'))?.items).toHaveLength(MENU.length);
	});
});
