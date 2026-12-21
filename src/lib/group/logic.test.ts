import { describe, expect, it, vi } from 'vitest';
import {
	deleteGroupDraft,
	listGroups,
	totalCups,
	advanceGroupPure,
	makeGroupCode,
	submitGroupPure,
	reviewGroupPure
} from './logic';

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

	it('lifecycle kunci di luar alur', () => {
		let all = submitGroupPure([], {
			outletId: 'juanda',
			name: 'T',
			whatsapp: '+6281',
			schedule: 'x',
			lines: []
		});
		expect(all[0].state).toBe('REVIEWING');
		expect(() => advanceGroupPure(all, all[0].id, 'READY')).toThrow();
		all = reviewGroupPure(all, all[0].id, true);
		expect(all[0].state).toBe('APPROVED');
		all = advanceGroupPure(all, all[0].id, 'PENDING_PAYMENT');
		expect(all[0].state).toBe('PENDING_PAYMENT');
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
});
