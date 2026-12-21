import { browser } from '$app/environment';
import { DEFAULT_OPTIONS, SIZES, SWEETNESS, ICE, type ItemOptions } from '$lib/core/options';

const PREF_KEY = 'z-item-pref';

export function loadDrinkOptions(): ItemOptions {
	if (!browser) return { ...DEFAULT_OPTIONS };
	try {
		const raw = JSON.parse(localStorage.getItem(PREF_KEY) ?? 'null');
		if (!raw) return { ...DEFAULT_OPTIONS };
		return {
			size: SIZES.includes(raw.size) ? raw.size : 'REG',
			sweet: SWEETNESS.includes(raw.sweet) ? raw.sweet : 'NORMAL',
			ice: ICE.includes(raw.ice) ? raw.ice : 'NORMAL'
		};
	} catch {
		return { ...DEFAULT_OPTIONS };
	}
}

export function rememberDrinkOptions(options: ItemOptions): void {
	if (!browser) return;
	try {
		localStorage.setItem(PREF_KEY, JSON.stringify(options));
	} catch {
		/* abaikan: penyimpanan tidak wajib */
	}
}
