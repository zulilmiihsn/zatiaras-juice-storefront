// Pengikat slug menu web ke ID produk POS, dipelajari otomatis dari kecocokan nama lalu disimpan di D1.
// Dipakai bersama oleh /api/menu dan checkout supaya tampilan dan harga selalu sepakat.
// Urutan: ID statis (menu.posProductIds) -> ikatan tersimpan bila ID masih ada di POS -> nama.
// Kegagalan D1 tidak boleh memutus menu atau checkout: dicatat lalu jatuh ke pencocokan nama.
import { MENU } from '$lib/data/menu';
import { matchPosItem, type LiveMenu, type PosMenuItem } from '$lib/core/live-menu';
import type { ServerEnv } from './staff-session';

export type ResolvedMenu = Map<string, PosMenuItem | null | undefined>;

export async function resolveMenu(
	env: Pick<ServerEnv, 'DB'> | undefined,
	live: LiveMenu,
	now = Date.now()
): Promise<ResolvedMenu> {
	const db = env?.DB;
	const outlet = live.outletId;
	let stored = new Map<string, string>(); // slug -> id
	let loaded = false;
	if (db) {
		try {
			const rows = await db
				.prepare('SELECT slug, pos_product_id FROM pos_product_binding WHERE outlet_id = ?')
				.bind(outlet)
				.all<{ slug: string; pos_product_id: string }>();
			stored = new Map(rows.results.map((r) => [r.slug, r.pos_product_id]));
			loaded = true;
		} catch (error) {
			console.warn('[pos-binding] gagal membaca ikatan', error);
		}
	}
	const taken = new Map<string, string>(); // id -> slug pemilik (tersimpan + dipakai run ini)
	for (const [slug, id] of stored) taken.set(id, slug);
	for (const menu of MENU) {
		const id = menu.posProductIds?.[outlet as keyof typeof menu.posProductIds];
		if (id) taken.set(id, menu.slug);
	}

	const resolved: ResolvedMenu = new Map();
	const learned: Array<{ slug: string; id: string }> = [];
	for (const menu of MENU) {
		const staticId = menu.posProductIds?.[outlet as keyof typeof menu.posProductIds];
		if (staticId) {
			resolved.set(menu.slug, matchPosItem(live, menu, staticId));
			continue;
		}
		const boundId = stored.get(menu.slug);
		const bound = boundId ? live.byId?.get(boundId) : undefined;
		if (boundId && bound && taken.get(boundId) === menu.slug) {
			resolved.set(menu.slug, bound);
			continue;
		}
		const byName = matchPosItem(live, menu);
		const id = byName?.id;
		const owner = id && taken.get(id);
		if (owner && owner !== menu.slug) {
			resolved.set(menu.slug, null); // jangan merebut ID milik slug lain
			continue;
		}
		resolved.set(menu.slug, byName);
		if (!loaded || !id || boundId === id) continue;
		taken.set(id, menu.slug);
		learned.push({ slug: menu.slug, id });
	}

	if (db && loaded && learned.length > 0) {
		try {
			const sql =
				'INSERT INTO pos_product_binding (outlet_id, slug, pos_product_id, updated_at) VALUES (?, ?, ?, ?) ' +
				'ON CONFLICT(outlet_id, slug) DO UPDATE SET pos_product_id = excluded.pos_product_id, updated_at = excluded.updated_at';
			await db.batch(learned.map((l) => db.prepare(sql).bind(outlet, l.slug, l.id, now)));
		} catch (error) {
			console.warn('[pos-binding] gagal menyimpan ikatan', error);
		}
	}
	return resolved;
}
