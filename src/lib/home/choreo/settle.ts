import type { PageShim, TimerId } from '../types.ts';

/* Settle halus berdasarkan jarak: meluncur ke rTop=0 setelah scroll wheel/trackpad berhenti dekat tepi section. */
export function setupSettle(sh: PageShim): void {
	const ZJ = window.ZJ;
	const lenis = ZJ?.lenis;
	if (!lenis) return;
	const { addEventListener, setTimeout } = sh;
	let settleTimer: TimerId | undefined;
	let pointerDown = false;
	let settling = false;

	const cancelSettle = () => {
		clearTimeout(settleTimer);
		settleTimer = undefined;
		settling = false;
	};
	const getTargets = () => {
		const vh = innerHeight;
		const ws = ZJ.wipeSentinels ?? {};
		const byId = (id: string) => document.getElementById(id);
		const bukti = byId('bukti');
		const kental = byId('kental');
		const favorit = byId('favorit');
		const menu = byId('menu');
		const outlet = byId('outlet');
		const pesan = byId('pesan');
		const tanya = byId('tanya');
		const sosial = byId('sosial');
		const list: number[] = [0];
		if (bukti) list.push(ws.atas ?? bukti.offsetTop);
		if (kental) list.push(kental.offsetTop);
		if (favorit) list.push(favorit.offsetTop);
		if (menu) {
			const menuTop =
				ws.menu != null
					? ws.menu - menu.offsetHeight
					: favorit
						? favorit.offsetTop + favorit.offsetHeight
						: menu.offsetTop;
			list.push(menuTop);
		}
		if (outlet) list.push(ws.menu ?? outlet.offsetTop);
		if (pesan) list.push(ws.outlet ?? pesan.offsetTop);
		if (tanya) list.push(tanya.offsetTop);
		if (sosial) list.push(sosial.offsetTop);
		return { list, vh };
	};
	const trySettle = () => {
		settleTimer = undefined;
		if (pointerDown || settling) return;
		if (innerWidth < 821 || innerHeight < 600) return;
		if (document.querySelector('dialog[open]')) return;
		if (lenis.isSmooth && Math.abs(lenis.targetScroll - lenis.scroll) > 14) {
			settleTimer = setTimeout(trySettle, 80);
			return;
		}
		const sy = scrollY;
		const t = getTargets();
		const threshold = Math.min(130, Math.round(t.vh * 0.18));
		let best: number | null = null;
		let bestDist = Infinity;
		for (const target of t.list) {
			const d = Math.abs(target - sy);
			if (d < bestDist) {
				bestDist = d;
				best = target;
			}
		}
		if (best === null || bestDist < 1 || bestDist > threshold) return;
		settling = true;
		ZJ.wakeScroll?.();
		lenis.scrollTo(Math.round(best), {
			duration: 0.42,
			easing: (x: number) => 1 - Math.pow(1 - x, 3),
			onComplete: () => {
				settling = false;
			}
		});
	};
	const onVirtualScroll = (ev: { event?: WheelEvent | TouchEvent }) => {
		const target = ev?.event?.target as Element | null;
		if (target?.closest?.('[data-lenis-prevent]')) return;
		cancelSettle();
		if (innerWidth < 821 || innerHeight < 600) return;
		settleTimer = setTimeout(trySettle, 280);
	};

	lenis.on('virtual-scroll', onVirtualScroll);
	addEventListener(
		'pointerdown',
		() => {
			pointerDown = true;
			cancelSettle();
		},
		{ passive: true }
	);
	addEventListener(
		'pointerup',
		() => {
			pointerDown = false;
		},
		{ passive: true }
	);
	addEventListener('keydown', cancelSettle, { passive: true });
	sh.onDestroy(() => {
		cancelSettle();
		lenis.off?.('virtual-scroll', onVirtualScroll);
	});
}
