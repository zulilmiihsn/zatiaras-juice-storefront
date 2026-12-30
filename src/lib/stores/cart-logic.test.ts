import { describe, expect, it } from 'vitest';
import {
	CART_TTL_MS,
	cartExpired,
	addLine,
	lineKey,
	revalidateForOutlet,
	setQty,
	subtotal,
	tryAddLine,
	upsizeGain,
	upsizeLine,
	type Line
} from './cart-logic';

describe('tambahan dan catatan per minuman', () => {
	const jelly = { id: 'jelly', name: 'Jelly', price: 2000 };
	const milk = { id: 'milk', name: 'Susu', price: 1000 };
	const line: Line = {
		menuItemId: 'jus-alpukat',
		posProductId: 'avocado',
		name: 'Jus Alpukat',
		qty: 1,
		outletId: 'juanda',
		availability: 'AVAILABLE',
		basePrice: 22000,
		price: 25000,
		size: 'REG',
		jumboPrice: 30000,
		addOns: [jelly, milk],
		note: 'Es dipisah'
	};
	it('menggabungkan pilihan identik meski urutan berbeda dan memisahkan catatan atau ekstra lain', () => {
		let lines = addLine([line], { ...line, addOns: [milk, jelly] });
		lines = addLine(lines, { ...line, note: 'Untuk Rani' });
		lines = addLine(lines, { ...line, addOns: [milk], price: 23000 });
		expect(lines.map((l) => l.qty)).toEqual([2, 1, 1]);
		expect(subtotal(lines)).toBe(98000);
		expect(upsizeGain(lines[0])).toBe(16000);
		const upsized = upsizeLine(lines, lineKey(line));
		expect(upsized[0]).toMatchObject({ price: 33000, note: line.note, addOns: lines[0].addOns });
		expect(upsized[0].addOns?.map((extra) => extra.id).sort()).toEqual(['jelly', 'milk']);
		expect(subtotal(upsized)).toBe(114000);
	});
	it('memeriksa harga ekstra dan menandai pilihan yang tidak tersedia atau beda cabang', () => {
		const live = {
			verified: true,
			availabilityFor: () => 'AVAILABLE' as const,
			priceFor: () => 22000,
			productIdFor: () => 'avocado',
			productById: () => ({
				id: 'avocado',
				name: 'Jus Alpukat',
				category: null,
				price: 22000,
				available: true,
				jumboPrice: 30000,
				addOns: [milk, { ...jelly, price: 3500 }]
			})
		};
		const same = revalidateForOutlet([line], 'juanda', live);
		expect(same.priceChanged[0]).toMatchObject({ oldPrice: 25000, price: 26500, note: line.note });
		expect(revalidateForOutlet([line], 'merah-delima', live).removed).toHaveLength(1);
		expect(
			revalidateForOutlet([line], 'juanda', {
				...live,
				productById: () => ({ ...live.productById(), addOns: [jelly] })
			}).removed
		).toHaveLength(1);
	});
});

