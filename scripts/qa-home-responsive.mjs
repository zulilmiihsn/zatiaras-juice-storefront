import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome' });
try {
	for (const [width, height] of [
		[320, 568],
		[390, 500],
		[768, 850],
		[1024, 600],
		[1440, 900],
		[1920, 694]
	]) {
		const page = await browser.newPage({ viewport: { width, height } });
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		assert.equal((await page.goto(url, { waitUntil: 'domcontentloaded' })).status(), 200);
		await page.locator('.zh.ready').waitFor();
		assert.ok(
			await page.locator('.light-base').evaluate((layer) => {
				const bounds = layer.getBoundingClientRect();
				const hero = layer.closest('.hero').getBoundingClientRect();
				return (
					getComputedStyle(layer).backgroundImage.startsWith('radial-gradient(') &&
					bounds.left <= hero.left &&
					bounds.right >= hero.right &&
					bounds.top <= hero.top &&
					bounds.bottom >= hero.bottom
				);
			}),
			'Hero light must paint and cover the viewport while translating'
		);
		if (width === 390 || width === 1440) {
			await page.screenshot({ path: `scratch/shots/home-polish-hero-${width}.png` });
		}
		if (width === 1440) {
			await page.waitForFunction(() => window.ZJ?.cup3d?.ready && window.ZJ?.splash);
			const studioRequests = await page.evaluate(() =>
				performance
					.getEntriesByType('resource')
					.filter((entry) => /\/studio\.hdr(?:\.gz)?$/.test(entry.name))
			);
			assert.equal(studioRequests.length, 1, 'Cup and splash must share a single HDR load');
			await page.getByRole('button', { name: 'Jus Mangga', exact: true }).first().click();
			await page.waitForFunction(() => document.querySelector('#atas').dataset.s === '1');
			await page.mouse.move(720, 450);
			await page.mouse.wheel(0, 340);
			await page.waitForFunction(() => scrollY > 100);
		}
		await page.locator('button[data-f=mangga]').click();
		await page.waitForFunction(
			() => document.querySelector('#f-cta').getAttribute('href') === '/menu/jus-mangga'
		);
		assert.ok(
			await page
				.locator('#pesan')
				.evaluate(
					(section) =>
						section.querySelector('.phone').getBoundingClientRect().bottom <=
						section.getBoundingClientRect().bottom
				)
		);
		const question = page.locator('.qa button').first();
		await question.click();
		assert.equal(await question.getAttribute('aria-expanded'), 'true');
		await page.evaluate(() =>
			scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
		);
		const { scrollWidth, footerGap } = await page.evaluate(() => {
			const splash = document.querySelector('#splash3d');
			if (splash && getComputedStyle(splash).position !== 'fixed') {
				throw new Error('Hero splash must not take up document space');
			}
			return {
				scrollWidth: document.documentElement.scrollWidth,
				footerGap: innerHeight - document.querySelector('footer').getBoundingClientRect().bottom
			};
		});
		assert.equal(scrollWidth, width);
		assert.ok(Math.abs(footerGap) <= 1, `Unexpected space past footer: ${footerGap}px`);
		assert.deepEqual(errors, []);
		if (width === 390 || width === 1440) {
			await page.screenshot({ path: `scratch/shots/home-polish-footer-${width}.png` });
		}
		console.log(`${width}×${height}: OK`);
		await page.close();
	}

	const reduced = await browser.newPage({
		viewport: { width: 1280, height: 720 },
		reducedMotion: 'reduce'
	});
	await reduced.goto(url, { waitUntil: 'domcontentloaded' });
	await reduced.locator('.zh.gl3d').waitFor();
	assert.ok(Number(await reduced.locator('#cup3d').evaluate((el) => el.style.opacity)) > 0);
	assert.equal(await reduced.locator('#splash3d').count(), 0);
	await reduced.close();
	console.log('Reduced motion: visible cup, no splash');
} finally {
	await browser.close();
}
