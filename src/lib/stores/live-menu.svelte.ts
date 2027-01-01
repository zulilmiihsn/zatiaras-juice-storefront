// Harga dan ketersediaan hidup dari POS (lewat /api/menu), per outlet. SSR-safe: di server tidak
// mengambil apa pun. Tanpa data hidup (POS belum tersambung / tak terjangkau) semua fungsi jatuh
// ke data statis dan `verified` mengikuti AVAILABILITY_VERIFIED, jadi perilaku lama tetap utuh.
import { browser } from '$app/environment';
import { onDestroy, untrack } from 'svelte';
import { watchMenu } from './order-updates';
import { isFoodCategory, posLineId, type PosCatalogItem } from '$lib/core/live-menu';
import type { Availability, OutletId } from '$lib/core/contracts';
import { unitPrice } from '$lib/core/options';
import type { LiveOutletResolver } from '$lib/stores/cart-logic';
import {
	AVAILABILITY_VERIFIED,
	availabilityFor as staticAvailability,
	priceFor as staticPrice,
	type PublicMenuItem
} from '$lib/data/menu';

interface LiveItem {
	posProductId?: string;
	name?: string;
	available: boolean;
	price: number | null;
	jumboPrice: number | null;
}

const REFRESH_MS = 60_000;
// raw: selalu diganti utuh, jadi seratusan produk tidak perlu dibungkus proxy satu per satu.
let byOutlet = $state.raw<
	Record<string, { items: Record<string, LiveItem>; catalog?: PosCatalogItem[] }>
>({});
let loadingOutlets = $state<Record<string, boolean>>({});
const foodIds = $derived(
	new Set(
		Object.values(byOutlet).flatMap(({ catalog = [] }) =>
			catalog.filter((item) => isFoodCategory(item.category)).map((item) => posLineId(item.id))
		)
	)
);
const refreshFailed = $state<Record<string, boolean>>({});
const fetchedAt: Record<string, number> = {};
const inflight: Record<string, true> = {};
const pendingRefresh: Record<string, true> = {};

const toOutletMenu = (menu: {
	items: Array<{ slug: string } & LiveItem>;
	catalog?: PosCatalogItem[];
}) => ({
	items: Object.fromEntries(menu.items.map(({ slug, ...rest }) => [slug, rest])),
	catalog: menu.catalog
});

