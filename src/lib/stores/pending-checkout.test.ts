import { afterEach, expect, it, vi } from 'vitest';
import { beginCheckout, finishCheckout, readPendingCheckout } from './pending-checkout';

afterEach(() => vi.unstubAllGlobals());

it('mempertahankan identitas setelah reload dan menggantinya ketika pesanan berubah atau selesai', async () => {
	const storage = new Map<string, string>();
	vi.stubGlobal('sessionStorage', {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
		removeItem: (key: string) => storage.delete(key)
	});
	const form = {
		outletId: 'juanda',
		name: 'Uji checkout',
		pickupChoiceId: 'now',
		note: '',
		items: [{ posProductId: 'juice', qty: 1, expectedUnitPrice: 10000 }]
	};
	const key = beginCheckout(form);
	vi.resetModules();
	const reloaded = await import('./pending-checkout');
	expect(reloaded.beginCheckout(form)).toBe(key);
	const withContact = { ...form, whatsapp: '6281234567890' };
	const contactKey = reloaded.beginCheckout(withContact);
	expect(contactKey).not.toBe(key);
	expect(reloaded.beginCheckout(withContact)).toBe(contactKey);
	expect(readPendingCheckout()?.whatsapp).toBe(withContact.whatsapp);
	const updated = reloaded.beginCheckout({ ...form, note: 'Tanpa sedotan' });
	expect(updated).not.toBe(key);
	finishCheckout(key);
	expect(readPendingCheckout()?.key).toBe(updated);
	finishCheckout(updated);
	expect(readPendingCheckout()).toBeNull();
	expect(beginCheckout(form)).not.toBe(key);
});
