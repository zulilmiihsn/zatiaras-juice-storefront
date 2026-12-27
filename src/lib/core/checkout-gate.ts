// Kapan checkout web boleh dibuka. Pembayaran lewat QRIS statis outlet yang dicek kasir (tanpa gateway).
// Tetap tertutup selama harga atau ketersediaan belum terverifikasi (AGENTS.md: jangan tampilkan data
// seed sebagai kebenaran operasional) dan selama outlet belum punya gambar QRIS.
import type { Outlet } from './contracts';
import { staticQrisImage } from './static-qris';

export interface GateInput {
	/** Outlet menerima pesanan web: terhubung ke kasir POS dan tidak sedang dijeda. */
	outletOpen: boolean;
	menuVerified: boolean;
	availabilityVerified: boolean;
	hasQris: boolean;
}

export type GateReason =
	'outlet_closed' | 'menu_unverified' | 'availability_unverified' | 'no_qris';

export function checkoutGate(g: GateInput): { open: boolean; reason?: GateReason } {
	if (!g.outletOpen) return { open: false, reason: 'outlet_closed' };
	if (!g.menuVerified) return { open: false, reason: 'menu_unverified' };
	if (!g.availabilityVerified) return { open: false, reason: 'availability_unverified' };
	if (!g.hasQris) return { open: false, reason: 'no_qris' };
	return { open: true };
}

// Simulasi QRIS khusus staging: hanya aktif bila env server STAGING_QRIS_SIM persis "1".
// Produksi tidak pernah mengisinya, jadi gerbang tetap menutup checkout (no_qris).
export function qrisSimEnabled(flag: unknown): boolean {
	return flag === '1';
}

export function hasQrisOrSim(outlet: Outlet | undefined, simEnabled: boolean): boolean {
	return Boolean(staticQrisImage(outlet)) || simEnabled;
}
