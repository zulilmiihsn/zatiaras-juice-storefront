import { expect, it } from 'vitest';
import { safeEqual } from './secrets';

it('safeEqual membandingkan rahasia dengan tepat', () => {
	expect(safeEqual('1234', '1234')).toBe(true);
	expect(safeEqual('1234', '12345')).toBe(false);
	expect(safeEqual('1234', '1235')).toBe(false);
});