export const liveMenu = {
	/**
	 * Isi awal dari server, dipanggil saat komponen halaman dibuat supaya HTML dan hidrasi sama.
	 * State modul di server dipakai bersama semua permintaan, jadi dikosongkan lagi setelah render.
	 */
	seed(
		outletId: string,
		menu: { items: Array<{ slug: string } & LiveItem>; catalog?: PosCatalogItem[] }
	): void {
		if (browser && byOutlet[outletId]) return;
		byOutlet = { ...byOutlet, [outletId]: toOutletMenu(menu) };
		if (!browser) onDestroy(() => (byOutlet = {}));
	},
	watch(outletId: string | null | undefined) {
		if (!browser || !outletId) return;
		return untrack(() => watchMenu(outletId, () => liveMenu.ensure(outletId, true)).close);
	},
	/** Ambil (atau segarkan bila >60 dtk) menu hidup outlet. Aman dipanggil berulang. */
	async ensure(outletId: string | null | undefined, refresh = false): Promise<void> {
		if (!browser || !outletId) return;
		if (inflight[outletId]) {
			if (refresh) pendingRefresh[outletId] = true;
			return;
		}
		if (!refresh && Date.now() - (fetchedAt[outletId] ?? 0) < REFRESH_MS) return;
		inflight[outletId] = true;
		loadingOutlets = { ...loadingOutlets, [outletId]: true };
		try {
			const query = `outlet=${encodeURIComponent(outletId)}${refresh ? '&refresh=1' : ''}`;
			const response = await fetch(`/api/menu?${query}`, {
				cache: refresh ? 'no-store' : 'default',
				signal: AbortSignal.timeout(10000)
			});
			if (!response.ok) throw new Error(`Menu HTTP ${response.status}`);
			const body = (await response.json()) as {
				live: boolean;
				items: Array<{ slug: string } & LiveItem>;
				catalog?: PosCatalogItem[];
			};
			fetchedAt[outletId] = Date.now();
			refreshFailed[outletId] = !body.live;
			if (body.live) {
				byOutlet = {
					...byOutlet,
					[outletId]: toOutletMenu(body)
				};
			} else {
				const { [outletId]: _drop, ...rest } = byOutlet;
				void _drop;
				byOutlet = rest;
			}
		} catch (error) {
			refreshFailed[outletId] = true;
			console.warn('[live-menu] gagal memuat menu hidup', error);
		} finally {
			delete inflight[outletId];
			const { [outletId]: _done, ...restLoading } = loadingOutlets;
			void _done;
			loadingOutlets = restLoading;
			if (pendingRefresh[outletId]) {
				delete pendingRefresh[outletId];
				await liveMenu.ensure(outletId, true);
			}
		}
	},
	/** Jawaban POS masih ditunggu, jadi status outlet belum boleh disimpulkan. */
	isPending(outletId: string): boolean {
		const unanswered = !byOutlet[outletId] && refreshFailed[outletId] === undefined;
		return unanswered || Boolean(loadingOutlets[outletId]);
	},
	isLoading(outletId: string | null | undefined): boolean {
		return Boolean(outletId && loadingOutlets[outletId]);
	},
	refreshFailedFor(outletId: string): boolean {
		return Boolean(refreshFailed[outletId]);
	},
	catalogFor(outletId: OutletId): PosCatalogItem[] | undefined {
		return byOutlet[outletId]?.catalog;
	},
	/** Baris POS berkategori camilan; menentukan placeholder cup atau bungkus makanan. */
	isFood(slug: string): boolean {
		return foodIds.has(slug);
	},
	/** Camilan tidak punya ukuran, manis, atau es. */
	withoutDrinkOptions<
		T extends { menuItemId: string; size?: unknown; sweet?: unknown; ice?: unknown }
	>(line: T): T {
		if (!foodIds.has(line.menuItemId)) return line;
		return { ...line, size: undefined, sweet: undefined, ice: undefined };
	},
	/** True bila data outlet ini bisa dipercaya: statis terverifikasi atau menu hidup POS tersedia. */
	verified(outletId: string | null | undefined): boolean {
		return (
			AVAILABILITY_VERIFIED || Boolean(outletId && byOutlet[outletId] && !refreshFailed[outletId])
		);
	},
	availabilityFor(item: PublicMenuItem, outletId: OutletId): Availability {
		const live = byOutlet[outletId];
		if (!live) return staticAvailability(item, outletId);
		return live.items[item.slug]?.available ? 'AVAILABLE' : 'SOLD_OUT';
	},
	priceFor(item: PublicMenuItem, outletId: OutletId): number {
		return byOutlet[outletId]?.items[item.slug]?.price ?? staticPrice(item, outletId);
	},
	jumboPriceFor(item: PublicMenuItem, outletId: OutletId): number | null {
		const live = byOutlet[outletId];
		if (live) return live.items[item.slug]?.jumboPrice ?? null;
		return unitPrice(this.priceFor(item, outletId), 'JUMBO');
	},
	resolverFor(outletId: OutletId): LiveOutletResolver {
		return {
			verified: this.verified(outletId),
			availabilityFor: (item) => this.availabilityFor(item, outletId),
			priceFor: (item) => this.priceFor(item, outletId),
			jumboPriceFor: (item) => this.jumboPriceFor(item, outletId),
			productIdFor: (item) => this.productIdFor(item, outletId),
			nameFor: (item) => this.nameFor(item, outletId),
			productById: (id) => this.catalogFor(outletId)?.find((product) => product.id === id)
		};
	},
	/** Nama tampilan: nama POS bila cocok (ikut ganti nama di POS), selain itu nama web. */
	nameFor(item: PublicMenuItem, outletId: OutletId): string {
		return byOutlet[outletId]?.items[item.slug]?.name ?? item.name;
	},
	productIdFor(item: PublicMenuItem, outletId: OutletId): string | undefined {
		return byOutlet[outletId]?.items[item.slug]?.posProductId;
	}
};
