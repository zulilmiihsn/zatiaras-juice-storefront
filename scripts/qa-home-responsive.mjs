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
		// Observe both the page and the renderer worker. Each has its own performance timeline.
		const studioRequests = [];
		page.on('request', (request) => {
			if (/\/studio\.hdr(?:\.gz)?$/.test(request.url())) studioRequests.push(request.url());
		});
		await page.addInitScript(() => {
			window.openingGaps = [];
			function sample() {
				const title = document.querySelector('#judul .ln');
				const photo = document.querySelector('#atas .still');
				const cup = document.querySelector('#cupfx');
				if (title && photo?.complete && photo.naturalWidth && cup) {
					if (!photo.clientWidth && Number(getComputedStyle(cup).opacity) === 0) {
						window.openingGaps.push('cup');
					}
					if (Number(getComputedStyle(title).opacity) === 0) window.openingGaps.push('title');
					if (document.querySelector('.zh.cup-placed')) {
						window.openingSampled = true;
						return;
					}
				}
				requestAnimationFrame(sample);
			}
			requestAnimationFrame(sample);
		});
		page.on('pageerror', (error) => errors.push(error.message));
		assert.equal((await page.goto(url, { waitUntil: 'domcontentloaded' })).status(), 200);
		await page.waitForFunction(() => window.openingSampled);
		assert.deepEqual(
			await page.evaluate(() => window.openingGaps),
			[],
			'Hero disappeared during hydration'
		);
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
			await page.mouse.move(720, 450);
			await page.waitForFunction(
				() => window.ZJ?.cup3d?.ready && window.ZJ?.splash && !window.ZJ.splash.busy,
				null,
				{ timeout: 60000 }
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
		// An expanding answer changes the document height until the transition finishes.
		await page.locator('.qa').evaluate(async (faq) => {
			await Promise.allSettled(
				faq.getAnimations({ subtree: true }).map((animation) => animation.finished)
			);
		});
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
