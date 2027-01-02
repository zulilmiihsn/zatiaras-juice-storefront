import { MENU } from '$lib/data/menu';
import type { LiveMenu } from '$lib/core/live-menu';
import { resolveMenu } from './pos-binding';
import { clearMenuCache, getLiveMenu } from './pos-menu';
import { serverEnv, type ServerEnv } from './secrets';

/** Bentuk menu yang dipakai browser: status per slug web dan katalog lengkap POS. */
export async function publicMenu(env: ServerEnv | undefined, live: LiveMenu) {
	const resolved = await resolveMenu(env, live);
	const items = MENU.map((menu) => {
		const pos = resolved.get(menu.slug);
		return {
			slug: menu.slug,
			posProductId: pos?.id,
			name: pos?.name,
			available: Boolean(pos?.available),
			price: pos?.price ?? null,
			jumboPrice: pos?.jumboPrice ?? null
		};
	});
	const slugById = new Map<string, string>();
	for (const { slug, posProductId } of items) {
		if (posProductId) slugById.set(posProductId, slug);
	}
	const catalog = live.catalog?.map((product) => ({
		...product,
		websiteSlug: slugById.get(product.id) ?? null
	}));
	return { items, catalog };
}

export type PublicMenu = Awaited<ReturnType<typeof publicMenu>>;

const KEEP_SECONDS = 60 * 60;
const REFRESH_AFTER_MS = 2 * 60 * 1000;
const FALLBACK_CACHE_ORIGIN = 'https://menu-cache.internal';

function displayMenuCacheKey(env: ServerEnv | undefined, outletId: string): string {
	let origin = FALLBACK_CACHE_ORIGIN;
	const raw = env?.POS_MENU_URL?.trim();
	if (raw) {
		try {
			origin = new URL(raw).origin;
		} catch {
			/* fall back to internal origin when POS_MENU_URL is invalid */
		}
	}
	return `${origin}/__web-display-menu/v1/${encodeURIComponent(outletId)}`;
}

/** Hapus salinan menu tampilan dan cache isolate outlet saat POS mengirim pembaruan menu. */
export async function invalidateDisplayMenu(
	platform: App.Platform | undefined,
	outletId: string
): Promise<void> {
	clearMenuCache(outletId);
	const env = serverEnv(platform);
	const cache = platform?.caches?.default as unknown as Cache | undefined;
	try {
		await cache?.delete(displayMenuCacheKey(env, outletId));
	} catch (error) {
		console.warn('[public-menu] gagal menghapus salinan menu', error);
	}
}

/**
 * Menu untuk HTML awal. Salinan sampai satu jam langsung dipakai lalu disegarkan di belakang, supaya
 * halaman tidak menunggu POS. Hanya untuk tampilan: browser dan checkout tetap membaca menu hidup.
 */
export async function displayMenu(
	platform: App.Platform | undefined,
	outletId: string
): Promise<PublicMenu | null> {
	const env = serverEnv(platform);
	const cache = platform?.caches?.default as unknown as Cache | undefined;
	const key = displayMenuCacheKey(env, outletId);
	const load = async (): Promise<PublicMenu | null> => {
		const live = await getLiveMenu(env, outletId);
		if (!live) return null;
		const menu = await publicMenu(env, live);
		try {
			await cache?.put(
				key,
				Response.json(
					{ at: live.fetchedAt, menu },
					{ headers: { 'cache-control': `public, max-age=${KEEP_SECONDS}` } }
				)
			);
		} catch (error) {
			console.warn('[public-menu] gagal menyimpan salinan menu', error);
		}
		return menu;
	};
	try {
		const hit = await cache?.match(key);
		if (hit) {
			const { at, menu } = (await hit.json()) as { at: number; menu: PublicMenu };
			if (Date.now() - at > REFRESH_AFTER_MS) {
				const refresh = load().catch((error) =>
					console.warn('[public-menu] gagal menyegarkan menu', error)
				);
				if (platform?.ctx?.waitUntil) platform.ctx.waitUntil(refresh);
				else void refresh;
			}
			return menu;
		}
	} catch (error) {
		console.warn('[public-menu] gagal membaca salinan menu', error);
	}
	return load();
}
