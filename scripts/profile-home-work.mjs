import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome' });
try {
	const browserCdp = await browser.newBrowserCDPSession();
	const { gpu } = await browserCdp.send('SystemInfo.getInfo');
	console.log(gpu.auxAttributes?.glRenderer ?? gpu.devices[0]?.deviceString ?? 'Unknown GPU');
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Performance.enable');
	await page.addInitScript(() => {
		const request = window.requestAnimationFrame.bind(window);
		window.profileFrames = 0;
		window.requestAnimationFrame = (callback) =>
			request((time) => {
				window.profileFrames++;
				callback(time);
			});
	});
	await page.goto(url);
	await page.waitForFunction(() => window.ZJ?.cup3d?.ready && window.ZJ?.splash);
	await page.mouse.move(1000, 450); // Pause the timed hero slide so each run samples the same idle scene.
	const snapshot = async () => ({
		...Object.fromEntries(
			(await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value])
		),
		frames: await page.evaluate(() => window.profileFrames)
	});
	for (const [name, target] of [
		['hero', '#atas'],
		['outlet', '#outlet'],
		['faq', '#tanya']
	]) {
		await page.locator(target).evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
		await page.waitForTimeout(800);
		const before = await snapshot();
		const frameTiming = await page.evaluate(
			() =>
				new Promise((resolve) => {
					let start;
					let previous;
					const intervals = [];
					function sample(now) {
						start ??= now;
						if (previous !== undefined) intervals.push(now - previous);
						previous = now;
						if (now - start < 1800) requestAnimationFrame(sample);
						else {
							intervals.sort((a, b) => a - b);
							resolve({
								rafFps: Math.round((intervals.length * 1000) / (now - start)),
								p95FrameMs: Math.round(intervals[Math.ceil(intervals.length * 0.95) - 1])
							});
						}
					}
					requestAnimationFrame(sample);
				})
		);
		const after = await snapshot();
		console.log(name, {
			...frameTiming,
			animationCallbacks: after.frames - before.frames,
			styleRecalculations: after.RecalcStyleCount - before.RecalcStyleCount,
			scriptMs: Math.round((after.ScriptDuration - before.ScriptDuration) * 1000)
		});
	}
} finally {
	await browser.close();
}
