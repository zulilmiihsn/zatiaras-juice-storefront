import { describe, expect, it } from 'vitest';
import { validateCheckout, type CartLine } from './checkout';
import { OUTLETS } from './outlets';

describe('checkout validate', () => {
	it('tolak kosong + WA jelek + slot kosong', () => {
		const errs = validateCheckout({
			name: '',
			whatsapp: 'abc',
			outlet: OUTLETS[0],
			pickupSlotId: '',
			cart: []
		});
		expect(errs).toContain('name_required');
		expect(errs).toContain('whatsapp_invalid');
		expect(errs).toContain('slot_required');
		expect(errs).toContain('cart_empty');
	});

	it('blokir soldout + beda outlet + paused', () => {
		const paused = { ...OUTLETS[0], load: 'PAUSED' as const };
		const errs = validateCheckout({
			name: 'Budi',
			whatsapp: '+628123456789',
			outlet: paused,
			pickupSlotId: 's1',
			cart: [
				{ menuItemId: 'm1', qty: 1, outletId: 'juanda', availability: 'SOLD_OUT', price: 20000 },
				{
					menuItemId: 'm2',
					qty: 1,
					outletId: 'wahid-hasyim',
					availability: 'AVAILABLE',
					price: 20000
				}
			]
		});
		expect(errs).toContain('soldout_blocked');
		expect(errs).toContain('single_outlet_only');
		expect(errs).toContain('outlet_paused');
	});

	it('menerima nomor WA kosong', () => {
		const errs = validateCheckout({
			name: 'Budi',
			whatsapp: '',
			outlet: OUTLETS[0],
			pickupSlotId: 'juanda-now',
			cart: [
				{ menuItemId: 'm1', qty: 1, outletId: 'juanda', availability: 'AVAILABLE', price: 20000 }
			]
		});
		expect(errs).toEqual([]);
	});

	it('menolak lebih dari 20 item per pilihan dan lebih dari 20 pilihan', () => {
		const line = {
			menuItemId: 'm1',
			qty: 20,
			outletId: 'juanda',
			availability: 'AVAILABLE',
			price: 20000
		} as const;
		const check = (cart: CartLine[]) =>
			validateCheckout({
				name: 'Budi',
				whatsapp: '',
				outlet: OUTLETS[0],
				pickupSlotId: 'juanda-now',
				cart
			});
		expect(check(Array(20).fill(line))).toEqual([]);
		expect(check([{ ...line, qty: 21 }])).toEqual(['qty_invalid']);
		expect(check(Array(21).fill(line))).toEqual(['too_many_lines']);
	});
});
