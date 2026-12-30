import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeOrderCode } from '$lib/core/order-code';
import type { Order } from '$lib/core/contracts';

vi.mock('$app/environment', () => ({ browser: true }));

import {
	MAX_STORED_ORDERS,
	createDraft,
	getOrder,
	listOrders,
	saveOrder,
	syncOrderState
} from './orders';

const line = {
	menuItemId: 'jus-alpukat',
	name: 'Jus Alpukat',
	price: 22000,
	qty: 1,
	outletId: 'juanda',
	availability: 'AVAILABLE' as const
};

function makeValidOrder(id: string, overrides: Partial<Order> = {}): Order {
	return {
		id,
		outletId: 'juanda',
		contact: { name: 'Rina', whatsapp: '' },
		items: [{ menuItemId: 'jus-alpukat', name: 'Jus Alpukat', qty: 1, unitPrice: 22000 }],
		pickupSlotId: 'juanda-now',
		state: 'AWAITING_CASHIER',
		paymentMode: 'CASHIER',
		total: 22000,
		...overrides
	};
}

function stubLocalStorage(initial?: string) {
	const store = new Map<string, string>();
	if (initial !== undefined) store.set('z-orders', initial);
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => store.set(k, v),
		removeItem: (k: string) => store.delete(k)
	});
	return store;
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('orders hardening', () => {
	it('kode ZT- ramah-manusia tanpa karakter mirip', () => {
		const code = makeOrderCode();
		expect(code).toMatch(/^ZT-[A-Z2-9]{6}$/);
		expect(code).not.toMatch(/[01IL]/);
	});

	it('100 kode unik + hindari daftar existing', () => {
		const existing = ['ZT-AAAAAA'];
		const codes = new Set<string>();
		for (let i = 0; i < 100; i++) {
			const c = makeOrderCode([...existing, ...codes]);
			expect(c).not.toBe('ZT-AAAAAA');
			codes.add(c);
		}
		expect(codes.size).toBe(100);
	});

	it('draft pakai kode unik', () => {
		const o = createDraft({
			outletId: 'juanda',
			name: 'T',
			whatsapp: '+6281',
			slotId: 's',
			lines: [line],
			existingIds: []
		});
		expect(o.id).toMatch(/^ZT-/);
		expect(o.state).toBe('PENDING_PAYMENT');
	});

	it('draft jalur kasir: AWAITING_CASHIER, opsi cup ikut tersimpan', () => {
		const o = createDraft({
			outletId: 'juanda',
			name: 'T',
			whatsapp: '',
			slotId: 'juanda-now',
			paymentMode: 'CASHIER',
			pickupNote: '15 menit lagi (sekitar 11.15 WITA)',
			note: ' tanpa sedotan ',
			lines: [{ ...line, price: 30000, size: 'JUMBO', sweet: 'LESS', ice: 'NONE' }],
			existingIds: []
		});
		expect(o.state).toBe('AWAITING_CASHIER');
		expect(o.paymentMode).toBe('CASHIER');
		expect(o.note).toBe('tanpa sedotan');
		expect(o.total).toBe(30000);
		expect(o.items[0]).toMatchObject({ size: 'JUMBO', sweet: 'LESS', ice: 'NONE' });
	});

	it('tahan terhadap z-orders null, objek JSON, daftar rusak, dan penyimpanan diblokir', () => {
		for (const bad of ['null', '{}', '"teks"', '123', '{rusak']) {
			stubLocalStorage(bad);
			expect(listOrders()).toEqual([]);
			expect(getOrder('ZT-TEST01')).toBeUndefined();
		}

		const valid = makeValidOrder('ZT-GOOD01');
		stubLocalStorage(
			JSON.stringify([
				null,
				42,
				{},
				{ id: 'ZT-BAD01', outletId: 'unknown', state: 'PAID', total: 1000, contact: {}, items: [] },
				valid
			])
		);
		expect(listOrders()).toEqual([valid]);
		expect(getOrder('ZT-GOOD01')).toEqual(valid);

		vi.stubGlobal('localStorage', {
			getItem: () => {
				throw new DOMException('blocked', 'SecurityError');
			},
			setItem: () => {
				throw new DOMException('blocked', 'SecurityError');
			}
		});
		expect(listOrders()).toEqual([]);
		expect(getOrder('ZT-GOOD01')).toBeUndefined();
		expect(() => saveOrder(valid)).not.toThrow();
	});

	it('memperbarui berdasarkan ID tanpa duplikasi, membatasi riwayat, dan memangkas saat kuota penuh', () => {
		const store = stubLocalStorage();
		for (let i = 0; i < MAX_STORED_ORDERS + 10; i++) {
			saveOrder(makeValidOrder(`ZT-ORD${String(i).padStart(3, '0')}`));
		}
		const bounded = listOrders();
		expect(bounded).toHaveLength(MAX_STORED_ORDERS);
		expect(bounded[0].id).toBe('ZT-ORD010');
		expect(bounded.at(-1)?.id).toBe(`ZT-ORD${String(MAX_STORED_ORDERS + 9).padStart(3, '0')}`);

		// Simpan ID sama memperbarui entri, bukan menduplikasi.
		saveOrder(makeValidOrder('ZT-ORD020', { state: 'READY', queueNumber: 7 }));
		expect(listOrders().filter((o) => o.id === 'ZT-ORD020')).toHaveLength(1);
		expect(getOrder('ZT-ORD020')?.state).toBe('READY');

		// Simulasi QuotaExceededError pada daftar besar -> pangkas entri lama sampai muat.
		const savedValue = store.get('z-orders') ?? '[]';
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => {
				if (v.length > 2000) throw new DOMException('quota', 'QuotaExceededError');
				store.set(k, v);
			}
		});
		expect(savedValue.length).toBeGreaterThan(2000);
		saveOrder(makeValidOrder('ZT-NEW999'));
		const trimmed = listOrders();
		expect(trimmed.length).toBeLessThan(MAX_STORED_ORDERS);
		expect(trimmed.at(-1)?.id).toBe('ZT-NEW999');

		// syncOrderState tidak melempar saat storage penuh total.
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: () => {
				throw new DOMException('quota', 'QuotaExceededError');
			}
		});
		expect(syncOrderState('ZT-NEW999', 'CONFIRMED', 9)?.state).toBe('CONFIRMED');
	});
});
