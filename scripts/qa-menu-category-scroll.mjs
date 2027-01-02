import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5199';
const catalog = [
	['jus-alpukat', 'Jus Alpukat', 'Jus Buah & Sayur'],
	['3-diva', '3 Diva', 'Mix Jus'],
	['hero-signature', 'Alpukat Kocok', 'Kocok'],
	['baby-avocado', 'Baby Avocado', 'Baby'],
	['honey-lemon', 'Honey Lemon', 'Non Jus'],
	[null, 'Soda Apel', 'Soda']
].map(([websiteSlug, name, category]) => ({
	id: websiteSlug ?? 'soda-apel',
	websiteSlug,
	name,
	category,
	price: 22000,
	jumboPrice: null,
	available: true
}));

const browser = await chromium.launch({ channel: 'chrome' });
try {
	const page = await browser.newPage({
		viewport: { width: 320, height: 760 },
		reducedMotion: 'reduce',
		serviceWorkers: 'block'
	});
	const loaded = Promise.withResolvers();
	await page.route('**/api/menu?*', async (route) => {
		await loaded.promise;
		await route.fulfill({ json: { live: true, items: [], catalog } });
	});

	await page.goto(`${base}/menu?outlet=juanda&kategori=pos-soda`, { waitUntil: 'domcontentloaded' });
	const menuRow = page.getByRole('navigation', { name: 'Kategori menu' });
	await menuRow.getByRole('link', { name: 'Semua' }).waitFor();
	const menuTab = menuRow.getByRole('link', { name: 'Soda', exact: true });
	assert.equal(await menuTab.count(), 0);
	loaded.resolve();
	await menuTab.waitFor();
	await page.waitForFunction(() => {
		const row = document.querySelector('nav[aria-label="Kategori menu"]');
		const tab = row?.querySelector('[aria-current="page"][aria-label="Soda"]');
		return row && tab && row.scrollLeft > 0 && tab.offsetLeft + tab.offsetWidth <= row.scrollLeft + row.clientWidth + 1;
	});

	await page.goto(`${base}/group?outlet=juanda`, { waitUntil: 'domcontentloaded' });
	const groupRow = page.getByRole('group', { name: 'Filter kategori' });
	const groupTab = groupRow.getByRole('button', { name: 'Non Jus', exact: true });
	await groupTab.waitFor();
	await groupTab.evaluate((button) => button.click());
	await page.waitForFunction(() => {
		const row = document.querySelector('[aria-label="Filter kategori"]');
		const tab = row?.querySelector('[aria-pressed="true"][aria-label="Non Jus"]');
		return row && tab && row.scrollLeft > 0 && tab.offsetParent === row;
	});

	await page.getByRole('searchbox', { name: 'Cari menu' }).fill('tidak-ada-menu-ini');
	await page.getByRole('button', { name: 'Lihat semua menu' }).click();
	await page.waitForFunction(() => {
		const row = document.querySelector('[aria-label="Filter kategori"]');
		return row?.scrollLeft === 0 && row.querySelector('[aria-pressed="true"][aria-label="Semua"]');
	});
	console.log('Menu category deep link and group category reset passed at 320px.');
} finally {
	await browser.close();
}
