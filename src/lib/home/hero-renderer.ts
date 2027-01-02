import type { NetworkNavigator, PageShim, SplashPalette } from './types.ts';

/* Layout, gesture, dan timing slide tetap di halaman. Hanya renderer yang memegang context WebGL. */
export function startHeroRenderer(shim: PageShim, restarts = 1): void {
	const state = window.ZJ;
	const nav = navigator as NetworkNavigator;
	if (
		shim.dead ||
		nav.connection?.saveData ||
		(nav.deviceMemory && nav.deviceMemory <= 2) ||
		(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
	)
		return;

	// Beri frame pertama untuk HTML dan foto sebelum memulai pipeline grafis.
	if (document.readyState !== 'complete') {
		shim.addEventListener('load', () => startHeroRenderer(shim, restarts), { once: true });
		return;
	}
	const cup = shim.root.querySelector<HTMLCanvasElement>('#cup3d');
	const hero = shim.root.querySelector<HTMLElement>('#atas');
	if (!cup || !hero) return;
	const fallback = () => {
		if (shim.dead) return;
		void import('./graphics.ts')
			.then(({ startHomeGraphics }) => startHomeGraphics(shim))
			.catch(() => {});
	};
	if (
		!cup.transferControlToOffscreen ||
		typeof Worker === 'undefined' ||
		typeof OffscreenCanvas === 'undefined' ||
		!window.createImageBitmap
	) {
		fallback();
		return;
	}

	let worker: Worker;
	try {
		worker = new Worker(new URL('./hero.worker.ts', import.meta.url), { type: 'module' });
	} catch {
		fallback();
		return;
	}

	const viewport = () => ({
		width: innerWidth,
		height: cup.clientHeight || innerHeight,
		pixelRatio: devicePixelRatio,
		heroWidth: hero.clientWidth,
		heroHeight: hero.clientHeight
	});
	let transferred = false;
	let stopped = false;
	let splash: HTMLCanvasElement | undefined;
	let covered: (() => void) | undefined;
	let busy = false;
	const cleanups: Array<() => void> = [];
	const listenWin = (
		type: string,
		fn: EventListenerOrEventListenerObject,
		opts?: boolean | AddEventListenerOptions
	) => {
		window.addEventListener(type, fn, opts);
		cleanups.push(() => window.removeEventListener(type, fn, opts));
	};
	const listenDoc = (
		type: string,
		fn: EventListenerOrEventListenerObject,
		opts?: boolean | AddEventListenerOptions
	) => {
		document.addEventListener(type, fn, opts);
		cleanups.push(() => document.removeEventListener(type, fn, opts));
	};
	const send = (type: string, data?: unknown, transfer?: Transferable[]) => {
		if (!stopped) worker.postMessage({ type, data }, transfer ?? []);
	};
	const finishSlide = () => {
		const callback = covered;
		covered = undefined;
		callback?.();
	};
	function stop() {
		if (stopped || !cup) return;
		stopped = true;
		for (const fn of cleanups.splice(0).reverse()) fn();
		worker.terminate();
		splash?.remove();
		delete state.cup3d;
		delete state.splash;
		shim.root.classList.remove('gl3d');
		cup.style.visibility = 'hidden';
		if (!shim.dead) {
			finishSlide();
			state.syncHeroCup?.(true);
			state.wakeCup?.();
			if (!transferred) {
				cup.style.visibility = '';
				fallback();
			}
		}
	}
	shim.onDestroy(stop);
	worker.onerror = stop;
	worker.onmessage = ({ data: { type } }: MessageEvent<{ type: string }>) => {
		if (shim.dead || stopped) return;
		switch (type) {
			case 'supported': {
				let canvas: OffscreenCanvas;
				try {
					canvas = cup.transferControlToOffscreen();
				} catch {
					stop();
					return;
				}
				transferred = true;
				send(
					'init',
					{
						canvas,
						...viewport(),
						reduce: state.reduce,
						still: state.still,
						flavor: state.flavor,
						hidden: document.hidden
					},
					[canvas]
				);
				const canvasSize = () => innerWidth + 'x' + (cup.clientHeight || innerHeight);
				const startSize = canvasSize();
				const resize = () => {
					// Safari iPhone mengosongkan kanvas yang ukurannya berubah: setelah layar diputar pakai cup foto.
					if (canvasSize() !== startSize && matchMedia('(pointer: coarse)').matches) stop();
					else send('resize', viewport());
				};
				const observer = new ResizeObserver(resize);
				observer.observe(hero);
				cleanups.push(() => observer.disconnect());
				listenWin('resize', resize);
				listenDoc('visibilitychange', () => send('visibility', document.hidden));
				break;
			}
			case 'ready': {
				state.cup3d = {
					ready: true,
					place(x: number, y: number, h: number, r: number, o: number) {
						const opacity = String(o < 0.01 ? 0 : o);
						if (cup.style.opacity !== opacity) cup.style.opacity = opacity;
						send('place', { x, y, h, r, o, scrollY, wipe: !!state.wipe });
					},
					flavor(k: string, now?: boolean, soft?: boolean) {
						send('flavor', [k, now, soft]);
					}
				};
				state.syncHeroCup?.(true);
				state.wakeCup?.();
				let dragging = false;
				listenWin('pointerdown', (e) => {
					const pe = e as PointerEvent;
					const target = pe.target as Element | null;
					if (!target || !hero.contains(target) || target.closest('a,button')) return;
					dragging = true;
					send('pointerdown', pe.clientX);
				});
				listenWin(
					'pointermove',
					(e) => {
						if (dragging) send('pointermove', (e as PointerEvent).clientX);
					},
					{ passive: true }
				);
				const release = () => {
					if (dragging) send('pointerup');
					dragging = false;
				};
				listenWin('pointerup', release);
				listenWin('pointercancel', release);
				if (state.reduce) break;
				const bootSplash = () => {
					if (stopped || splash) return;
					splash = document.createElement('canvas');
					splash.id = 'splash3d';
					splash.setAttribute('aria-hidden', 'true');
					splash.style.visibility = 'hidden';
					document.body.appendChild(splash);
					try {
						const canvas = splash.transferControlToOffscreen();
						send('splash', canvas, [canvas]);
					} catch {
						splash.remove();
						send('clearStudio');
					}
				};
				const dots = hero.querySelector('.dots');
				if (dots) {
					dots.addEventListener('pointerenter', bootSplash, { once: true });
					dots.addEventListener('pointerdown', bootSplash, { once: true });
					cleanups.push(() => {
						dots.removeEventListener('pointerenter', bootSplash);
						dots.removeEventListener('pointerdown', bootSplash);
					});
				}
				const splashTimer = window.setTimeout(() => {
					if (stopped || shim.dead) return;
					if (scrollY < 8 && !state.lenis?.isSmooth) bootSplash();
					else if (!splash) send('clearStudio');
				}, 3500);
				cleanups.push(() => clearTimeout(splashTimer));
				break;
			}
			case 'painted':
				shim.root.classList.add('gl3d');
				break;
			case 'splashReady':
				state.splash = {
					get busy() {
						return busy;
					},
					run(palette: SplashPalette, onCovered?: () => void) {
						if (busy || !splash) return false;
						busy = true;
						covered = onCovered;
						splash.style.visibility = 'visible';
						send('run', palette);
						return true;
					},
					cancel() {
						send('cancel');
					}
				};
				break;
			case 'covered':
				finishSlide();
				break;
			case 'finished':
				if (splash) splash.style.visibility = 'hidden';
				busy = false;
				finishSlide();
				break;
			case 'failed':
				stop();
				break;
			case 'lost': {
				stop();
				if (!restarts) break;
				// Canvas yang sudah diserahkan ke worker tidak bisa dipakai ulang; foto tampil sampai yang baru siap.
				const fresh = cup.cloneNode() as HTMLCanvasElement;
				fresh.removeAttribute('style');
				cup.replaceWith(fresh);
				startHeroRenderer(shim, restarts - 1);
				break;
			}
		}
	};
}
