import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { PosCatalogItem } from '$lib/core/live-menu';
import type { Line } from '$lib/stores/cart-logic';

vi.mock('$app/environment', () => ({ browser: true }));
vi.mock('$app/navigation', () => ({ replaceState: vi.fn() }));

function setupBrowserEnv() {
	const store = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => store.set(k, v),
		removeItem: (k: string) => store.delete(k)
	});
	vi.stubGlobal('window', { addEventListener: vi.fn() });
	vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn() });
	return store;
}

const sampleProduct: PosCatalogItem = {
	id: 'avocado',
	name: 'Jus Alpukat',
	category: 'Jus',
	price: 22000,
	jumboPrice: 30000,
	available: true,
	addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }]
};

let store: Map<string, string>;
let cart: typeof import('$lib/stores/cart.svelte').cart;

beforeEach(async () => {
	store = setupBrowserEnv();
	({ cart } = await import('$lib/stores/cart.svelte'));
}, 30000);

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.resetModules();
});

describe('menu sheet validation & cross-tab conflict', () => {
	it('menolak perubahan harga/stok/ekstra dan melaporkan outlet-conflict tanpa menghapus keranjang tab lain', async () => {
		const { isSheetItemStillValid, areSheetExtrasValid, submitMenuSheetAdd } =
			await import('./menu-helpers');

		const sheetItem = {
			slug: 'jus-alpukat',
			name: 'Jus Alpukat',
			posProductId: 'avocado',
			price: 22000,
			jumboPrice: 30000,
			outletId: 'juanda' as const,
			addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }]
		};
		expect(isSheetItemStillValid(sheetItem, 'juanda', [sampleProduct])).toBe(true);
		expect(
			isSheetItemStillValid(sheetItem, 'juanda', [{ ...sampleProduct, available: false }])
		).toBe(false);
		expect(isSheetItemStillValid(sheetItem, 'juanda', [{ ...sampleProduct, price: 25000 }])).toBe(
			false
		);
		expect(
			areSheetExtrasValid(sheetItem, { size: 'REG', sweet: 'NORMAL', ice: 'NORMAL' }, 24000, {
				addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }]
			})
		).toBe(true);
		expect(
			areSheetExtrasValid(sheetItem, { size: 'REG', sweet: 'NORMAL', ice: 'NORMAL' }, 24000, {
				addOns: [{ id: 'jelly', name: 'Jelly', price: 3000 }]
			})
		).toBe(false);

		// Tab lain menambahkan item ke kutilang saat sheet juanda sedang terbuka.
		const otherLine: Line = {
			menuItemId: 'jus-mangga',
			name: 'Jus Mangga',
			price: 20000,
			qty: 1,
			outletId: 'kutilang',
			availability: 'AVAILABLE'
		};
		store.set('z-cart', JSON.stringify([otherLine]));
		store.set('z-cart-outlet', 'kutilang');
		store.set('z-cart-rev', 'tab2-open-sheet');
		store.set('z-cart-at', String(Date.now()));

		const res = submitMenuSheetAdd({
			item: sheetItem,
			canOrderHere: true,
			activeOutlet: 'juanda',
			outletCatalog: [sampleProduct],
			opts: { size: 'REG', sweet: 'NORMAL', ice: 'NORMAL' },
			qty: 1,
			unit: 24000,
			extras: { addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }] },
			limitMessage: 'Batas tercapai'
		});
		expect(res).toEqual({ kind: 'outlet-conflict' });
		expect(cart.outletId).toBe('kutilang');
		expect(cart.lines).toHaveLength(1);
		expect(cart.lines[0].menuItemId).toBe('jus-mangga');
	});
});

describe('menu URL SPA sync & GPS guard', () => {
	it('menyelaraskan cari dan outlet saat navigasi SPA maju/mundur pada keranjang kosong maupun berisi', async () => {
		const { applyMenuUrlParams, commitPendingOutletSwitch, resolveMenuUrlSync } =
			await import('./menu-url');

		// Keranjang kosong: pindah URL -> cari & outlet sinkron, lalu mundur ke URL tanpa cari.
		const first = applyMenuUrlParams(
			new URLSearchParams('outlet=merah-delima&cari=alpukat'),
			'juanda'
		);
		expect(first.searchQuery).toBe('alpukat');
		expect(first.nextOutlet).toBe('merah-delima');
		expect(cart.outletId).toBe('merah-delima');

		// Deteksi GPS terlambat tidak menimpa outlet dari URL.
		cart.suggestCity('balikpapan');
		expect(cart.outletId).toBe('merah-delima');

		const back = applyMenuUrlParams(new URLSearchParams('outlet=juanda&cari=naga'), 'merah-delima');
		expect(back.searchQuery).toBe('naga');
		expect(back.nextOutlet).toBe('juanda');

		const cleared = applyMenuUrlParams(new URLSearchParams(''), 'juanda');
		expect(cleared.searchQuery).toBe('');
		expect(cleared.clearPending).toBe(true);

		// Keranjang berisi di juanda: navigasi ke merah-delima wajib minta konfirmasi, bukan mengosongkan.
		cart.tryAdd({
			menuItemId: 'jus-alpukat',
			name: 'Jus Alpukat',
			price: 22000,
			qty: 1,
			outletId: 'juanda',
			availability: 'AVAILABLE'
		});
		const withCart = applyMenuUrlParams(
			new URLSearchParams('outlet=merah-delima&cari=mangga'),
			'juanda'
		);
		expect(withCart.searchQuery).toBe('mangga');
		expect(withCart.confirmOutlet?.outlet).toBe('merah-delima');
		expect(cart.outletId).toBe('juanda');
		expect(cart.lines).toHaveLength(1);

		// Jika tab lain mengubah keranjang saat dialog terbuka, commit meminta review ulang.
		const staleRev = withCart.confirmOutlet!.revision;
		store.set(
			'z-cart',
			JSON.stringify([
				...cart.lines,
				{
					menuItemId: 'jus-naga',
					name: 'Jus Naga',
					price: 20000,
					qty: 1,
					outletId: 'juanda',
					availability: 'AVAILABLE'
				}
			])
		);
		store.set('z-cart-rev', 'tab2-changed');
		store.set('z-cart-at', String(Date.now()));
		const reviewAgain = commitPendingOutletSwitch('merah-delima', staleRev);
		expect(reviewAgain.ok).toBe(false);
		expect(cart.outletId).toBe('juanda');

		// Outlet URL sama dengan default guess saat belum dipilih -> lock agar GPS tidak menimpa.
		expect(
			resolveMenuUrlSync({
				searchParams: new URLSearchParams('outlet=juanda'),
				activeOutlet: 'juanda',
				cartOutletId: 'juanda',
				cartEmpty: true,
				cartOutletChosen: false
			}).outletAction
		).toEqual({ type: 'lock', outlet: 'juanda' });
	});
});
