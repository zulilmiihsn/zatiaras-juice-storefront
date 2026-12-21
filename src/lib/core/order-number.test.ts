import { describe, expect, it } from 'vitest';
import { formatQueueNumber } from './order-number';

describe('formatQueueNumber', () => {
	it('pads positive integers to at least 3 digits and preserves >= 1000', () => {
		expect(formatQueueNumber(1)).toBe('001');
		expect(formatQueueNumber(12)).toBe('012');
		expect(formatQueueNumber(123)).toBe('123');
		expect(formatQueueNumber(999)).toBe('999');
		expect(formatQueueNumber(1000)).toBe('1000');
		expect(formatQueueNumber(12345)).toBe('12345');
	});

	it('returns null for invalid, non-positive, fractional, or missing values', () => {
		expect(formatQueueNumber(0)).toBeNull();
		expect(formatQueueNumber(-1)).toBeNull();
		expect(formatQueueNumber(1.5)).toBeNull();
		expect(formatQueueNumber(Number.NaN)).toBeNull();
		expect(formatQueueNumber(Number.POSITIVE_INFINITY)).toBeNull();
		expect(formatQueueNumber(Number.MAX_SAFE_INTEGER + 1)).toBeNull();
		expect(formatQueueNumber(null)).toBeNull();
		expect(formatQueueNumber(undefined)).toBeNull();
	});
});
