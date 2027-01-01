import type { SupportCategory } from '$lib/core/contracts';
import { orderWhatsapp } from '$lib/core/format';
import { isOrderCode } from '$lib/core/order-code';
import { getOutlet } from '$lib/core/outlets';
import { FEEDBACK_CATS, FEEDBACK_NOTE_MAX } from '$lib/support';

const RETAIN_MS = 90 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export interface FeedbackInput {
	id: string;
	outletId: string;
	category: SupportCategory;
	note: string;
	orderId: string | null;
	whatsapp: string | null;
}

/** Periksa kiriman pelanggan. String berarti kode galat untuk pelanggan. */
export function parseFeedback(raw: unknown): FeedbackInput | string {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'bad_request';
	const { id, outletId, category, note, orderId, whatsapp } = raw as Record<string, unknown>;
	if (typeof id !== 'string' || !UUID.test(id)) return 'bad_request';
	// Hanya outlet yang tersambung ke POS yang bisa membaca masukan.
	if (typeof outletId !== 'string' || !getOutlet(outletId)?.acceptsWebOrders)
		return 'outlet_invalid';
	const topic = FEEDBACK_CATS.find((option) => option.id === category);
	if (!topic) return 'bad_request';
	if (typeof note !== 'string' || !note.trim() || note.trim().length > FEEDBACK_NOTE_MAX)
		return 'note_invalid';
	const code = orderId || null;
	if (code !== null && (typeof code !== 'string' || !isOrderCode(code))) return 'order_invalid';
	const phone = whatsapp ? orderWhatsapp(whatsapp) : null;
	if (phone === '') return 'whatsapp_invalid';
	return { id, outletId, category: topic.id, note: note.trim(), orderId: code, whatsapp: phone };
}

async function purgeFeedback(db: D1Database, now: number): Promise<void> {
	await db
		.prepare('DELETE FROM feedback WHERE created_at < ?')
		.bind(now - RETAIN_MS)
		.run();
}

/** Aman diulang: kiriman ulang dengan id yang sama tidak membuat masukan kedua. */
export async function saveFeedback(db: D1Database, f: FeedbackInput, now: number): Promise<void> {
	await purgeFeedback(db, now);
	await db
		.prepare(
			`INSERT OR IGNORE INTO feedback (id, outlet_id, category, note, order_id, whatsapp, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`
		)
		.bind(f.id, f.outletId, f.category, f.note, f.orderId, f.whatsapp, now)
		.run();
}

export async function hasFeedback(db: D1Database, id: string): Promise<boolean> {
	return !!(await db.prepare('SELECT 1 FROM feedback WHERE id = ?').bind(id).first());
}

/** Yang belum selesai lebih dulu, lalu yang terbaru. */
export async function listFeedback(db: D1Database, outletId: string, now: number) {
	await purgeFeedback(db, now);
	// shortcut: 100 masukan per outlet, tambah halaman kalau outlet melewatinya dalam 90 hari.
	const { results } = await db
		.prepare(
			`SELECT id, category, note, order_id, whatsapp, created_at, done_at FROM feedback
			 WHERE outlet_id = ? ORDER BY done_at IS NOT NULL, created_at DESC LIMIT 100`
		)
		.bind(outletId)
		.all<{
			id: string;
			category: string;
			note: string;
			order_id: string | null;
			whatsapp: string | null;
			created_at: number;
			done_at: number | null;
		}>();
	return results.map((row) => ({
		id: row.id,
		topic: FEEDBACK_CATS.find((option) => option.id === row.category)?.label ?? 'Lainnya',
		note: row.note,
		orderId: row.order_id,
		whatsapp: row.whatsapp,
		createdAt: row.created_at,
		done: row.done_at !== null
	}));
}

/** False bila masukan tidak ada di outlet itu. Menandai dua kali tetap berhasil. */
export async function finishFeedback(
	db: D1Database,
	id: string,
	outletId: string,
	now: number
): Promise<boolean> {
	const result = await db
		.prepare('UPDATE feedback SET done_at = COALESCE(done_at, ?) WHERE id = ? AND outlet_id = ?')
		.bind(now, id, outletId)
		.run();
	return result.meta.changes > 0;
}
