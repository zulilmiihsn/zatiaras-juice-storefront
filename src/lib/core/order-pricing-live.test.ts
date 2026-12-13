import { describe, expect, it, vi } from 'vitest';

// Ketersediaan statis BELUM terverifikasi: pemesanan hanya boleh terbuka lewat menu hidup POS.
vi.mock('$lib/data/menu', async (orig) => {
	const m = await orig<typeof import('$lib/data/menu')>();
	return { ...m, MENU_VERIFIED: true, AVAILABILITY_VERIFIED: false };
});

import { priceOrder, type OrderRequest } from './order-pricing';
import { menuKey, type LiveMenu, type PosMenuItem } from './live-menu';

const now = new Date('2026-11-16T03:00:00Z');
const req: OrderRequest = {
	outletId: 'juanda',
	name: 'Iil',
	pickupChoiceId: '15',
	items: [{ slug: 'jus-alpukat', qty: 2 }]
};
const live = (entries: Array<PosMenuItem | null>, names = ['Jus Alpukat']): LiveMenu => ({
	outletId: 'juanda',
	fetchedAt: 0,
	items: new Map(entries.map((e, i) => [menuKey(e?.name ?? names[i]), e]))
});
const item = (over: Partial<PosMenuItem> = {}): PosMenuItem => ({
	name: 'Jus  Alpukat', // spasi ganda di POS tetap cocok
	price: 24000,
	jumboPrice: null,
	available: true,
	...over
});

describe('priceOrder dengan menu hidup POS', () => {
	it('menerima produk POS tanpa slug dan menghitung harga dari ID walau namanya sama', () => {
		const juice = item({ id: 'juice', name: 'Jus Uji', price: 10000, jumboPrice: 17500 });
		const other = { ...juice, id: 'other', price: 5000 };
		const menu = {
			...live([null], ['Jus Uji']),
			byId: new Map([
				['juice', juice],
				['other', other]
			])
		};
		const order = { ...req, items: [{ posProductId: 'juice', qty: 2, expectedUnitPrice: 10000 }] };
		expect(priceOrder(order, now, menu, new Map())).toMatchObject({
			ok: true,
			total: 20000,
			items: [{ menuItemId: 'pos:juice', posProductId: 'juice', name: 'Jus Uji', unitPrice: 10000 }]
		});
		expect(
			priceOrder({ ...req, items: [{ posProductId: 'juice', qty: 1, size: 'JUMBO' }] }, now, menu)
		).toMatchObject({ ok: true, total: 17500 });
		expect(priceOrder({ ...order, outletId: 'merah-delima' }, now, menu)).toMatchObject({
			ok: false
		});
		expect(
			priceOrder({ ...req, items: [{ ...order.items[0], expectedUnitPrice: 1 }] }, now, menu)
		).toEqual({ ok: false, error: 'price_changed' });
		for (const invalid of [null, undefined, { ...juice, available: false }]) {
			const byId = invalid === undefined ? new Map() : new Map([['juice', invalid]]);
			expect(priceOrder(order, now, { ...menu, byId })).toEqual({
				ok: false,
				error: 'item_sold_out'
			});
		}
	});

	it('tetap tertutup tanpa menu hidup (perilaku lama)', () => {
		expect(priceOrder(req, now)).toEqual({ ok: false, error: 'ordering_closed' });
		expect(priceOrder(req, now, null)).toEqual({ ok: false, error: 'ordering_closed' });
	});

	it('memakai harga POS, bukan harga file menu web', () => {
		const r = priceOrder(req, now, live([item()]));
		expect(r.ok && r.items[0].unitPrice).toBe(24000);
		expect(r.ok && r.total).toBe(48000);
	});

	it('Jumbo: harga jumbo POS bila ada, tolak bila tidak', () => {
		const jumbo: OrderRequest = { ...req, items: [{ slug: 'jus-alpukat', qty: 1, size: 'JUMBO' }] };
		const withPos = priceOrder(jumbo, now, live([item({ jumboPrice: 31000 })]));
		expect(withPos.ok && withPos.total).toBe(31000);
		const fallback = priceOrder(jumbo, now, live([item()]));
		expect(fallback).toEqual({ ok: false, error: 'option_invalid' });
	});

	it('memakai ID POS yang dipilih walau nama berubah dan menolak ID dari outlet lain', () => {
		const renamed = { ...item(), id: 'pos-alpukat', name: 'Alpukat Segar' };
		const menu = { ...live([renamed]), byId: new Map([[renamed.id, renamed]]) };
		const selected = { ...req, items: [{ slug: 'jus-alpukat', qty: 1, posProductId: renamed.id }] };
		expect(priceOrder(selected, now, menu)).toMatchObject({
			ok: true,
			items: [{ menuItemId: 'jus-alpukat', posProductId: renamed.id, name: renamed.name }]
		});
		expect(
			priceOrder(
				{
					...selected,
					items: [{ ...selected.items[0], posProductId: 'other-outlet' }]
				},
				now,
				menu
			)
		).toEqual({ ok: false, error: 'item_sold_out' });
	});

	it('menu habis, nonaktif (tidak ada di POS), atau ambigu ditolak', () => {
		expect(priceOrder(req, now, live([item({ available: false })]))).toEqual({
			ok: false,
			error: 'item_sold_out'
		});
		expect(priceOrder(req, now, live([]))).toEqual({ ok: false, error: 'item_sold_out' });
		expect(priceOrder(req, now, live([null]))).toEqual({ ok: false, error: 'item_sold_out' });
	});
});
