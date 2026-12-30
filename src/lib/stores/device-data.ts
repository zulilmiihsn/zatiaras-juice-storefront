/** Hapus semua data situs ini di browser. Semua kuncinya berawalan `z-`. */
export function eraseDeviceData(): boolean {
	try {
		for (const storage of [localStorage, sessionStorage]) {
			for (const key of Object.keys(storage)) if (key.startsWith('z-')) storage.removeItem(key);
		}
	} catch {
		return false;
	}
	// Browser hanya mengirim event storage ke tab lain. Keranjang di tab ini perlu ikut membaca ulang.
	window.dispatchEvent(new StorageEvent('storage', { key: null }));
	return true;
}
