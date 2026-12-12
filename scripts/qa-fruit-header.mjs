// Verify header surface ownership, full-viewport film and SPA navigation reset.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
	executablePath:
		process.env.CHROME_PATH ??
		'C:/Users/ASUS/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe'
});
try {
	for (const [name, width, height] of [
		['desktop', 1440, 900],
		['mobile', 390, 844]
	]) {
		const page = await browser.newPage({
			viewport: { width, height },
			reducedMotion: 'no-preference'
		});
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(process.env.SHOTS_BASE ?? 'http://127.0.0.1:5173', {
			waitUntil: 'domcontentloaded'
		});
		await page.waitForFunction(
			() => document.querySelector('#buahnya-berasa')?.dataset.ready === 'true'
		);
		// Progressive enhancement expands the hero only after hydration.
		await page.waitForSelector('.hero-scrub--track');
		await page.waitForSelector('#buahnya-berasa.animated');
		await page.evaluate(async () => {
			document.documentElement.style.scrollBehavior = 'auto';
			await document.fonts.ready;
		});
		const theme = (overlay) =>
			page.waitForFunction((expected) => {
				const header = document.querySelector('header');
				const background = getComputedStyle(header).backgroundColor;
				return (
					header.classList.contains('film-overlay') === expected &&
					(expected ? background === 'rgba(0, 0, 0, 0)' : background.startsWith('rgb('))
				);
			}, overlay);
		const bounds = await page.locator('#buahnya-berasa').evaluate((el) => {
			const r = el.getBoundingClientRect();
			return { start: scrollY + r.top, height: r.height };
		});
		await page.evaluate((y) => scrollTo(0, y), bounds.start - 24);
		await theme(false);
		await page.evaluate((y) => scrollTo(0, y), bounds.start + 2);
		await theme(true);
		const checkFrame = async () => {
			const frame = await page.locator('#buahnya-berasa .fruit-stage').boundingBox();
			const viewport = page.viewportSize();
			assert.ok(
				Math.abs(frame.y) <= 1,
				`${name}: film starts at viewport top, behind the nav (y=${frame.y})`
			);
			assert.equal(frame.width, viewport.width);
			assert.ok(
				Math.abs(frame.height - viewport.height) <= 1,
				`${name}: do not subtract nav height`
			);
		};
		await checkFrame();
		await page.screenshot({ path: `scratch/fruit-story-review/${name}-header-overlay.png` });
		await page.evaluate((y) => scrollTo(0, y), bounds.start + bounds.height + 24);
		await theme(false);
		await page.evaluate((y) => scrollTo(0, y), bounds.start + (bounds.height - height) * 0.5);
		await theme(true);
		await checkFrame();
		await page.setViewportSize({ width, height: height + 64 });
		await page.waitForFunction(
			() =>
				Math.abs(
					document.querySelector('#buahnya-berasa .fruit-stage').getBoundingClientRect().height -
						innerHeight
				) <= 1
		);
		await theme(true);
		await checkFrame();
		// Reducing motion collapses the long track without requiring another scroll.
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.waitForFunction(
			() => !document.querySelector('#buahnya-berasa').classList.contains('animated')
		);
		// Both hero and fruit tracks collapse now; scroll anchoring may move the
		// static film after the first DOM commit. Check the live geometry invariant.
		await page.waitForFunction(() => {
			const header = document.querySelector('header');
			const r = document.querySelector('#buahnya-berasa .fruit-stage').getBoundingClientRect();
			const expected = r.top <= 0.5 && r.bottom >= header.offsetHeight;
			const background = getComputedStyle(header).backgroundColor;
			// Collapsing both tracks can re-anchor into the hero, which also owns
			// a transparent header (but not the film's cream navigation labels).
			const overHero =
				document.querySelector('.hero-scrub').getBoundingClientRect().bottom > header.offsetHeight;
			return (
				header.classList.contains('film-overlay') === expected &&
				(expected || overHero ? background === 'rgba(0, 0, 0, 0)' : background.startsWith('rgb('))
			);
		});
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.waitForFunction(() =>
			document.querySelector('#buahnya-berasa').classList.contains('animated')
		);
		await page.locator('#buahnya-berasa').evaluate((el) => {
			const r = el.getBoundingClientRect();
			scrollTo(0, scrollY + r.top + (r.height - innerHeight) * 0.5);
		});
		await theme(true);
		// Use an anchor click, not goto, so the same layout instance must reset its state.
		await page
			.locator('header a[href="/menu"]')
			.first()
			.evaluate((el) => el.click());
		await page.waitForURL('**/menu');
		await theme(false);
		assert.deepEqual(errors, []);
		console.log({
			name,
			overlay: 'entry/exit/reverse/resize',
			fullViewport: true,
			spaReset: true,
			errors
		});
		await page.close();
	}
} finally {
	await browser.close();
}
