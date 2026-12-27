import { describe, expect, it } from 'vitest';
import {
	addLine,
	lineKey,
	revalidateForOutlet,
	setQty,
	upsizeGain,
	upsizeLine,
	type Line
} from './cart-logic';
import { posLineId } from '$lib/core/live-menu';

const base: Line = {
	menuItemId: 'jus-alpukat',
	name: 'Jus Alpukat',
	price: 22000,
	basePrice: 22000,
	qty: 1,
	outletId: 'juanda',
	availability: 'AVAILABLE',
	category: 'buah-sayur',
	size: 'REG',
	sweet: 'NORMAL',
	ice: 'NORMAL'
};

describe('cart varian', () => {
	it('opsi berbeda = baris berbeda, opsi sama = digabung', () => {
		let l = addLine([], base);
		l = addLine(l, { ...base, sweet: 'LESS' });
		expect(l).toHaveLength(2);
		l = addLine(l, base);
		expect(l).toHaveLength(2);
		expect(l[0].qty).toBe(2);
	});

	it('baris tanpa opsi tetap memakai menuItemId sebagai kunci', () => {
		const plain: Line = { ...base, size: undefined, sweet: undefined, ice: undefined };
		expect(lineKey(plain)).toBe('jus-alpukat');
		expect(setQty([plain], 'jus-alpukat', 0)).toEqual([]);
	});

	it('upsize menaikkan harga satuan Rp8.000 dan menjaga jumlah', () => {
		const out = upsizeLine([{ ...base, qty: 2 }], lineKey(base));
		expect(out[0].size).toBe('JUMBO');
		expect(out[0].price).toBe(30000);
		expect(out[0].qty).toBe(2);
		expect(upsizeGain({ ...base, qty: 2 })).toBe(16000);
	});

	it('memisahkan ID POS dan varian, serta memperbarui nama ketika ID yang sama ditambahkan', () => {
		const first = { ...base, menuItemId: posLineId('a|b'), posProductId: 'a|b', name: 'Jus Uji' };
		const second = { ...first, menuItemId: posLineId('c'), posProductId: 'c' };
		const lines = addLine(addLine([first], second), { ...first, sweet: 'LESS' });
		expect(lines).toHaveLength(3);
		const added = addLine(lines, { ...first, name: 'Nama Baru' });
		expect(added[0]).toMatchObject({ name: 'Nama Baru', qty: 2 });
		expect(added[1]).toEqual(second);
		expect(lineKey(first)).toBe('pos:a%7Cb|REG|NORMAL|NORMAL');
	});

	it('menolak Jumbo tanpa harga POS dan memakai harga cabang jika tersedia', () => {
		const line = { ...base, menuItemId: posLineId('abc'), posProductId: 'abc', jumboPrice: null };
		expect(upsizeGain(line)).toBe(0);
		expect(upsizeLine([line], lineKey(line))).toEqual([line]);
		const available = { ...line, category: undefined, jumboPrice: 29000 };
		expect(upsizeGain(available)).toBe(7000);
		expect(upsizeLine([available], lineKey(available))[0].price).toBe(29000);
	});

	it('memeriksa harga POS pada outlet yang sama dan memerlukan pemilihan ulang saat pindah cabang', () => {
		const line = { ...base, menuItemId: posLineId('juice'), posProductId: 'juice' };
		const live = {
			verified: true,
			priceFor: () => 22000,
			availabilityFor: () => 'AVAILABLE' as const,
			productById: (id: string) => ({
				id,
				name: 'Nama Baru',
				price: 14000,
				available: true,
				category: null,
				jumboPrice: null
			})
		};
		const result = revalidateForOutlet([line], 'juanda', live);
		expect(result.priceChanged[0]).toMatchObject({
			name: 'Nama Baru',
			price: 14000,
			oldPrice: 22000
		});
		expect(revalidateForOutlet([{ ...line, size: 'JUMBO' }], 'juanda', live).removed).toHaveLength(
			1
		);
		for (const verified of [true, false]) {
			const changed = revalidateForOutlet([line], 'kutilang', { ...live, verified });
			expect(changed.lines).toHaveLength(0);
			expect(changed.removed).toHaveLength(1);
		}
	});

	it('upsize digabung bila Jumbo dengan opsi sama sudah ada', () => {
		const jumbo = { ...base, size: 'JUMBO' as const, price: 30000 };
		const out = upsizeLine([base, jumbo], lineKey(base));
		expect(out).toHaveLength(1);
		expect(out[0].qty).toBe(2);
		expect(out[0].size).toBe('JUMBO');
	});

	it('upsize berlaku untuk kategori baby dan non-jus, ditolak bila kategori kosong', () => {
		const baby = { ...base, category: 'baby' as const };
		const out = upsizeLine([baby], lineKey(baby));
		expect(out[0].size).toBe('JUMBO');
		expect(out[0].price).toBe(30000);
		expect(upsizeGain(baby)).toBe(8000);

		const unknown = { ...base, category: undefined };
		expect(upsizeLine([unknown], lineKey(unknown))).toEqual([unknown]);
		expect(upsizeGain(unknown)).toBe(0);
	});

	it('menolak tambahan di atas 20 item per pilihan dan 20 pilihan', () => {
		const lines = [{ ...base, qty: 15 }];
		expect(addLine(lines, { ...base, qty: 5 })[0].qty).toBe(20);
		expect(addLine(lines, { ...base, qty: 15 })).toBe(lines);

		const full = Array.from({ length: 20 }, (_, i) => ({ ...base, note: `${i}` }));
		expect(addLine(full, base)).toBe(full);
		expect(addLine(full, { ...base, note: '3' })[3].qty).toBe(base.qty * 2);
	});

	it('tidak menggabungkan ke Jumbo bila hasilnya lebih dari 20 item', () => {
		const jumbo = upsizeLine([{ ...base, qty: 12 }], lineKey(base))[0];
		const lines = [{ ...base, qty: 12 }, jumbo];
		expect(upsizeLine(lines, lineKey(base))).toBe(lines);
	});
});
