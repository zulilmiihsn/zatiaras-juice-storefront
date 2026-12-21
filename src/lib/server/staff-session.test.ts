import { describe, expect, it } from 'vitest';
import { pinFor, safeEqual, SESSION_MS, signSession, verifySession } from './staff-session';

describe('staff-session', () => {
	it('token sah, kedaluwarsa, dan dipalsukan', async () => {
		const t = await signSession('rahasia', 'juanda', 1000);
		expect(await verifySession('rahasia', t, 2000)).toBe('juanda');
		expect(await verifySession('rahasia', t, 1000 + SESSION_MS)).toBe('juanda');
		expect(await verifySession('rahasia', t, 1000 + 13 * 3600e3)).toBeNull();
		expect(await verifySession('lain', t, 2000)).toBeNull();
		expect(await verifySession('rahasia', t.replace('juanda', 'berau'), 2000)).toBeNull();
		expect(await verifySession('rahasia', undefined, 2000)).toBeNull();
		expect(await verifySession('', t, 2000)).toBeNull();
		expect(await verifySession('rahasia', 'juanda.badexp.sig', 2000)).toBeNull();
		expect(await verifySession('rahasia', 'juanda.9999', 2000)).toBeNull();
		expect(await verifySession('rahasia', `${t}.extra`, 2000)).toBeNull();
		expect(safeEqual('1234', '1234')).toBe(true);
		expect(safeEqual('1234', '12345')).toBe(false);
		expect(safeEqual('1234', '1235')).toBe(false);
	});

	it('parses outlet PINs safely via pinFor', () => {
		expect(pinFor({ OUTLET_PINS: '{"juanda":"1234","kutilang":"123"}' }, 'juanda')).toBe('1234');
		expect(pinFor({ OUTLET_PINS: '{"juanda":"1234","kutilang":"123"}' }, 'kutilang')).toBeNull();
		expect(pinFor({ OUTLET_PINS: '{"juanda":"1234"}' }, 'merah-delima')).toBeNull();
		expect(pinFor({ OUTLET_PINS: '{bad json' }, 'juanda')).toBeNull();
		expect(pinFor({}, 'juanda')).toBeNull();
	});
});
