/* Gerak beranda (hero, cup yang berpindah, Z-Flow, scroll). Semua pendengar/timer/observer
   lewat `sh` supaya berhenti rapi saat halaman ditinggalkan. */
import { setupLenis } from './choreo/lenis.ts';
import { setupHero } from './choreo/hero.ts';
import { setupHeadingReveals, setupInteractions } from './choreo/interactions.ts';
import { setupScenes } from './choreo/scenes.ts';
import { setupCupMotion } from './choreo/cup-motion.ts';
import { setupWipe } from './choreo/wipe.ts';
import { setupSettle } from './choreo/settle.ts';
import { setupOrderDemo } from './choreo/order-demo.ts';
import type { HomeData, NetworkNavigator, PageShim } from './types.ts';

export function startChoreo(root: HTMLElement, data: HomeData, sh: PageShim): void {
	root.classList.add('js');
	const still = /[?&]still=([a-z]+)/.exec(location.search);
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const phone = innerWidth <= 820;
	const nav = navigator as NetworkNavigator;
	const c = nav.connection ?? {};
	const light =
		!still &&
		Boolean(
			c.saveData ||
			/2g/.test(c.effectiveType || '') ||
			(nav.deviceMemory && nav.deviceMemory < 4) ||
			(phone && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
			location.hash === '#ringan'
		);

	if (still) root.classList.add('stillmode');
	window.ZJ = {
		reduce,
		flavor: 'alpukat',
		listeners: [],
		light,
		still: still ? still[1] : null
	};
	// Peta outlet di halaman lain membaca keadaan gulir ini; jangan tinggalkan nilai beranda.
	sh.onDestroy(() => {
		window.ZJ.passed = undefined;
		window.ZJ.wipe = null;
	});

	if (!reduce && !still) setupLenis(root, sh);
	setupInteractions(data, sh);
	setupHero(root, data, sh, reduce);
	setupScenes(root, sh, reduce);
	setupCupMotion(root, data, sh);
	setupWipe(root, sh);
	setupHeadingReveals(sh);
	setupSettle(sh);
	setupOrderDemo(sh);
	root.classList.add('ready');
}
