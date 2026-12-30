import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { Line } from './cart-logic';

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

function line(overrides: Partial<Line> = {}): Line {
	return {
		menuItemId: 'jus-alpukat',
		posProductId: 'avocado',
		name: 'Jus Alpukat',
		price: 22000,
		basePrice: 22000,
		qty: 1,
		outletId: 'juanda',
		availability: 'AVAILABLE',
		...overrides
	};
}

function writeOtherTabCart(
	store: Map<string, string>,
	outletId: string,
	lines: Line[],
	rev: string
) {
	store.set('z-cart', JSON.stringify(lines));
	store.set('z-cart-outlet', outletId);
	store.set('z-cart-rev', rev);
	store.set('z-cart-at', String(Date.now()));
}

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

describe('cart.svelte multi-tab & revision protection', () => {
	it('setOutlet tidak pernah diam-diam mengosongkan keranjang dari outlet lain', () => {
		expect(cart.tryAdd(line({ outletId: 'juanda' }))).toBe('added');

		expect(cart.setOutlet('kutilang')).toBe(false);
		expect(cart.outletId).toBe('juanda');
		expect(cart.lines).toHaveLength(1);

		// Tab lain memindahkan keranjang ke kutilang.
		writeOtherTabCart(
			store,
			'kutilang',
			[line({ menuItemId: 'jus-mangga', outletId: 'kutilang' })],
			'tab2-1'
		);
		expect(cart.setOutlet('juanda')).toBe(false);
		expect(cart.outletId).toBe('kutilang');
		expect(cart.lines[0].menuItemId).toBe('jus-mangga');
	});

	it('tryAdd mendeteksi konflik outlet dari tab lain sebelum menulis dan menolak SOLD_OUT', () => {
		expect(cart.tryAdd(line({ availability: 'SOLD_OUT' }))).toBe('sold-out');
		expect(cart.empty).toBe(true);

		writeOtherTabCart(
			store,
			'merah-delima',
			[line({ menuItemId: 'jus-naga', outletId: 'merah-delima' })],
			'tab2-2'
		);
		expect(cart.tryAdd(line({ outletId: 'juanda' }))).toBe('outlet-conflict');
		expect(cart.outletId).toBe('merah-delima');
		expect(cart.lines).toHaveLength(1);
		expect(cart.lines[0].menuItemId).toBe('jus-naga');
	});

	it('clear(expectedRevision) hanya mengosongkan bila keranjang belum berubah selama POST lambat', () => {
		expect(cart.tryAdd(line({ outletId: 'juanda', note: 'Catatan awal' }))).toBe('added');
		const snap = cart.snapshot();

		// Tab lain menambah produk baru saat POST masih berjalan.
		writeOtherTabCart(
			store,
			'juanda',
			[
				line({ outletId: 'juanda', note: 'Catatan awal' }),
				line({
					menuItemId: 'jus-mangga',
					posProductId: 'mango',
					name: 'Jus Mangga',
					outletId: 'juanda'
				})
			],
			'tab2-slow-post'
		);

		expect(cart.clear(snap.revision)).toBe(false);
		expect(cart.lines).toHaveLength(2);
		expect(snap.lines).toHaveLength(1);

		// Jika revisi masih sesuai, clear berhasil.
		const latest = cart.snapshot();
		expect(cart.clear(latest.revision)).toBe(true);
		expect(cart.empty).toBe(true);
	});

	it('checkout tidak menghapus tulisan tab lain yang datang saat versi ditandai', () => {
		cart.tryAdd(line());
		const before = cart.snapshot();
		const storageWrite = localStorage.setItem;
		vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
			if (key === 'z-cart-ordered' && !store.has(key))
				writeOtherTabCart(store, 'juanda', [line({ qty: 3 })], 'newer');
			storageWrite(key, value);
		});
		cart.clear(before.revision);
		expect(cart.snapshot().lines[0]?.qty).toBe(3);
		expect(cart.clear(cart.revision)).toBe(true);
		expect(cart.snapshot().lines).toEqual([]);
		cart.tryAdd(line({ qty: 2 }));
		expect(cart.snapshot().lines[0].qty).toBe(2);
	});

	it('melewatkan tambahan rusak dan mempertahankan outlet baris valid walau metadata tertinggal', () => {
		store.set('z-cart', JSON.stringify([line({ addOns: [null as never] }), line()]));
		store.set('z-cart-outlet', 'kutilang');
		store.set('z-cart-at', String(Date.now()));
		const snap = cart.snapshot();
		expect(snap.outletId).toBe('juanda');
		expect(snap.lines).toHaveLength(1);
	});
	it('suggestCity dari GPS terlambat tidak menimpa pilihan manual atau keranjang berisi', () => {
		expect(cart.setOutlet('merah-delima')).toBe(true);
		cart.suggestCity('balikpapan');
		expect(cart.outletId).toBe('merah-delima');
	});
});
