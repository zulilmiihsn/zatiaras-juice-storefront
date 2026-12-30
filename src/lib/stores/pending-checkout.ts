import type { OrderRequestItem } from '$lib/core/order-pricing';

const PENDING = 'z-pending-checkout';

export interface PendingCheckout {
	key: string;
	outletId: string;
	name: string;
	whatsapp?: string;
	note: string;
	pickupChoiceId: string;
	pickupAt?: number;
	lines: string;
}

// Cadangan di memori tab ini bila sessionStorage penuh atau diblokir, agar retry tetap memakai kunci yang sama.
let memoryPending: PendingCheckout | null = null;
let storagePersisted = true;

function isValidPendingCheckout(value: unknown): value is PendingCheckout {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const saved = value as Partial<PendingCheckout>;
	if (typeof saved.key !== 'string' || !/^[a-f0-9-]{36}$/.test(saved.key)) return false;
	if (
		![saved.outletId, saved.name, saved.note, saved.pickupChoiceId, saved.lines].every(
			(field) => typeof field === 'string'
		)
	)
		return false;
	if (saved.pickupAt !== undefined && !Number.isSafeInteger(saved.pickupAt)) return false;
	if (saved.whatsapp !== undefined && typeof saved.whatsapp !== 'string') return false;
	return true;
}

function samePendingDetails(
	pending: PendingCheckout | null,
	details: Omit<PendingCheckout, 'key' | 'lines'>,
	lines: string
): boolean {
	return Boolean(
		pending &&
		pending.outletId === details.outletId &&
		pending.name === details.name &&
		pending.whatsapp === details.whatsapp &&
		pending.pickupChoiceId === details.pickupChoiceId &&
		pending.pickupAt === details.pickupAt &&
		pending.note === details.note &&
		pending.lines === lines
	);
}

export function readPendingCheckout(): PendingCheckout | null {
	try {
		const raw = sessionStorage.getItem(PENDING);
		if (raw === null) {
			if (!storagePersisted && memoryPending) return memoryPending;
			memoryPending = null;
			return null;
		}
		const saved: unknown = JSON.parse(raw);
		if (!isValidPendingCheckout(saved)) {
			return !storagePersisted ? memoryPending : null;
		}
		memoryPending = saved;
		storagePersisted = true;
		return saved;
	} catch {
		return !storagePersisted ? memoryPending : null;
	}
}

// Simpan satu kiriman di tab ini sampai respons server tersimpan secara lokal.
export function beginCheckout(input: {
	outletId: string;
	name: string;
	whatsapp?: string;
	note: string;
	pickupChoiceId: string;
	pickupAt?: number;
	items: OrderRequestItem[];
}): string {
	const pending = readPendingCheckout();
	const { items, ...details } = input;
	const lines = JSON.stringify(items);
	if (samePendingDetails(pending, details, lines) && pending) return pending.key;
	const key = crypto.randomUUID();
	const next: PendingCheckout = { key, ...details, lines };
	const serialized = JSON.stringify(next);
	memoryPending = next;
	try {
		sessionStorage.setItem(PENDING, serialized);
		storagePersisted = true;
	} catch {
		try {
			sessionStorage.removeItem(PENDING);
			sessionStorage.setItem(PENDING, serialized);
			storagePersisted = true;
		} catch {
			storagePersisted = false;
		}
	}
	return key;
}

export function finishCheckout(key: string): void {
	const pending = readPendingCheckout();
	if (pending?.key !== key) return;
	if (memoryPending?.key === key) memoryPending = null;
	storagePersisted = true;
	try {
		sessionStorage.removeItem(PENDING);
	} catch {
		/* penyimpanan diblokir: cadangan memori sudah dibersihkan */
	}
}
