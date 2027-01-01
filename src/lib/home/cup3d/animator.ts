import * as THREE from 'three';
import { FOV } from './materials.ts';
import { TOP_UNIFORMS } from './flavors.ts';
import { attachHeroDrag, renderCupScissor, syncToppingGroup } from './animator-helpers.ts';
import { createPrewarmScheduler } from './prewarm.ts';
import type { CupAnimatorCtx, CupWant, ScissorRect } from './types.ts';

export function createCupAnimator(ctx: CupAnimatorCtx) {
	const {
		shim,
		ZJ,
		canvas,
		renderer,
		scene,
		cam,
		pivot,
		tilt,
		spin,
		sun,
		juiceMat,
		juiceU,
		kocokTop,
		babyTop,
		target,
		getTopWant,
		getFit,
		isReady,
		ensureFlavorAssets,
		hidden,
		reduce,
		showPhoto
	} = ctx;
	const { addEventListener, requestAnimationFrame, docAdd } = shim;

	let innerWidth = ZJ.width ?? window.innerWidth;
	const canvasHeight = () =>
		ZJ.height ?? (('clientHeight' in canvas && canvas.clientHeight) || window.innerHeight);
	let innerHeight = canvasHeight();
	const want: CupWant = { x: innerWidth * 0.7, y: innerHeight * 0.6, h: 0, r: 0, o: 0 };
	let drag = 0;
	let dragV = 0;
	let dragging = false;
	let ang = reduce ? 0 : -Math.PI * 2;
	let heroHeight = innerHeight;
	let prevScissor: ScissorRect | null = null;

	const hero = attachHeroDrag(
		shim,
		{
			current: () => drag,
			start: () => {
				dragging = true;
				dragV = 0;
			},
			move: (nd) => {
				dragV = nd - drag;
				drag = nd;
			}
		},
		() => {
			dragging = false;
		}
	);
	if (!shim.state && hero) {
		const heroLayout = new ResizeObserver(() => {
			heroHeight = hero.offsetHeight || innerHeight;
		});
		heroLayout.observe(hero);
		shim.onDestroy(() => heroLayout.disconnect());
	}

	let sized = '';
	function resize() {
		innerWidth = ZJ.width ?? window.innerWidth;
		innerHeight = canvasHeight();
		heroHeight = ZJ.heroHeight || hero?.offsetHeight || innerHeight;
		// Menyetel ukuran mengosongkan kanvas, jadi lewati bila tidak berubah.
		const size = innerWidth + 'x' + innerHeight;
		if (size === sized) return;
		// Safari iPhone mengosongkan kanvas yang berganti ukuran (layar diputar): pakai cup foto.
		// Di worker, hero-renderer.ts yang melakukannya.
		if (isReady() && !shim.state && matchMedia('(pointer: coarse)').matches) return showPhoto();
		sized = size;
		renderer.setSize(innerWidth, innerHeight, false);
		renderer.setScissorTest(false);
		renderer.clear();
		prevScissor = null;
		const D = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
		cam.aspect = innerWidth / innerHeight;
		cam.near = D * 0.2;
		cam.far = D * 4;
		cam.position.set(innerWidth / 2, -innerHeight / 2, D);
		cam.lookAt(innerWidth / 2, -innerHeight / 2, 0);
		cam.updateProjectionMatrix();
	}

	// Setelah lewat hero, worker tidak lagi mendapat kabar scroll, jadi cup yang tersembunyi tidak boleh dihitung idle.
	const prewarm = createPrewarmScheduler(
		shim,
		ZJ,
		() => hidden() || want.o < 0.01,
		ensureFlavorAssets
	);
	const t0 = performance.now();
	let last: number | null = null;
	let prevAng: number | null = null;
	let slosh = 0;
	let sloshV = 0;
	let heavySlosh = 0;
	let heavySloshV = 0;
	let avoSlosh = 0;
	let avoSloshV = 0;
	let paintedOpacity = -1;
	let canvasVisible = true;
	let frameRequest = 0;
	let frame = 0;
	const seen = { x: 0, y: 0, h: 0, o: 0, s: 0, ang: NaN, slosh: NaN, pitch: NaN };

	const wake = () => {
		if (isReady() && !frameRequest && !hidden() && !ZJ.lenis?.isSmooth) {
			frameRequest = requestAnimationFrame(tick);
		}
	};

	function tick(now: number) {
		frameRequest = 0;
		if (hidden()) return;
		const showCanvas = want.o >= 0.01;
		if (showCanvas !== canvasVisible) {
			if (!shim.state && 'style' in canvas)
				canvas.style.visibility = showCanvas ? 'visible' : 'hidden';
			canvasVisible = showCanvas;
			if (!showCanvas) prevScissor = null;
		}
		if (want.o !== paintedOpacity) {
			if (!shim.state && 'style' in canvas) canvas.style.opacity = String(want.o);
			paintedOpacity = want.o;
		}
		if (!showCanvas) {
			last = prevAng = null;
			slosh = sloshV = heavySlosh = heavySloshV = avoSlosh = avoSloshV = 0;
			return;
		}
		wake();
		const dt = last === null ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!dragging) {
			drag += dragV * (dt * 60);
			dragV *= Math.pow(0.93, dt * 60);
			if (Math.abs(dragV) < 1e-4) dragV = 0;
			if (!dragV) {
				const home = Math.round(drag / (Math.PI * 2)) * Math.PI * 2;
				drag += (home - drag) * (1 - Math.exp(-dt * 1.6));
			}
		}
		const sway = reduce ? 0 : Math.sin(((now - t0) / 1000) * 0.7) * 0.07;
		const goal =
			Math.PI * 2 * Math.min(1, Math.max(0, (ZJ.scrollY ?? window.scrollY) / heroHeight)) +
			drag +
			sway;
		ang += (goal - ang) * (1 - Math.exp(-dt * (reduce ? 60 : 3.2)));
		spin.rotation.y = ang;
		const vel = prevAng === null ? 0 : (ang - prevAng) / Math.max(dt, 1e-3);
		prevAng = ang;
		if (!reduce) {
			const drive = Math.max(-6, Math.min(6, vel));
			sloshV += ((drive * 0.22 - slosh) * 22 - sloshV * 3.2) * dt;
			slosh += sloshV * dt;
			heavySloshV += ((drive * 0.26 - heavySlosh) * 7.2 - heavySloshV * 4.1) * dt;
			heavySlosh += heavySloshV * dt;
			avoSloshV += ((drive * 0.22 - avoSlosh) * 4.2 - avoSloshV * 4.8) * dt;
			avoSlosh += avoSloshV * dt;
		}
		juiceU.uSlosh.value = Math.max(-0.9, Math.min(0.9, slosh));
		juiceU.uHeavySlosh.value = Math.max(-0.9, Math.min(0.9, heavySlosh));
		juiceU.uAvoSlosh.value = Math.max(-0.9, Math.min(0.9, avoSlosh));
		juiceU.uTime.value = reduce ? 0 : (now - t0) / 1000;

		const topWant = getTopWant();
		juiceMat.color.lerp(target, Math.min(1, dt * 6));
		const f = Math.min(1, dt * 4);
		for (const [k, uKey] of TOP_UNIFORMS)
			juiceU[uKey].value += (topWant[k] - juiceU[uKey].value) * f;
		syncToppingGroup(kocokTop, juiceU.uMilo.value, 0.48, 0.056, juiceU, reduce);
		syncToppingGroup(babyTop, juiceU.uWhip.value, 0.45, 0.052, juiceU, reduce);
		juiceMat.emissive.copy(juiceMat.color);

		const fit = getFit();
		const s = want.h > 0 ? (want.h * 0.97) / fit.h : 0.0001;
		pivot.position.set(want.x, -want.y - fit.cy * s, 0);
		pivot.scale.setScalar(s);
		const sc = sun.shadow.camera;
		const e = 1.3 * s;
		if (Math.abs(sc.right - e) > 1e-3) {
			sc.left = -e;
			sc.right = e;
			sc.top = e;
			sc.bottom = -e;
			sc.near = 0.05 * s;
			sc.far = 6 * s;
			sc.updateProjectionMatrix();
			sun.shadow.normalBias = 0.01 * s;
		}
		pivot.rotation.z = -THREE.MathUtils.degToRad(want.r);
		frame++;
		const moved =
			Math.abs(want.x - seen.x) + Math.abs(want.y - seen.y) + Math.abs(want.h - seen.h) > 0.8 ||
			Math.abs(want.o - seen.o) > 0.004;
		const tint =
			Math.abs(juiceMat.color.r - target.r) +
				Math.abs(juiceMat.color.g - target.g) +
				Math.abs(juiceMat.color.b - target.b) >
			0.004;
		const busy =
			moved ||
			tint ||
			Math.abs(vel) > 0.12 ||
			Math.abs(sloshV) > 0.02 ||
			Math.abs(heavySloshV) > 0.015 ||
			Math.abs(avoSloshV) > 0.015 ||
			dragging ||
			frame < 2;
		if (!busy && frame & 1) return;
		const shadowDirty =
			frame === 1 ||
			(!ZJ.wipe &&
				(Math.abs(ang - seen.ang) > 0.12 ||
					Math.abs(tilt.rotation.x - seen.pitch) > 0.04 ||
					Math.abs(s - seen.s) > 0.02 ||
					Math.abs(slosh - seen.slosh) > 0.14));
		if (shadowDirty) {
			renderer.shadowMap.needsUpdate = true;
			seen.ang = ang;
			seen.pitch = tilt.rotation.x;
			seen.s = s;
			seen.slosh = slosh;
		}
		seen.x = want.x;
		seen.y = want.y;
		seen.h = want.h;
		seen.o = want.o;
		prevScissor = renderCupScissor(
			renderer,
			scene,
			cam,
			want,
			innerWidth,
			innerHeight,
			prevScissor
		);
		if (frame === 1) {
			if (shim.state) shim.onPaint?.();
			else shim.root?.classList.add('gl3d');
		}
	}

	resize();
	addEventListener('resize', () => {
		resize();
		wake();
	});
	docAdd('visibilitychange', () => {
		last = null;
		wake();
	});

	return {
		wake,
		schedulePrewarm: prewarm.start,
		place(x: number, y: number, h: number, r: number, o: number) {
			want.x = x;
			want.y = y;
			want.h = h;
			want.r = r;
			want.o = o;
			wake();
		},
		sync(now: number) {
			if (!isReady() || hidden()) return;
			if (frameRequest) {
				self.cancelAnimationFrame(frameRequest);
				frameRequest = 0;
			}
			tick(now);
		},
		spinTurn() {
			ang -= Math.PI * 2;
		},
		cancel() {
			if (frameRequest) {
				self.cancelAnimationFrame(frameRequest);
				frameRequest = 0;
			}
			prewarm.cancel();
		}
	};
}