describe('cart-logic', () => {
	it('tambah + subtotal', () => {
		let lines = addLine([], {
			menuItemId: 'm1',
			name: 'A',
			price: 20000,
			qty: 2,
			outletId: 'juanda',
			availability: 'AVAILABLE'
		});
		lines = addLine(lines, {
			menuItemId: 'm1',
			name: 'A',
			price: 20000,
			qty: 1,
			outletId: 'juanda',
			availability: 'AVAILABLE'
		});
		expect(lines[0].qty).toBe(3);
		expect(subtotal(lines)).toBe(60000);
	});

	it('tolak beda outlet', () => {
		const lines = addLine(
			[
				{
					menuItemId: 'm1',
					name: 'A',
					price: 1,
					qty: 1,
					outletId: 'juanda',
					availability: 'AVAILABLE'
				}
			],
			{
				menuItemId: 'm2',
				name: 'B',
				price: 1,
				qty: 1,
				outletId: 'wahid-hasyim',
				availability: 'AVAILABLE'
			}
		);
		expect(lines.length).toBe(1);
	});

	it('tolak item SOLD_OUT atau qty tidak valid di addLine dan tryAddLine', () => {
		const soldOut: Line = {
			menuItemId: 'jus-alpukat',
			name: 'Jus Alpukat',
			price: 20000,
			qty: 1,
			outletId: 'juanda',
			availability: 'SOLD_OUT'
		};
		expect(addLine([], soldOut)).toHaveLength(0);
		expect(tryAddLine([], soldOut)).toEqual({ status: 'sold-out', lines: [] });
		expect(tryAddLine([], { ...soldOut, availability: 'AVAILABLE', qty: 0 }).status).toBe(
			'sold-out'
		);
		const existing: Line[] = [{ ...soldOut, availability: 'AVAILABLE' }];
		expect(
			tryAddLine(existing, { ...soldOut, availability: 'AVAILABLE', outletId: 'kutilang' }).status
		).toBe('outlet-conflict');
	});

	it('qty 0 hapus', () => {
		const lines = setQty(
			[
				{
					menuItemId: 'm1',
					name: 'A',
					price: 1,
					qty: 1,
					outletId: 'juanda',
					availability: 'AVAILABLE'
				}
			],
			'm1',
			0
		);
		expect(lines.length).toBe(0);
	});

	it('revalidasi pindah outlet: jus-naga SOLD_OUT di juanda tersedia di kutilang', () => {
		const lines = [
			{
				menuItemId: 'jus-naga',
				name: 'Jus Naga',
				price: 20000,
				qty: 1,
				outletId: 'juanda',
				availability: 'SOLD_OUT' as const
			}
		];
		const r = revalidateForOutlet(lines, 'kutilang');
		expect(r.lines.length).toBe(1);
		expect(r.removed.length).toBe(0);
	});

	it('revalidasi mempertahankan item saat offering tujuan belum terverifikasi', () => {
		const lines = [
			{
				menuItemId: 'jus-alpukat',
				name: 'Jus Alpukat',
				price: 22000,
				qty: 1,
				outletId: 'kutilang',
				availability: 'AVAILABLE' as const
			}
		];
		// Offering belum diverifikasi: jangan drop cart item berdasarkan data demo.
		const r = revalidateForOutlet(
			[
				{
					menuItemId: 'tak-ada',
					name: 'X',
					price: 1,
					qty: 1,
					outletId: 'kutilang',
					availability: 'AVAILABLE' as const
				}
			],
			'juanda'
		);
		expect(r.removed.length).toBe(0);
		expect(r.lines[0].menuItemId).toBe('tak-ada');
		expect(r.lines[0].outletId).toBe('juanda');
		expect(lines.length).toBe(1);
	});

	it('revalidasi dengan live POS resolver: perbarui harga reguler/jumbo dan hapus item habis', () => {
		const lines = [
			{
				menuItemId: 'jus-alpukat',
				name: 'Jus Alpukat',
				price: 30000,
				basePrice: 22000,
				size: 'JUMBO' as const,
				sweet: 'NORMAL' as const,
				ice: 'NORMAL' as const,
				qty: 1,
				outletId: 'juanda',
				availability: 'AVAILABLE' as const
			},
			{
				menuItemId: 'jus-naga',
				name: 'Jus Naga',
				price: 20000,
				basePrice: 20000,
				size: 'REG' as const,
				qty: 1,
				outletId: 'juanda',
				availability: 'AVAILABLE' as const
			}
		];
		const r = revalidateForOutlet(lines, 'merah-delima', {
			verified: true,
			availabilityFor: (item) => (item.slug === 'jus-naga' ? 'SOLD_OUT' : 'AVAILABLE'),
			priceFor: () => 24000,
			jumboPriceFor: () => 31000
		});
		expect(r.removed).toHaveLength(1);
		expect(r.removed[0].menuItemId).toBe('jus-naga');
		expect(r.priceChanged).toHaveLength(1);
		expect(r.priceChanged[0].oldPrice).toBe(30000);
		expect(r.priceChanged[0].price).toBe(31000);
		expect(r.lines).toHaveLength(1);
		expect(r.lines[0].outletId).toBe('merah-delima');
	});
});

describe('masa simpan keranjang', () => {
	it('kosong setelah 2 jam tanpa perubahan atau tanpa catatan waktu', () => {
		const now = 1_800_000_000_000;
		expect(cartExpired(String(now - CART_TTL_MS + 1), now)).toBe(false);
		expect(cartExpired(String(now - CART_TTL_MS), now)).toBe(true);
		expect(cartExpired(null, now)).toBe(true);
		expect(cartExpired('rusak', now)).toBe(true);
	});
});
