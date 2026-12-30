import { afterEach, describe, expect, it, vi } from 'vitest';
import { eraseDeviceData } from './device-data';

const storage = (entries: Record<string, string>) =>
	Object.defineProperty({ ...entries }, 'removeItem', {
		value(this: Record<string, string>, key: string) {
			delete this[key];
		}
	});

describe('hapus data di perangkat bersama', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('menghapus semua data situs, mengabari tab ini, dan tidak menyentuh data lain', () => {
		const local = storage({ 'z-cart': '[]', 'z-orders': '[]', 'z-group': '[]', theme: 'x' });
		const session = storage({ 'z-pending-checkout': '{}', other: 'y' });
		const dispatchEvent = vi.fn();
		vi.stubGlobal('localStorage', local);
		vi.stubGlobal('sessionStorage', session);
		vi.stubGlobal('window', { dispatchEvent });
		vi.stubGlobal(
			'StorageEvent',
			class {
				constructor(
					readonly type: string,
					readonly init: { key: null }
				) {}
			}
		);
		expect(eraseDeviceData()).toBe(true);
		expect(Object.keys(local)).toEqual(['theme']);
		expect(Object.keys(session)).toEqual(['other']);
		expect(dispatchEvent.mock.calls[0][0]).toMatchObject({ type: 'storage', init: { key: null } });
	});

	it('melaporkan gagal saat browser memblokir penyimpanan', () => {
		vi.stubGlobal('localStorage', undefined);
		expect(eraseDeviceData()).toBe(false);
	});
});
