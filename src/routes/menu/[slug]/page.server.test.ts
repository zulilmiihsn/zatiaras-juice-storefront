import { beforeEach, describe, expect, it, vi } from 'vitest';

const getLiveMenu = vi.fn();
vi.mock('$lib/server/pos-menu', () => ({ getLiveMenu: (...a: unknown[]) => getLiveMenu(...a) }));

import { load } from './+page.server';

const run = (isDataRequest = false, platform?: unknown) =>
	load({ params: { slug: 'jus-alpukat' }, platform, isDataRequest } as never) as Promise<{
		branches: unknown;
		first: unknown;
	}>;
const pos = { id: 'p1', name: 'Jus Alpukat', price: 20000, jumboPrice: 28000, available: true };
const liveFor = (outletId: string) => ({
	outletId,
	fetchedAt: Date.now(),
	items: new Map([['jus alpukat', pos]]),
	byId: new Map([['p1', pos]])
});

describe('harga produk di HTML awal', () => {
	beforeEach(() => void getLiveMenu.mockReset());

	it('memuat harga POS tiap outlet yang menjualnya dan memilih outlet pertama yang punya', async () => {
		getLiveMenu.mockImplementation(async (_env, id) => (id === 'juanda' ? null : liveFor(id)));
		const data = await run();
		expect(data.branches).toMatchObject([
			{ id: 'merah-delima', price: 20000, jumboPrice: 28000, available: true },
			{ id: 'kutilang', price: 20000 }
		]);
		expect(data.first).toMatchObject({ id: 'merah-delima', menu: { items: expect.any(Array) } });
	});

	it('tanpa harga saat POS tak terjangkau', async () => {
		getLiveMenu.mockResolvedValue(null);
		expect(await run()).toEqual({ branches: [], first: null });
	});

	it('navigasi browser tidak menunggu POS', async () => {
		getLiveMenu.mockReturnValue(new Promise(() => {}));
		const data = await run(true);
		expect(data.first).toBeNull();
		expect(data.branches).toBeInstanceOf(Promise);
	});

	it('memakai salinan tersimpan tanpa menunggu POS, lalu menyegarkannya bila sudah lama', async () => {
		const stored = new Map<string, Response>();
		const waiting: Promise<unknown>[] = [];
		const platform = {
			env: { POS_MENU_URL: 'https://pos.test' },
			ctx: { waitUntil: (p: Promise<unknown>) => waiting.push(p) },
			caches: {
				default: {
					match: async (key: string) => stored.get(key)?.clone(),
					put: async (key: string, value: Response) => void stored.set(key, value)
				}
			}
		};
		getLiveMenu.mockImplementation(async (_env, id) => ({
			...liveFor(id),
			fetchedAt: Date.now() - 600_000
		}));
		await run(false, platform);
		expect(stored.size).toBe(3);

		getLiveMenu.mockReset().mockResolvedValue(null);
		expect((await run(false, platform)).branches).toHaveLength(3);
		expect(waiting).toHaveLength(3);
		await Promise.all(waiting);
	});
});
