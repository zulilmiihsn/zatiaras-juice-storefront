import { AVAILABILITY } from '$lib/core/contracts';
import { isValidAddOn } from '$lib/core/options';
// Store cart Svelte 5 runes + persist lokal. SSR-safe.
// ADR 2026-09-25: satu cart = satu outlet; ingat outlet terakhir; switch via revalidasi.
import { browser } from '$app/environment';
import {
	cartExpired,
	revalidateForOutlet,
	setQty as setPure,
	subtotal as subPure,
	tryAddLine,
	upsizeLine as upsizePure,
	type AddLineStatus,
	type Line,
	type LiveOutletResolver,
	type RevalidationResult
} from './cart-logic';
import type { OutletId } from '$lib/core/contracts';
import { getOutletsByCity, isValidOutletId } from '$lib/core/outlets';
import { rememberOutlet } from '$lib/location/suggest';
import { liveMenu } from './live-menu.svelte';

export type { AddLineStatus, Line };

export interface CartSnapshot {
	outletId: string;
	lines: Line[];
	revision: string;
}

const CART_KEY = 'z-cart';
const OUTLET_KEY = 'z-cart-outlet';
const SAVED_AT_KEY = 'z-cart-at';
const REV_KEY = 'z-cart-rev';
const ORDERED_KEY = 'z-cart-ordered';

function isValidLine(value: unknown): value is Line {
	if (!value || typeof value !== 'object') return false;
	const line = value as Partial<Line>;
	return (
		typeof line.menuItemId === 'string' &&
		line.menuItemId.length > 0 &&
		typeof line.name === 'string' &&
		typeof line.price === 'number' &&
		Number.isFinite(line.price) &&
		typeof line.qty === 'number' &&
		Number.isInteger(line.qty) &&
		line.qty > 0 &&
		typeof line.outletId === 'string' &&
		isValidOutletId(line.outletId) &&
		(line.note === undefined || typeof line.note === 'string') &&
		(line.addOns === undefined ||
			(Array.isArray(line.addOns) && line.addOns.every(isValidAddOn))) &&
		line.availability !== undefined &&
		AVAILABILITY.includes(line.availability)
	);
}

function cloneLines(items: readonly Line[]): Line[] {
	return items.map((line) => ({
		...line,
		...(line.addOns ? { addOns: line.addOns.map((extra) => ({ ...extra })) } : {})
	}));
}

function computeRevision(nextOutletId: string, nextLines: readonly Line[], token: string): string {
	return `${token}|${JSON.stringify([nextOutletId, nextLines])}`;
}

function readStoredToken(): string {
	if (!browser) return '';
	try {
		return localStorage.getItem(REV_KEY) ?? localStorage.getItem(SAVED_AT_KEY) ?? '';
	} catch {
		return '';
	}
}

function loadLines(): Line[] {
	if (!browser) return [];
	try {
		if (cartExpired(localStorage.getItem(SAVED_AT_KEY), Date.now())) return [];
		if (localStorage.getItem(ORDERED_KEY) === readStoredToken()) return [];
		const saved: unknown = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
		return Array.isArray(saved) ? saved.filter(isValidLine) : [];
	} catch {
		return [];
	}
}

// Dipakai selama pengunjung belum pernah memilih outlet.
let defaultOutlet = 'juanda';

function savedOutlet(): string | undefined {
	if (!browser) return;
	try {
		const v = localStorage.getItem(OUTLET_KEY) ?? localStorage.getItem('z-last-outlet');
		if (v === 'mt-haryono') return 'kutilang';
		return v && isValidOutletId(v) ? v : undefined;
	} catch {
		return;
	}
}

function resolveOutlet(nextLines: readonly Line[], saved: string | undefined): string {
	const lineOutlet = nextLines[0]?.outletId;
	if (lineOutlet && isValidOutletId(lineOutlet)) return lineOutlet;
	return saved ?? defaultOutlet;
}

const initialLines = loadLines();
const initialSaved = savedOutlet();
const initialOutlet = resolveOutlet(initialLines, initialSaved);
let lines = $state<Line[]>(initialLines);
let outletId = $state<string>(initialOutlet);
let outletChosen = $state(initialSaved !== undefined || initialLines.length > 0);
let revision = $state<string>(computeRevision(initialOutlet, initialLines, readStoredToken()));
let lastAddition = $state.raw<{ slug: string }>();

// False bila penyimpanan browser diblokir atau penuh: keranjang tetap hidup di memori tab ini.
let stored = true;

function save(): void {
	const token = crypto.randomUUID();
	revision = computeRevision(outletId, lines, token);
	if (!browser) return;
	outletChosen = true;
	try {
		localStorage.setItem(CART_KEY, JSON.stringify(lines));
		localStorage.setItem(OUTLET_KEY, outletId);
		localStorage.setItem(REV_KEY, token);
		// Terakhir: tab lain membaca ulang begitu kunci ini berubah.
		localStorage.setItem(SAVED_AT_KEY, String(Date.now()));
		stored = true;
	} catch {
		stored = false;
	}
}

