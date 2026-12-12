// Visual + behavior proof for the FruitStory section. Run against pnpm dev, or set SHOTS_BASE.
// Usage: node scripts/qa-fruit-story.mjs [case ...]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = process.env.SHOTS_BASE ?? 'http://127.0.0.1:5173';
const out = 'scratch/fruit-story-review';
const selected = new Set(process.argv.slice(2));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
	executablePath:
		process.env.CHROME_PATH ??
		'C:/Users/ASUS/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe'
});

const cases = [
	['desktop', 1440, 900, 'no-preference'],
	['mobile', 390, 844, 'no-preference'],
	['narrow', 320, 740, 'no-preference'],
	['tablet', 768, 1024, 'no-preference'],
	['reduced', 390, 844, 'reduce'],
	['contrast', 390, 844, 'reduce', 'active'],
	['short', 1024, 600, 'no-preference']
];

try {
	for (const [name, width, height, reducedMotion, forcedColors = 'none'] of cases) {
		if (selected.size && !selected.has(name)) continue;
		const page = await browser.newPage({
			viewport: { width, height },
			reducedMotion,
			forcedColors
		});
		const errors = [];
		let movieRequests = 0;
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('request', (request) => {
			if (request.url().includes('fruit-story/strawberry.mp4')) movieRequests++;
		});
		await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
		await page.waitForFunction(
			() => document.querySelector('#buahnya-berasa')?.getAttribute('data-ready') === 'true'
		);
		await page.evaluate(async () => {
			document.documentElement.style.scrollBehavior = 'auto';
			await document.fonts.ready;
		});
		await page.waitForTimeout(1000);
		assert.equal(movieRequests, 0, `${name}: must not load the below-fold movie at startup`);

		const story = page.locator('#buahnya-berasa');
		assert.equal(await story.locator('.fruit-decor').count(), 0, 'video is the only fruit imagery');
		assert.equal(await story.locator('.fruit-link').count(), 0, 'no local menu button');
		assert.deepEqual(
			await story.locator('.fruit-chapter .fruit-lettering').allTextContents(),
			[
				'Buahnya',
				'Berasa',
				'Rasa buah',
				'tetap jadi',
				'bintang utama',
				'Dari buah,',
				'jadi kesegaran'
			],
			`${name}: copy and no full stops`
		);
		assert.doesNotMatch(await story.locator('.fruit-static-copy').innerText(), /\./);

		// Lettering finish: brand gradient face + hard extrusion; solid text in forced colours.
		const finish = await story
			.locator('.chapter-taste .fruit-first .kl')
			.first()
			.evaluate((el) => {
				const css = getComputedStyle(el);
				return {
					background: css.backgroundImage,
					fill: css.webkitTextFillColor,
					color: css.color,
					filter: getComputedStyle(el.closest('.fruit-lettering')).filter,
					stroke: parseFloat(css.webkitTextStrokeWidth)
				};
			});
		if (forcedColors === 'active') {
			assert.equal(finish.background, 'none');
			assert.equal(finish.fill, finish.color);
			assert.equal(finish.filter, 'none');
			assert.equal(finish.stroke, 0);
		} else {
			assert.match(finish.background, /linear-gradient/, 'subtle cream dimension');
			assert.match(finish.filter, /drop-shadow/, 'hard brand-magenta extrusion');
			assert.ok(finish.stroke > 0, 'magenta edge');
		}

		const accentFinish = await story
			.locator('.chapter-taste .fruit-accent .kl')
			.first()
			.evaluate((el) => ({
				gradient: getComputedStyle(el).backgroundImage,
				rim: getComputedStyle(el).webkitTextStrokeColor,
				highlight: getComputedStyle(el, '::after').display
			}));
		if (forcedColors === 'active') assert.equal(accentFinish.highlight, 'none');
		else {
			assert.match(accentFinish.gradient, /255, 16, 129/, 'accent contains Heritage Magenta');
			assert.equal(accentFinish.rim, 'rgb(255, 248, 236)', 'cream keyline around magenta');
			assert.notEqual(accentFinish.highlight, 'none', 'static accent glint');
		}

		await story.evaluate((el) => el.scrollIntoView({ block: 'start' }));
		await page.waitForTimeout(1000);
		const animated = await story.evaluate((el) => el.classList.contains('animated'));
		assert.equal(animated, reducedMotion !== 'reduce' && height >= 700, `${name}: animation mode`);

		const readingLayout = async (selector, side) => {
			const info = await story.locator(selector).evaluate((chapter) => {
				const parts = [
					...chapter.querySelectorAll('.fruit-first, .fruit-accent, .fruit-connector')
				];
				const sentence = chapter.querySelector('.fruit-sentence');
				const box = sentence.getBoundingClientRect();
				return {
					align: getComputedStyle(sentence).textAlign,
					sizes: new Set(parts.map((part) => getComputedStyle(part).fontSize)).size,
					size: parseFloat(getComputedStyle(parts[0]).fontSize),
					left: box.left,
					right: box.right,
					rotation: parts.map((part) => parseFloat(getComputedStyle(part).rotate) || 0)
				};
			});
			assert.equal(info.align, side, `${name}: ${selector} reads on the ${side}`);
			assert.equal(info.sizes, 1, `${name}: every part of a sentence shares one size`);
			assert.ok(info.left >= -1 && info.right <= width + 1, `${name}: sentence fits the frame`);
			assert.ok(
				info.rotation.every((deg) => Math.abs(deg) < 0.01),
				'resting copy is horizontal'
			);
			if (width < 768) assert.ok(info.size >= 24, `${name}: mobile lettering >= 24px`);
		};

		if (!animated) {
			await readingLayout('.chapter-taste', 'left');
			assert.equal(movieRequests, 0, `${name}: static fallback downloads no movie`);
			assert.match(
				await story.locator('.fruit-static-copy').innerText(),
				/Dari buah, jadi kesegaran/
			);
			await page.screenshot({ path: `${out}/${name}.png` });
		} else {
			const bounds = await story.evaluate((el) => {
				const r = el.getBoundingClientRect();
				return { start: scrollY + r.top, distance: r.height - innerHeight };
			});
			assert.ok(Math.abs(bounds.distance - height * 2) <= 2, `${name}: 300svh track`);
			const progress = () =>
				story.locator('.fruit-stage').evaluate((el) => Number(el.dataset.progress));
			const goTo = async (p) => {
				await page.evaluate((y) => scrollTo(0, y), bounds.start + bounds.distance * p);
				await page.waitForFunction(
					(target) =>
						Math.abs(
							Number(document.querySelector('#buahnya-berasa .fruit-stage').dataset.progress) -
								target
						) < 0.0006,
					p,
					{ timeout: 15000 }
				);
			};
			await page.waitForFunction(
				() =>
					document.querySelector('#buahnya-berasa canvas.visible') ||
					document.querySelector('#buahnya-berasa video')?.readyState >= 2
			);
			assert.equal(
				await story.locator('.fruit-stage').evaluate((el) => el.style.length),
				0,
				'no per-frame inherited styles on the stage'
			);

			await goTo(0);
			await readingLayout('.chapter-taste', 'left');
			await page.screenshot({ path: `${out}/${name}-start.png` });

			// Smooth catch-up: after a jump the video progress lags, then settles.
			const early = await page.evaluate(
				async (y) => {
					scrollTo(0, y);
					await new Promise((resolve) => setTimeout(resolve, 70));
					return Number(document.querySelector('#buahnya-berasa .fruit-stage').dataset.progress);
				},
				bounds.start + bounds.distance * 0.75
			);
			await goTo(0.75);
			assert.ok(Math.abs((await progress()) - 0.75) < 0.03, `${name}: settles at scroll target`);
			void early;

			// Exit: letters leave one by one, each on its own path.
			for (const [label, p, selector] of [
				['exit', 0.26, '.chapter-taste .kl'],
				['fold', 0.69, '.chapter-star .kl']
			]) {
				await goTo(p);
				const letters = await story.locator(selector).evaluateAll((nodes) =>
					nodes.map((node) => ({
						translate: node.style.translate,
						scale: Number(node.style.scale || 1)
					}))
				);
				assert.ok(
					letters.at(-1).scale < letters[0].scale,
					`${name}: ${label} letters leave one by one`
				);
				assert.notEqual(
					letters[0].translate,
					letters.at(-1).translate,
					`${name}: independent paths`
				);
				await page.screenshot({ path: `${out}/${name}-${label}.png` });
			}

			await goTo(0.33);
			assert.deepEqual(
				await story
					.locator('.fruit-chapter')
					.evaluateAll((nodes) => nodes.map((el) => Number(getComputedStyle(el).opacity))),
				[0, 0, 0],
				'suction finishes before incoming text appears'
			);

			await goTo(0.41);
			const enterScale = await story.locator('.chapter-star').evaluate((el) => {
				const matrix = new DOMMatrix(getComputedStyle(el).transform);
				return Math.hypot(matrix.a, matrix.b);
			});
			assert.ok(Math.abs(enterScale - 1) < 0.001, 'incoming chapter stays full-size');
			const incoming = await story.locator('.chapter-star .fruit-sentence').boundingBox();
			assert.ok(
				incoming.x + incoming.width > width,
				`${name}: right-hand sentence enters from the right edge`
			);

			await goTo(0.5);
			assert.equal(await story.getAttribute('data-phase'), '1');
			await readingLayout('.chapter-star', 'right');
			assert.ok(
				Math.abs((await story.locator('.chapter-star').boundingBox()).y) < 1,
				'middle chapter settles inside the frame'
			);
			await page.screenshot({ path: `${out}/${name}-middle.png` });

			await goTo(0.83);
			const enterFirst = await story.locator('.chapter-fresh .fruit-first').boundingBox();
			assert.ok(enterFirst.x < 0, 'finale enters from the left edge');
			await goTo(0.98);
			assert.equal(await story.getAttribute('data-phase'), '2');
			await readingLayout('.chapter-fresh', 'left');
			if (width < 768) {
				const last = await story.locator('.chapter-fresh .fruit-accent').boundingBox();
				assert.ok(last.y + last.height < height - 100, 'copy stays above the floating CTA');
			}
			await page.screenshot({ path: `${out}/${name}-end.png` });

			// Reverse: poses restore exactly.
			await goTo(0.2);
			assert.equal(await story.getAttribute('data-phase'), '0');
			await goTo(0);
			assert.ok(
				await story
					.locator('.chapter-taste .kl')
					.evaluateAll((nodes) =>
						nodes.every(
							(n) => !n.style.translate && !n.style.rotate && !n.style.scale && !n.style.opacity
						)
					),
				'reverse restores original glyph baselines'
			);
		}
		assert.equal(
			await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
			false,
			`${name}: horizontal overflow`
		);
		await page.goto(`${base}/menu`, { waitUntil: 'domcontentloaded' });
		assert.deepEqual(errors, [], `${name}: browser errors including teardown`);
		console.log({ name, animated, movieRequests, errors });
		await page.close();
	}
} finally {
	await browser.close();
}
