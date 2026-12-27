import { describe, expect, it } from 'vitest';
import { normalizeWaNumber, rupiah, waOrderLink, witaClock } from './format';

describe('format', () => {
	it('witaClock memakai UTC+8 dan melewati tengah malam', () => {
		expect(witaClock(new Date('2026-11-16T03:00:00Z'))).toBe('11.00');
		expect(witaClock(new Date('2026-11-16T03:50:00Z'), 15)).toBe('12.05');
		expect(witaClock(new Date('2026-11-16T15:50:00Z'), 15)).toBe('00.05');
	});

	it('rupiah memakai titik ribuan', () => {
		expect(rupiah(8000)).toBe('Rp8.000');
		expect(rupiah(1250000)).toBe('Rp1.250.000');
	});

	it('normalizeWaNumber menerima 08, +62, dan spasi', () => {
		expect(normalizeWaNumber('0813-4988 2015')).toBe('6281349882015');
		expect(normalizeWaNumber('+62 813 4988 2015')).toBe('6281349882015');
	});

	it('waOrderLink meng-encode pesan', () => {
		const url = waOrderLink('6281349882015', 'Halo\nZatiaras');
		expect(url).toBe('https://wa.me/6281349882015?text=Halo%0AZatiaras');
	});
});
