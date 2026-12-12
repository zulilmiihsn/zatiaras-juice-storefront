// Repeatable main-thread scroll profile, not a physical-device/GPU performance claim.
// Run against pnpm dev. Optional --without-shadows isolates the lettering/decor filters.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
	executablePath:
		process.env.CHROME_PATH ??
		'C:/Users/ASUS/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe'
});
try {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(process.env.SHOTS_BASE ?? 'http://127.0.0.1:5173', {
		waitUntil: 'domcontentloaded'
	});
	await page.waitForFunction(
		() => document.querySelector('#buahnya-berasa')?.dataset.ready === 'true'
	);
	const bounds = await page.locator('#buahnya-berasa').evaluate(async (el) => {
		await document.fonts.ready;
		document.documentElement.style.scrollBehavior = 'auto';
		const rect = el.getBoundingClientRect();
		const result = { start: scrollY + rect.top, distance: rect.height - innerHeight };
		scrollTo(0, result.start + result.distance * 0.5);
		return result;
	});
	await page.waitForSelector('#buahnya-berasa canvas.visible');
	await page.waitForFunction(
		() => document.querySelector('#buahnya-berasa')?.dataset.phase === '1'
	);
	await page.locator('#buahnya-berasa .fruit-decor').evaluateAll((images) =>
		Promise.all(
			[...new Set(images.map((img) => img.src))].map((src) => {
				const image = new Image();
				image.src = src;
				return image.decode().catch(() => {});
			})
		)
	);
	if (process.argv.includes('--without-shadows'))
		await page.addStyleTag({
			content:
				'#buahnya-berasa .fruit-lettering, #buahnya-berasa .kl, #buahnya-berasa .fruit-decor { filter: none !important; }'
		});
	const session = await page.context().newCDPSession(page);
	await session.send('Performance.enable');
	const before = await session.send('Performance.getMetrics');
	const samples = await page.evaluate(
		({ start, distance }) =>
			new Promise((resolve) => {
				const intervals = [];
				let began;
				let previous;
				function tick(time) {
					began ??= time;
					if (previous !== undefined) intervals.push(time - previous);
					previous = time;
					const t = Math.min(1, (time - began) / 6000);
					const triangle = t < 0.5 ? t * 2 : (1 - t) * 2;
					scrollTo(0, start + distance * (0.12 + triangle * 0.82));
					if (t < 1) requestAnimationFrame(tick);
					else resolve(intervals);
				}
				requestAnimationFrame(tick);
			}),
		bounds
	);
	const after = await session.send('Performance.getMetrics');
	const metric = (list, name) => list.metrics.find((m) => m.name === name)?.value ?? 0;
	const delta = (name) => +(metric(after, name) - metric(before, name)).toFixed(4);
	const sorted = samples.toSorted((a, b) => a - b);
	console.log(
		JSON.stringify(
			{
				withoutShadows: process.argv.includes('--without-shadows'),
				frames: samples.length,
				frameMsP50: sorted[Math.floor(sorted.length * 0.5)],
				frameMsP95: sorted[Math.floor(sorted.length * 0.95)],
				delayedFrames: samples.filter((ms) => ms > 34).length,
				taskSeconds: delta('TaskDuration'),
				scriptSeconds: delta('ScriptDuration'),
				styleSeconds: delta('RecalcStyleDuration'),
				layoutSeconds: delta('LayoutDuration'),
				styleRecalculations: delta('RecalcStyleCount'),
				layouts: delta('LayoutCount')
			},
			null,
			2
		)
	);
} finally {
	await browser.close();
}
