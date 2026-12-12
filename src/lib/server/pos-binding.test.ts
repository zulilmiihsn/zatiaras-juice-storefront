// Menguji ikatan slug -> ID POS dengan SQL sungguhan (node:sqlite) dan harga checkout lewat ikatan.
import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { menuKey, type LiveMenu, type PosMenuItem } from '$lib/core/live-menu';
import { priceOrder } from '$lib/core/order-pricing';
import { resolveMenu } from './pos-binding';

vi.mock('$lib/data/menu', async (orig) => {
	const m = await orig<typeof import('$lib/data/menu')>();
	return { ...m, MENU_VERIFIED: true, AVAILABILITY_VERIFIED: false };
});

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

function d1() {
	const db = new DatabaseSync(':memory:');
	db.exec(
		readFileSync(
			new URL('../../../migrations/0004_pos_product_binding.sql', import.meta.url),
			'utf8'
		)
	);
	const stmt = (sql: string, args: unknown[] = []) => ({
		bind: (...a: unknown[]) => stmt(sql, a),
		all: async () => ({ results: db.prepare(sql).all(...(args as never[])) as never[] }),
		_run: () => db.prepare(sql).run(...(args as never[]))
	});
	return {
		db,
		d1: {
			prepare: (sql: string) => stmt(sql),
			batch: async (list: { _run: () => unknown }[]) => list.map((s) => s._run())
		} as unknown as D1Database
	};
}
const rows = (db: { prepare: (s: string) => { all: () => unknown[] } }) =>
	db.prepare('SELECT outlet_id, slug, pos_product_id FROM pos_product_binding ORDER BY slug').all();

const pos = (id: string, name: string, over: Partial<PosMenuItem> = {}): PosMenuItem => ({
	id,
	name,
	price: 24000,
	jumboPrice: null,
	available: true,
	...over
});
const liveOf = (list: PosMenuItem[]): LiveMenu => ({
	outletId: 'juanda',
	fetchedAt: 0,
	items: new Map(list.map((p) => [menuKey(p.name), p])),
	byId: new Map(list.map((p) => [p.id as string, p]))
});
const now = new Date('2026-11-16T03:00:00Z');
const req = (items: object[]) => ({
	outletId: 'juanda',
	name: 'Iil',
	pickupChoiceId: '15',
	items: items as never
});

describe('resolveMenu', () => {
	it('cocok nama pertama kali membuat ikatan', async () => {
		const { db, d1: DB } = d1();
		const r = await resolveMenu({ DB }, liveOf([pos('p1', 'Jus Alpukat')]), 1000);
		expect(r.get('jus-alpukat')?.id).toBe('p1');
		expect(rows(db)).toEqual([{ outlet_id: 'juanda', slug: 'jus-alpukat', pos_product_id: 'p1' }]);
	});

	it('setelah ganti nama di POS, slug sama cocok lewat ID dan checkout menerima', async () => {
		const { db, d1: DB } = d1();
		await resolveMenu({ DB }, liveOf([pos('p1', 'Jus Alpukat')]), 1000);
		const renamed = liveOf([pos('p1', 'Alpukat Segar')]);
		const r = await resolveMenu({ DB }, renamed, 2000);
		expect(r.get('jus-alpukat')).toMatchObject({
			id: 'p1',
			name: 'Alpukat Segar',
			available: true
		});
		expect(rows(db)).toHaveLength(1);
		const priced = priceOrder(req([{ slug: 'jus-alpukat', qty: 1 }]), now, renamed, r);
		expect(priced).toMatchObject({
			ok: true,
			items: [{ posProductId: 'p1', name: 'Alpukat Segar', unitPrice: 24000 }]
		});
		// Tanpa ikatan, nama baru gagal dicocokkan (perilaku lama).
		expect(priceOrder(req([{ slug: 'jus-alpukat', qty: 1 }]), now, renamed)).toEqual({
			ok: false,
			error: 'item_sold_out'
		});
		// Klien yang membawa ID dari /api/menu juga diterima.
		expect(
			priceOrder(req([{ slug: 'jus-alpukat', posProductId: 'p1', qty: 1 }]), now, renamed, r).ok
		).toBe(true);
	});

	it('ID yang sudah terikat ke slug lain tidak direbut', async () => {
		const { db, d1: DB } = d1();
		await resolveMenu({ DB }, liveOf([pos('p1', 'Jus Alpukat')]), 1000);
		// Produk POS p1 kini bernama "Jus Mangga": nama cocok slug mangga, tapi p1 milik alpukat.
		const live = liveOf([pos('p1', 'Jus Mangga')]);
		const r = await resolveMenu({ DB }, live, 2000);
		expect(r.get('jus-alpukat')?.id).toBe('p1');
		expect(rows(db)).toEqual([{ outlet_id: 'juanda', slug: 'jus-alpukat', pos_product_id: 'p1' }]);
	});

	it('ikatan yang ID-nya hilang dari POS jatuh ke nama dan mengikat ulang', async () => {
		const { db, d1: DB } = d1();
		await resolveMenu({ DB }, liveOf([pos('p1', 'Jus Alpukat')]), 1000);
		const r = await resolveMenu({ DB }, liveOf([pos('p2', 'Jus Alpukat')]), 2000);
		expect(r.get('jus-alpukat')?.id).toBe('p2');
		expect(rows(db)).toEqual([{ outlet_id: 'juanda', slug: 'jus-alpukat', pos_product_id: 'p2' }]);
	});

	it('kegagalan D1 jatuh ke pencocokan nama tanpa melempar', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const DB = {
			prepare: () => {
				throw new Error('boom');
			}
		} as unknown as D1Database;
		const r = await resolveMenu({ DB }, liveOf([pos('p1', 'Jus Alpukat')]));
		expect(r.get('jus-alpukat')?.id).toBe('p1');
		expect(warn).toHaveBeenCalled();
		warn.mockRestore();
	});

	it('tanpa DB berperilaku seperti sebelumnya', async () => {
		const r = await resolveMenu(undefined, liveOf([pos('p1', 'Jus Alpukat')]));
		expect(r.get('jus-alpukat')?.id).toBe('p1');
	});
});
