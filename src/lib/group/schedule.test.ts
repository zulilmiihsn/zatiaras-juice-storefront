import { describe, expect, it } from 'vitest';
import {
	formatPickup,
	outletWindow,
	pickupTimestamp,
	sameDayPickupWindow,
	witaDate,
	witaTime
} from './schedule';

describe('schedule', () => {
	it('formats witaDate and witaTime in UTC+8 across midnight', () => {
		const ms = Date.parse('2026-12-31T16:05:00Z');
		expect(witaDate(ms)).toBe('2027-01-01');
		expect(witaTime(ms)).toBe('00:05');
		expect(witaDate(Number.NaN)).toBe('');
		expect(witaTime(Number.NaN)).toBe('');
	});

	it('parses valid WITA pickupTimestamp and rejects impossible or malformed dates', () => {
		const ms = pickupTimestamp('2027-01-01', '00:05');
		expect(ms).toBe(Date.parse('2026-12-31T16:05:00Z'));
		expect(formatPickup(ms)).toContain('00:05 WITA');

		expect(pickupTimestamp('2027-02-29', '12:00')).toBeNaN();
		expect(pickupTimestamp('2024-02-29', '12:00')).toBe(Date.parse('2024-02-29T12:00:00+08:00'));
		expect(pickupTimestamp('2027-01-01', '24:00')).toBeNaN();
		expect(pickupTimestamp('2027-1-1', '12:00')).toBeNaN();
		expect(pickupTimestamp('2027-01-01', '9:00')).toBeNaN();
	});

	it('computes outletWindow for supported hour formats and closed Sundays', () => {
		const mondayMorning = Date.parse('2026-11-16T08:00:00+08:00');
		expect(outletWindow('Mon-Sun 07:00-23:00', mondayMorning)).toEqual({
			opens: Date.parse('2026-11-16T07:00:00+08:00'),
			latest: Date.parse('2026-11-16T23:00:00+08:00')
		});
		expect(outletWindow('08:00-22:00 WITA', mondayMorning)).toEqual({
			opens: Date.parse('2026-11-16T08:00:00+08:00'),
			latest: Date.parse('2026-11-16T22:00:00+08:00')
		});
		expect(outletWindow('Mon-Sat 07:00-22:00; Sunday closed', mondayMorning)).toEqual({
			opens: Date.parse('2026-11-16T07:00:00+08:00'),
			latest: Date.parse('2026-11-16T22:00:00+08:00')
		});

		const sunday = Date.parse('2026-11-15T10:00:00+08:00');
		expect(outletWindow('Mon-Sat 07:00-22:00; Sunday closed', sunday)).toBeNull();
		expect(outletWindow('VERIFY', mondayMorning)).toBeNull();
		expect(outletWindow('Mon-Sun 23:00-07:00', mondayMorning)).toBeNull();
	});

	it('computes sameDayPickupWindow clamping to opening and closing bounds', () => {
		const hours = 'Mon-Sun 07:00-23:00';
		const beforeOpen = Date.parse('2026-11-16T05:00:00+08:00');
		expect(sameDayPickupWindow(hours, beforeOpen)).toEqual({
			earliest: Date.parse('2026-11-16T07:00:00+08:00'),
			latest: Date.parse('2026-11-16T23:00:00+08:00')
		});

		const midDay = Date.parse('2026-11-16T10:15:10+08:00');
		expect(sameDayPickupWindow(hours, midDay)).toEqual({
			earliest: Date.parse('2026-11-16T10:46:00+08:00'),
			latest: Date.parse('2026-11-16T23:00:00+08:00')
		});

		const tooLate = Date.parse('2026-11-16T22:31:00+08:00');
		expect(sameDayPickupWindow(hours, tooLate)).toBeNull();
		expect(
			sameDayPickupWindow(
				'Mon-Sat 07:00-22:00; Sunday closed',
				Date.parse('2026-11-15T10:00:00+08:00')
			)
		).toBeNull();
	});
});
