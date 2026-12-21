import type { Map as LibreMap } from 'maplibre-gl';

export interface ParallaxState {
	map: LibreMap | undefined;
	disposed: boolean;
	mapVisible: boolean;
	reducedMotion: boolean;
	tilted: boolean;
	userInteracting: boolean;
	status: 'idle' | 'loading' | 'ready' | 'error';
	stageEl: HTMLDivElement | undefined;
	sheenEl: HTMLDivElement | undefined;
}

export function createMapParallax(
	getState: () => ParallaxState,
	setMapMoving: (moving: boolean) => void
) {
	let baseBearing = -12;
	let basePitch = 34;
	let parallaxRaf = 0;
	let targetNx = 0;
	let targetNy = 0;
	let curNx = 0;
	let curNy = 0;
	let lastJumpBearing = NaN;
	let lastJumpPitch = NaN;
	let lastJumpAt = 0;
	let stageRect: DOMRect | null = null;

	function stop() {
		if (parallaxRaf) cancelAnimationFrame(parallaxRaf);
		parallaxRaf = 0;
		lastJumpBearing = NaN;
		lastJumpPitch = NaN;
		lastJumpAt = 0;
	}

	function tick(now = performance.now()) {
		parallaxRaf = 0;
		const { map, disposed, mapVisible, reducedMotion, tilted, userInteracting, status, sheenEl } =
			getState();
		if (
			!map ||
			disposed ||
			!mapVisible ||
			reducedMotion ||
			!tilted ||
			userInteracting ||
			status !== 'ready'
		) {
			setMapMoving(false);
			return;
		}
		curNx += (targetNx - curNx) * 0.08;
		curNy += (targetNy - curNy) * 0.08;
		if (sheenEl) {
			sheenEl.style.transform = `translate3d(${(curNx * 22).toFixed(2)}%, ${(curNy * 14).toFixed(2)}%, 0)`;
		}
		const nextBearing = baseBearing + curNx * 3.2;
		const nextPitch = Math.max(16, Math.min(48, basePitch - curNy * 2));
		if (
			now - lastJumpAt >= 32 &&
			(Number.isNaN(lastJumpBearing) ||
				Math.abs(nextBearing - lastJumpBearing) > 0.16 ||
				Math.abs(nextPitch - lastJumpPitch) > 0.16)
		) {
			lastJumpAt = now;
			lastJumpBearing = nextBearing;
			lastJumpPitch = nextPitch;
			map.jumpTo({ bearing: nextBearing, pitch: nextPitch });
		}
		if (Math.abs(targetNx - curNx) > 0.004 || Math.abs(targetNy - curNy) > 0.004) {
			parallaxRaf = requestAnimationFrame(tick);
		} else {
			setMapMoving(false);
		}
	}

	function handlePointerEnter() {
		const { stageEl } = getState();
		stageRect = stageEl ? stageEl.getBoundingClientRect() : null;
	}

	function handlePointerMove(event: PointerEvent) {
		const { mapVisible, reducedMotion, tilted, userInteracting, status, stageEl } = getState();
		if (event.pointerType !== 'mouse' || !mapVisible || reducedMotion || !tilted || userInteracting)
			return;
		const rect = stageRect ?? (stageRect = stageEl?.getBoundingClientRect() ?? null);
		if (!rect || !rect.width || !rect.height) return;
		targetNx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
		targetNy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
		if (!parallaxRaf && status === 'ready') {
			setMapMoving(true);
			parallaxRaf = requestAnimationFrame(tick);
		}
	}

	function handlePointerLeave() {
		stageRect = null;
		const { reducedMotion, tilted, userInteracting, status, mapVisible } = getState();
		if (reducedMotion || !tilted || userInteracting) return;
		targetNx = 0;
		targetNy = 0;
		if (!parallaxRaf && status === 'ready' && mapVisible) {
			setMapMoving(true);
			parallaxRaf = requestAnimationFrame(tick);
		}
	}

	return {
		stop,
		resetOffset: () => {
			curNx = 0;
			curNy = 0;
		},
		setBase: (pitch: number, bearing: number) => {
			basePitch = pitch;
			baseBearing = bearing;
		},
		getBase: () => ({ pitch: basePitch, bearing: baseBearing }),
		clearRect: () => {
			stageRect = null;
		},
		hasRaf: () => parallaxRaf !== 0,
		handlePointerEnter,
		handlePointerMove,
		handlePointerLeave
	};
}
