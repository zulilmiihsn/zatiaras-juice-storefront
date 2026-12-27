import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? '');
assert.equal(base.protocol, 'https:');
const expectedMode = process.argv[3];
assert.ok(
	['production', 'static', 'sandbox', 'simulation'].includes(expectedMode),
	'Specify the expected payment mode'
);
const token = process.env.POS_API_TOKEN?.trim();
assert.ok(token && token.length >= 24, 'POS_API_TOKEN is required');
if (expectedMode === 'production' || expectedMode === 'static') {
	assert.equal(base.origin, process.env.PAYMENT_PUBLIC_ORIGIN);
} else {
	assert.equal(base.origin, 'https://zatiarasjuice-staging.zulilmiihsn.workers.dev');
}
const read = async (path, authenticated = false) => {
	const response = await fetch(new URL(path, base.origin), {
		headers: authenticated ? { authorization: 'Bearer ' + token } : {},
		redirect: 'error',
		signal: AbortSignal.timeout(15000)
	});
	if (response.status !== 200) {
		if (path === '/api/pos/health') console.error('Health:', (await response.json()).overdue);
		throw new Error(path + ' HTTP ' + response.status);
	}
	return response.json();
};
const health = await read('/api/pos/health', true);
assert.equal(health.ok, true);
assert.equal(health.payments, expectedMode);
for (const outlet of ['juanda', 'merah-delima', 'kutilang']) {
	const menu = await read('/api/menu?refresh=1&outlet=' + outlet);
	assert.equal(menu.live, true, outlet + ': menu offline');
	assert.ok(Array.isArray(menu.catalog), outlet + ': invalid POS catalog');
	const path = '/api/pos/orders?outlet=' + outlet;
	assert.equal(
		(
			await fetch(new URL(path, base.origin), {
				redirect: 'error',
				signal: AbortSignal.timeout(15000)
			})
		).status,
		401
	);
	const queue = await read(path, true);
	assert.equal(queue.outletId, outlet);
	assert.ok(Array.isArray(queue.orders) && Array.isArray(queue.reconcile));
	assert.ok([...queue.orders, ...queue.reconcile].every((row) => row.outletId === outlet));
	console.log(outlet, {
		catalog: menu.catalog.length,
		waiting: queue.orders.length,
		reconcile: queue.reconcile.length
	});
}
