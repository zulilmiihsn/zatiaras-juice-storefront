import { expect, it } from 'vitest';
import { d1 } from '$lib/server/d1-fixture';
import { GET } from './+server';

const TOKEN = 'fixture-token-for-local-integration';
const check = (DB: D1Database | undefined, token = TOKEN) =>
	GET({
		platform: { env: { DB, POS_API_TOKEN: TOKEN } },
		url: new URL('https://www.zatiarasjuice.biz.id/api/pos/health'),
		request: new Request('https://www.zatiarasjuice.biz.id/api/pos/health', {
			headers: { authorization: 'Bearer ' + token }
		})
	} as unknown as Parameters<typeof GET>[0]);

it('menolak token salah dan melaporkan basis data yang tidak tersambung', async () => {
	expect((await check(d1(), 'salah')).status).toBe(401);
	expect((await check(undefined)).status).toBe(503);
});

it('sehat saat kosong, lalu menyebut outlet yang pesanannya tertahan', async () => {
	const DB = d1();
	const healthy = await check(DB);
	expect(healthy.status).toBe(200);
	expect(await healthy.json()).toMatchObject({ ok: true, payments: 'static', overdue: [] });

	const stuck = Date.now() - 31 * 60_000;
	await DB.prepare(
		`INSERT INTO orders (id, outlet_id, state, payment_mode, customer_name, pickup_note, total, unique_code, items_json, created_at, updated_at)
		 VALUES ('ZT-TAHAN2', 'juanda', 'CONFIRMED', 'CASHIER', 'Uji', 'Uji', 20000, 0, '[]', ?, ?)`
	)
		.bind(stuck, stuck)
		.run();
	const overdue = await check(DB);
	expect(overdue.status).toBe(503);
	expect(await overdue.json()).toMatchObject({
		ok: false,
		overdue: [{ outlet: 'juanda', state: 'CONFIRMED', count: 1 }]
	});
});
