import { describe, expect, it } from 'vitest';
import { STATUS_LABEL, buildWaMessage, statusLabel, waLink } from './support';
import { ORDER_STATES } from './core/contracts';

describe('support', () => {
	it('semua state ada label polos', () => {
		for (const s of ORDER_STATES) expect(statusLabel(s).length).toBeGreaterThan(0);
		expect(STATUS_LABEL['PENDING_PAYMENT']).toBe('Menunggu pembayaran');
	});

	it('WA link bawa konteks aman, tanpa secret', () => {
		const msg = buildWaMessage(
			{ id: 'o-1', outletId: 'juanda', state: 'FULFILLMENT_FAILED', total: 50000 } as never,
			'Habis'
		);
		expect(msg).toContain('o-1');
		expect(msg).toContain('Juanda');
		expect(msg).toContain('Rp50.000');
		expect(msg).toContain('Ada kendala');
		expect(msg.toLowerCase()).not.toContain('secret');
		expect(msg.toLowerCase()).not.toContain('signature');
	});

	it('memakai nomor outlet pesanan, null bila outlet tidak dikenal', () => {
		const link = (outletId: string) =>
			waLink({ id: 'o-1', outletId, state: 'READY', total: 50000 } as never, 'butuh bantuan');
		expect(link('juanda')).toContain('https://wa.me/6281350076071?text=');
		expect(link('kutilang')).toContain('https://wa.me/6281350354856?text=');
		expect(link('tidak-ada')).toBeNull();
	});
});
