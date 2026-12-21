import type { PageShim, TimerId } from './types.ts';

/* Pelacak pendengar/timer/observer supaya semua gerak beranda berhenti rapi saat pindah halaman. */
export function makeShim(root: HTMLElement): PageShim {
	const offs: Array<() => void> = [];
	let dead = false;
	const onDestroy = (fn: () => void) => {
		offs.push(fn);
	};
	class TrackedIntersectionObserver extends window.IntersectionObserver {
		constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
			super(callback, options);
			onDestroy(() => this.disconnect());
		}
	}
	const sh: PageShim = {
		root,
		get dead() {
			return dead;
		},
		IntersectionObserver: TrackedIntersectionObserver,
		addEventListener(
			t: string,
			f: EventListenerOrEventListenerObject,
			o?: boolean | AddEventListenerOptions
		) {
			window.addEventListener(t, f, o);
			offs.push(() => window.removeEventListener(t, f, o));
		},
		docAdd(
			t: string,
			f: EventListenerOrEventListenerObject,
			o?: boolean | AddEventListenerOptions
		) {
			document.addEventListener(t, f, o);
			offs.push(() => document.removeEventListener(t, f, o));
		},
		requestAnimationFrame(f: FrameRequestCallback): number {
			return dead ? 0 : window.requestAnimationFrame((t) => (dead ? undefined : f(t)));
		},
		setTimeout(f: () => void, ms: number): TimerId {
			const id = window.setTimeout(() => (dead ? undefined : f()), ms);
			offs.push(() => clearTimeout(id));
			return id;
		},
		setInterval(f: () => void, ms: number): TimerId {
			const id = window.setInterval(f, ms);
			offs.push(() => window.clearInterval(id));
			return id;
		},
		onDestroy,
		destroy() {
			dead = true;
			const fns = offs.splice(0).reverse();
			for (const fn of fns) {
				try {
					fn();
				} catch {
					/* abaikan */
				}
			}
		}
	};
	return sh;
}
