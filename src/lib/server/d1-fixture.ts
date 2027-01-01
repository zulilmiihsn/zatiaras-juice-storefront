import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createOrder } from './orders-db';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

export const MIGRATIONS = [
	'0001_orders.sql',
	'0002_unique_code.sql',
	'0003_queue_number.sql',
	'0004_pos_product_binding.sql',
	'0005_checkout_idempotency.sql',
	'0006_qris_confirmation.sql',
	'0007_group_orders.sql',
	'0008_unique_pay_total.sql',
	'0009_order_visitors.sql',
	'0010_pickup_whatsapp.sql',
	'0011_feedback.sql'
] as const;

// Shim D1 minimal di atas node:sqlite, cukup untuk menguji SQL sungguhan.
export function d1(): D1Database {
	const db = new DatabaseSync(':memory:');
	for (const file of MIGRATIONS) {
		db.exec(readFileSync(new URL(`../../../migrations/${file}`, import.meta.url), 'utf8'));
	}
	const stmt = (sql: string, args: unknown[] = []) => ({
		bind: (...a: unknown[]) => stmt(sql, a),
		first: async () => (db.prepare(sql).get(...(args as never[])) as never) ?? null,
		all: async () => ({ results: db.prepare(sql).all(...(args as never[])) as never[] }),
		run: async () => ({
			meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) }
		}),
		_run: () => ({ meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } })
	});
	return {
		prepare: (sql: string) => stmt(sql),
		batch: async (list: { _run: () => unknown }[]) => {
			db.exec('BEGIN');
			try {
				const results = list.map((s) => s._run());
				db.exec('COMMIT');
				return results;
			} catch (error) {
				db.exec('ROLLBACK');
				throw error;
			}
		}
	} as unknown as D1Database;
}

export const items = [{ menuItemId: 'jus-alpukat', name: 'Jus Alpukat', qty: 1, unitPrice: 22000 }];

export const mk = (db: D1Database, now: number, outletId = 'juanda') =>
	createOrder(db, { outletId, name: 'Iil', pickupNote: 'Secepatnya', total: 22000, items }, now);
