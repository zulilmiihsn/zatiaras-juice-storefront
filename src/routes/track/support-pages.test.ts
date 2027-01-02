import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import type { Order } from '$lib/core/contracts';
import { FEEDBACK_CATS, statusLabel } from '$lib/support';
import { isOrderCode } from '$lib/core/order-code';
import Feedback from '../feedback/+page.svelte';
import Confirmation from '../feedback/FeedbackConfirmation.svelte';
import TrackHistory from './TrackHistory.svelte';
import TrackHero from './TrackHero.svelte';
import { normalizeTrackCode, refreshActiveOrders } from './track-helpers';

describe('Bantuan dan pelacakan', () => {
	it('offers all topics, outlets connected to the POS and direct assistance', () => {
		const { body } = render(Feedback);
		expect(body).toContain('href="/locations"');
		expect(body).toContain('href="/track"');
		expect(body).toContain('aria-describedby="feedback-storage"');
		expect(body).toContain('Hanya dibaca pemilik outlet');
		expect(body).toContain('value="juanda"');
		expect(body).not.toContain('value="wahid-hasyim"');
		for (const option of FEEDBACK_CATS) expect(body).toContain('value="' + option.id + '"');
	});
	it('confirms delivery and promises a reply only when a number was given', () => {
		const text = (replyExpected: boolean) =>
			render(Confirmation, { props: { replyExpected } }).body;
		expect(text(true)).toContain('WhatsApp');
		expect(text(false)).not.toContain('WhatsApp');
		expect(text(false)).not.toContain('Salin');
	});
	it('accepts pasted codes and attaches instructions and errors to the field', () => {
		const id = ' #zt-abc234 ';
		const code = normalizeTrackCode(id);
		expect(code).toBe('ZT-ABC234');
		const props = {
			id,
			complete: isOrderCode(code),
			searchError: '',
			searching: false,
			loadingHistory: false,
			onclearerror: () => {},
			onsubmit: () => {}
		};
		expect(render(TrackHero, { props }).body).toContain('Siap dicek');
		const { body } = render(TrackHero, {
			props: { ...props, id: 'ZT-', complete: false, searchError: 'Kode belum lengkap' }
		});
		expect(body).toContain('aria-describedby="track-error track-hint"');
		expect(body).toContain('Kode belum lengkap');
		expect(body).not.toContain('Siap dicek');
	});
	it('shows an order link and status without exposing the customer contact', () => {
		const order: Order = {
			id: 'ZT-ABC234',
			outletId: 'juanda',
			pickupSlotId: 'test',
			contact: { name: 'Pelanggan uji', whatsapp: 'nomor-pribadi' },
			state: 'READY',
			items: [],
			total: 14000
		};
		const props = {
			orders: [order],
			loadingHistory: false,
			refreshing: false,
			refreshIncomplete: false,
			onrefresh: () => {}
		};
		const { body } = render(TrackHistory, { props });
		expect(body).toContain('href="/order/ZT-ABC234"');
		expect(body).toContain(statusLabel(order.state));
		expect(body).not.toContain('nomor-pribadi');
		expect(render(TrackHistory, { props: { ...props, orders: [] } }).body).toContain(
			'href="/menu"'
		);
		const missingBody = render(TrackHistory, {
			props: { ...props, refreshMissing: true }
		}).body;
		expect(missingBody).toContain('60 hari');
		expect(missingBody).not.toContain('Coba lagi');
	});

	it('distinguishes 404 expired orders from network failures in refreshActiveOrders', async () => {
		const activeOrder: Order = {
			id: 'ZT-OLD123',
			outletId: 'juanda',
			paymentMode: 'CASHIER',
			pickupSlotId: 'test',
			contact: { name: 'Ayu', whatsapp: '' },
			state: 'AWAITING_CASHIER',
			items: [],
			total: 14000
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response(null, { status: 404 }))
		);
		expect(await refreshActiveOrders([activeOrder])).toMatchObject({
			incomplete: false,
			missing: true
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Promise.reject(new Error('offline')))
		);
		expect(await refreshActiveOrders([activeOrder])).toMatchObject({
			incomplete: true,
			missing: false
		});
	});
});

afterEach(() => vi.unstubAllGlobals());
