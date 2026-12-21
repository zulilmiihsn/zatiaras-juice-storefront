import type { Shim, TimerId, ZJState } from '../types.ts';

export function createPrewarmScheduler(
	shim: Shim,
	ZJ: ZJState,
	hidden: () => boolean,
	ensureFlavorAssets: (k: string, fromIdle?: boolean) => void
) {
	const { addEventListener } = shim;
	const prewarmQueue = ['kocok', 'mangga', 'stroberi'];
	let prewarmTimer: TimerId | undefined;
	let prewarmIdle = 0;
	let lastUserActivity = 0;
	const markActive = () => {
		lastUserActivity = performance.now();
	};
	for (const ev of ['scroll', 'wheel', 'touchmove', 'pointerdown']) {
		addEventListener(ev, markActive, { passive: true });
	}

	const start = () => {
		if (shim.dead || !prewarmQueue.length) return;
		const runNext = () => {
			prewarmTimer = undefined;
			prewarmIdle = 0;
			if (shim.dead || !prewarmQueue.length) return;
			if (
				hidden() ||
				ZJ.lenis?.isSmooth ||
				(lastUserActivity > 0 && performance.now() - lastUserActivity < 1500)
			) {
				prewarmTimer = shim.setTimeout(runNext, 900);
				return;
			}
			const nextKey = prewarmQueue.shift();
			if (nextKey) ensureFlavorAssets(nextKey, true);
			if (prewarmQueue.length) prewarmTimer = shim.setTimeout(queueIdle, 500);
		};
		const queueIdle = () => {
			prewarmTimer = undefined;
			if (shim.dead || !prewarmQueue.length) return;
			if (typeof requestIdleCallback === 'function') {
				prewarmIdle = requestIdleCallback(runNext, { timeout: 1500 });
			} else {
				prewarmTimer = shim.setTimeout(runNext, 250);
			}
		};
		prewarmTimer = shim.setTimeout(queueIdle, 2600);
	};

	const cancel = () => {
		clearTimeout(prewarmTimer);
		prewarmTimer = undefined;
		if (prewarmIdle && typeof cancelIdleCallback === 'function') {
			cancelIdleCallback(prewarmIdle);
			prewarmIdle = 0;
		}
	};

	return { start, cancel };
}
