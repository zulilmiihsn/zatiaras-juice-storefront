import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FRESH_MS, STALE_MS, clearMenuCache, getLiveMenu, type MenuEnv } from './pos-menu';

const env: MenuEnv = { POS_MENU_URL: 'https://pos.example.test', POS_API_TOKEN: 'x'.repeat(24) };
const payload = {
	ok: true,
	outletId: 'juanda',
	items: [
		{ name: 'Jus Alpukat', price: 24000, jumboPrice: 31000, available: true },
		{ name: 'jus  mangga', price: 20000, jumboPrice: null, available: false },
		{ name: 'Ganda', price: 1000, jumboPrice: null, available: true },
		{ name: 'GANDA', price: 2000, jumboPrice: null, available: true },
		{ name: 'Rusak', price: -5, available: true }
	]
};
const ok = (outletId = 'juanda') => Response.json({ ...payload, outletId });

beforeEach(() => clearMenuCache());

describe('getLiveMenu', () => {
	it('menyimpan batas stok untuk checkout saja dan menerima produk lama tanpa batas', async () => {
		const items = [
			{ ...payload.items[0], id: 'tracked', availableQty: 1 },
			{ ...payload.items[1], id: 'legacy' }
		];
		const menu = await getLiveMenu(env, 'juanda', {
			fetchImpl: async () => Response.json({ ...payload, items })
		});
		expect(menu?.trackedStockById).toEqual(new Map([['tracked', 1]]));
		expect(menu?.catalog).toHaveLength(2);
		expect(menu?.catalog?.[0]).not.toHaveProperty('availableQty');
		expect(menu?.items.get('jus alpukat')).not.toHaveProperty('availableQty');
	});

	it.each([-1, 1.5, '1', null])('menolak batas stok POS yang rusak (%s)', async (availableQty) => {
		const items = [{ ...payload.items[0], id: 'tracked', availableQty }];
		expect(
			await getLiveMenu(env, 'juanda', {
				forCheckout: true,
				fetchImpl: async () => Response.json({ ...payload, items })
			})
		).toBeNull();
	});

	it('checkout memeriksa POS lagi dan menolak cache saat POS gagal', async () => {
		const fetchImpl = vi.fn(async () => ok());
		await getLiveMenu(env, 'juanda', { fetchImpl, now: 1000 });
		fetchImpl.mockResolvedValueOnce(new Response(null, { status: 503 }));
		expect(
			await getLiveMenu(env, 'juanda', { fetchImpl, now: 1001, forCheckout: true })
		).toBeNull();
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it('null bila belum tersambung atau URL bukan HTTPS', async () => {
		expect(await getLiveMenu(undefined, 'juanda')).toBeNull();
		expect(await getLiveMenu({ ...env, POS_API_TOKEN: 'pendek' }, 'juanda')).toBeNull();
		expect(
			await getLiveMenu({ ...env, POS_MENU_URL: 'http://pos.example.test' }, 'juanda')
		).toBeNull();
	});

	it('mengurai menu: nama dinormalisasi, nama ganda = null, data rusak dibuang', async () => {
		const fetchImpl = vi.fn(async () => ok());
		const menu = await getLiveMenu(env, 'juanda', { fetchImpl, now: 1000 });
		expect(menu?.items.get('jus alpukat')).toMatchObject({
			price: 24000,
			jumboPrice: 31000,
			available: true
		});
		expect(menu?.items.get('jus mangga')?.available).toBe(false);
		expect(menu?.items.get('ganda')).toBeNull();
		expect(menu?.items.has('rusak')).toBe(false);
		const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('https://pos.example.test/api/public/menu?outlet=juanda');
		expect((init.headers as Record<string, string>).authorization).toBe(
			`Bearer ${env.POS_API_TOKEN}`
		);
	});

	it('menyimpan produk berdasarkan ID untuk katalog, tanpa mengizinkan nama ganda dipesan', async () => {
		const items = payload.items.slice(0, 4).map((item, index) => ({
			...item,
			id: `pos-${index}`,
			category: index > 1 ? 'Camilan' : null
		}));
		const menu = await getLiveMenu(env, 'juanda', {
			fetchImpl: async () => Response.json({ ...payload, items })
		});
		expect(menu?.catalog?.map(({ id }) => id)).toEqual(['pos-0', 'pos-1', 'pos-2', 'pos-3']);
		expect(menu?.catalog?.[2]?.category).toBe('Camilan');
		expect(menu?.items.get('ganda')).toBeNull();
	});

	it('perubahan revisi melewati cache, pembacaan revisi sama tetap hemat', async () => {
		const fetchImpl = vi.fn(async () => ok());
		const opts = { fetchImpl, refresh: true, now: 1000, revision: 'first' };
		await getLiveMenu(env, 'juanda', opts);
		await getLiveMenu(env, 'juanda', { ...opts, now: 1100 });
		expect(fetchImpl).toHaveBeenCalledTimes(1);
		await getLiveMenu(env, 'juanda', { ...opts, now: 1200, revision: 'second' });
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it('cache: satu pengambilan dalam FRESH_MS, ambil ulang sesudahnya (hemat baca D1 POS)', async () => {
		const fetchImpl = vi.fn(async (input: string) =>
			ok(new URL(input).searchParams.get('outlet')!)
		);
		await getLiveMenu(env, 'juanda', { fetchImpl, now: 0 });
		await getLiveMenu(env, 'juanda', { fetchImpl, now: FRESH_MS - 1 });
		expect(fetchImpl).toHaveBeenCalledTimes(1);
		await getLiveMenu(env, 'juanda', { fetchImpl, now: FRESH_MS + 1 });
		expect(fetchImpl).toHaveBeenCalledTimes(2);
		await getLiveMenu(env, 'merah-delima', { fetchImpl, now: 0 });
		expect(fetchImpl).toHaveBeenCalledTimes(3); // cache per outlet
	});

	it('POS mati: pakai cache lama sampai STALE_MS, setelah itu null', async () => {
		await getLiveMenu(env, 'juanda', { fetchImpl: async () => ok(), now: 0 });
		const down = async () => {
			throw new Error('jaringan mati');
		};
		const stale = await getLiveMenu(env, 'juanda', { fetchImpl: down, now: STALE_MS - 1 });
		expect(stale?.items.size).toBeGreaterThan(0);
		expect(await getLiveMenu(env, 'juanda', { fetchImpl: down, now: STALE_MS + 1 })).toBeNull();
	});

	it('outlet tidak dikenal langsung null tanpa memanggil POS', async () => {
		const fetchImpl = vi.fn(async () => ok());
		expect(await getLiveMenu(env, 'outlet-palsu', { fetchImpl })).toBeNull();
		expect(fetchImpl).not.toHaveBeenCalled();
	});

	it('tidak memakai menu outlet lain untuk outlet yang dipilih', async () => {
		expect(
			await getLiveMenu(env, 'juanda', { fetchImpl: async () => ok('merah-delima') })
		).toBeNull();
	});

	it('coalesces concurrent browsing fetches for the same outlet while bypassing forCheckout', async () => {
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const fetchImpl = vi.fn(async (input: string) => {
			const outlet = new URL(input).searchParams.get('outlet')!;
			if (outlet === 'juanda') await gate;
			return ok(outlet);
		});
		const first = getLiveMenu(env, 'juanda', { fetchImpl, now: 1000 });
		const second = getLiveMenu(env, 'juanda', { fetchImpl, now: 1001 });
		const checkout = getLiveMenu(env, 'juanda', { fetchImpl, now: 1002, forCheckout: true });
		const other = getLiveMenu(env, 'kutilang', { fetchImpl, now: 1000 });
		release();
		const [a, b, c, d] = await Promise.all([first, second, checkout, other]);
		expect(a).toBe(b);
		expect(c?.outletId).toBe('juanda');
		expect(d?.outletId).toBe('kutilang');
		// 1 shared browsing fetch for juanda + 1 uncoalesced checkout fetch + 1 fetch for kutilang.
		expect(fetchImpl).toHaveBeenCalledTimes(3);
	});

	it('respons 401/tak valid tidak pernah dianggap menu', async () => {
		expect(
			await getLiveMenu(env, 'juanda', {
				fetchImpl: async () => new Response('{}', { status: 401 })
			})
		).toBeNull();
		expect(
			await getLiveMenu(env, 'juanda', { fetchImpl: async () => Response.json({ x: 1 }) })
		).toBeNull();
	});
});
