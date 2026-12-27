import { safeEqual, type ServerEnv } from './secrets';
import { AWAITING_TTL_MS } from './orders-db';
import { qrisSimEnabled } from '$lib/core/checkout-gate';

type Gateway = { origin: string; merchant: string; serverKey: string };
type Payment = {
	id: string;
	state: string;
	total: number;
	created_at: number;
	payment_start: number;
	gateway_transaction_id: string | null;
	gateway_qr_url: string | null;
};

const testHosts = ['zatiarasjuice-staging.zulilmiihsn.workers.dev', 'localhost', '127.0.0.1'];

export function gatewayConfig(env: ServerEnv | undefined, url: URL): Gateway | null {
	const mode = env?.MIDTRANS_ENVIRONMENT;
	const merchant = env?.MIDTRANS_MERCHANT_ID?.trim();
	const serverKey = env?.MIDTRANS_SERVER_KEY?.trim();
	if (!merchant || !serverKey || (mode !== 'sandbox' && mode !== 'production')) return null;
	if (mode === 'sandbox' && !testHosts.includes(url.hostname)) return null;
	if (
		mode === 'production' &&
		(testHosts.includes(url.hostname) ||
			url.protocol !== 'https:' ||
			env?.PAYMENT_PUBLIC_ORIGIN !== url.origin ||
			env.POS_MENU_URL !== 'https://zatiaraspos.pages.dev')
	)
		return null;
	if (env?.STAGING_QRIS_SIM === '1') return null;
	if ((mode === 'sandbox') !== serverKey.startsWith('SB-')) return null;
	return {
		origin: mode === 'sandbox' ? 'https://api.sandbox.midtrans.com' : 'https://api.midtrans.com',
		merchant,
		serverKey
	};
}

export function simulationEnabled(env: ServerEnv | undefined, hostname: string): boolean {
	return (
		testHosts.includes(hostname) &&
		qrisSimEnabled(env?.STAGING_QRIS_SIM) &&
		!env?.MIDTRANS_ENVIRONMENT &&
		!env?.MIDTRANS_SERVER_KEY
	);
}

function getPayment(db: D1Database, id: string) {
	return db
		.prepare(
			`SELECT id, state, total, created_at, COALESCE(payment_started_at, created_at) AS payment_start, gateway_transaction_id, gateway_qr_url
		 FROM orders WHERE id = ? AND payment_mode = 'GATEWAY'`
		)
		.bind(id)
		.first<Payment>();
}

// Kode ambil pendek bisa dipakai ulang setelah masa simpan. Sertakan waktu pembuatan asli.
function reference(payment: Payment): string {
	return payment.id + '-' + payment.created_at;
}

async function midtrans(config: Gateway, path: string, charge?: object) {
	const response = await fetch(config.origin + '/v2/' + path, {
		method: charge ? 'POST' : 'GET',
		headers: {
			authorization: 'Basic ' + btoa(config.serverKey + ':'),
			accept: 'application/json',
			'content-type': 'application/json'
		},
		body: charge ? JSON.stringify(charge) : undefined,
		redirect: 'manual',
		signal: AbortSignal.timeout(8000)
	});
	const result = (await response.json()) as Record<string, unknown>;
	if (
		!response.ok &&
		!(charge && result?.status_code === '406') &&
		!(!charge && response.status === 404 && result?.status_code === '404')
	)
		throw new Error('Gateway unavailable');
	return result;
}

function matches(payment: Payment, config: Gateway, data: Record<string, unknown>): boolean {
	return (
		data.order_id === reference(payment) &&
		data.merchant_id === config.merchant &&
		data.payment_type === 'qris' &&
		data.currency === 'IDR' &&
		(data.gross_amount === String(payment.total) || data.gross_amount === payment.total + '.00') &&
		typeof data.transaction_id === 'string' &&
		/^[a-zA-Z0-9-]{1,128}$/.test(data.transaction_id) &&
		(!payment.gateway_transaction_id || payment.gateway_transaction_id === data.transaction_id)
	);
}

