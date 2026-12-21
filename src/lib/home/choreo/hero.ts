import type { HeroSlide, HomeData, PageShim, SplashPalette } from '../types.ts';

const BERRY: SplashPalette = { base: '#B80057', deep: '#6E0034' };
const PAL: SplashPalette[] = [
	{ base: '#D6006C', deep: '#6E0034' },
	{ base: '#C04A10', deep: '#7F2606' },
	{ base: '#C42440', deep: '#7E0C24' }
];
const DUR = 7000;

export function setupHero(root: HTMLElement, data: HomeData, sh: PageShim, reduce: boolean): void {
	const { addEventListener, requestAnimationFrame, setTimeout, setInterval, docAdd } = sh;
	const SL = data.hero;
	const heroEl = document.getElementById('atas');
	if (!heroEl) return;
	const dots = Array.from(heroEl.querySelectorAll<HTMLButtonElement>('.dots button'));
	let cur = 0;
	let timer: ReturnType<typeof window.setInterval> | number | undefined;
	let heroHeight = heroEl.offsetHeight || innerHeight;

	window.ZJ.heroHeight = heroHeight;
	const heroSizeObserver = new ResizeObserver(() => {
		heroHeight = heroEl.offsetHeight || innerHeight;
		window.ZJ.heroHeight = heroHeight;
	});
	heroSizeObserver.observe(heroEl);
	sh.onDestroy(() => heroSizeObserver.disconnect());

	const heroCup = (now?: boolean) => {
		const k = scrollY < heroHeight * 0.5 ? SL[cur].k : window.ZJ.flavor;
		if (window.ZJ.cup3d?.ready) window.ZJ.cup3d.flavor(k, !!now, true);
		if (!root.classList.contains('gl3d')) window.ZJ.showCupPhoto?.(k);
	};
	window.ZJ.syncHeroCup = heroCup;

	const apply = (s: HeroSlide, now?: boolean) => {
		heroEl.dataset.s = String(cur);
		const tag = document.getElementById('hero-tagline');
		if (tag) tag.textContent = s.n;
		heroCup(now);
	};

	const show = (i: number) => {
		if (i === cur) return;
		const s = SL[i];
		const sp = window.ZJ.splash;
		if (!reduce && sp && sp.busy) return;
		dots.forEach((d, j) => {
			d.setAttribute('aria-current', j === i ? 'true' : 'false');
		});
		if (reduce) {
			cur = i;
			apply(s);
			return;
		}
		if (
			sp &&
			scrollY < 8 &&
			sp.run(PAL[i] || BERRY, () => {
				heroEl.classList.add('snap');
				cur = i;
				apply(s, true);
				void heroEl.offsetWidth;
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						heroEl.classList.remove('snap');
					});
				});
			})
		) {
			return;
		}
		heroEl.classList.add('swap');
		setTimeout(() => {
			cur = i;
			apply(s);
			heroEl.classList.remove('swap');
		}, 380);
	};

	const play = () => {
		clearInterval(timer);
		if (reduce) return;
		let deferred = false;
		timer = setInterval(() => {
			// Avoid starting a palette transition during the first GPU draw.
			if (!deferred && window.ZJ.cup3d?.ready && !root.classList.contains('gl3d')) {
				deferred = true;
				return;
			}
			if (!heroEl.classList.contains('paused') && scrollY < 8) {
				show((cur + 1) % SL.length);
			}
		}, DUR);
	};

	dots.forEach((d, i) => {
		d.addEventListener('click', () => {
			show(i);
			play();
		});
	});
	heroEl.addEventListener('pointerenter', (e) => {
		if (e.pointerType === 'mouse') heroEl.classList.add('paused');
	});
	heroEl.addEventListener('pointerleave', () => heroEl.classList.remove('paused'));
	heroEl.addEventListener('focusin', () => heroEl.classList.add('paused'));
	heroEl.addEventListener('focusout', () => heroEl.classList.remove('paused'));
	docAdd('visibilitychange', () => heroEl.classList.toggle('paused', document.hidden));

	let wasIn = true;
	addEventListener(
		'scroll',
		() => {
			const sp = window.ZJ.splash;
			if (scrollY >= 8 && sp && sp.busy) sp.cancel();
			const inHero = scrollY < heroHeight * 0.5;
			if (inHero !== wasIn) {
				wasIn = inHero;
				heroCup();
			}
		},
		{ passive: true }
	);
	play();
}
