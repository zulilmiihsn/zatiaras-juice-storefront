// Order draft lokal. FR-ORDER-001 DRAFT->PENDING_PAYMENT.
import { browser } from '$app/environment';
import { makeOrderCode } from '$lib/core/order-code';
import { canTransition } from '$lib/core/order-machine';
import type { Order, OrderState, OutletId, PaymentMode } from '$lib/core/contracts';
import type { Line } from '$lib/stores/cart-logic';

export interface DraftInput {
	outletId: OutletId | string;
	name: string;
	whatsapp: string;
	slotId: string;
	lines: Line[];
	existingIds?: string[];
	paymentMode?: PaymentMode; // default GATEWAY (perilaku lama); CASHIER = QRIS statis + kode unik, dicek kasir
	pickupNote?: string;
	note?: string;
}

export function createDraft(input: DraftInput): Order {
	const total = input.lines.reduce((s, l) => s + l.price * l.qty, 0);
	const order: Order = {
		id: makeOrderCode(input.existingIds ?? []),
		outletId: input.outletId as Order['outletId'],
		contact: { name: input.name, whatsapp: input.whatsapp },
		items: input.lines.map((l) => ({
			menuItemId: l.menuItemId,
			...(l.addOns?.length ? { addOns: l.addOns } : {}),
			...(l.note ? { note: l.note } : {}),
			name: l.name,
			qty: l.qty,
			unitPrice: l.price,
			...(l.size ? { size: l.size } : {}),
			...(l.sweet ? { sweet: l.sweet } : {}),
			...(l.ice ? { ice: l.ice } : {})
		})),
		pickupSlotId: input.slotId,
		state: 'DRAFT',
		total
	};
	const mode = input.paymentMode ?? 'GATEWAY';
	const next: OrderState = mode === 'CASHIER' ? 'AWAITING_CASHIER' : 'PENDING_PAYMENT';
	if (!canTransition('DRAFT', next)) throw new Error('no-transition');
	return {
		...order,
		state: next,
		...(input.paymentMode ? { paymentMode: input.paymentMode } : {}),
		...(input.pickupNote ? { pickupNote: input.pickupNote } : {}),
		...(input.note?.trim() ? { note: input.note.trim() } : {})
	};
}

const KEY = 'z-orders';

export function saveOrder(o: Order): void {
	if (!browser) return;
	const all = listOrders();
	all.push(o);
	localStorage.setItem(KEY, JSON.stringify(all));
}

export function listOrders(): Order[] {
	if (!browser) return [];
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '[]');
	} catch {
		return [];
	}
}

export function getOrder(id: string): Order | undefined {
	return listOrders().find((o) => o.id === id);
}

// Server adalah otoritas status untuk pesanan jalur kasir. Sinkron tanpa assertTransition
// karena polling bisa melewati langkah antara (mis. CONFIRMED langsung READY).
export function syncOrderState(
	id: string,
	state: OrderState,
	queueNumber?: number | null,
	payment?: Pick<Order, 'uniqueCode' | 'payTotal' | 'expiresAt'>
): Order | undefined {
	if (!browser) return undefined;
	const all = listOrders();
	const i = all.findIndex((o) => o.id === id);
	if (i < 0) return undefined;
	const nextQueue =
		typeof queueNumber === 'number' && queueNumber >= 1 ? queueNumber : all[i].queueNumber;
	const { uniqueCode, payTotal, expiresAt } = payment ?? all[i];
	if (
		all[i].state === state &&
		all[i].queueNumber === nextQueue &&
		all[i].uniqueCode === uniqueCode &&
		all[i].payTotal === payTotal &&
		all[i].expiresAt === expiresAt
	)
		return all[i];
	all[i] = {
		...all[i],
		state,
		uniqueCode,
		payTotal,
		expiresAt,
		...(typeof nextQueue === 'number' ? { queueNumber: nextQueue } : {})
	};
	localStorage.setItem(KEY, JSON.stringify(all));
	return all[i];
}
