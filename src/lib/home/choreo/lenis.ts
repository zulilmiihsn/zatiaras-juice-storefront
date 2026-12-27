import Lenis from 'lenis';
import type { PageShim } from '../types.ts';

export function setupLenis(root: HTMLElement, sh: PageShim): void {
	const lenis = new Lenis({ lerp: 0.14, wheelMultiplier: 0.95 });
	window.ZJ.lenis = lenis;
	sh.onDestroy(() => {
		try {
			lenis.destroy();
		} catch {
			/* abaikan error destroy */
		}
		delete window.ZJ.lenis;
	});

	let scrollFrame = false;
	const wakeScroll = (ev?: { deltaY?: number }) => {
		if (ev && ev.deltaY === 0 && !lenis.isSmooth) return;
		if (scrollFrame) return;
		scrollFrame = true;
		sh.requestAnimationFrame(function raf(t: number) {
			lenis.raf(t);
			window.ZJ.syncWipe?.();
			window.ZJ.syncScenes?.(t);
			window.ZJ.syncCup?.(t);
			window.ZJ.syncOrder?.();
			window.ZJ.cup3d?.sync?.(t);
			scrollFrame = lenis.isSmooth;
			if (scrollFrame) sh.requestAnimationFrame(raf);
		});
	};
	window.ZJ.wakeScroll = wakeScroll;
	lenis.on('virtual-scroll', wakeScroll);

	root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
		a.addEventListener('click', (e) => {
			const id = a.getAttribute('href');
			const el = id && id.length > 1 ? document.querySelector(id) : null;
			if (el) {
				e.preventDefault();
				wakeScroll();
				lenis.scrollTo(el as HTMLElement, { duration: 1.4 });
			}
		});
	});
}
