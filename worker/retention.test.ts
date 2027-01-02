import { expect, it, vi } from 'vitest';
import { d1, mk } from '../src/lib/server/d1-fixture';
import worker, { type OrderEventsEnv } from './order-events';

vi.mock('../.svelte-kit/cloudflare/_worker.js', () => ({ default: { fetch: vi.fn() } }));

it('jadwal harian menghapus data lewat masa simpan tanpa menunggu pesanan baru', async () => {
	const DB = d1();
	const now = Date.parse('2026-12-26T19:00:00Z');
	const add = DB.prepare('INSERT INTO order_visitors (visitor, at) VALUES (?, ?)');
	await add.bind('lama', now - 31 * 60_000).run();
	await add.bind('baru', now - 60_000).run();
	const event = DB.prepare('INSERT INTO order_events (order_id, to_state, at) VALUES (?, ?, ?)');
	await event.bind('ZT-LAMA22', 'CANCELLED', now - 61 * 86400e3).run();
	await event.bind('ZT-BARU22', 'CANCELLED', now - 59 * 86400e3).run();

	const old = await mk(DB, now - 61 * 86400e3);
	const recent = await mk(DB, now - 59 * 86400e3);
	if (!old.ok || !recent.ok) throw new Error('Gagal membuat pesanan uji');
	const feedback = DB.prepare(
		"INSERT INTO feedback (id, outlet_id, category, note, created_at) VALUES (?, 'juanda', 'TASTE', 'uji', ?)"
	);
	await feedback.bind('lama', now - 91 * 86400e3).run();
	await feedback.bind('baru', now - 89 * 86400e3).run();

	await worker.scheduled({ scheduledTime: now } as ScheduledController, { DB } as OrderEventsEnv);

	const visitors = await DB.prepare('SELECT visitor FROM order_visitors').all();
	const events = await DB.prepare(
		"SELECT order_id FROM order_events WHERE to_state = 'CANCELLED'"
	).all();
	expect((await DB.prepare('SELECT id FROM orders').all()).results).toEqual([{ id: recent.id }]);
	expect((await DB.prepare('SELECT id FROM feedback').all()).results).toEqual([{ id: 'baru' }]);
	expect(visitors.results).toEqual([{ visitor: 'baru' }]);
	expect(events.results).toEqual([{ order_id: 'ZT-BARU22' }]);
});
