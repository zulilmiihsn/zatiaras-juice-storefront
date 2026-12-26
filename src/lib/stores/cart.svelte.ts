// Store cart Svelte 5 runes + persist lokal. SSR-safe.
// ADR 2026-09-25: satu cart = satu outlet; ingat outlet terakhir; switch via revalidasi.
import { browser } from '$app/environment';
import {
	addLine as addPure,
	cartExpired,
	revalidateForOutlet,
	setQty as setPure,
	upsizeLine as upsizePure,
	subtotal as subPure,
	type Line,
	type LiveOutletResolver,
	type RevalidationResult
} from './cart-logic';
import type { OutletId } from '$lib/core/contracts';
import { isValidOutletId } from '$lib/core/outlets';
import { rememberOutlet } from '$lib/location/suggest';
import { liveMenu } from './live-menu.svelte';

export type { Line };

const CART_KEY = 'z-cart';
const OUTLET_KEY = 'z-cart-outlet';
const SAVED_AT_KEY = 'z-cart-at';

function loadLines(): Line[] {
	if (!browser) return [];
	try {
		if (cartExpired(localStorage.getItem(SAVED_AT_KEY), Date.now())) return [];
		const saved: Line[] = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
		return Array.isArray(saved)
			? saved.map((line) =>
					line.outletId === 'mt-haryono'
						? { ...line, outletId: 'kutilang', posProductId: undefined }
						: line
				)
			: [];
	} catch {
		return [];
	}
}

function loadOutlet(): string {
	if (!browser) return 'juanda';
	try {
		const v = localStorage.getItem(OUTLET_KEY) ?? localStorage.getItem('z-last-outlet') ?? 'juanda';
		if (v === 'mt-haryono') return 'kutilang';
		return isValidOutletId(v) ? v : 'juanda';
	} catch {
		return 'juanda';
	}
}

let lines = $state<Line[]>(loadLines());
let outletId = $state<string>(loadOutlet());
let lastAddition = $state.raw<{ slug: string }>();

// False bila penyimpanan browser diblokir atau penuh: keranjang tetap hidup di memori tab ini.
let stored = true;

function save(): void {
	if (!browser) return;
	try {
		localStorage.setItem(CART_KEY, JSON.stringify(lines));
		localStorage.setItem(OUTLET_KEY, outletId);
		// Terakhir: tab lain membaca ulang begitu kunci ini berubah.
		localStorage.setItem(SAVED_AT_KEY, String(Date.now()));
		stored = true;
	} catch {
		stored = false;
	}
}

// Samakan dengan tab lain. Keranjang yang kedaluwarsa dimuat sebagai kosong.
function sync(): void {
	if (!stored) return;
	lines = loadLines();
	outletId = loadOutlet();
}

// Tab yang dibekukan browser bisa melewatkan event storage, jadi periksa juga saat dibuka lagi.
if (browser) {
	window.addEventListener('storage', (event) => {
		if (event.key === SAVED_AT_KEY || event.key === null) sync();
	});
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) sync();
	});
}

export const cart = {
	get lines(): Line[] {
		return lines;
	},
	get count(): number {
		return lines.reduce((s, l) => s + l.qty, 0);
	},
	get lastAddition() {
		return lastAddition;
	},
	get outletId(): string {
		return outletId;
	},
	get subtotal(): number {
		return subPure(lines);
	},
	get empty(): boolean {
		return lines.length === 0;
	},
	setOutlet(id: string): void {
		if (id !== outletId) {
			lines = [];
			outletId = id;
			rememberOutlet(id, 'manual');
			save();
		}
	},
	// Pindah outlet dengan revalidasi: kembalikan hasil agar UI bisa tampilkan warning.
	switchOutletWithRevalidation(id: OutletId, live?: LiveOutletResolver): RevalidationResult {
		const result = revalidateForOutlet(lines, id, live);
		lines = result.lines;
		outletId = id;
		rememberOutlet(id, 'manual');
		save();
		return result;
	},
	add(next: Line): void {
		const r = addPure(lines, liveMenu.withoutDrinkOptions(next));
		if (r !== lines) {
			lines = r;
			outletId = next.outletId;
			rememberOutlet(next.outletId, 'manual');
			save();
			lastAddition = { slug: next.menuItemId };
		}
	},
	// key = lineKey(baris); untuk baris tanpa opsi sama dengan menuItemId.
	qty(key: string, qty: number): void {
		lines = setPure(lines, key, qty);
		save();
	},
	upsize(key: string): void {
		lines = upsizePure(lines, key);
		save();
	},
	clear(): void {
		lines = [];
		save();
	}
};
