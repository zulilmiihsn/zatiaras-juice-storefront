import { afterEach, expect, it, vi } from 'vitest';
import { beginCheckout, finishCheckout, readPendingCheckout } from './pending-checkout';

afterEach(() => vi.unstubAllGlobals());

const sampleForm = {
	outletId: 'juanda',
	name: 'Uji checkout',
	pickupChoiceId: 'now',
	note: '',
	items: [{ posProductId: 'juice', qty: 1, expectedUnitPrice: 10000 }]
};

it('mempertahankan identitas setelah reload dan menggantinya ketika pesanan berubah atau selesai', async () => {
	const storage = new Map<string, string>();
	vi.stubGlobal('sessionStorage', {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
		removeItem: (key: string) => storage.delete(key)
	});
	const key = beginCheckout(sampleForm);
	vi.resetModules();
	const reloaded = await import('./pending-checkout');
	expect(reloaded.beginCheckout(sampleForm)).toBe(key);
	const withContact = { ...sampleForm, whatsapp: '6281234567890' };
	const contactKey = reloaded.beginCheckout(withContact);
	expect(contactKey).not.toBe(key);
	expect(reloaded.beginCheckout(withContact)).toBe(contactKey);
	expect(readPendingCheckout()?.whatsapp).toBe(withContact.whatsapp);
	const updated = reloaded.beginCheckout({ ...sampleForm, note: 'Tanpa sedotan' });
	expect(updated).not.toBe(key);
	finishCheckout(key);
	expect(readPendingCheckout()?.key).toBe(updated);
	finishCheckout(updated);
	expect(readPendingCheckout()).toBeNull();
	expect(beginCheckout(sampleForm)).not.toBe(key);
});

it('tetap menjaga kunci idempotensi di memori saat sessionStorage QuotaExceededError atau diblokir', async () => {
	vi.resetModules();
	vi.stubGlobal('sessionStorage', {
		getItem: () => null,
		setItem: () => {
			throw new DOMException('quota', 'QuotaExceededError');
		},
		removeItem: () => {}
	});
	const mod = await import('./pending-checkout');
	const firstKey = mod.beginCheckout(sampleForm);
	expect(firstKey).toMatch(/^[a-f0-9-]{36}$/);
	expect(mod.beginCheckout(sampleForm)).toBe(firstKey);
	expect(mod.readPendingCheckout()?.key).toBe(firstKey);
	const changedKey = mod.beginCheckout({ ...sampleForm, note: 'Es sedikit' });
	expect(changedKey).not.toBe(firstKey);
	expect(mod.beginCheckout({ ...sampleForm, note: 'Es sedikit' })).toBe(changedKey);
	mod.finishCheckout(changedKey);
	expect(mod.readPendingCheckout()).toBeNull();

	// Penyimpanan diblokir total (SecurityError pada semua operasi).
	vi.stubGlobal('sessionStorage', {
		getItem: () => {
			throw new DOMException('blocked', 'SecurityError');
		},
		setItem: () => {
			throw new DOMException('blocked', 'SecurityError');
		},
		removeItem: () => {
			throw new DOMException('blocked', 'SecurityError');
		}
	});
	const blockedKey = mod.beginCheckout(sampleForm);
	expect(mod.beginCheckout(sampleForm)).toBe(blockedKey);
	expect(() => mod.finishCheckout(blockedKey)).not.toThrow();
	expect(mod.readPendingCheckout()).toBeNull();
});
