import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as send } from '../../routes/api/feedback/+server';
import { GET as list } from '../../routes/api/pos/feedback/+server';
import { POST as finish } from '../../routes/api/pos/feedback/[id]/done/+server';
import { d1 } from './d1-fixture';
import { purgeOld } from './orders-db';

const TOKEN = 'fixture-token-for-local-integration';
const setup = () => {
	const notified = vi.fn(async () => new Response(null, { status: 204 }));
	vi.stubGlobal('fetch', notified);
	const platform = {
		ctx: { waitUntil: () => {} },
		env: { DB: d1(), POS_API_TOKEN: TOKEN, POS_MENU_URL: 'https://pos.test' }
	};
	const base = () => ({
		id: crypto.randomUUID(),
		outletId: 'juanda',
		category: 'TASTE',
		note: 'Jusnya kurang manis'
	});
	const post = (body: object, ip = '203.0.113.7') =>
		send({
			platform,
			request: new Request('http://localhost/api/feedback', {
				method: 'POST',
				headers: { 'cf-connecting-ip': ip },
				body: JSON.stringify(body)
			})
		} as unknown as Parameters<typeof send>[0]);
	const pos = (path: string, token = TOKEN, method = 'GET') => ({
		platform,
		url: new URL('http://localhost' + path),
		request: new Request('http://localhost' + path, {
			method,
			headers: { authorization: 'Bearer ' + token }
		})
	});
	const read = async (outlet: string) => {
		const response = await list(
			pos('/api/pos/feedback?outlet=' + outlet) as unknown as Parameters<typeof list>[0]
		);
		return ((await response.json()) as { items: Record<string, unknown>[] }).items;
	};
	const done = (id: string, outlet: string, token?: string) =>
		finish({
			...pos(`/api/pos/feedback/${id}/done?outlet=${outlet}`, token, 'POST'),
			params: { id }
		} as unknown as Parameters<typeof finish>[0]);
	return { platform, notified, base, post, pos, read, done };
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('masukan pelanggan', () => {
	it('sampai ke outlet yang dipilih sekali saja, memberi tahu POS, lalu bisa diselesaikan', async () => {
		const t = setup();
		const body = { ...t.base(), orderId: 'ZT-ABC234', whatsapp: '0812-3456-7890' };
		expect((await t.post(body)).status).toBe(201);
		expect((await t.post(body)).status).toBe(201);
		await vi.waitFor(() => expect(t.notified).toHaveBeenCalledTimes(1));
		expect(await t.read('kutilang')).toEqual([]);
		expect(await t.read('juanda')).toMatchObject([
			{
				id: body.id,
				topic: 'Rasa',
				note: 'Jusnya kurang manis',
				orderId: 'ZT-ABC234',
				whatsapp: '6281234567890',
				done: false
			}
		]);
		expect((await t.done(body.id, 'kutilang')).status).toBe(404);
		expect((await t.done(body.id, 'juanda')).status).toBe(200);
		expect((await t.done(body.id, 'juanda')).status).toBe(200);
		expect(await t.read('juanda')).toMatchObject([{ id: body.id, done: true }]);
	});

	it('menolak isian yang salah dan permintaan tanpa token POS', async () => {
		const t = setup();
		const error = async (change: object) =>
			((await (await t.post({ ...t.base(), ...change })).json()) as { error: string }).error;
		expect(await error({ note: '  ' })).toBe('note_invalid');
		expect(await error({ note: 'a'.repeat(1001) })).toBe('note_invalid');
		expect(await error({ outletId: 'wahid-hasyim' })).toBe('outlet_invalid');
		expect(await error({ orderId: 'ZT-1' })).toBe('order_invalid');
		expect(await error({ whatsapp: '123' })).toBe('whatsapp_invalid');
		expect(await error({ id: 'x' })).toBe('bad_request');
		const body = t.base();
		await t.post(body);
		const denied = t.pos('/api/pos/feedback?outlet=juanda', 'salah');
		expect((await list(denied as unknown as Parameters<typeof list>[0])).status).toBe(401);
		expect((await t.done(body.id, 'juanda', 'salah')).status).toBe(401);
	});

	it('menyembunyikan dan menolak perubahan setelah 90 hari meski cron belum berjalan', async () => {
		const now = Date.parse('2027-01-01T03:00:00Z');
		vi.useFakeTimers({ toFake: ['Date'], now });
		const t = setup();
		const feedback = t.base();
		expect((await t.post(feedback)).status).toBe(201);
		vi.setSystemTime(now + 90 * 86400e3);
		expect(await t.read('juanda')).toHaveLength(1);
		vi.setSystemTime(now + 90 * 86400e3 + 1);
		expect(await t.read('juanda')).toEqual([]);
		expect((await t.done(feedback.id, 'juanda')).status).toBe(404);
	});

	it('membatasi kiriman per pengunjung dan menghapus masukan setelah 90 hari', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-01T03:00:00Z') });
		const t = setup();
		for (let i = 0; i < 5; i++) expect((await t.post(t.base())).status).toBe(201);
		expect((await t.post(t.base())).status).toBe(429);
		expect((await t.post(t.base(), '203.0.113.8')).status).toBe(201);
		await purgeOld(t.platform.env.DB, Date.parse('2027-03-31T03:00:00Z'));
		expect(await t.read('juanda')).toHaveLength(6);
		await purgeOld(t.platform.env.DB, Date.parse('2027-04-02T03:00:00Z'));
		expect(await t.read('juanda')).toEqual([]);
	});
});
