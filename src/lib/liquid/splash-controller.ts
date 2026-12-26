// Live WebGL2 render loop, adaptive resolution, and pointer disturbance controller.
import { WaveRenderer } from './wave';
import { CAM, FWD, RIGHT, UP, computeSplashFraming, smooth } from './splash-camera';

export interface SplashConfig {
	safeProgress: number;
	anchorX: number;
	anchorY: number;
	size: number;
	maxLevel: number;
	minSwell: number;
	spray: boolean;
	dye?: [number, number, number];
	fade?: { color: [number, number, number]; height: number };
	oncovered?: (covered: boolean) => void;
}

export interface LiveSplashOptions {
	coarse: boolean;
	motion: MediaQueryList;
	reduced: boolean;
	getConfig: () => SplashConfig;
	onFallback: () => void;
}

export async function startLiveSplash(
	el: HTMLCanvasElement,
	opts: LiveSplashOptions
): Promise<(() => void) | null> {
	const initial = opts.getConfig();
	const renderer = await WaveRenderer.create(el, opts.coarse, initial.spray);
	if (!renderer) {
		opts.onFallback();
		return null;
	}
	renderer.spray = initial.spray;

	let rect = el.getBoundingClientRect();
	let rectDirty = false;
	const MIN_SCALE = 0.55;
	let ceiling = 1;
	let scale = ceiling;
	let backingH = 2;
	let focal = 1.7;
	let cx = 1;
	let cy = 0.6;
	const pointer = { x: -9, y: -9, vx: 0, vy: 0, active: false, stamp: 0 };
	let visible = false;
	let raf = 0;
	let last = performance.now();
	let slowFrames = 0;
	let frames = 0;
	let wasCovered = false;
	let prevProgress = initial.safeProgress;
	let animatedProgress = initial.safeProgress;
	let scrollVel = 0;
	let lag = 0;
	let lastDisturbance = 0;
	let lastDrawn = -1;
	let elapsed = 0;
	let stopped = false;
	let overloadedFrames = 0;

	const layout = () => {
		const cfg = opts.getConfig();
		rect = el.getBoundingClientRect();
		rectDirty = false;
		const framing = computeSplashFraming(
			rect,
			devicePixelRatio,
			scale,
			opts.coarse,
			cfg.size,
			cfg.anchorX,
			cfg.anchorY
		);
		backingH = framing.backing.height;
		renderer.resize(framing.backing.width, backingH);
		focal = framing.focal;
		cx = framing.cx;
		cy = framing.cy;
		lastDrawn = -1;
	};

	const toWorld = (clientX: number, clientY: number, timeStamp: number) => {
		if (rectDirty) {
			rect = el.getBoundingClientRect();
			rectDirty = false;
		}
		const h = Math.max(1, rect.height);
		const x = (clientX - rect.left) / h;
		const y = (clientY - rect.top) / h;
		const dt = Math.max(8, timeStamp - (pointer.stamp || timeStamp - 16)) / 1000;
		if (pointer.active) {
			pointer.vx = Math.max(-4, Math.min(4, (x - pointer.x) / dt));
			pointer.vy = Math.max(-4, Math.min(4, (y - pointer.y) / dt));
		}
		pointer.x = x;
		pointer.y = y;
		pointer.active = true;
		pointer.stamp = timeStamp;
		if (!opts.reduced && visible && timeStamp - lastDisturbance >= 33 && y > 0.3 && y < 1) {
			renderer.disturbAt(
				(clientX - rect.left) / Math.max(1, rect.width),
				y,
				Math.min(0.35, 0.05 + Math.hypot(pointer.vx, pointer.vy) * 0.08)
			);
			lastDisturbance = timeStamp;
		}
	};
	const onPointer = (event: PointerEvent) => toWorld(event.clientX, event.clientY, event.timeStamp);
	const onDown = (event: PointerEvent) => {
		if (opts.reduced || !visible || event.button > 0) return;
		onPointer(event);
		if (pointer.y > 0.3 && pointer.y < 1) {
			renderer.disturbAt((event.clientX - rect.left) / Math.max(1, rect.width), pointer.y, 0.9);
		}
	};
	const onTouch = (event: TouchEvent) => {
		const touch = event.touches[0];
		if (touch) toWorld(touch.clientX, touch.clientY, event.timeStamp);
	};
	const release = () => {
		pointer.active = false;
		pointer.vx = pointer.vy = 0;
	};

	const fallback = () => {
		stopped = true;
		cancelAnimationFrame(raf);
		raf = 0;
		opts.onFallback();
	};

	const tick = (now: number) => {
		raf = 0;
		if (stopped || !visible || document.hidden) return;
		const dtMs = now - last;
		const frameInterval = 1000 / 60;
		if (dtMs < frameInterval - 0.75) {
			raf = requestAnimationFrame(tick);
			return;
		}
		last = now;
		overloadedFrames = dtMs > 100 ? overloadedFrames + 1 : Math.max(0, overloadedFrames - 1);
		if (overloadedFrames >= 8) {
			fallback();
			return;
		}
		const cfg = opts.getConfig();
		const seconds = Math.min(0.05, Math.max(0.001, dtMs / 1000));
		animatedProgress += (cfg.safeProgress - animatedProgress) * (1 - Math.exp(-12 * seconds));
		if (Math.abs(cfg.safeProgress - animatedProgress) < 0.0001) animatedProgress = cfg.safeProgress;
		const p = animatedProgress;
		if (opts.reduced && p === lastDrawn) return;
		lastDrawn = p;

		frames++;
		if (dtMs > frameInterval * 1.8) slowFrames++;
		if (frames >= 30) {
			if (slowFrames > 8 && scale > MIN_SCALE) {
				ceiling = Math.max(MIN_SCALE, scale * 0.95);
				scale = Math.max(MIN_SCALE, scale * 0.85);
				layout();
			} else if (slowFrames < 3 && scale < ceiling) {
				scale = Math.min(ceiling, scale * 1.1);
				layout();
			}
			frames = slowFrames = 0;
		}

		const dt = opts.reduced ? 0 : Math.min(dtMs, 50) / 1000;
		elapsed += dt * (1 + Math.min(1.5, Math.abs(scrollVel) * 1.5));
		const time = opts.reduced ? 2 : elapsed;
		scrollVel += ((p - prevProgress) / seconds - scrollVel) * (1 - Math.exp(-12 * seconds));
		prevProgress = p;
		if (Math.abs(scrollVel) < 1e-4) scrollVel = 0;
		const kick = Math.max(-1.2, Math.min(1.2, scrollVel));
		lag += (kick * 0.065 - lag) * (1 - Math.exp(-6 * dt));

		const swell = smooth(0.02, 0.5, p);
		const h = Math.min(1.4, Math.max(cfg.minSwell, swell) + Math.min(0.5, Math.abs(kick) * 0.5));
		const level = cfg.maxLevel * smooth(0.1, 1, p);
		pointer.vx *= 0.85;
		pointer.vy *= 0.85;

		renderer.render({
			principal: [cx * backingH, (1 - cy) * backingH],
			focal,
			cam: CAM,
			right: RIGHT,
			up: UP,
			fwd: FWD,
			time,
			h,
			lag: Math.max(-0.35, lag),
			level,
			dye: cfg.dye,
			fade: cfg.fade
		});

		const covered = level > 6.6;
		if (covered !== wasCovered) {
			wasCovered = covered;
			cfg.oncovered?.(covered);
		}
		if (!covered || animatedProgress !== cfg.safeProgress) raf = requestAnimationFrame(tick);
	};

	const resume = () => {
		if (!stopped && !raf && visible && !document.hidden) {
			last = performance.now();
			raf = requestAnimationFrame(tick);
		}
	};
	const onContextLost = (event: Event) => {
		event.preventDefault();
		fallback();
	};
	const onMotionChange = () => {
		if (opts.motion.matches) fallback();
	};
	const resizeObserver = new ResizeObserver(() => {
		layout();
		resume();
	});
	resizeObserver.observe(el);
	const io = new IntersectionObserver((entries) => {
		visible = entries.some((entry) => entry.isIntersecting);
		resume();
	});
	io.observe(el);
	const onScroll = () => {
		if (!visible) return;
		rectDirty = true;
		resume();
	};

	layout();
	window.addEventListener('pointermove', onPointer, { passive: true });
	window.addEventListener('pointerdown', onDown, { passive: true });
	window.addEventListener('touchmove', onTouch, { passive: true });
	window.addEventListener('touchend', release, { passive: true });
	window.addEventListener('pointercancel', release, { passive: true });
	window.addEventListener('blur', release);
	document.documentElement.addEventListener('pointerleave', release);
	window.addEventListener('scroll', onScroll, { passive: true });
	document.addEventListener('visibilitychange', resume);
	el.addEventListener('webglcontextlost', onContextLost);
	opts.motion.addEventListener('change', onMotionChange);
	resume();

	return () => {
		cancelAnimationFrame(raf);
		resizeObserver.disconnect();
		io.disconnect();
		window.removeEventListener('pointermove', onPointer);
		window.removeEventListener('pointerdown', onDown);
		window.removeEventListener('touchmove', onTouch);
		window.removeEventListener('touchend', release);
		window.removeEventListener('pointercancel', release);
		window.removeEventListener('blur', release);
		document.documentElement.removeEventListener('pointerleave', release);
		window.removeEventListener('scroll', onScroll);
		document.removeEventListener('visibilitychange', resume);
		el.removeEventListener('webglcontextlost', onContextLost);
		opts.motion.removeEventListener('change', onMotionChange);
		window.setTimeout(() => renderer.dispose(), 0);
	};
}
