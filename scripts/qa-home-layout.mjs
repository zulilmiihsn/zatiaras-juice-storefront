import { chromium } from 'playwright-core';
import { resolveChromiumExecutable } from './lib/chromium.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Usage: node scripts/qa-home-layout.mjs [output-label] [optional WxH ...]
const phase = process.argv[2] ?? 'verified';
const selectedSizes = new Set(process.argv.slice(3));
const base = process.env.QA_BASE_URL ?? process.env.SHOTS_BASE ?? 'http://127.0.0.1:5173';
const output = `scratch/home-layout/${phase}`;
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
	executablePath: resolveChromiumExecutable()
});
const results = [];
const expectedSections = [
	'.hero-scrub',
	'#terlaris',
	'#jus-apa-aja',
	'#buahnya-berasa',
	'#temukan-zatiaras',
	'.pickup',
	'section[aria-label="Pesan rame-rame"]',
	'.home-closing'
];
try {
	for (const [width, height, reducedMotion = 'reduce', javaScriptEnabled = true] of [
		[320, 568],
		[360, 740],
		[375, 812],
		[390, 844],
		[768, 1024],
		[1024, 768],
		[1280, 720],
		[1440, 900],
		[844, 390],
		[390, 844, 'no-preference'],
		[1440, 900, 'no-preference'],
		[844, 390, 'no-preference'],
		[390, 844, 'reduce', false],
		[1440, 900, 'reduce', false]
	]) {
		if (selectedSizes.size && !selectedSizes.has(`${width}x${height}`)) continue;
		const page = await browser.newPage({
			viewport: { width, height },
			reducedMotion,
			javaScriptEnabled
		});
		const errors = [];
		let obsoleteVideoRequests = 0;
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('request', (request) => {
			if (/\/videos\/hero\.(mp4|webm)$/.test(new URL(request.url()).pathname))
				obsoleteVideoRequests++;
		});
		await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
		if (javaScriptEnabled)
			await page.waitForFunction(
				() => document.querySelector('#buahnya-berasa')?.dataset.ready === 'true'
			);
		await page.evaluate(() => document.fonts.ready);
		const name = `${width}x${height}-${reducedMotion}-${javaScriptEnabled ? 'js' : 'no-js'}`;
		await page.locator('img').evaluateAll((images) =>
			Promise.all(
				images.map(async (image) => {
					image.loading = 'eager';
					await image.decode();
				})
			)
		);
		for (const [index, section] of (await page.locator('main section').all()).entries()) {
			await section.scrollIntoViewIfNeeded();
			await page.waitForTimeout(reducedMotion === 'reduce' ? 150 : 850);
			if ([390, 1440].includes(width) && index >= 4)
				await page.screenshot({ path: `${output}/${name}-section-${index + 1}.png` });
		}
		await page.locator('footer').scrollIntoViewIfNeeded();
		await page.waitForTimeout(300);
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await page.waitForTimeout(300);
		if ([320, 390, 844, 1440].includes(width))
			await page.screenshot({ path: `${output}/${name}-hero.png` });
		const order = await page
			.locator('main section')
			.evaluateAll(
				(nodes, expected) =>
					nodes.map((node, index) => node.matches(expected[index] ?? 'unexpected-section')),
				expectedSections
			);
		assert.deepEqual(
			order,
			expectedSections.map(() => true),
			`${name}: approved discovery-to-pickup order`
		);
		assert.equal(
			await page.locator('main [aria-label="Bukti produk"]').count(),
			0,
			'remove redundant unverified proof section'
		);
		assert.equal(await page.locator('main h1').count(), 1, 'preserve one page title');
		const categoryHeading = await page.locator('#cats-title').evaluate((heading) => {
			const first = heading.querySelector('.cats-title-line').getBoundingClientRect();
			const second = heading.querySelector('.cats-hot').getBoundingClientRect();
			return {
				label: heading.getAttribute('aria-label'),
				first: first.toJSON(),
				second: second.toJSON()
			};
		});
		assert.equal(
			categoryHeading.label,
			'Jus Apa Aja Ada Worth It!',
			`${name}: accessible category headline`
		);
		assert.ok(
			categoryHeading.second.top >= categoryHeading.first.bottom - 1 &&
				categoryHeading.first.right <= width + 1,
			`${name}: category headline stays on two lines inside viewport`
		);
		assert.equal(obsoleteVideoRequests, 0, 'do not fetch the removed proof-background video');
		for (const [selector, href] of [
			['.pickup .pickup-cta', '/menu'],
			['section[aria-label="Pesan rame-rame"] a', '/group'],
			['.home-closing a[href="/menu"]', '/menu'],
			['.home-closing a[href="/track"]', '/track'],
			['.home-closing a[href="/feedback"]', '/feedback']
		])
			assert.equal(
				await page.locator(selector).getAttribute('href'),
				href,
				`${name}: preserve commerce and support routes`
			);
		const sections = await page.locator('main section').evaluateAll((nodes) =>
			nodes.map((node) => {
				const r = node.getBoundingClientRect();
				const h = node.querySelector('h1,h2');
				const heading = h?.getBoundingClientRect();
				const s = getComputedStyle(node);
				// Component QA owns intentional sticky/offscreen choreography. Check text
				// containment here for the relocated pickup and the downstream commerce panels.
				const checked = node.matches('.pickup, [aria-label="Pesan rame-rame"], .home-closing');
				const clipped = (checked ? [...node.querySelectorAll('h2,h3,p,a')] : [])
					// Isi akordeon/panel tertutup (inert) sengaja terpotong.
					.filter((el) => !el.closest('[inert]'))
					.filter((el) => {
						const box = el.getBoundingClientRect();
						return (
							box.width > 0 &&
							box.height > 0 &&
							(box.left < -1 ||
								box.right > innerWidth + 1 ||
								box.top < r.top - 1 ||
								box.bottom > r.bottom + 1)
						);
					})
					.map((el) => el.textContent.trim().replace(/\s+/g, ' '));
				return {
					title: h?.textContent.trim().replace(/\s+/g, ' '),
					top: Math.round(r.top + scrollY),
					height: Math.round(r.height),
					left: r.left,
					right: r.right,
					headingLeft: heading?.left,
					paddingTop: s.paddingTop,
					paddingBottom: s.paddingBottom,
					clipped
				};
			})
		);
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
		const rhythm = await page
			.locator('.pickup, section[aria-label="Pesan rame-rame"], .home-closing')
			.evaluateAll((nodes) =>
				nodes.map((node) => {
					const style = getComputedStyle(node);
					return { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) };
				})
			);
		results.push({ name, width, height, sections, rhythm, errors, overflow });
		assert.equal(sections.length, 8, `${name}: preserve all eight sections`);
		assert.deepEqual(errors, [], `${name}: browser errors`);
		assert.equal(overflow, false, `${name}: page overflow`);
		for (const [index, section] of sections.entries()) {
			assert.deepEqual(section.clipped, [], `${name}: clipped content in ${section.title}`);
			if (index > 0) {
				const previous = sections[index - 1];
				assert.ok(
					section.top >= previous.top + previous.height - 2,
					`${name}: overlapping sections`
				);
				const expectedGap = width >= 1024 && index <= 3 ? rhythm[0].top : 0;
				assert.ok(
					Math.abs(section.top - previous.top - previous.height - expectedGap) <= 2,
					`${name}: viewport-fit product boundaries retain deliberate breathing room`
				);
			}
		}
		const motion = javaScriptEnabled && reducedMotion === 'no-preference' && height >= 700;
		assert.ok(
			height < 700
				? sections[0].height >= height - 1
				: Math.abs(sections[0].height - height * (motion ? 3 : 1)) <= 1,
			`${name}: hero uses a three-screen track only with motion; static short screens grow with content`
		);
		assert.equal(
			await page.locator('.hero-scrub--track').count(),
			motion ? 1 : 0,
			`${name}: no static scrub track`
		);
		const heroActionsFit = await page.locator('.hero-stage').evaluate((stage) => {
			const frame = stage.getBoundingClientRect();
			return [...stage.querySelectorAll('a')].every((link) => {
				const box = link.getBoundingClientRect();
				return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
			});
		});
		assert.ok(heroActionsFit, `${name}: hero actions are not cropped on short screens`);
		const fruitHeight = motion && height >= 700 ? height * 3 : Math.max(640, height);
		assert.ok(
			Math.abs(sections[3].height - fruitHeight) <= 1,
			`${name}: fruit story uses a three-screen track or its readable static fallback`
		);
		for (const padding of rhythm) {
			assert.ok(padding.top >= 64 && padding.top <= 96, `${name}: bounded content-section spacing`);
			assert.ok(
				Math.abs(padding.top - rhythm[0].top) < 1 && Math.abs(padding.bottom - rhythm[0].top) < 1,
				`${name}: pickup, group and closing share balanced vertical spacing`
			);
		}
		if (height >= 520 && javaScriptEnabled) {
			assert.ok(
				Math.abs(sections[4].height - height) <= 1,
				`${name}: preserve map viewport height`
			);
		}
		if (width >= 768) {
			const cards = await page.locator('#terlaris .cup-card').evaluateAll((nodes) =>
				nodes.map((node) => {
					const r = node.getBoundingClientRect();
					return { top: r.top, height: r.height };
				})
			);
			assert.equal(cards.length, 3, `${name}: best seller count`);
			assert.ok(
				cards[0].height > cards[1].height && cards[0].height > cards[2].height,
				`${name}: top seller card is the largest`
			);
		}
		// Review the boundary itself, not just isolated sections: dense neighbouring
		// panels can pass height/overflow checks while still feeling crowded.
		if (javaScriptEnabled && reducedMotion === 'reduce' && [390, 1440].includes(width)) {
			for (let index = 1; index < sections.length; index++) {
				await page.evaluate(
					(top) => scrollTo({ top, behavior: 'instant' }),
					sections[index].top - height * 0.4
				);
				await page.waitForTimeout(200);
				await page.screenshot({ path: `${output}/${name}-boundary-${index + 1}.png` });
			}
		}
		await page.close();
	}
	// Re-entering motion must restore the track without leaving hidden copy or a stale tint.
	const resizePage = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		reducedMotion: 'no-preference'
	});
	const resizeErrors = [];
	resizePage.on('pageerror', (error) => resizeErrors.push(error.message));
	await resizePage.goto(base, { waitUntil: 'domcontentloaded' });
	await resizePage.waitForSelector('.hero-scrub--track');
	await resizePage.evaluate(() => scrollTo({ top: innerHeight, behavior: 'instant' }));
	await resizePage.waitForFunction(() => document.querySelector('.hero-copy').inert);
	await resizePage.emulateMedia({ reducedMotion: 'reduce' });
	await resizePage.waitForSelector('.hero-scrub--track', { state: 'detached' });
	assert.equal(
		await resizePage.locator('.hero-copy').evaluate((node) => node.inert),
		false,
		'static hero restores keyboard access'
	);
	assert.equal(
		await resizePage.locator('.hero-cream').evaluate((node) => getComputedStyle(node).opacity),
		'1',
		'static hero restores its approved poster treatment'
	);
	await resizePage.emulateMedia({ reducedMotion: 'no-preference' });
	await resizePage.waitForSelector('.hero-scrub--track');
	await resizePage.setViewportSize({ width: 844, height: 390 });
	await resizePage.waitForSelector('.hero-scrub--track', { state: 'detached' });
	assert.equal(
		await resizePage.locator('.hero-copy').evaluate((node) => node.inert),
		false,
		'short-screen hero is static and accessible'
	);
	await resizePage.setViewportSize({ width: 390, height: 844 });
	await resizePage.waitForSelector('.hero-scrub--track');
	assert.equal(
		Math.round(
			await resizePage
				.locator('.hero-scrub')
				.evaluate((node) => node.getBoundingClientRect().height)
		),
		2532,
		'portrait resize restores the three-screen track'
	);
	assert.deepEqual(resizeErrors, [], 'no errors across motion/short-screen transitions');
	await resizePage.close();
} finally {
	await browser.close();
	writeFileSync(`${output}/geometry.json`, JSON.stringify(results, null, 2));
}
console.log(
	JSON.stringify(
		results.map(({ name, sections }) => ({
			name,
			sectionHeights: sections.map((section) => section.height)
		}))
	)
);
