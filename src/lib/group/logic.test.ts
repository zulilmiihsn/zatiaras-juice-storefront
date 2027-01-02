import { describe, expect, it, vi } from 'vitest';
import { deleteGroupDraft, listGroups, totalCups, submitGroupPure } from './logic';
import { makeGroupCode } from '$lib/core/order-code';

vi.mock('$app/environment', () => ({ browser: true }));

describe('group', () => {
	it('hapus hanya draf yang dipilih, termasuk draf lama, dan lindungi yang sudah disetujui', () => {
		const draft = {
			outletId: 'juanda',
			name: 'Uji',
			whatsapp: '081234567890',
			schedule: '',
			lines: []
		};
		const initial = [
			{ ...draft, id: 'GR-AAA222', state: 'REQUESTED' },
			{ ...draft, id: 'GR-BBB222', state: 'REVIEWING' },
			{ ...draft, id: 'GR-CCC222', state: 'APPROVED' }
		];
		const storage = new Map([['z-group', JSON.stringify(initial)]]);
		vi.stubGlobal('localStorage', {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value)
		});
		try {
			deleteGroupDraft('GR-BBB222');
			expect(listGroups()).toEqual([initial[0], initial[2]]);
			expect(() => deleteGroupDraft('GR-BBB222')).toThrow('draft_unavailable');
			expect(() => deleteGroupDraft('GR-CCC222')).toThrow('draft_unavailable');
			deleteGroupDraft('GR-AAA222');
			expect(listGroups()).toEqual([initial[2]]);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('hitung total cup request', () => {
		expect(
			totalCups([
				{ menuItemId: 'a', qty: 7 },
				{ menuItemId: 'b', qty: 2 }
			])
		).toBe(9);
	});

	it('kode group GR- unik per submit', () => {
		expect(makeGroupCode()).toMatch(/^GR-[A-Z2-9]{6}$/);
		const a = submitGroupPure([], {
			outletId: 'juanda',
			name: 'A',
			whatsapp: '+6281',
			schedule: 'x',
			lines: []
		});
		const b = submitGroupPure(a, {
			outletId: 'juanda',
			name: 'B',
			whatsapp: '+6282',
			schedule: 'y',
			lines: []
		});
		expect(b[0].id).not.toBe(b[1].id);
	});

	it('menyaring data localStorage yang rusak atau bukan array di listGroups', () => {
		const valid = {
			id: 'GR-AAA222',
			outletId: 'juanda',
			name: 'Ayu',
			whatsapp: '081234567890',
			schedule: 'Besok',
			lines: [{ menuItemId: 'jus-alpukat', qty: 2 }],
			state: 'REVIEWING'
		};
		const corrupted = [
			valid,
			null,
			{ ...valid, id: '' },
			{ ...valid, state: 'INVALID_STATE' },
			{ ...valid, lines: [{ menuItemId: 'jus-alpukat', qty: 0 }] },
			{ ...valid, lines: 'not-an-array' }
		];
		let raw = JSON.stringify(corrupted);
		vi.stubGlobal('localStorage', {
			getItem: () => raw
		});
		try {
			expect(listGroups()).toEqual([valid]);
			raw = '{"not":"an-array"}';
			expect(listGroups()).toEqual([]);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});
