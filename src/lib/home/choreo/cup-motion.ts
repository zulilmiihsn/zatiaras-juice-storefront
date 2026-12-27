import { measureDynamicSlots, measureStaticSlots } from './cup-measure.ts';
import { solveCupTarget } from './cup-placement.ts';
import type { DynamicGeom, HomeData, PageShim, SlotDef, StaticGeom } from '../types.ts';

export function setupCupMotion(root: HTMLElement, data: HomeData, sh: PageShim): void {
	const { addEventListener, requestAnimationFrame, setTimeout, docAdd } = sh;
	const ZJ = window.ZJ;
	const fx = document.getElementById('cupfx');
	const A = document.getElementById('cupA') as HTMLImageElement | null;
	const B = document.getElementById('cupB') as HTMLImageElement | null;
	const thick = root.querySelector<HTMLElement>('#kental');
	const menuSection = root.querySelector<HTMLElement>('#menu');
	if (!fx || !A || !B || !thick) return;
	const IW = 543;
	const IH = 900;
	const isPhone = () => innerWidth <= 820;

	let slots: SlotDef[] = [];
	const collect = () => {
		slots = Array.from(document.querySelectorAll<HTMLElement>('[data-slot]'))
			.filter((el) => !(isPhone() && el.dataset.desktop === 'only'))
			.map((el) => ({
				el,
				sec: el.closest('section')?.id || '',
				tilt: Number(el.dataset.tilt) || 0,
				show: el.hasAttribute('data-hide') ? 0 : 1,
				jump: el.hasAttribute('data-jump')
			}));
	};
	collect();
	addEventListener('resize', collect);

	let cur = 'alpukat';
	let kick = 0;
	ZJ.listeners.push((k) => {
		if (ZJ.cup3d?.ready) ZJ.cup3d.flavor(k);
		if (!root.classList.contains('gl3d')) ZJ.showCupPhoto?.(k);
	});
	ZJ.showCupPhoto = (k: string) => {
		if (k === cur) return;
		cur = k;
		B.style.transition = 'none';
		B.style.opacity = '0';
		B.onload = null;
		B.src = `/home/img/cup-${data.F[k]?.cup || k}.webp`;
		const go = () => {
			requestAnimationFrame(() => {
				if (cur !== k) return;
				B.style.transition = ZJ.reduce ? 'none' : 'opacity .45s cubic-bezier(.2,.7,.1,1)';
				B.style.opacity = '1';
				kick = ZJ.reduce ? 0 : 1;
				setTimeout(() => {
					if (cur !== k) return;
					A.src = B.src;
					B.style.transition = 'none';
					B.style.opacity = '0';
				}, 480);
			});
		};
		if (B.complete) go();
		else B.onload = go;
	};
	B.style.opacity = '0';

	let px = 0;
	let py = 0;
	let spx = 0;
	let spy = 0;
	let lastY = scrollY;
	let wob = 0;
	let wobV = 0;
	let lastCupAt = 0;
	const t0 = performance.now();
	addEventListener(
		'pointermove',
		(e) => {
			const pe = e as PointerEvent;
			px = pe.clientX / innerWidth - 0.5;
			py = pe.clientY / innerHeight - 0.5;
		},
		{ passive: true }
	);

	let pending = false;
	let pendingId = 0;
	let staticGeom: StaticGeom | null = null;
	let geometry: DynamicGeom | null = null;
	let lastMeasureY: number | undefined;
	let lastPassed: number | undefined;
	let lastOpacity = -1;
	let lastTransform = '';

	const wake = () => {
		if (pending || document.hidden || ZJ.lenis?.isSmooth) return;
		pending = true;
		pendingId = requestAnimationFrame(frame);
	};
	ZJ.wakeCup = wake;
	ZJ.syncCup = (now: number) => {
		if (document.hidden) return;
		if (pendingId) {
			window.cancelAnimationFrame(pendingId);
			pendingId = 0;
			pending = false;
		}
		frame(now);
	};
	const invalidate = () => {
		staticGeom = null;
		geometry = null;
		wake();
	};
	const ro = new ResizeObserver(invalidate);
	ro.observe(root);
	slots.forEach((slot) => ro.observe(slot.el));
	sh.onDestroy(() => ro.disconnect());
	addEventListener(
		'scroll',
		() => {
			if (!ZJ.lenis?.isSmooth) wake();
		},
		{ passive: true }
	);
	addEventListener('resize', invalidate);
	addEventListener('load', invalidate);
	docAdd('visibilitychange', invalidate);

	function frame(now: number) {
		pending = false;
		pendingId = 0;
		const vh = innerHeight;
		const y = scrollY;
		if (!staticGeom && thick) {
			staticGeom = measureStaticSlots(root, slots, menuSection, thick, vh, y, ZJ);
		}
		if (!staticGeom) return;
		if (!ZJ.wipeActive) {
			ZJ.passed = ZJ.passed || {};
			ZJ.passed.atas = y >= staticGeom.heroH;
		}
		const passed = (ZJ.passed?.atas ? 1 : 0) | (ZJ.passed?.menu ? 2 : 0);
		if (!geometry || y !== lastMeasureY || passed !== lastPassed) {
			lastMeasureY = y;
			lastPassed = passed;
			geometry = measureDynamicSlots(staticGeom, vh, y, ZJ);
		}
		if (lastOpacity === -1) root.classList.add('cup-placed');
		if (geometry.pastMenu || !fx) {
			if (lastOpacity !== 0) {
				if (fx) fx.style.opacity = '0';
				if (ZJ.cup3d?.ready) ZJ.cup3d.place(0, 0, 0, 0, 0);
				lastOpacity = 0;
			}
			lastY = y;
			wob = wobV = 0;
			return;
		}

		const { cx, cy, h, tilt, show } = solveCupTarget(geometry, vh, vh * 0.5, ZJ);
		const cdt = lastCupAt ? Math.min(0.05, Math.max(0.001, (now - lastCupAt) / 1000)) : 1 / 60;
		lastCupAt = now;
		const pFollow = 1 - Math.exp(-3.8 * cdt);
		spx += (px - spx) * pFollow;
		spy += (py - spy) * pFollow;
		const ds = scrollY - lastY;
		lastY = scrollY;
		if (!ZJ.reduce) {
			wobV += (-wob * 80 - wobV * 9) * cdt + ds * 0.004 + kick * 0.9;
			kick = 0;
			wob += wobV * cdt;
		} else {
			wob = 0;
		}
		const sc = (h / IH) * show;
		const bob = ZJ.reduce ? 0 : Math.sin((now - t0) / 1300) * 4;
		const rot = tilt + spx * 5 + wob * 6;
		const op = Math.min(1, show * 1.2);
		const cup3d = ZJ.cup3d;
		const has3d = !!cup3d?.ready;
		if (has3d && cup3d && (op > 0 || lastOpacity !== 0)) {
			cup3d.place(cx + spx * 14, cy + bob + spy * 8, h * Math.max(show, 0.0001), rot, op);
		}
		if (!has3d || !root.classList.contains('gl3d')) {
			// Bandingkan dengan DOM: selama cup 3D tampil, opacity foto tidak ikut diperbarui.
			if (fx.style.opacity !== String(op)) fx.style.opacity = String(op);
			const transform = `translate3d(${cx - IW / 2 + spx * 14}px,${cy - IH / 2 + bob + spy * 8}px,0) rotate(${rot}deg) scale(${Math.max(sc, 0.0001)})`;
			if (transform !== lastTransform && op > 0) {
				fx.style.transform = transform;
				lastTransform = transform;
			}
		}
		lastOpacity = op;
		if (!ZJ.reduce && op > 0) wake();
	}
	wake();
}
