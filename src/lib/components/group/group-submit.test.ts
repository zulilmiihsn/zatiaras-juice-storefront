import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_GROUP_LINES, MAX_GROUP_QTY } from '$lib/group/limits';
import { MAX_PICKUP_DELAY_MS, witaDate, witaTime } from '$lib/group/schedule';
import { getOrder } from '$lib/stores/orders';
import {
	createPendingSubmission,
	postPendingGroupOrder,
	validateGroupDetails
} from './group-submit';
import {
	clearPendingGroupStorage,
	PENDING_GROUP_KEY,
	type GroupLine,
	type PendingGroup
} from './group-types';

vi.mock('$app/environment', () => ({ browser: true }));

const DAY = 24 * 60 * 60 * 1000;
const line: GroupLine = {
	menuItemId: 'jus-alpukat',
	qty: 20,
	name: 'Jus Alpukat',
	item: {
		id: 'jus-alpukat',
		slug: 'jus-alpukat',
		posProductId: 'p-1',
		name: 'Jus Alpukat',
		price: 15_000
	}
};
const pickup = (at: number) => ({ pickupDate: witaDate(at), pickupTime: witaTime(at) });
const form = (extra: object = {}) => ({
	name: ' Ayu ',
	whatsapp: '081200000000',
	...pickup(Date.now() + DAY),
	lines: [line],
	...extra
});
const ready = {
	outletId: 'juanda' as const,
	menuReady: true,
	needsReview: false,
	remaining: 0,
	minimumLabel: 'Kurang Rp50.000'
};
const pending: PendingGroup = {
	key: 'key-1',
	payload: {
		outletId: 'juanda',
		name: 'Ayu',
		group: { whatsapp: '6281200000000', pickupAt: 1 },
		items: [{ posProductId: 'p-1', qty: 20, expectedUnitPrice: 15_000 }]
	}
};

function memoryStorage() {
	const values = new Map<string, string>();
	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => void values.set(key, value),
		removeItem: (key: string) => void values.delete(key)
	};
}

beforeEach(() => {
	vi.stubGlobal('localStorage', memoryStorage());
	vi.stubGlobal('sessionStorage', memoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

describe('group order submission', () => {
	it('rejects incomplete, past, too distant and oversized requests', () => {
		const error = (extra: object) => {
			const result = validateGroupDetails(form(extra));
			return 'error' in result ? result.error : '';
		};
		expect(error({})).toBe('');
		expect(error({ name: ' ' })).toContain('Isi nama');
		expect(error({ whatsapp: '12345' })).toContain('WhatsApp');
		expect(error(pickup(Date.now() - DAY))).toContain('masih akan datang');
		expect(error(pickup(Date.now() + MAX_PICKUP_DELAY_MS + DAY))).toContain('59 hari');
		expect(error({ lines: [{ ...line, qty: MAX_GROUP_QTY + 1 }] })).toContain('Maksimal');
		expect(error({ lines: Array(MAX_GROUP_LINES + 1).fill(line) })).toContain('Maksimal');
	});

	it('keeps the submission before sending so a retry reuses the same key', () => {
		const result = createPendingSubmission({ ...form(), ...ready });
		if ('error' in result) throw new Error(result.error);
		expect(result.submission.payload.name).toBe('Ayu');
		expect(result.submission.payload.items).toEqual([
			{ slug: 'jus-alpukat', posProductId: 'p-1', qty: 20, expectedUnitPrice: 15_000 }
		]);
		expect(JSON.parse(sessionStorage.getItem(PENDING_GROUP_KEY)!)).toEqual(result.submission);
	});

	it('does not create a submission below the minimum or while the menu needs review', () => {
		expect(createPendingSubmission({ ...form(), ...ready, remaining: 1 })).toEqual({
			error: ready.minimumLabel
		});
		expect(createPendingSubmission({ ...form(), ...ready, needsReview: true })).toHaveProperty(
			'error'
		);
		expect(sessionStorage.getItem(PENDING_GROUP_KEY)).toBeNull();
	});

	it('saves the accepted order without the phone number', async () => {
		const fetch = vi.fn(async () =>
			Response.json({ id: 'ZT-ABC234', state: 'PENDING_PAYMENT', items: [], total: 300_000 })
		);
		vi.stubGlobal('fetch', fetch);
		expect(await postPendingGroupOrder(pending, '')).toEqual({ ok: true, orderId: 'ZT-ABC234' });
		expect(fetch).toHaveBeenCalledWith(
			'/api/orders',
			expect.objectContaining({
				headers: expect.objectContaining({ 'idempotency-key': 'key-1' })
			})
		);
		expect(getOrder('ZT-ABC234')?.contact).toEqual({ name: 'Ayu', whatsapp: '' });
	});

	it('drops a refused submission but keeps one whose result is unknown', async () => {
		const answer = async (reply: () => Promise<Response>) => {
			vi.stubGlobal('fetch', reply);
			return postPendingGroupOrder(pending, 'minimum');
		};
		const refuse = (error: string, status = 409) =>
			answer(async () => Response.json({ error }, { status }));
		expect(await refuse('price_changed')).toMatchObject({ clearPending: true, refreshMenu: true });
		expect(await refuse('group_minimum_not_met')).toMatchObject({
			error: 'minimum',
			clearPending: true
		});
		expect(await refuse('rate_limited', 429)).toMatchObject({ clearPending: false });
		expect(await refuse('unexpected', 500)).toMatchObject({ clearPending: false });
		expect(await answer(async () => Promise.reject(new Error('offline')))).toMatchObject({
			ok: false,
			clearPending: false
		});
		expect(await answer(async () => Response.json({}))).toMatchObject({
			ok: false,
			clearPending: false
		});
	});

	it('ignores storage exceptions when clearing pending group storage', () => {
		vi.stubGlobal('sessionStorage', {
			removeItem() {
				throw new DOMException('Blocked', 'SecurityError');
			}
		});
		expect(() => clearPendingGroupStorage()).not.toThrow();
	});
});
