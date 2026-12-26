export interface LiquidPiece {
	el: HTMLElement;
	x: number;
	y: number;
}

export interface LiquidDrop {
	el: HTMLElement;
	dx: number;
	dy: number;
	x: number;
	y: number;
	r: number;
	bend: number;
	opacity: number;
	scale: number;
}

export const LIQUID_NAV_LINKS = [
	{ href: '/menu', label: 'Menu' },
	{ href: '/locations', label: 'Outlet' },
	{ href: '/group', label: 'Pesan Rame-Rame' },
	{ href: '/cart', label: 'Keranjang' }
] as const;

export function ease(from: number, to: number, value: number) {
	const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
}

export function computeLiquidDrops(
	pieces: LiquidPiece[],
	origin: { x: number; y: number },
	amount: number
): LiquidDrop[] {
	return pieces.map(({ el, x, y }, index) => {
		const order = index / Math.max(1, pieces.length - 1);
		const delay = (1 - order) * 0.22;
		const t = ease(0.01 + delay, 0.73 + delay, amount);
		const move = ease(0.12, 0.98, t);
		const bend = Math.sin(move * Math.PI);
		const dx = (origin.x - x) * move;
		const dy = (origin.y - y) * move + bend * (9 + 5 * Math.sin(order * 7));
		const r = (11 - 4 * order) * ease(0.08, 0.44, t) * (1 - ease(0.79, 1, t));
		return {
			el,
			dx,
			dy,
			x: x + dx,
			y: y + dy,
			r,
			bend,
			opacity: 1 - ease(0.03, 0.46, t),
			scale: 1 - 0.86 * ease(0.02, 0.6, t)
		};
	});
}

export function dropPath(x: number, y: number, r: number, bend: number) {
	const rx = r * (1 + 0.45 * bend);
	const tail = r * (1.85 + 1.25 * bend);
	return (
		`M${(x + rx).toFixed(1)} ${y.toFixed(1)}` +
		`C${(x + rx).toFixed(1)} ${(y + r * 0.62).toFixed(1)} ${(x + rx * 0.25).toFixed(1)} ${(y + r).toFixed(1)} ${(x - r * 0.2).toFixed(1)} ${(y + r * 0.92).toFixed(1)}` +
		`C${(x - r * 0.95).toFixed(1)} ${(y + r * 0.78).toFixed(1)} ${(x - tail * 0.7).toFixed(1)} ${(y + r * 0.22).toFixed(1)} ${(x - tail).toFixed(1)} ${y.toFixed(1)}` +
		`C${(x - tail * 0.7).toFixed(1)} ${(y - r * 0.22).toFixed(1)} ${(x - r * 0.95).toFixed(1)} ${(y - r * 0.78).toFixed(1)} ${(x - r * 0.2).toFixed(1)} ${(y - r * 0.92).toFixed(1)}` +
		`C${(x + rx * 0.25).toFixed(1)} ${(y - r).toFixed(1)} ${(x + rx).toFixed(1)} ${(y - r * 0.62).toFixed(1)} ${(x + rx).toFixed(1)} ${y.toFixed(1)}Z`
	);
}

/** Amati item header yang tidak di-transform saat trigger terpasang atau berubah ukuran, tidak pernah pada frame scroll. */
export function observeLiquidRow(
	triggerEl: HTMLButtonElement,
	onMeasure: (data: {
		reduced: boolean;
		origin: { x: number; y: number };
		pieces: LiquidPiece[];
	}) => void
): (() => void) | undefined {
	const row = triggerEl.offsetParent as HTMLElement | null;
	if (!row) return;
	const sources = [...row.querySelectorAll<HTMLElement>('[data-liquid], [data-liquid-links] a')];
	const media = window.matchMedia('(prefers-reduced-motion: reduce)');
	function measure() {
		onMeasure({
			reduced: media.matches,
			origin: {
				x: triggerEl.offsetLeft + triggerEl.offsetWidth / 2,
				y: triggerEl.offsetTop + triggerEl.offsetHeight / 2
			},
			pieces: sources
				.filter((el) => el.offsetWidth > 0)
				.map((el) => ({
					el,
					x: el.offsetLeft + el.offsetWidth / 2,
					y: el.offsetTop + el.offsetHeight / 2
				}))
		});
	}
	const observer = new ResizeObserver(measure);
	for (const el of [row, triggerEl, ...sources]) observer.observe(el);
	media.addEventListener('change', measure);
	// Posisi apel ikut lebar layar, sedangkan baris header berhenti di 72rem.
	window.addEventListener('resize', measure);
	measure();
	return () => {
		observer.disconnect();
		media.removeEventListener('change', measure);
		window.removeEventListener('resize', measure);
		for (const el of sources) {
			el.inert = false;
			for (const prop of ['transform', 'opacity', 'transition', 'pointer-events'])
				el.style.removeProperty(prop);
		}
	};
}

export function applyLiquidDropStyles(
	trigger: HTMLButtonElement,
	drops: LiquidDrop[],
	isDesktop: boolean,
	merged: boolean,
	amount: number,
	moving: boolean
): void {
	for (const { el, dx, dy, opacity, scale } of drops) {
		const unavailable =
			isDesktop && el.parentElement === trigger.parentElement ? merged : opacity < 0.55;
		if (unavailable && el === document.activeElement) trigger.focus({ preventScroll: true });
		if (el.inert !== unavailable) el.inert = unavailable;
		const nextPe = unavailable ? 'none' : '';
		if (el.style.pointerEvents !== nextPe) el.style.pointerEvents = nextPe;
		const nextTr = amount ? 'none' : '';
		if (el.style.transition !== nextTr) el.style.transition = nextTr;
		const nextOp = amount ? opacity.toFixed(3) : '';
		if (el.style.opacity !== nextOp) el.style.opacity = nextOp;
		const nextTf = moving
			? `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${scale.toFixed(3)})`
			: '';
		if (el.style.transform !== nextTf) el.style.transform = nextTf;
	}
}
