import { describe, it, expect, vi } from 'vitest';
import { checkCartStock, getLiveMenu, type LiveMenu } from './pos-menu';
import type { OrderItem } from '$lib/core/contracts';

const env = { POS_MENU_URL: 'https://pos.test', POS_API_TOKEN: 'fixture-order-key-for-tests-only' };
const outletId = 'juanda';
const menu: LiveMenu = { outletId, items: new Map(), fetchedAt: 0, stockMode: 'tracked' };
const empty = { carts: [], heldIds: [] };
const items: OrderItem[] = [
	{
		menuItemId: 'jus-alpukat',
		posProductId: 'p1',
		qty: 1,
		unitPrice: 24000,
		note: 'catatan privat'
	},
	{
		menuItemId: 'jus-alpukat-jumbo',
		posProductId: 'p2',
		size: 'JUMBO',
		qty: 2,
		unitPrice: 26000,
		addOns: [{ id: 'j', name: 'Jelly', price: 2000 }]
	}
];
describe('stok gabungan sebelum bayar', () => {
	it('mengirim semua baris dan tambahan tanpa catatan atau identitas pelanggan', async () => {
		const send = vi.fn<typeof fetch>(async () =>
			Response.json({ ok: true, outletId, available: false })
		);
		const open = { carts: [[items[0]]], heldIds: ['ZT-ABCDEF'] };
		expect(await checkCartStock(env, menu, items, open, undefined, send)).toBe('sold_out');
		const [url, opts] = send.mock.calls[0];
		expect(url).toBe('https://pos.test/api/public/web-orders/stock?outlet=juanda');
		expect(opts?.method).toBe('POST');
		expect(new Headers(opts?.headers).get('authorization')).toBe('Bearer ' + env.POS_API_TOKEN);
		const first = { productId: 'p1', qty: 1, portion: 'reguler', unitPrice: 24000, addOnIds: [] };
		expect(JSON.parse(String(opts?.body))).toEqual({
			items: [
				first,
				{ productId: 'p2', qty: 2, portion: 'jumbo', unitPrice: 26000, addOnIds: ['j'] }
			],
			held: [[first]],
			heldIds: ['ZT-ABCDEF']
		});
	});
	it('menolak status tak pasti, termasuk POS lama, kecuali stok eksplisit diabaikan', async () => {
		const broken = vi.fn(async () => {
			throw new Error('offline');
		});
		expect(await checkCartStock(env, menu, items, empty, undefined, broken)).toBe('unavailable');
		for (const reply of [
			{ ok: true, available: true, outletId: 'kutilang' },
			{ ok: true, outletId },
			{ ok: true, outletId, available: 'true' }
		]) {
			expect(
				await checkCartStock(env, menu, items, empty, undefined, async () => Response.json(reply))
			).toBe('unavailable');
		}
		expect(
			await checkCartStock(env, menu, items, empty, undefined, async () =>
				Response.json({ ok: true, outletId, available: true })
			)
		).toBe('available');
		for (const mode of [undefined, 'ignored', 'tracked', 'other']) {
			const live = await getLiveMenu(env, outletId, {
				forCheckout: true,
				fetchImpl: async () =>
					Response.json({
						ok: true,
						outletId,
						stockMode: mode,
						items: [{ id: 'p1', name: 'Jus', price: 20000, available: true }]
					})
			});
			expect(live?.stockMode).toBe(mode === 'ignored' ? 'ignored' : 'tracked');
		}
		expect(
			await checkCartStock(env, { ...menu, stockMode: 'ignored' }, items, empty, undefined, broken)
		).toBe('available');
		expect(broken).toHaveBeenCalledTimes(1);
	});
});
