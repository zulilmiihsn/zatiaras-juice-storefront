import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMenuItem } from '$lib/data/menu';
import { DEFAULT_OPTIONS } from '$lib/core/options';
import type { PosCatalogItem } from '$lib/core/live-menu';

vi.mock('$app/environment', () => ({ browser: true }));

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

const avocadoPos: PosCatalogItem = {
	id: 'pos-avocado',
	name: 'Jus Alpukat',
	category: 'Jus',
	price: 22000,
	jumboPrice: 30000,
	available: true,
	addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }]
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.resetModules();
});

describe('product-helpers dialog revalidation before add', () => {
	it('tidak menambah item dan tidak memindahkan keranjang jika menu jadi Habis saat dialog terbuka', async () => {
		setupBrowserEnv();
		const { cart } = await import('$lib/stores/cart.svelte');
		const { attemptProductAdd, confirmProductSwitchAndAdd } = await import('./product-helpers');

		const item = getMenuItem('jus-alpukat')!;
		expect(
			cart.tryAdd({
				menuItemId: 'jus-mangga',
				name: 'Jus Mangga',
				price: 20000,
				qty: 1,
				outletId: 'juanda',
				availability: 'AVAILABLE'
			})
		).toBe('added');

		const params = {
			item,
			outlet: 'merah-delima' as const,
			opts: { ...DEFAULT_OPTIONS },
			canJumbo: true,
			addOns: [{ id: 'jelly', name: 'Jelly', price: 2000 }],
			note: '',
			unitPrice: 24000,
			basePrice: 22000,
			jumboPrice: 30000,
			qty: 1,
			currentStatus: 'AVAILABLE' as const
		};

		const opened = attemptProductAdd(params, true);
		expect(opened.outcome).toBe('confirm');
		if (opened.outcome !== 'confirm') return;

		// POS menandai menu Habis ketika dialog masih terbuka.
		const soldOutRes = confirmProductSwitchAndAdd(
			opened.snapshot,
			{
				canOrder: false,
				outlet: 'merah-delima',
				posProductId: opened.snapshot.posProductId,
				name: opened.snapshot.name,
				basePrice: 22000,
				jumboPrice: 30000,
				unitPrice: 24000,
				availability: 'SOLD_OUT',
				product: { ...avocadoPos, available: false }
			},
			{ ...params, currentStatus: 'SOLD_OUT' }
		);
		expect(soldOutRes).toEqual({ outcome: 'sold-out' });
		expect(cart.outletId).toBe('juanda');
		expect(cart.lines).toHaveLength(1);
		expect(cart.lines[0].menuItemId).toBe('jus-mangga');

		// POS mengubah harga ketika dialog masih terbuka.
		const priceChangedRes = confirmProductSwitchAndAdd(
			opened.snapshot,
			{
				canOrder: true,
				outlet: 'merah-delima',
				posProductId: opened.snapshot.posProductId,
				name: opened.snapshot.name,
				basePrice: 25000,
				jumboPrice: 33000,
				unitPrice: 27000,
				availability: 'AVAILABLE',
				product: { ...avocadoPos, price: 25000 }
			},
			{ ...params, basePrice: 25000, unitPrice: 27000 }
		);
		expect(priceChangedRes).toEqual({ outcome: 'changed' });
		expect(cart.outletId).toBe('juanda');
		expect(cart.lines).toHaveLength(1);
	});

	it('meminta review ulang jika tab lain mengubah keranjang selama dialog terbuka, lalu berhasil saat sesuai', async () => {
		const store = setupBrowserEnv();
		const { cart } = await import('$lib/stores/cart.svelte');
		const { attemptProductAdd, confirmProductSwitchAndAdd } = await import('./product-helpers');

		const item = getMenuItem('jus-alpukat')!;
		cart.tryAdd({
			menuItemId: 'jus-mangga',
			name: 'Jus Mangga',
			price: 20000,
			qty: 1,
			outletId: 'juanda',
			availability: 'AVAILABLE'
		});

		const params = {
			item,
			outlet: 'kutilang' as const,
			opts: { ...DEFAULT_OPTIONS },
			canJumbo: true,
			addOns: [],
			note: '',
			unitPrice: 22000,
			basePrice: 22000,
			jumboPrice: 30000,
			qty: 1,
			currentStatus: 'AVAILABLE' as const
		};

		const opened = attemptProductAdd(params, true);
		expect(opened.outcome).toBe('confirm');
		if (opened.outcome !== 'confirm') return;

		// Tab lain menambah baris baru di keranjang juanda.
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
		store.set('z-cart-rev', 'tab2-edit');
		store.set('z-cart-at', String(Date.now()));

		const live = {
			canOrder: true,
			outlet: 'kutilang' as const,
			posProductId: opened.snapshot.posProductId,
			name: opened.snapshot.name,
			basePrice: 22000,
			jumboPrice: 30000,
			unitPrice: 22000,
			availability: 'AVAILABLE' as const,
			product: { ...avocadoPos, addOns: [] }
		};

		const stale = confirmProductSwitchAndAdd(opened.snapshot, live, params);
		expect(stale.outcome).toBe('cart-changed');
		expect(cart.outletId).toBe('juanda');
		if (stale.outcome !== 'cart-changed') return;

		// Setelah user meninjau ulang revisi terbaru, konfirmasi berhasil.
		const confirmed = confirmProductSwitchAndAdd(
			{ ...opened.snapshot, cartRevision: stale.cartRevision },
			live,
			params
		);
		expect(confirmed.outcome).toBe('added');
		expect(cart.outletId).toBe('kutilang');
		expect(cart.lines.some((line) => line.menuItemId === 'jus-alpukat')).toBe(true);
	});
});
