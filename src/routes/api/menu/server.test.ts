import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveMenu, PosMenuItem } from '$lib/core/live-menu';

vi.mock('$lib/data/menu', async (orig) => {
	const m = await orig<typeof import('$lib/data/menu')>();
	return {
		...m,
		MENU: m.MENU.map((i) =>
			i.slug === 'jus-alpukat' ? { ...i, posProductIds: { juanda: 'pos-alpukat' } } : i
		)
	};
});
const getLiveMenu = vi.fn();
vi.mock('$lib/server/pos-menu', () => ({ getLiveMenu: (...a: unknown[]) => getLiveMenu(...a) }));

import { GET } from './+server';

const pos = (over: Partial<PosMenuItem>): PosMenuItem => ({
	name: 'x',
	price: 25000,
	jumboPrice: null,
	available: true,
	...over
});
const menuOf = (list: PosMenuItem[]): LiveMenu => ({
	outletId: 'juanda',
	fetchedAt: 0,
	items: new Map(list.map((p) => [p.name.toLowerCase(), p])),
	byId: new Map(list.filter((p) => p.id).map((p) => [p.id as string, p]))
});
const call = async () => {
	const res = await GET({
		url: new URL('http://x/api/menu?outlet=juanda'),
		platform: undefined
	} as never);
	return (await res.json()) as {
		catalog?: Array<{ id: string; websiteSlug: string | null }>;
		items: Array<{ slug: string; posProductId?: string; name?: string; available: boolean }>;
	};
};

describe('GET /api/menu', () => {
	beforeEach(() => getLiveMenu.mockReset());

	it('produk POS yang diganti nama tetap cocok lewat ID dan membawa nama POS', async () => {
		const renamed = { ...pos({ name: 'Alpukat Segar' }), id: 'pos-alpukat', category: null };
		const extra = { ...pos({ name: 'Camilan Uji' }), id: 'pos-extra', category: 'Camilan' };
		getLiveMenu.mockResolvedValue({ ...menuOf([renamed, extra]), catalog: [renamed, extra] });
		const result = await call();
		expect(result.catalog).toMatchObject([
			{ id: renamed.id, websiteSlug: 'jus-alpukat' },
			{ id: extra.id, websiteSlug: null }
		]);
		const alpukat = result.items.find((i) => i.slug === 'jus-alpukat');
		expect(alpukat).toMatchObject({
			posProductId: 'pos-alpukat',
			name: 'Alpukat Segar',
			available: true
		});
	});

	it('item tanpa pemetaan ID tetap memakai nama', async () => {
		getLiveMenu.mockResolvedValue(menuOf([pos({ id: 'pos-mangga', name: 'Jus Mangga' })]));
		const items = (await call()).items;
		expect(items.find((i) => i.slug === 'jus-mangga')).toMatchObject({
			posProductId: 'pos-mangga',
			name: 'Jus Mangga',
			available: true
		});
		// Alpukat terpetakan ID tapi ID tidak ada di POS: tidak jatuh ke nama.
		expect(items.find((i) => i.slug === 'jus-alpukat')?.available).toBe(false);
	});
});
