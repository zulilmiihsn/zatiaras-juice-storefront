import type { PageShim, TimerId } from '../types.ts';

/* Showcase 3 langkah sticky yang digerakkan scroll untuk #pesan (klik/swipe juga bisa lompat ke langkah mana pun). */
export function setupOrderDemo(sh: PageShim): void {
	const { addEventListener, requestAnimationFrame, setTimeout, setInterval, IntersectionObserver } =
		sh;
	const sec = document.getElementById('pesan');
	const ph = document.getElementById('phone');
	const cap = document.getElementById('order-cap');
	const lis = Array.from(document.querySelectorAll('#how li'));
	if (!sec || !ph || !lis.length) return;

	const btns = lis.map((li) => li.querySelector<HTMLButtonElement>('.how-btn'));
	const caps = lis.map((li) => {
		const sp = li.querySelector('.how-text > span:not(.how-short)');
		return sp?.textContent?.trim() ?? '';
	});
	const reduce =
		typeof window.matchMedia === 'function' &&
		matchMedia('(prefers-reduced-motion:reduce)').matches;
	let s = 0;
	let timer: ReturnType<typeof window.setInterval> | number | undefined;
	let inView = false;
	let manualMobile = false;
	let scrollRaf = 0;
	let capTimer: TimerId | undefined;
	let secTop = 0;
	let secH = 0;
	let secDirty = true;

	const isSticky = () => !reduce && innerWidth >= 821 && innerHeight >= 600;
	const set = (n: number) => {
		if (n === s) return;
		s = n;
		ph.dataset.s = String(n);
		if (cap && caps[n - 1]) {
			clearTimeout(capTimer);
			if (reduce || cap.textContent === caps[n - 1]) {
				cap.textContent = caps[n - 1];
				cap.classList.remove('is-swapping');
			} else {
				cap.classList.add('is-swapping');
				const nextCap = caps[n - 1];
				capTimer = setTimeout(() => {
					cap.textContent = nextCap;
					cap.classList.remove('is-swapping');
				}, 140);
			}
		}
		lis.forEach((li, i) => {
			const on = i === n - 1;
			li.classList.toggle('on', on);
			const btn = btns[i];
			if (btn) {
				if (on) btn.setAttribute('aria-current', 'step');
				else btn.removeAttribute('aria-current');
			}
		});
	};
	const stopTimer = () => {
		clearInterval(timer);
		timer = undefined;
	};
	const measureSec = () => {
		secDirty = false;
		secTop = sec.offsetTop;
		secH = sec.offsetHeight;
	};
	const syncScroll = () => {
		scrollRaf = 0;
		if (!inView || !isSticky()) return;
		if (secDirty) measureSec();
		const dist = secH - innerHeight;
		if (dist <= 40) return;
		const p = Math.max(0, Math.min(1, (scrollY - secTop) / dist));
		set(p < 0.34 ? 1 : p < 0.68 ? 2 : 3);
	};
	const scheduleSync = () => {
		if (window.ZJ?.lenis?.isSmooth) return;
		if (inView && isSticky() && !scrollRaf) scrollRaf = requestAnimationFrame(syncScroll);
	};
	if (window.ZJ) {
		window.ZJ.syncOrder = () => {
			if (scrollRaf) {
				window.cancelAnimationFrame(scrollRaf);
				scrollRaf = 0;
			}
			syncScroll();
		};
	}
	const syncMode = () => {
		secDirty = true;
		if (isSticky()) {
			stopTimer();
			scheduleSync();
		} else if (!reduce && inView && !manualMobile && !timer) {
			timer = setInterval(() => set(s >= 3 ? 1 : s + 1), 3200);
		}
	};

	btns.forEach((btn, idx) => {
		if (!btn) return;
		btn.addEventListener('click', () => {
			set(idx + 1);
			if (isSticky()) {
				const r = sec.getBoundingClientRect();
				const dist = r.height - innerHeight;
				if (dist > 40) {
					const frac = idx === 0 ? 0.08 : idx === 1 ? 0.5 : 0.92;
					const targetY = Math.round(r.top + scrollY + dist * frac);
					if (window.ZJ?.lenis) {
						window.ZJ.wakeScroll?.();
						window.ZJ.lenis.scrollTo(targetY, { duration: 0.65 });
					} else {
						window.scrollTo({ top: targetY, behavior: 'smooth' });
					}
				}
			} else {
				manualMobile = true;
				stopTimer();
			}
		});
	});

	let touchX = 0;
	let touchY = 0;
	ph.addEventListener(
		'touchstart',
		(e) => {
			if (isSticky() || !e.touches?.length) return;
			touchX = e.touches[0].clientX;
			touchY = e.touches[0].clientY;
		},
		{ passive: true }
	);
	ph.addEventListener(
		'touchend',
		(e) => {
			if (isSticky() || !e.changedTouches?.length) return;
			const dx = e.changedTouches[0].clientX - touchX;
			const dy = e.changedTouches[0].clientY - touchY;
			if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
			manualMobile = true;
			stopTimer();
			set(dx < 0 ? Math.min(3, s + 1) : Math.max(1, s - 1));
		},
		{ passive: true }
	);

	set(1);
	addEventListener('scroll', scheduleSync, { passive: true });
	addEventListener('resize', syncMode, { passive: true });
	if ('IntersectionObserver' in window) {
		new IntersectionObserver((entries) => {
			inView = entries[0].isIntersecting;
			if (inView) syncMode();
			else stopTimer();
		}).observe(sec);
	}
}
