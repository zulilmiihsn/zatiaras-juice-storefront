import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const options = { reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } };
const finder = (page) => page.locator('#temukan-zatiaras');
const city = (page) => page.getByLabel('Pilih kota', { exact: true });
const map = (page) => page.locator('[data-map-state]');
const readCart = (page) =>
	page.evaluate(() =>
		['z-cart', 'z-cart-outlet', 'z-last-outlet'].map((key) => localStorage.getItem(key))
	);

async function open(page) {
	// Isolate map QA from the independently tested hero WebGL effects.
	await page.addInitScript(() =>
		Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
	);
	await page.goto(base, { waitUntil: 'domcontentloaded' });
	await map(page).waitFor();
}

try {
	const desktop = await browser.newPage(options);
	const errors = [];
	desktop.on('pageerror', (error) => errors.push(error.message));
	await desktop.addInitScript(() => localStorage.setItem('z-last-outlet', 'juanda'));
	await open(desktop);
	assert.equal(await city(desktop).inputValue(), 'samarinda');
	assert.equal(await map(desktop).getAttribute('data-map-state'), 'idle');
	await finder(desktop).scrollIntoViewIfNeeded();
	await desktop.locator('[data-map-state="ready"]').waitFor({ timeout: 35000 });
	const before = await readCart(desktop);
	const pin = desktop.locator('.z-outlet-marker[data-outlet="juanda"]');
	await pin.waitFor();
	const pink = 'rgb(255, 16, 129)';
	const heading = finder(desktop).getByRole('heading', { name: 'Mampir ke outlet' });
	assert.equal(
		await heading.locator('span').evaluate((node) => getComputedStyle(node).color),
		pink
	);
	assert.equal(await pin.evaluate((node) => getComputedStyle(node).backgroundColor), pink);
	assert.equal(await finder(desktop).getByText('Outlet kami', { exact: true }).count(), 0);
	const order = finder(desktop).getByRole('link', { name: 'Pesan Sekarang' }).first();
	assert.equal(await order.evaluate((node) => getComputedStyle(node).backgroundColor), pink);
	await finder(desktop).evaluate((node) =>
		scrollTo({ top: scrollY + node.getBoundingClientRect().top - 104, behavior: 'instant' })
	);
	await desktop.screenshot({ path: 'scratch/outlet-review/mampir-desktop.png' });
	const list = finder(desktop).locator('.directory');
	const mapCard = finder(desktop).locator('.map-card');
	assert.ok((await list.boundingBox()).x < (await mapCard.boundingBox()).x);
	await desktop.getByRole('radio', { name: 'Pilih outlet Juanda' }).focus();
	await desktop.keyboard.press('ArrowDown');
	assert.equal(
		await desktop.getByRole('radio', { name: 'Pilih outlet Wahid Hasyim 1 (M Yamin)' }).isChecked(),
		true
	);
	const wahid = finder(desktop).locator('[data-outlet="wahid-hasyim"]');
	assert.match((await wahid.getAttribute('class')) ?? '', /\bchosen\b/);
	assert.equal(await wahid.getByRole('link', { name: 'Pesan Sekarang' }).count(), 0);
	assert.equal(await mapCard.locator('figcaption').count(), 0);
	assert.equal(
		await finder(desktop)
			.getByText(/saran berdasarkan area jaringan/i)
			.count(),
		0
	);
	assert.equal(await finder(desktop).getByRole('link', { name: 'Semua outlet' }).count(), 0);
	assert.equal(
		await finder(desktop).getByRole('button', { name: 'Gunakan Lokasi Saya' }).count(),
		0
	);
	await city(desktop).selectOption('balikpapan');
	assert.equal(await finder(desktop).locator('article').count(), 1);
	assert.equal(
		await finder(desktop).getByRole('link', { name: 'Pesan Sekarang' }).getAttribute('href'),
		'/menu?outlet=kutilang'
	);
	assert.equal(await finder(desktop).getByRole('link', { name: 'Petunjuk arah' }).count(), 1);
	assert.deepEqual(await readCart(desktop), before);
	assert.deepEqual(errors, []);
	await desktop.close();

	const mobile = await browser.newPage({
		...options,
		viewport: { width: 390, height: 844 }
	});
	await open(mobile);
	await city(mobile).selectOption('berau');
	await map(mobile).scrollIntoViewIfNeeded();
	await mobile.locator('[data-map-state="ready"]').waitFor({ timeout: 35000 });
	const mobileList = await finder(mobile).locator('.directory').boundingBox();
	const mobileMap = await finder(mobile).locator('.map-card').boundingBox();
	assert.ok(mobileMap.y >= mobileList.y + mobileList.height);
	await finder(mobile).evaluate((node) =>
		scrollTo({ top: scrollY + node.getBoundingClientRect().top - 76, behavior: 'instant' })
	);
	await mobile.screenshot({ path: 'scratch/outlet-review/mampir-mobile.png' });
	await city(mobile).selectOption('samarinda');
	assert.equal(await finder(mobile).locator('article').count(), 2);
	await mobile.setViewportSize({ width: 320, height: 680 });
	assert.ok(
		await finder(mobile)
			.locator('article')
			.evaluateAll((cards) => cards.every((card) => card.scrollWidth <= card.clientWidth + 1))
	);
	await mobile.close();

	const fallback = await browser.newPage(options);
	await fallback.route('**/maps/zatiaras.json', (route) => route.abort());
	await open(fallback);
	await finder(fallback).scrollIntoViewIfNeeded();
	await fallback.getByRole('button', { name: 'Coba lagi' }).waitFor({ timeout: 35000 });
	await city(fallback).selectOption('berau');
	assert.equal(
		await finder(fallback).getByRole('link', { name: 'Lihat outlet' }).getAttribute('href'),
		'/berau/merah-delima'
	);
	await fallback.close();

	const noScript = await browser.newPage({ ...options, javaScriptEnabled: false });
	await noScript.goto(base, { waitUntil: 'domcontentloaded' });
	assert.equal(await finder(noScript).locator('noscript a').count(), 4);
	assert.equal(await map(noScript).count(), 0);
	console.log('Finder passed: desktop, mobile, map failure, and no-JS links.');
} finally {
	await browser.close();
}
