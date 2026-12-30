import { chromium, webkit } from 'playwright-core';
import { Server } from '../.svelte-kit/output/server/index.js';
import { manifest } from '../.svelte-kit/output/server/manifest-full.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const server = new Server(manifest);
await server.init({ env: {} });
const origin = 'http://127.0.0.1:5256';
const seed = {
	menuItemId: 'jus-alpukat',
	posProductId: 'pos-1',
	name: 'Jus Alpukat',
	price: 22000,
	qty: 2,
	outletId: 'juanda',
	availability: 'AVAILABLE',
	size: 'REG',
	sweet: 'NORMAL',
	ice: 'NORMAL'
};
const seedCart = async (p, line) =>
	p.evaluate((line) => {
		localStorage.setItem('z-cart', JSON.stringify([line]));
		localStorage.setItem('z-cart-outlet', line.outletId);
		localStorage.setItem('z-cart-at', String(Date.now()));
		localStorage.setItem('z-cart-rev', crypto.randomUUID());
	}, line);
const now = new Date('2026-12-28T02:00:00Z');
// Use the built application. Every browser request is intercepted, including checkout.
const useWebkit = process.argv.includes('--webkit');
const engine = useWebkit ? webkit : chromium;
const cfg = useWebkit
	? { executablePath: process.env.WEBKIT_EXECUTABLE_PATH }
	: { channel: 'chrome' };

const b = await engine.launch({ ...cfg, timeout: 30000 });
try {
	const c = await b.newContext({
		viewport: { width: 414, height: 896 },
		hasTouch: true,
		serviceWorkers: 'block'
	});
	c.setDefaultTimeout(18000);
	const page = await c.newPage();
	const other = await c.newPage();
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await c.route('**/*', async (r) => {
		const u = new URL(r.request().url());
		if (u.origin !== origin) return r.abort();
		if (u.pathname === '/blank-test')
			return r.fulfill({ contentType: 'text/html', body: '<p>Test</p>' });
		if (u.pathname === '/api/menu')
			return r.fulfill({
				json: {
					live: true,
					items: [{ slug: 'jus-alpukat', ...seed, available: true }],
					catalog: [
						{
							id: 'pos-1',
							websiteSlug: 'jus-alpukat',
							price: 22000,
							jumboPrice: null,
							name: 'Jus Alpukat',
							available: true,
							category: 'Jus'
						}
					]
				}
			});
		if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 503, json: {} });
		if (u.pathname.startsWith('/_app/') || /\.(woff2|svg|webp|png|jpg|css|js)$/.test(u.pathname)) {
			try {
				const file =
					(u.pathname.startsWith('/_app/') ? '.svelte-kit/output/client' : 'static') + u.pathname;
				const body = await readFile(file);
				return r.fulfill({
					body,
					contentType: u.pathname.endsWith('.js')
						? 'text/javascript'
						: u.pathname.endsWith('.css')
							? 'text/css'
							: 'application/octet-stream'
				});
			} catch {
				return r.fulfill({ status: 404 });
			}
		}
		const res = await server.respond(new Request(u, { headers: r.request().headers() }), {
			getClientAddress: () => '127.0.0.1'
		});
		return r.fulfill({
			status: res.status,
			contentType: res.headers.get('content-type') ?? 'text/html',
			body: await res.text()
		});
	});
	await c.routeWebSocket('**/*', () => {});
	await page.clock.setFixedTime(now);
	await other.clock.setFixedTime(now);
	await other.goto(origin + '/blank-test');
	await seedCart(other, seed);
	let reply;
	const posted = new Promise((resolve) => {
		reply = resolve;
	});
	let unlock;
	const wait = new Promise((resolve) => {
		unlock = resolve;
	});
	await page.route('**/api/orders', async (r) => {
		reply(r.request().postDataJSON());
		await wait;
		return r.fulfill({
			json: {
				id: 'ZT-ABCD23',
				state: 'AWAITING_CASHIER',
				outletId: 'juanda',
				paymentMode: 'CASHIER',
				items: [{ ...seed, unitPrice: 22000 }],
				pickupNote: '12.00 WITA',
				total: 44000,
				payTotal: 44001,
				uniqueCode: 1,
				createdAt: now.getTime(),
				expiresAt: now.getTime() + 300000
			}
		});
	});
	await page.goto(origin + '/checkout', { waitUntil: 'domcontentloaded' });
	await page.locator('#cust-name').waitFor();
	await page.evaluate(() => document.fonts.ready);
	await page.locator('#cust-name').fill('Dina');
	await page.locator('#pickup-time').fill('12:00');
	await page.getByRole('button', { name: /Pesan & bayar QRIS/ }).click();
	const payload = await Promise.race([
		posted,
		new Promise((_, reject) => {
			const h = setTimeout(() => reject(Error('Tidak ada submit')), 8000);
			h.unref();
		})
	]);
	assert.equal(payload.name, 'Dina');
	assert.equal(payload.items[0].qty, 2);
	await seedCart(other, { ...seed, qty: 3 });
	unlock();
	await page.waitForURL('**/order/ZT-ABCD23');
	const saved = await other.evaluate(() =>
		JSON.parse(localStorage.getItem('z-orders') || '[]').find((o) => o.id === 'ZT-ABCD23')
	);
	assert.equal(saved.items[0].qty, 2);
	assert.equal(saved.contact.name, 'Dina');
	assert.equal(await other.evaluate(() => JSON.parse(localStorage.getItem('z-cart'))[0].qty), 3);
	assert.deepEqual(errors, []);
	console.log(
		engine.name(),
		'two tabs preserved, order quantity 2, new cart quantity 3, no page errors'
	);
} finally {
	await b.close();
}
