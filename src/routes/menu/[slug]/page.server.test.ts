import { describe, expect, it, vi } from 'vitest';

const getLiveMenu = vi.fn();
vi.mock('$lib/server/pos-menu', () => ({ getLiveMenu: (...a: unknown[]) => getLiveMenu(...a) }));

import { load } from './+page.server';

const run = (isDataRequest = false) =>
	load({ params: { slug: 'jus-alpukat' }, platform: undefined, isDataRequest } as never);

describe('penawaran produk di HTML awal', () => {
	it('memakai harga POS', async () => {
		const pos = { name: 'Jus Alpukat', price: 20000, jumboPrice: null, available: true };
		getLiveMenu.mockResolvedValue({
			outletId: 'juanda',
			fetchedAt: 0,
			items: new Map([['jus alpukat', pos]]),
			byId: new Map()
		});
		expect(await run()).toMatchObject({ offer: { price: 20000, available: true } });
	});

	it('kosong saat POS tak terjangkau dan tidak memanggil POS saat navigasi browser', async () => {
		getLiveMenu.mockReset().mockResolvedValue(null);
		expect(await run()).toEqual({ offer: undefined });
		expect(await run(true)).toEqual({ offer: undefined });
		expect(getLiveMenu).toHaveBeenCalledTimes(1);
	});
});
