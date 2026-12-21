import type { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { JuiceUniforms, Shim } from '../types.ts';
import { LQ } from './materials.ts';
import type { CupWant, ScissorRect } from './types.ts';

interface DragHandlers {
	current: () => number;
	start: () => void;
	move: (nd: number) => void;
}

export function attachHeroDrag(
	shim: Shim,
	onDrag: DragHandlers,
	onEnd: () => void
): HTMLElement | null {
	const hero: EventTarget | null = shim.state ? self : document.querySelector('.hero');
	if (!hero) return null;
	let down: { x: number; d: number } | null = null;
	hero.addEventListener('pointerdown', (e) => {
		const pe = e as PointerEvent;
		const target = pe.target as Element | null;
		if (!shim.state && target?.closest?.('a,button')) return;
		down = { x: pe.clientX, d: onDrag.current() };
		onDrag.start();
	});
	shim.addEventListener(
		'pointermove',
		(e) => {
			if (!down) return;
			onDrag.move(down.d + ((e as PointerEvent).clientX - down.x) * 0.012);
		},
		{ passive: true }
	);
	const release = () => {
		down = null;
		onEnd();
	};
	shim.addEventListener('pointerup', release);
	shim.addEventListener('pointercancel', release);
	return shim.state ? null : (hero as HTMLElement);
}

export function syncToppingGroup(
	group: Group,
	val: number,
	freq: number,
	tiltGain: number,
	juiceU: JuiceUniforms,
	reduceMotion: boolean
): void {
	group.visible = val > 0.01;
	if (!group.visible) return;
	const bob = reduceMotion ? 0 : Math.sin(juiceU.uTime.value * freq) * 0.002 * val;
	const tAng = juiceU.uHeavySlosh.value * tiltGain * val;
	group.scale.y = val;
	group.rotation.z = tAng;
	group.position.x = Math.sin(tAng) * LQ.YT * val;
	group.position.y = LQ.YT * (1 - Math.cos(tAng) * val) + bob;
}

export function renderCupScissor(
	renderer: WebGLRenderer,
	scene: Scene,
	cam: PerspectiveCamera,
	want: CupWant,
	innerWidth: number,
	innerHeight: number,
	prevScissor: ScissorRect | null
): ScissorRect {
	const halfW = Math.max(want.h * 0.42, 140);
	const x0 = Math.max(0, Math.floor(want.x - halfW));
	const x1 = Math.min(innerWidth, Math.ceil(want.x + halfW));
	const y0 = Math.max(0, innerHeight - Math.ceil(want.y + Math.max(want.h * 0.56, 155)));
	const y1 = Math.min(innerHeight, innerHeight - Math.floor(want.y - Math.max(want.h * 0.54, 150)));
	const ux0 = prevScissor ? Math.min(x0, prevScissor.x0) : 0;
	const uy0 = prevScissor ? Math.min(y0, prevScissor.y0) : 0;
	const ux1 = prevScissor ? Math.max(x1, prevScissor.x1) : innerWidth;
	const uy1 = prevScissor ? Math.max(y1, prevScissor.y1) : innerHeight;
	if (ux1 > ux0 && uy1 > uy0) {
		renderer.setScissorTest(true);
		renderer.setScissor(ux0, uy0, ux1 - ux0, uy1 - uy0);
		renderer.render(scene, cam);
	}
	return { x0, y0, x1, y1 };
}