export async function startQris(db: D1Database, config: Gateway, id: string) {
	const order = await getPayment(db, id);
	if (!order) throw new Error('Missing payment');
	if (order.state === 'EXPIRED') return 'expired';
	if (order.state !== 'PENDING_PAYMENT') return;
	const ref = reference(order);
	if (Date.now() >= order.payment_start + AWAITING_TTL_MS) {
		const status = await midtrans(config, ref + '/status');
		if (status.status_code === '404' && !order.gateway_transaction_id) {
			await recordPayment(db, order, null, 'EXPIRED');
		} else {
			if (!matches(order, config, status)) throw new Error('Unmatched expired QRIS');
			const updated = await applyStatus(db, order, status);
			if (updated === 'applied' && status.transaction_status === 'settlement') return 'paid';
		}
		const current = await getPayment(db, id);
		if (current?.state === 'EXPIRED') return 'expired';
		if (current?.state === 'PENDING_PAYMENT') throw new Error('Payment not yet confirmed');
		return;
	}
	if (order.gateway_qr_url) return;
	const created = new Date(order.payment_start + 7 * 3600000)
		.toISOString()
		.slice(0, 19)
		.replace('T', ' ');
	let result = await midtrans(config, 'charge', {
		payment_type: 'qris',
		transaction_details: { order_id: ref, gross_amount: order.total },
		custom_expiry: {
			order_time: created + ' +0700',
			expiry_duration: AWAITING_TTL_MS / 60000,
			unit: 'minute'
		}
	});
	// Request sebelumnya bisa saja sudah berhasil di sisi remote sebelum respons-nya hilang.
	if (result.status_code === '406') result = await midtrans(config, ref + '/status');
	if (!matches(order, config, result)) throw new Error('Unmatched QRIS charge');
	if (
		result.transaction_status === 'settlement' &&
		result.status_code === '200' &&
		result.fraud_status === 'accept'
	) {
		const updated = await recordPayment(db, order, String(result.transaction_id), 'PAID');
		if (updated === 'applied') return 'paid';
		return;
	}
	if (result.transaction_status !== 'pending') throw new Error('QRIS charge unavailable');
	const transaction = String(result.transaction_id);
	const qr = config.origin + '/v2/qris/' + transaction + '/qr-code';
	await db
		.prepare(
			`UPDATE orders SET gateway_transaction_id = ?, gateway_qr_url = ?
		 WHERE id = ? AND created_at = ? AND state = 'PENDING_PAYMENT'
		 AND (gateway_transaction_id IS NULL OR gateway_transaction_id = ?)`
		)
		.bind(transaction, qr, id, order.created_at, transaction)
		.run();
}

async function recordPayment(
	db: D1Database,
	order: Payment,
	transaction: string | null,
	state: 'PAID' | 'EXPIRED' | 'REFUNDED' | 'REFUND_PENDING'
) {
	const now = Date.now();
	const condition = `id = ? AND created_at = ? AND payment_mode = 'GATEWAY'
		AND state = ? AND total = ?
		AND (gateway_transaction_id IS NULL OR gateway_transaction_id = ?)`;
	const params = [order.id, order.created_at, order.state, order.total, transaction];
	const [, update] = await db.batch([
		db
			.prepare(
				`INSERT INTO order_events (order_id, from_state, to_state, at)
			SELECT id, state, ?, ? FROM orders WHERE ${condition}`
			)
			.bind(state, now, ...params),
		db
			.prepare(
				`UPDATE orders SET state = ?, updated_at = ?, gateway_transaction_id = ?, gateway_qr_url = NULL
			WHERE ${condition}`
			)
			.bind(state, now, transaction, ...params)
	]);
	if (update.meta.changes) return 'applied';
	const current = await getPayment(db, order.id);
	if (current?.state !== state || current.gateway_transaction_id !== transaction)
		throw new Error('Concurrent payment transition');
	return 'duplicate';
}

export async function verifyQrisNotification(
	db: D1Database,
	config: Gateway,
	event: Record<string, unknown>
) {
	const {
		order_id: ref,
		status_code: code,
		gross_amount: amount,
		signature_key: signature
	} = event;
	if (
		typeof ref !== 'string' ||
		!/^ZT-[A-Z2-9]{6}-\d{13}$/.test(ref) ||
		typeof code !== 'string' ||
		!/^\d{3}$/.test(code) ||
		typeof amount !== 'string' ||
		!/^\d{1,15}(?:\.00)?$/.test(amount) ||
		typeof signature !== 'string' ||
		!/^[a-f\d]{128}$/i.test(signature)
	)
		return 'rejected';
	const digest = await crypto.subtle.digest(
		'SHA-512',
		new TextEncoder().encode(ref + code + amount + config.serverKey)
	);
	const expected = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(
		''
	);
	if (!safeEqual(signature.toLowerCase(), expected)) return 'rejected';
	const order = await getPayment(db, ref.slice(0, 9));
	if (!order || !matches(order, config, event)) return 'rejected';
	const status = await midtrans(config, ref + '/status');
	if (!matches(order, config, status) || status.transaction_id !== event.transaction_id)
		return 'rejected';
	const result = await applyStatus(db, order, status);
	if (result === 'pending' && event.transaction_status === 'settlement')
		throw new Error('Settlement not confirmed yet');
	return result;
}

async function applyStatus(db: D1Database, order: Payment, status: Record<string, unknown>) {
	const transaction = String(status.transaction_id);
	if (status.transaction_status === 'refund' || status.transaction_status === 'partial_refund') {
		const target = status.transaction_status === 'refund' ? 'REFUNDED' : 'REFUND_PENDING';
		if (order.state === target || order.state === 'REFUNDED') return 'duplicate';
		console.warn('[qris] Pengembalian dana perlu dicocokkan dengan POS', {
			id: order.id,
			from: order.state
		});
		return recordPayment(db, order, transaction, target);
	}
	if (order.state !== 'PENDING_PAYMENT') return 'duplicate';
	if (
		status.transaction_status === 'settlement' &&
		status.status_code === '200' &&
		status.fraud_status === 'accept'
	)
		return recordPayment(db, order, transaction, 'PAID');
	if (['expire', 'cancel', 'deny'].includes(String(status.transaction_status)))
		return recordPayment(db, order, transaction, 'EXPIRED');
	return 'pending';
}
