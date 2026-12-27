import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrderAnnouncer } from './order-bell';

describe('pengumuman status pesanan', () => {
	const tab = { hidden: false };
	const announce = vi.fn();

	beforeEach(() => {
		tab.hidden = false;
		announce.mockClear();
		vi.useFakeTimers();
		vi.stubGlobal('document', tab);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('mengabaikan pembacaan pertama dan status yang sama', () => {
		const bell = createOrderAnnouncer(announce);
		bell.update(undefined);
		bell.update('AWAITING_CASHIER');
		bell.update('AWAITING_CASHIER');
		vi.runAllTimers();
		expect(announce).not.toHaveBeenCalled();
	});

	it('menggabungkan perubahan beruntun menjadi status terakhir', () => {
		const bell = createOrderAnnouncer(announce);
		bell.update('AWAITING_CASHIER');
		bell.update('CONFIRMED');
		vi.advanceTimersByTime(200);
		bell.update('PREPARING');
		vi.advanceTimersByTime(349);
		expect(announce).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(announce.mock.calls).toEqual([['PREPARING']]);
	});

	it('menahan pengumuman saat tab tersembunyi, lalu mengumumkan sekali', () => {
		const bell = createOrderAnnouncer(announce);
		bell.update('PREPARING');
		tab.hidden = true;
		bell.update('READY');
		vi.runAllTimers();
		bell.flush();
		expect(announce).not.toHaveBeenCalled();
		tab.hidden = false;
		bell.flush();
		bell.flush();
		expect(announce.mock.calls).toEqual([['READY']]);
	});

	it('berhenti saat halaman ditutup', () => {
		const bell = createOrderAnnouncer(announce);
		bell.update('PREPARING');
		bell.update('READY');
		bell.stop();
		vi.runAllTimers();
		expect(announce).not.toHaveBeenCalled();
	});
});