// Samakan dengan tab lain. Keranjang yang kedaluwarsa dimuat sebagai kosong.
function sync(): void {
	if (!browser || !stored) return;
	const nextLines = loadLines();
	const saved = savedOutlet();
	const nextOutlet = resolveOutlet(nextLines, saved);
	const nextChosen = saved !== undefined || nextLines.length > 0;
	const nextRevision = computeRevision(nextOutlet, nextLines, readStoredToken());
	if (nextRevision !== revision || nextOutlet !== outletId || nextChosen !== outletChosen) {
		lines = nextLines;
		outletId = nextOutlet;
		outletChosen = nextChosen;
		revision = nextRevision;
	}
}

// Tab yang dibekukan browser bisa melewatkan event storage, jadi periksa juga saat dibuka lagi.
if (browser) {
	window.addEventListener('storage', (event) => {
		if (
			event.key === SAVED_AT_KEY ||
			event.key === REV_KEY ||
			event.key === ORDERED_KEY ||
			event.key === null
		)
			sync();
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
	/** False selama outlet masih tebakan, bukan pilihan pengunjung. */
	get outletChosen(): boolean {
		return outletChosen;
	},
	get revision(): string {
		return revision;
	},
	get subtotal(): number {
		return subPure(lines);
	},
	get empty(): boolean {
		return lines.length === 0;
	},
	sync(): void {
		sync();
	},
	snapshot(): CartSnapshot {
		sync();
		return { outletId, lines: cloneLines(lines), revision };
	},
	/** Outlet awal dari perkiraan kota. Outlet yang tersimpan selalu menang; saran tidak disimpan. */
	suggestCity(cityId: string | null): void {
		sync();
		const suggested = cityId ? getOutletsByCity(cityId)[0] : undefined;
		if (!browser || !suggested) return;
		defaultOutlet = suggested.id;
		if (!outletChosen && lines.length === 0) outletId = defaultOutlet;
	},
	/**
	 * Tetapkan outlet aktif tanpa pernah mengosongkan keranjang berisi dari outlet lain.
	 * Untuk pindah outlet saat keranjang terisi, gunakan `switchOutletWithRevalidation`.
	 */
	setOutlet(id: string): boolean {
		sync();
		if (!isValidOutletId(id)) return false;
		if (lines.length > 0 && outletId !== id) return false;
		outletId = id;
		rememberOutlet(id, 'manual');
		save();
		return true;
	},
	// Pindah outlet dengan revalidasi: kembalikan hasil agar UI bisa tampilkan warning.
	switchOutletWithRevalidation(id: OutletId, live?: LiveOutletResolver): RevalidationResult {
		sync();
		const result = revalidateForOutlet(lines, id, live);
		lines = result.lines;
		outletId = id;
		rememberOutlet(id, 'manual');
		save();
		return result;
	},
	/** Periksa sinkronisasi lintas tab, konflik outlet, stok, dan batas sebelum menulis. */
	tryAdd(next: Line): AddLineStatus {
		sync();
		if (lines.length > 0 && outletId !== next.outletId) return 'outlet-conflict';
		const res = tryAddLine(lines, liveMenu.withoutDrinkOptions(next));
		if (res.status !== 'added') return res.status;
		lines = res.lines;
		outletId = next.outletId;
		rememberOutlet(next.outletId, 'manual');
		save();
		lastAddition = { slug: next.menuItemId };
		return 'added';
	},
	/** False bila ditolak: beda outlet, habis, atau melewati batas pesanan. */
	add(next: Line): boolean {
		return this.tryAdd(next) === 'added';
	},
	// key = lineKey(baris); untuk baris tanpa opsi sama dengan menuItemId.
	qty(key: string, qty: number): void {
		sync();
		const next = setPure(lines, key, qty);
		if (next === lines) return;
		lines = next;
		save();
	},
	upsize(key: string): void {
		sync();
		const next = upsizePure(lines, key);
		if (next === lines) return;
		lines = next;
		save();
	},
	/** Kosongkan keranjang. Bila `expectedRevision` diberikan, batal jika keranjang sudah berubah. */
	clear(expectedRevision?: string): boolean {
		sync();
		if (expectedRevision !== undefined && revision !== expectedRevision) return false;
		lines = [];
		if (expectedRevision === undefined) save();
		else {
			// Tab lain mungkin sudah menulis versi baru yang belum terlihat di proses browser ini.
			// Tandai versi yang dibeli tanpa menimpa data milik tab lain.
			const token = expectedRevision.slice(0, expectedRevision.indexOf('|'));
			revision = computeRevision(outletId, lines, token);
			if (browser && stored) {
				try {
					localStorage.setItem(ORDERED_KEY, token);
				} catch {
					stored = false;
				}
			}
		}
		return true;
	}
};
