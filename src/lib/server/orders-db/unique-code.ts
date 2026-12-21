import { MAX_UNIQUE_CODE } from './types';

function pickFree(total: number, usedPayTotals: Set<number>): number | null {
	const free: number[] = [];
	for (let c = 1; c <= MAX_UNIQUE_CODE; c++) {
		if (!usedPayTotals.has(total + c)) free.push(c);
	}
	if (!free.length) return null;
	return free[crypto.getRandomValues(new Uint32Array(1))[0] % free.length];
}

export async function availableCode(
	db: D1Database,
	outletId: string,
	total: number
): Promise<number | null> {
	const { results } = await db
		.prepare(
			`SELECT total + unique_code AS pay_total FROM orders
			 WHERE outlet_id = ? AND state = 'AWAITING_CASHIER' AND unique_code > 0
			   AND total + unique_code BETWEEN ? AND ?`
		)
		.bind(outletId, total + 1, total + MAX_UNIQUE_CODE)
		.all<{ pay_total: number }>();
	return pickFree(total, new Set(results.map((row) => row.pay_total)));
}
