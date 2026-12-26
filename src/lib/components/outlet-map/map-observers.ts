import type { Map as LibreMap } from 'maplibre-gl';

export interface MapObserverDeps {
	stageEl: HTMLDivElement;
	container: HTMLDivElement;
	getMap: () => LibreMap | undefined;
	getStatus: () => 'idle' | 'loading' | 'ready' | 'error';
	isDisposed: () => boolean;
	isStarting: () => boolean;
	hasOverview: () => boolean;
	hasSelection: () => boolean;
	isUserInteracting: () => boolean;
	onReducedMotion: (reduced: boolean) => void;
	onVisibleChange: (visible: boolean) => void;
	onMovingChange: (moving: boolean) => void;
	onViewportChange: (size: { width: number; height: number }) => void;
	onSetCanCreate: (fn: () => boolean) => void;
	onStartMap: () => void;
	onOverview: () => void;
	parallax: {
		stop: () => void;
		clearRect: () => void;
		handlePointerEnter: () => void;
		handlePointerMove: (event: PointerEvent) => void;
		handlePointerLeave: () => void;
	};
	onDispose: () => void;
}

export function mountMapObservers(deps: MapObserverDeps): () => void {
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	const syncMotion = () => {
		deps.onReducedMotion(motion.matches);
		if (motion.matches) deps.getMap()?.stop();
	};
	syncMotion();
	motion.addEventListener('change', syncMotion);

	let mapNear = false;
	let scrollSettleTimer: ReturnType<typeof setTimeout> | undefined;
	let lastScrollAt = 0;

	const isScrollIdle = () => {
		const zj = (
			window as unknown as {
				ZJ?: { lenis?: { isSmooth?: boolean }; wipe?: unknown; passed?: { outlet?: boolean } };
			}
		).ZJ;
		if (zj?.lenis?.isSmooth || zj?.wipe || zj?.passed?.outlet) return false;
		if (getComputedStyle(deps.stageEl).visibility === 'hidden') return false;
		return lastScrollAt === 0 || performance.now() - lastScrollAt >= 520;
	};
	deps.onSetCanCreate(() => mapNear && isScrollIdle());

	const scheduleWhenIdle = () => {
		if (deps.isDisposed() || deps.isStarting() || deps.getStatus() === 'ready' || !mapNear) return;
		clearTimeout(scrollSettleTimer);
		// Lompatan langsung / tampilan awal tanpa scroll aktif langsung mulai;
		// selagi scroll, tunggu ~500ms setelah input tenang supaya boot WebGL MapLibre tidak menghambat scroll.
		if (lastScrollAt === 0 && isScrollIdle()) {
			deps.onStartMap();
			return;
		}
		scrollSettleTimer = setTimeout(() => {
			if (deps.isDisposed() || deps.isStarting() || deps.getStatus() === 'ready' || !mapNear)
				return;
			if (!isScrollIdle()) {
				scheduleWhenIdle();
				return;
			}
			deps.onStartMap();
		}, 500);
	};

	const onUserScrollActivity = () => {
		lastScrollAt = performance.now();
		if (mapNear && !deps.isStarting() && deps.getStatus() === 'idle') scheduleWhenIdle();
	};
	window.addEventListener('scroll', onUserScrollActivity, { passive: true });
	window.addEventListener('wheel', onUserScrollActivity, { passive: true });
	window.addEventListener('touchmove', onUserScrollActivity, { passive: true });

	const loadObserver = new IntersectionObserver(
		([entry]) => {
			mapNear = entry.isIntersecting;
			if (mapNear && deps.getStatus() === 'idle') scheduleWhenIdle();
			else clearTimeout(scrollSettleTimer);
		},
		{ threshold: 0.25 }
	);
	loadObserver.observe(deps.stageEl);

	const visObserver = new IntersectionObserver(([entry]) => {
		deps.onVisibleChange(entry.isIntersecting);
		if (!entry.isIntersecting) {
			deps.parallax.stop();
			deps.getMap()?.stop();
			deps.onMovingChange(false);
		}
	});
	visObserver.observe(deps.stageEl);

	const closeCredits = (event: KeyboardEvent) => {
		if (event.key !== 'Escape') return;
		const credits = (event.target as HTMLElement | null)?.closest(
			'.maplibregl-ctrl-attrib.maplibregl-compact-show'
		);
		const toggle = credits?.querySelector<HTMLElement>('summary');
		if (!toggle) return;
		event.preventDefault();
		toggle.click();
		toggle.focus();
	};
	deps.container.addEventListener('keydown', closeCredits);

	const resize = new ResizeObserver(([entry]) => {
		deps.parallax.clearRect();
		deps.onViewportChange({ width: entry.contentRect.width, height: entry.contentRect.height });
		deps.getMap()?.resize();
		if (
			deps.hasOverview() &&
			deps.getStatus() === 'ready' &&
			!deps.hasSelection() &&
			!deps.isUserInteracting()
		) {
			deps.onOverview();
		}
	});
	resize.observe(deps.container);

	deps.stageEl.addEventListener('pointerenter', deps.parallax.handlePointerEnter, {
		passive: true
	});
	deps.stageEl.addEventListener('pointermove', deps.parallax.handlePointerMove, { passive: true });
	deps.stageEl.addEventListener('pointerleave', deps.parallax.handlePointerLeave);

	return () => {
		clearTimeout(scrollSettleTimer);
		window.removeEventListener('scroll', onUserScrollActivity);
		window.removeEventListener('wheel', onUserScrollActivity);
		window.removeEventListener('touchmove', onUserScrollActivity);
		loadObserver.disconnect();
		visObserver.disconnect();
		deps.stageEl.removeEventListener('pointerenter', deps.parallax.handlePointerEnter);
		deps.stageEl.removeEventListener('pointermove', deps.parallax.handlePointerMove);
		deps.stageEl.removeEventListener('pointerleave', deps.parallax.handlePointerLeave);
		deps.container.removeEventListener('keydown', closeCredits);
		resize.disconnect();
		motion.removeEventListener('change', syncMotion);
		deps.onDispose();
	};
}
