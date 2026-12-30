// Ukur halaman hasil build dengan jaringan 4G lambat dan CPU 4x lebih pelan.
// Jalankan setelah `bun run build`: node scripts/measure-pages.mjs [ulangan]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const runs = Number(process.argv[2] ?? 3);
const origin = 'http://127.0.0.1:4189';
// Peta dan grafis beranda dimuat terpisah. Halaman pesan tidak boleh ikut mengunduhnya.
const pages = [
	{ path: '/', maxJsKb: 330 },
	{ path: '/menu', maxJsKb: 120 },
	{ path: '/checkout', maxJsKb: 120 }
];
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const server = spawn(
	process.execPath,
	['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4189', '--strictPort'],
	{ stdio: 'ignore' }
);
let browser;
try {
	for (let i = 0; ; i++) {
		if (await fetch(origin + '/privacy').then((r) => r.ok, () => false)) break;
		assert.ok(i < 60, 'Server preview tidak siap. Jalankan build lebih dulu.');
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	browser = await chromium.launch({ channel: 'chrome' });
	for (const { path, maxJsKb } of pages) {
		const samples = [];
		for (let run = 0; run < runs; run++) {
			const context = await browser.newContext({
				viewport: { width: 390, height: 844 },
				deviceScaleFactor: 2,
				isMobile: true,
				hasTouch: true,
				serviceWorkers: 'block'
			});
			const page = await context.newPage();
			const errors = [];
			page.on('pageerror', (error) => errors.push(error.message));
			const cdp = await context.newCDPSession(page);
			await cdp.send('Network.enable');
			await cdp.send('Network.emulateNetworkConditions', {
				offline: false,
				latency: 150,
				downloadThroughput: 200_000,
				uploadThroughput: 90_000
			});
			await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
			await page.addInitScript(() => {
				window.perf = { lcp: 0, cls: 0, blocked: 0 };
				const watch = (type, use) =>
					new PerformanceObserver((list) => list.getEntries().forEach(use)).observe({
						type,
						buffered: true
					});
				watch('largest-contentful-paint', (e) => (window.perf.lcp = e.startTime));
				watch('layout-shift', (e) => e.hadRecentInput || (window.perf.cls += e.value));
				watch('longtask', (e) => (window.perf.blocked += Math.max(0, e.duration - 50)));
			});
			const response = await page.goto(origin + path, { waitUntil: 'load' });
			assert.ok(response?.ok(), `${path}: HTTP ${response?.status()}`);
			await page.waitForTimeout(2500);
			samples.push(
				await page.evaluate(() => ({
					...window.perf,
					js: performance
						.getEntriesByType('resource')
						.filter((e) => /\.m?js(\?|$)/.test(e.name))
						.reduce((sum, e) => sum + e.encodedBodySize, 0)
				}))
			);
			assert.deepEqual(errors, [], `${path}: JavaScript gagal saat memuat halaman`);
			await context.close();
		}
		const pick = (key) => median(samples.map((sample) => sample[key]));
		const jsKb = Math.round(pick('js') / 1000);
		console.log(
			`${path.padEnd(10)} LCP ${Math.round(pick('lcp'))} ms, CLS ${pick('cls').toFixed(3)}, blokir ${Math.round(pick('blocked'))} ms, JS ${jsKb} kB (${runs}x)`
		);
		assert.ok(jsKb <= maxJsKb, `${path}: JS ${jsKb} kB melewati batas ${maxJsKb} kB`);
	}
} finally {
	await browser?.close();
	server.kill();
}
