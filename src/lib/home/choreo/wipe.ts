import type { PageShim } from '../types.ts';

const FLOW = [
	0.124, 0.347, 0.479, 0.535, 0.532, 0.486, 0.411, 0.32, 0.226, 0.138, 0.066, 0.018, 0.0, 0.018,
	0.076, 0.178, 0.326, 0.477, 0.585, 0.653, 0.684, 0.684, 0.658, 0.614, 0.56, 0.506, 0.46, 0.436,
	0.443, 0.492, 0.595, 0.762, 1.0
];
const PAIRS: Array<[string, string]> = [
	['bukti', 'atas'],
	['outlet', 'menu'],
	['pesan', 'outlet']
];
const SVG_NS = 'http://www.w3.org/2000/svg';
const CREST_STEPS = 48;

interface WipeItem {
	el: HTMLElement;
	pv: HTMLElement;
	sn: HTMLElement;
	dim: HTMLElement;
	crest: SVGSVGElement;
	crestH: number;
	snAbsTop: number;
	top: number;
	on: boolean;
	lastScale: number;
	lastCov?: string;
	wasPassed?: boolean;
}

function buildCrestPath(): string {
	const sampleFlow = (u: number) => {
		const pos = u * 32;
		const i = Math.min(31, Math.floor(pos));
		const t = pos - i;
		const p0 = FLOW[Math.max(0, i - 1)];
		const p1 = FLOW[i];
		const p2 = FLOW[Math.min(32, i + 1)];
		const p3 = FLOW[Math.min(32, i + 2)];
		return (
			p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
		);
	};
	const cmds: string[] = [];
	for (let sIdx = 0; sIdx <= CREST_STEPS; sIdx++) {
		const x = ((sIdx / CREST_STEPS) * 1000).toFixed(1);
		const y = (Math.max(0, Math.min(1, sampleFlow(sIdx / CREST_STEPS))) * 1000).toFixed(1);
		cmds.push(`${sIdx === 0 ? 'M' : 'L'}${x} ${y}`);
	}
	cmds.push('L1000 1006 L0 1006 Z');
	return cmds.join(' ');
}

function clamp(x: number): number {
	return x < 0 ? 0 : x > 1 ? 1 : x;
}

function ease(t: number): number {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	let lo = 0;
	let hi = 1;
	let m: number;
	for (let n = 0; n < 22; n++) {
		m = (lo + hi) / 2;
		const x = 3 * (1 - m) * (1 - m) * m * 0.4 + 3 * (1 - m) * m * m * 0.6 + m * m * m;
		if (x < t) lo = m;
		else hi = m;
	}
	m = (lo + hi) / 2;
	return 3 * (1 - m) * m * m + m * m * m;
}

