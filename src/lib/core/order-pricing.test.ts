import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/data/menu', async (orig) => {
	const m = await orig<typeof import('$lib/data/menu')>();
	return { ...m, MENU_VERIFIED: true, AVAILABILITY_VERIFIED: true };
});

import { priceOrder, type OrderRequest } from './order-pricing';

const now = new Date('2026-11-16T03:00:00Z');
const base: OrderRequest = {
	outletId: 'juanda',
	name: ' Iil ',
	pickupChoiceId: '15',
	items: [{ slug: 'jus-alpukat', qty: 2, size: 'JUMBO', sweet: 'LESS', ice: 'NORMAL' }]
};

describe('priceOrder', () => {
	it('menghitung harga dari menu, bukan dari klien (Jumbo +Rp8.000)', () => {
		const r = priceOrder(base, now);
		expect(r.ok).toBe(true);
		if (r.ok) {
			expect(r.items[0].unitPrice).toBe(30000);
			expect(r.total).toBe(60000);
			expect(r.name).toBe('Iil');
			expect(r.pickupNote).toBe('16 Nov 2026, 11:30 WITA');
		}
	});

	it('menolak outlet, menu, jumlah, opsi, dan waktu yang tidak valid', () => {
		const err = (p: Partial<OrderRequest>) => {
			const r = priceOrder({ ...base, ...p }, now);
			return r.ok ? 'ok' : r.error;
		};
		expect(err({ outletId: 'nowhere' })).toBe('outlet_invalid');
		expect(err({ name: '  ' })).toBe('name_required');
		expect(err({ items: [] })).toBe('cart_empty');
		expect(err({ items: [{ slug: 'x', qty: 1 }] })).toBe('item_unknown');
		expect(err({ items: [{ slug: 'jus-alpukat', qty: 0 }] })).toBe('bad_request');
		expect(err({ items: [{ slug: 'jus-alpukat', qty: 1.5 }] })).toBe('bad_request');
		expect(err({ items: [{ slug: 'jus-alpukat', qty: 1, ice: 'X' as never }] })).toBe(
			'option_invalid'
		);
		expect(err({ pickupChoiceId: 'besok' })).toBe('pickup_invalid');
	});

	it('mengizinkan pengambilan mulai 30 menit setelah checkout sampai jam tutup cabang hari ini', () => {
		const send = (time: string, outletId = 'juanda') =>
			priceOrder({ ...base, outletId, pickupChoiceId: 'custom', pickupAt: Date.parse(time) }, now);
		expect(send('2026-11-16T11:30:00+08:00')).toMatchObject({
			ok: true,
			pickupNote: '16 Nov 2026, 11:30 WITA'
		});
		expect(send('2026-11-16T23:00:00+08:00')).toMatchObject({ ok: true });
		expect(send('2026-11-16T23:30:00+08:00', 'kutilang')).toMatchObject({ ok: true });
		expect(send('2026-11-16T23:31:00+08:00', 'kutilang')).toEqual({
			ok: false,
			error: 'pickup_outside_hours'
		});
		for (const time of [
			'2026-11-16T11:29:00+08:00',
			'2026-11-16T23:01:00+08:00',
			'2026-11-17T07:00:00+08:00'
		]) {
			expect(send(time)).toEqual({ ok: false, error: 'pickup_outside_hours' });
		}
		expect(
			priceOrder({ ...base, pickupChoiceId: 'now' }, new Date('2026-11-16T22:31:00+08:00'))
		).toEqual({
			ok: false,
			error: 'pickup_closed'
		});
	});

	it('Jumbo tersedia untuk semua kategori termasuk non-jus', () => {
		const r = priceOrder({ ...base, items: [{ slug: 'sop-buah', qty: 1, size: 'JUMBO' }] }, now);
		expect(r.ok).toBe(true);
		if (r.ok) {
			expect(r.items[0].size).toBe('JUMBO');
			expect(r.items[0].unitPrice).toBe(23000);
		}
	});

	it('menolak item rusak (null) dan membersihkan karakter kontrol pada nama/catatan', () => {
		const bad = priceOrder({ ...base, items: [null as never] }, now);
		expect(bad).toEqual({ ok: false, error: 'bad_request' });

		const cleaned = priceOrder(
			{ ...base, name: 'Budi\r\n\tSantoso\u0000', note: 'Es\npisah\x07please' },
			now
		);
		expect(cleaned.ok).toBe(true);
		if (cleaned.ok) {
			expect(cleaned.name).toBe('Budi Santoso');
			expect(cleaned.note).toBe('Es pisah please');
		}
	});
});
