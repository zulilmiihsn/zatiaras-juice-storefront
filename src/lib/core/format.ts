// Format teks dan angka untuk pelanggan: rupiah, jam WITA, nomor WhatsApp. Murni, tanpa DOM.

export interface PickupChoice {
	id: string;
	label: string;
	minutes: number;
}

// Pilihan waktu ambil yang diajukan pelanggan. Jam siap tetap dikonfirmasi kasir.
export const PICKUP_CHOICES: PickupChoice[] = [
	{ id: 'now', label: 'Secepatnya', minutes: 0 },
	{ id: '15', label: '15 menit lagi', minutes: 15 },
	{ id: '30', label: '30 menit lagi', minutes: 30 },
	{ id: '60', label: '1 jam lagi', minutes: 60 }
];

export const WITA_OFFSET_MIN = 8 * 60;

// Jam dinding WITA (UTC+8) untuk waktu `now` ditambah `addMin`, format 'HH.MM'.
export function witaClock(now: Date, addMin = 0): string {
	const t = new Date(now.getTime() + (WITA_OFFSET_MIN + addMin) * 60_000);
	const hh = String(t.getUTCHours()).padStart(2, '0');
	const mm = String(t.getUTCMinutes()).padStart(2, '0');
	return `${hh}.${mm}`;
}

export function pickupText(choice: PickupChoice, now: Date): string {
	return choice.minutes === 0
		? choice.label
		: `${choice.label} (sekitar ${witaClock(now, choice.minutes)} WITA)`;
}

// POS menyimpan waktu ambil dan kedua catatan di field 160 karakter pada baris pertama.
export function orderNoteLimit(pickup: string, firstItemNote?: string): number {
	const separator = ' · ';
	const reserved = [firstItemNote?.trim(), pickup].filter(Boolean).join(separator);
	return Math.max(0, Math.min(120, 160 - reserved.length - separator.length));
}

export function rupiah(n: number): string {
	return (
		'Rp' +
		Math.round(n)
			.toString()
			.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
	);
}

// '0812-3456' -> '62812...'; '+62812...' -> '62812...'. Hanya digit.
export function normalizeWaNumber(raw: string): string {
	let d = raw.replace(/\D/g, '');
	if (d.startsWith('0')) d = '62' + d.slice(1);
	return d;
}

export function groupWhatsapp(raw: unknown): string {
	if (
		typeof raw !== 'string' ||
		raw.length > 32 ||
		!/^(\+?62|0)?8\d{7,12}$/.test(raw.replace(/[\s()-]/g, ''))
	)
		return '';
	const number = normalizeWaNumber(raw);
	return number.startsWith('8') ? '62' + number : number;
}

export function waOrderLink(number: string, message: string): string {
	return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
