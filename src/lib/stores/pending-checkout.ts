import type { OrderRequestItem } from '$lib/core/order-pricing';

const PENDING = 'z-pending-checkout';

interface PendingCheckout {
	key: string;
	outletId: string;
	name: string;
	note: string;
	pickupChoiceId: string;
	pickupAt?: number;
	lines: string;
}

export function readPendingCheckout(): PendingCheckout | null {
	try {
		const saved = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null') as PendingCheckout | null;
		if (!saved || typeof saved !== 'object' || !/^[a-f0-9-]{36}$/.test(saved.key)) return null;
		if (
			![saved.outletId, saved.name, saved.note, saved.pickupChoiceId, saved.lines].every(
				(value) => typeof value === 'string'
			)
		)
			return null;
		if (saved.pickupAt !== undefined && !Number.isSafeInteger(saved.pickupAt)) return null;
		return saved;
	} catch {
		return null;
	}
}

// Keep one submission in this tab until the server response has been saved locally.
export function beginCheckout(input: {
	outletId: string;
	name: string;
	note: string;
	pickupChoiceId: string;
	pickupAt?: number;
	items: OrderRequestItem[];
}): string {
	const pending = readPendingCheckout();
	const { items, ...details } = input;
	const lines = JSON.stringify(items);
	if (
		pending?.outletId === details.outletId &&
		pending.name === details.name &&
		pending.pickupChoiceId === details.pickupChoiceId &&
		pending.pickupAt === details.pickupAt &&
		pending.note === details.note &&
		pending.lines === lines
	)
		return pending.key;
	const key = crypto.randomUUID();
	sessionStorage.setItem(PENDING, JSON.stringify({ key, ...details, lines }));
	return key;
}

export function finishCheckout(key: string): void {
	if (readPendingCheckout()?.key === key) sessionStorage.removeItem(PENDING);
}
