import { WITA_OFFSET_MIN } from '$lib/core/whatsapp-order';

// Sisakan satu hari untuk penyelesaian sebelum data pesanan dihapus.
export const ORDER_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
export const MAX_PICKUP_DELAY_MS = ORDER_RETENTION_MS - 24 * 60 * 60 * 1000;

function witaLocal(ms: number): string {
	const local = new Date(ms + WITA_OFFSET_MIN * 60_000);
	return Number.isFinite(local.getTime()) ? local.toISOString().slice(0, 16) : '';
}

export function witaDate(ms: number): string {
	return witaLocal(ms).slice(0, 10);
}

export function witaTime(ms: number): string {
	return witaLocal(ms).slice(11);
}

export function outletWindow(hours: string, now: number): { opens: number; latest: number } | null {
	const range =
		/^(?:(Mon-Sun|Mon-Sat) )?(\d{2}:\d{2})-(\d{2}:\d{2})(?: WITA|; Sunday closed)?$/.exec(hours);
	if (!range) return null;
	const [, days, opensAt, closesAt] = range;
	const local = new Date(now + WITA_OFFSET_MIN * 60_000);
	if (days === 'Mon-Sat' && local.getUTCDay() === 0) return null;
	const date = witaDate(now);
	const opens = pickupTimestamp(date, opensAt);
	const latest = pickupTimestamp(date, closesAt);
	return opens < latest ? { opens, latest } : null;
}

export function sameDayPickupWindow(
	hours: string,
	now: number
): { earliest: number; latest: number } | null {
	const window = outletWindow(hours, now);
	if (!window) return null;
	const { opens, latest } = window;
	const earliest = Math.max(opens, Math.ceil((now + 30 * 60_000) / 60_000) * 60_000);
	return earliest <= latest ? { earliest, latest } : null;
}

export function pickupTimestamp(date: string, time: string): number {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return NaN;
	const input = date + 'T' + time;
	const ms = Date.parse(input + ':00+08:00');
	return witaLocal(ms) === input ? ms : NaN;
}

export function formatPickup(ms: number): string {
	const date = new Intl.DateTimeFormat('id-ID', {
		timeZone: 'Asia/Makassar',
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	}).format(ms);
	return date + ', ' + witaTime(ms) + ' WITA';
}