export function setupWipe(root: HTMLElement, sh: PageShim): void {
	const ZJ = window.ZJ;
	// Di HP section digulir biasa dengan tepi gelombang diam (section-viewport-guards.css).
	if (innerWidth <= 820 || ZJ.reduce || /[?&]still=/.test(location.search)) return;
	const { addEventListener, requestAnimationFrame, setTimeout } = sh;
	ZJ.FLOW = FLOW;
	ZJ.nativeWipeActive = false;
	ZJ.wipeActive = PAIRS.length > 0;
	if (!PAIRS.length) return;

	const crestPathD = buildCrestPath();
	const W = PAIRS.map(([nextId, prevId]): WipeItem | null => {
		const el = document.getElementById(nextId);
		const pv = document.getElementById(prevId);
		if (!el || !pv || !el.parentNode) return null;
		const sn = document.createElement('i');
		sn.setAttribute('aria-hidden', 'true');
		sn.className = 'z-wipe-lead';
		el.parentNode.insertBefore(sn, el);
		const dim = document.createElement('div');
		dim.className = 'stk-dim';
		dim.setAttribute('aria-hidden', 'true');
		pv.appendChild(dim);
		const crest = document.createElementNS(SVG_NS, 'svg');
		crest.setAttribute('class', 'z-wipe-crest');
		crest.setAttribute('viewBox', '0 0 1000 1000');
		crest.setAttribute('preserveAspectRatio', 'none');
		crest.setAttribute('aria-hidden', 'true');
		const path = document.createElementNS(SVG_NS, 'path');
		path.setAttribute('d', crestPathD);
		crest.appendChild(path);
		el.insertBefore(crest, el.firstChild);
		sh.onDestroy(() => {
			dim.remove();
			sn.remove();
			crest.remove();
			pv.classList.remove('stk');
			pv.style.position = '';
			pv.style.top = '';
			pv.style.visibility = '';
		});
		return { el, pv, sn, dim, crest, crestH: 240, snAbsTop: 0, top: 0, on: false, lastScale: -1 };
	}).filter((item): item is WipeItem => item !== null);

	let maxSnAbsTop = 0;
	const sentinels: Record<string, number> = {};
	ZJ.wipeSentinels = sentinels;
	const pin = () => {
		const vh = innerHeight;
		const sy = scrollY;
		maxSnAbsTop = 0;
		W.forEach((o) => {
			o.pv.classList.add('stk');
			o.pv.style.position = 'sticky';
		});
		W.forEach((o) => {
			o.top = Math.min(0, vh - o.pv.offsetHeight);
			// Penempatan cup memakai ujung section yang keluar. Wave mulai setelah ruang baca.
			const lead = o.sn.getBoundingClientRect();
			sentinels[o.pv.id] = lead.top + sy;
			o.snAbsTop = lead.bottom + sy;
			o.crestH = o.crest.getBoundingClientRect().height;
			if (o.snAbsTop > maxSnAbsTop) maxSnAbsTop = o.snAbsTop;
		});
		W.forEach((o) => {
			o.pv.style.top = `${o.top}px`;
		});
	};
	pin();
	const pinResize = new ResizeObserver(pin);
	pinResize.observe(root);
	sh.onDestroy(() => pinResize.disconnect());
	addEventListener('resize', pin);
	addEventListener('load', pin);
	setTimeout(pin, 1200);

	let allPassed = false;
	let wasWiping = false;
	function tick() {
		const vh = innerHeight;
		if (allPassed && scrollY > maxSnAbsTop + vh) return;
		const passedMap = (ZJ.passed = ZJ.passed || {});
		ZJ.native = false;
		ZJ.wipe = null;
		let everyPassed = true;
		let passedChanged = false;
		for (const o of W) {
			const nt = o.snAbsTop - scrollY;
			const covStr = ((1 - clamp(nt / vh)) * 0.5).toFixed(3);
			if (covStr !== o.lastCov) {
				o.lastCov = covStr;
				o.dim.style.opacity = covStr;
			}
			const passed = nt <= 0.5;
			passedMap[o.pv.id] = passed;
			if (!passed) everyPassed = false;
			if (passed !== o.wasPassed) {
				o.wasPassed = passed;
				o.pv.style.visibility = passed ? 'hidden' : '';
				passedChanged = true;
			}
			if (nt >= vh || nt <= 0.5) {
				if (o.on) {
					o.crest.style.visibility = 'hidden';
					o.crest.style.transform = `translate3d(0,${o.crestH.toFixed(0)}px,0)`;
					o.lastScale = -1;
					o.on = false;
				}
				continue;
			}
			const rawP = clamp((vh - nt) / vh);
			const e = ease(clamp((vh - nt) / (vh * 0.92)));
			const st = clamp(rawP / 0.68);
			const s = 1 - (1 - st) * (1 - st);
			ZJ.wipe = { n: o.el.id, e, A: o.crestH * s, vh, nt };
			if (!o.on) {
				o.crest.style.visibility = 'visible';
				o.on = true;
			}
			if (Math.abs(s - o.lastScale) > 0.002) {
				o.lastScale = s;
				o.crest.style.transform = `translate3d(0,${((1 - s) * o.crestH).toFixed(1)}px,0)`;
			}
		}
		allPassed = everyPassed;
		const nowWiping = !!ZJ.wipe;
		if (passedChanged && ZJ.wakeScenes) ZJ.wakeScenes();
		if ((passedChanged || nowWiping !== wasWiping) && ZJ.wakeCup) ZJ.wakeCup();
		wasWiping = nowWiping;
	}

	window.ZJ.syncWipe = tick;
	let busy = false;
	const req = () => {
		if (busy || ZJ.lenis?.isSmooth) return;
		busy = true;
		requestAnimationFrame(() => {
			busy = false;
			tick();
		});
	};
	addEventListener('scroll', req, { passive: true });
	addEventListener('resize', req);
	tick();
}
