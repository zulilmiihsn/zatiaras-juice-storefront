import { ALLOWED_ORDER_TRANSITIONS, type OrderState } from './contracts';

export function canTransition(from: OrderState, to: OrderState): boolean {
	return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

// Status akhir: tidak berubah lagi, jadi tidak perlu dipantau.
export const FINAL_ORDER_STATES: OrderState[] = [
	'COMPLETED',
	'REJECTED',
	'CANCELLED',
	'EXPIRED',
	'REFUNDED'
];
