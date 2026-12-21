import { describe, expect, it } from 'vitest';
import {
	addOnTotal,
	DEFAULT_OPTIONS,
	JUMBO_CATEGORIES,
	JUMBO_UPCHARGE,
	jumboEligible,
	optionSummary,
	receiptOptions,
	selectedExtras,
	unitPrice
} from './options';

describe('options', () => {
	it('formats optionSummary cleanly for full, partial, empty, and unknown keys', () => {
		expect(optionSummary(undefined)).toBe('');
		expect(optionSummary({})).toBe('');
		expect(optionSummary(DEFAULT_OPTIONS)).toBe('Reguler 16 oz · Manis: Normal · Es: Normal');
		expect(optionSummary({ size: 'JUMBO', ice: 'LESS' })).toBe('Jumbo 22 oz · Es: Sedikit es');
		expect(
			optionSummary({
				size: 'UNKNOWN' as never,
				sweet: '' as never,
				ice: 'NONE'
			})
		).toBe('Es: Tanpa es');
	});

	it('formats receiptOptions without stray dots for missing or unknown keys', () => {
		expect(receiptOptions({})).toBe('');
		expect(receiptOptions(DEFAULT_OPTIONS)).toBe('Reguler 16 oz · Manis normal · Es normal');
		expect(receiptOptions({ size: 'JUMBO', sweet: 'NONE', ice: 'LESS' })).toBe(
			'Jumbo 22 oz · Tanpa gula · Sedikit es'
		);
		expect(
			receiptOptions({
				size: '' as never,
				sweet: 'BAD_KEY' as never,
				ice: 'NORMAL'
			})
		).toBe('Es normal');
		expect(
			receiptOptions({
				size: 'BAD' as never,
				sweet: 'BAD' as never,
				ice: '' as never
			})
		).toBe('');
	});

	it('computes addOnTotal and unitPrice', () => {
		expect(addOnTotal()).toBe(0);
		expect(addOnTotal([])).toBe(0);
		expect(
			addOnTotal([
				{ id: 'milk', name: 'Susu', price: 1500 },
				{ id: 'jelly', name: 'Jelly', price: 2500 }
			])
		).toBe(4000);
		expect(unitPrice(20000, 'REG')).toBe(20000);
		expect(unitPrice(20000, 'JUMBO')).toBe(20000 + JUMBO_UPCHARGE);
	});

	it('builds selectedExtras trimming notes and omitting empty fields', () => {
		expect(selectedExtras([], '')).toEqual({});
		expect(selectedExtras([], '   ')).toEqual({});
		expect(selectedExtras([], '  Es pisah  ')).toEqual({ note: 'Es pisah' });
		const addOns = [{ id: 'milk', name: 'Susu', price: 1000 }];
		expect(selectedExtras(addOns, '  ')).toEqual({ addOns });
		expect(selectedExtras(addOns, ' Sedikit gula ')).toEqual({
			addOns,
			note: 'Sedikit gula'
		});
	});

	it('checks jumboEligible across categories and undefined', () => {
		for (const cat of JUMBO_CATEGORIES) {
			expect(jumboEligible(cat)).toBe(true);
		}
		expect(jumboEligible(undefined)).toBe(false);
		expect(jumboEligible('unknown' as never)).toBe(false);
	});
});
