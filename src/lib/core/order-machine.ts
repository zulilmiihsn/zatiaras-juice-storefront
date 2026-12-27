import { ALLOWED_ORDER_TRANSITIONS, type OrderState } from './contracts';

export function canTransition(from: OrderState, to: OrderState): boolean {
	return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: OrderState, to: OrderState): void {
	if (!canTransition(from, to)) throw new Error(`illegal:${from}->${to}`);
}

// Status akhir: tidak berubah lagi, jadi tidak perlu dipantau.
export const FINAL_ORDER_STATES: OrderState[] = [
	'COMPLETED',
	'REJECTED',
	'CANCELLED',
	'EXPIRED',
	'REFUNDED'
];
