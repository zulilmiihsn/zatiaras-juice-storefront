import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signStageWebIntake } from './native-intake-proof';
import { notifyPayment, notifyPos } from './order-events';

const base = 'https://zatiaraspos-staging.pages.dev';
const path = '/api/public/web-orders/notify';
const outlet = 'juanda';
const key = 'd1'.repeat(32);
const token = 'fixture-behavior-test-token-not-real';
const id = 'ZT-ABC234';
const at = 1_797_546_250_000;
const endpoint = new URL(base + path + '?outlet=' + outlet);
const reference = createHmac('sha256', key)
	.update(`zpos-web-intake-v1\nPOST\n${base}${path}\n${outlet}\n${id}\n${at}`)
	.digest('hex');
const expected = `v1.${id}.${at}.${reference}`;
afterEach(() => vi.unstubAllGlobals());

function platform(posOrigin = base, status = 'PAID', keyOverride = key) {
	const tasks: Promise<unknown>[] = [];
	const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
	vi.stubGlobal('fetch', fetchMock);
	const read = vi.fn(async () => ({ outlet_id: outlet, state: status, updated_at: at }));
	const env = {
		POS_MENU_URL: posOrigin,
		POS_API_TOKEN: token,
		POS_ANDROID_WEB_INTAKE_KEY: keyOverride,
		POS_ANDROID_WEB_INTAKE_OUTLET: outlet,
		DB: { prepare: () => ({ bind: () => ({ first: read }) }) }
	};
	const value = {
		env,
		ctx: { waitUntil: (p: Promise<unknown>) => tasks.push(p) }
	} as unknown as App.Platform;
	return {
		value,
		fetchMock,
		read,
		drain: async () => {
			while (tasks.length) await Promise.all(tasks.splice(0));
		}
	};
}

describe('staging website order intake', () => {
	it('matches the POS signature contract and rejects wrong destination, outlet, or old events', async () => {
		expect(await signStageWebIntake(endpoint, key, outlet, { id, readyAt: at }, at)).toBe(expected);
		expect(
			await signStageWebIntake(endpoint, key, outlet, { id, readyAt: at }, at + 120_000)
		).toBeNull();
		expect(
			await signStageWebIntake(endpoint, key, 'not-juanda', { id, readyAt: at }, at)
		).toBeNull();
		expect(
			await signStageWebIntake(
				new URL('https://prod.example' + path + '?outlet=' + outlet),
				key,
				outlet,
				{ id, readyAt: at },
				at
			)
		).toBeNull();
		expect(await signStageWebIntake(endpoint, key, undefined, { id, readyAt: at }, at)).toBeNull();
	});
	it('keeps the legacy empty request and adds only the committed hint in staging', async () => {
		const clock = vi.spyOn(Date, 'now').mockReturnValue(at);
		try {
			const { value, fetchMock, drain } = platform();
			notifyPos(value, outlet, { id, readyAt: at });
			await drain();
			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [, options] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
			expect(options.body).toBeUndefined();
			expect(options.redirect).toBe('manual');
			expect(new Headers(options.headers).get('authorization')).toBe('Bearer ' + token);
			expect(new Headers(options.headers).get('x-zpos-web-intake-proof')).toBe(expected);
		} finally {
			clock.mockRestore();
		}
	});
	it('only signs persisted PAID; pending and non-staging preserve POS invalidation', async () => {
		const clock = vi.spyOn(Date, 'now').mockReturnValue(at);
		try {
			for (const [target, state, proof] of [
				[base, 'PAID', expected],
				[base, 'EXPIRED', null],
				['https://prod.example', 'PAID', null]
			] as const) {
				const p = platform(target, state);
				notifyPayment(p.value, id, outlet);
				await p.drain();
				const [, options] = p.fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
				expect(new Headers(options.headers).get('x-zpos-web-intake-proof')).toBe(proof);
				expect(p.read).toHaveBeenCalledTimes(target === base ? 1 : 0);
			}
		} finally {
			clock.mockRestore();
		}
	});
});
