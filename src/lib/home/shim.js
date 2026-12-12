/* Pelacak pendengar/timer/observer supaya semua gerak beranda berhenti rapi saat pindah halaman. */
export function makeShim(root) {
	const offs = [];
	let dead = false;
	const sh = {
		root,
		get dead() {
			return dead;
		},
		addEventListener(t, f, o) {
			window.addEventListener(t, f, o);
			offs.push(() => window.removeEventListener(t, f, o));
		},
		docAdd(t, f, o) {
			document.addEventListener(t, f, o);
			offs.push(() => document.removeEventListener(t, f, o));
		},
		requestAnimationFrame(f) {
			return dead ? 0 : window.requestAnimationFrame((t) => (dead ? undefined : f(t)));
		},
		setTimeout(f, ms) {
			const id = window.setTimeout(() => (dead ? undefined : f()), ms);
			offs.push(() => clearTimeout(id));
			return id;
		},
		setInterval(f, ms) {
			const id = window.setInterval(f, ms);
			offs.push(() => clearInterval(id));
			return id;
		},
		onDestroy(fn) {
			offs.push(fn);
		},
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
	sh.IntersectionObserver = class extends window.IntersectionObserver {
		constructor(...a) {
			super(...a);
			sh.onDestroy(() => this.disconnect());
		}
	};
	return sh;
}
