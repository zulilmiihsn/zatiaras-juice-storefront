import { isValidAddOn } from '$lib/core/options';
// Order draft lokal. FR-ORDER-001 DRAFT->PENDING_PAYMENT.
import { browser } from '$app/environment';
import { makeOrderCode } from '$lib/core/order-code';
import { canTransition } from '$lib/core/order-machine';
import {
	ORDER_STATES,
	PAYMENT_MODES,
	type Order,
	type OrderItem,
	type OrderState,
	type OutletId,
	type PaymentMode
} from '$lib/core/contracts';
import { isValidOutletId } from '$lib/core/outlets';
import type { Line } from '$lib/stores/cart-logic';

export const MAX_STORED_ORDERS = 50;

const ORDER_STATE_SET = new Set<string>(ORDER_STATES);
const PAYMENT_MODE_SET = new Set<string>(PAYMENT_MODES);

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

function isOptionalString(value: unknown): boolean {
	return value === undefined || value === null || typeof value === 'string';
}

function isOptionalFiniteNumber(value: unknown): boolean {
	return (
		value === undefined || value === null || (typeof value === 'number' && Number.isFinite(value))
	);
}

function isValidOrderItem(value: unknown): value is OrderItem {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const item = value as Partial<OrderItem>;
	return (
		typeof item.menuItemId === 'string' &&
		item.menuItemId.length > 0 &&
		typeof item.qty === 'number' &&
		Number.isInteger(item.qty) &&
		item.qty > 0 &&
		typeof item.unitPrice === 'number' &&
		Number.isFinite(item.unitPrice) &&
		item.unitPrice >= 0 &&
		isOptionalString(item.name) &&
		isOptionalString(item.posProductId) &&
		isOptionalString(item.variantId) &&
		isOptionalString(item.note) &&
		(item.addOns === undefined || (Array.isArray(item.addOns) && item.addOns.every(isValidAddOn)))
	);
}

function isValidOrder(value: unknown): value is Order {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const order = value as Partial<Order>;
	if (typeof order.id !== 'string' || order.id.length === 0) return false;
	if (typeof order.outletId !== 'string' || !isValidOutletId(order.outletId)) return false;
	if (typeof order.pickupSlotId !== 'string') return false;
	if (typeof order.state !== 'string' || !ORDER_STATE_SET.has(order.state)) return false;
	if (typeof order.total !== 'number' || !Number.isFinite(order.total) || order.total < 0)
		return false;
	if (
		!order.contact ||
		typeof order.contact !== 'object' ||
		Array.isArray(order.contact) ||
		typeof order.contact.name !== 'string' ||
		typeof order.contact.whatsapp !== 'string'
	)
		return false;
	if (!Array.isArray(order.items) || !order.items.every(isValidOrderItem)) return false;
	if (order.paymentMode !== undefined && !PAYMENT_MODE_SET.has(order.paymentMode)) return false;
	return (
		isOptionalString(order.pickupNote) &&
		isOptionalString(order.note) &&
		isOptionalFiniteNumber(order.uniqueCode) &&
		isOptionalFiniteNumber(order.payTotal) &&
		isOptionalFiniteNumber(order.expiresAt) &&
		isOptionalFiniteNumber(order.queueNumber)
	);
}

function deduplicateAndBound(entries: Order[]): Order[] {
	const seen = new Set<string>();
	const unique: Order[] = [];
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (seen.has(entry.id)) continue;
		seen.add(entry.id);
		unique.push(entry);
		if (unique.length >= MAX_STORED_ORDERS) break;
	}
	return unique.reverse();
}

function persistOrders(orders: Order[]): boolean {
	if (!browser) return false;
	let candidate = deduplicateAndBound(orders);
	while (candidate.length > 0) {
		try {
			localStorage.setItem(KEY, JSON.stringify(candidate));
			return true;
		} catch {
			if (candidate.length === 1) return false;
			candidate = candidate.slice(Math.ceil(candidate.length / 2));
		}
	}
	try {
		localStorage.setItem(KEY, '[]');
		return true;
	} catch {
		return false;
	}
}

export function saveOrder(o: Order): void {
	if (!browser || !isValidOrder(o)) return;
	const all = listOrders().filter((existing) => existing.id !== o.id);
	all.push(o);
	persistOrders(all);
}

export function listOrders(): Order[] {
	if (!browser) return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return deduplicateAndBound(parsed.filter(isValidOrder));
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
	persistOrders(all);
	return all[i];
}
