// Check the hero-to-product seam across animated and static states.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5173';
const output = 'scratch/hero-feather-review';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
	executablePath:
		process.env.CHROME_PATH ??
		'C:/Users/ASUS/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe'
});
try {
	for (const [name, width, height, reducedMotion, javaScriptEnabled] of [
		['desktop', 1440, 900, 'no-preference', true],
		['mobile', 390, 844, 'no-preference', true],
		['narrow', 320, 740, 'no-preference', true],
		['reduced', 390, 844, 'reduce', true],
		['short', 844, 390, 'no-preference', true],
		['no-js', 390, 844, 'reduce', false]
	]) {
		const page = await browser.newPage({
			viewport: { width, height },
			reducedMotion,
			javaScriptEnabled
		});
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(base, { waitUntil: 'domcontentloaded' });
		await page.evaluate(async () => {
			document.documentElement.style.scrollBehavior = 'auto';
			await document.fonts.ready;
		});
		if (javaScriptEnabled && reducedMotion === 'no-preference' && height >= 700) {
			await page.waitForSelector('.hero-scrub--track');
		}
		await page.locator('.hero-feather').evaluate((el) => {
			const boundary = scrollY + el.getBoundingClientRect().bottom;
			scrollTo(0, boundary - innerHeight * 0.62);
		});
		await page.waitForTimeout(2200);
		const seam = await page.locator('.hero-feather').evaluate((el) => {
			const r = el.getBoundingClientRect();
			const hero = document.querySelector('.hero-scrub').getBoundingClientRect();
			return {
				top: r.top,
				bottom: r.bottom,
				height: r.height,
				heroBottom: hero.bottom,
				background: getComputedStyle(el).backgroundImage,
				canvas: getComputedStyle(el.parentElement).backgroundColor,
				pointer: getComputedStyle(el).pointerEvents
			};
		});
		assert.ok(Math.abs(seam.bottom - seam.heroBottom) < 1, `${name}: feather meets hero boundary`);
		assert.ok(seam.height >= 239, `${name}: sufficiently long blend`);
		assert.match(seam.background, /rgb\(255, 253, 249\) 100%/);
		assert.equal(seam.canvas, 'rgb(255, 253, 249)');
		assert.equal(seam.pointer, 'none');
		assert.deepEqual(errors, []);
		await page.screenshot({ path: `${output}/${name}.png` });
		console.log({ name, seam });
		await page.close();
	}
} finally {
	await browser.close();
}
