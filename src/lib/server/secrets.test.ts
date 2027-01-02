import { expect, it } from 'vitest';
import { safeEqual, visitorHmacSecret } from './secrets';

it('safeEqual membandingkan rahasia dengan tepat', () => {
	expect(safeEqual('1234', '1234')).toBe(true);
	expect(safeEqual('1234', '12345')).toBe(false);
	expect(safeEqual('1234', '1235')).toBe(false);
});

it('visitorHmacSecret prefers a dedicated secret and falls back safely to POS_API_TOKEN', () => {
	const dedicated = 'v'.repeat(32);
	const fallback = 'p'.repeat(32);
	expect(visitorHmacSecret({ VISITOR_HMAC_SECRET: dedicated, POS_API_TOKEN: fallback })).toBe(
		dedicated
	);
	expect(visitorHmacSecret({ VISITOR_HMAC_SECRET: 'too-short', POS_API_TOKEN: fallback })).toBe(
		fallback
	);
	expect(visitorHmacSecret({ POS_API_TOKEN: fallback })).toBe(fallback);
	expect(visitorHmacSecret({ VISITOR_HMAC_SECRET: 'too-short' })).toBeUndefined();
	expect(visitorHmacSecret(undefined)).toBeUndefined();
});
