<script lang="ts">
	import { onMount } from 'svelte';
	import type {
		ExpressionSpecification,
		FilterSpecification,
		Map as LibreMap,
		Marker
	} from 'maplibre-gl';
	import type { Outlet, OutletId } from '$lib/core/contracts';
	import { cityMapView, outletMapPoint } from '$lib/location/map';

	const kiosk3d = '/images/outlet-finder/kiosk-3d.webp';

	let {
		cityId,
		cityName,
		outlets,
		selectedOutletId,
		onselect,
		cameraPadding = { top: 96, bottom: 64, left: 80, right: 80 }
	}: {
		cityId: string;
		cityName: string;
		outlets: Outlet[];
		selectedOutletId: string;
		onselect: (id: OutletId) => void;
		cameraPadding?: { top: number; bottom: number; left: number; right: number };
	} = $props();
	let stageEl: HTMLDivElement;
	let container: HTMLDivElement;
	let sheenEl: HTMLDivElement | undefined;
	let status = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
	let reducedMotion = $state(false);
	let tilted = $state(true);
	let mapVisible = $state(false);
	let mapMoving = $state(false);
	let viewport = $state({ width: 0, height: 0 });
	let map: LibreMap | undefined;
	let library: typeof import('maplibre-gl') | undefined;
	let disposed = false;
	let starting = false;
	let userInteracting = false;
	let startupTimer: ReturnType<typeof setTimeout> | undefined;
	let creditsInitialized = false;
	let previousCity = '';
	let baseBearing = -12;
	let basePitch = 34;
	let parallaxRaf = 0;
	let targetNx = 0;
	let targetNy = 0;
	let curNx = 0;
	let curNy = 0;
	let lastJumpBearing = NaN;
	let lastJumpPitch = NaN;
	let stageRect: DOMRect | null = null;
	// MapLibre owns marker updates; this lifecycle registry must not retrigger Svelte effects.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const markers = new Map<OutletId, { marker: Marker; button: HTMLButtonElement }>();
	const selected = $derived(outlets.find((outlet) => outlet.id === selectedOutletId));
	const cameraEase = (t: number) => 1 - (1 - t) ** 3;
	const MAJOR_LANDMARK_FILTER: ExpressionSpecification = [
		'all',
		['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
		['has', 'name'],
		[
			'any',
			['==', ['get', 'class'], 'college'],
			[
				'match',
				['get', 'subclass'],
				['university', 'college', 'mall', 'department_store', 'stadium'],
				true,
				false
			],
			['all', ['==', ['get', 'class'], 'hospital'], ['!=', ['get', 'subclass'], 'clinic']],
			['match', ['get', 'class'], ['stadium', 'library', 'monument', 'museum'], true, false],
			[
				'all',
				['match', ['get', 'subclass'], ['townhall', 'government', 'courthouse'], true, false],
				['<=', ['coalesce', ['get', 'rank'], 10], 6]
			]
		]
	];

	function landmarkRadiusPolygon(center: [number, number], radiusKm = 1.15) {
		const [lon, lat] = center;
		const dLat = radiusKm / 110.574;
		const dLon = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
		const ring: [number, number][] = [];
		for (let i = 0; i <= 24; i++) {
			const angle = (i / 24) * Math.PI * 2;
			ring.push([lon + Math.cos(angle) * dLon, lat + Math.sin(angle) * dLat]);
		}
		return { type: 'Polygon' as const, coordinates: [ring] };
	}

	function syncLandmarkProximity(point: [number, number] | null) {
		if (!map || !map.getLayer('landmark-major')) return;
		const filter: FilterSpecification = point
			? ['all', MAJOR_LANDMARK_FILTER, ['within', landmarkRadiusPolygon(point, 1.15)]]
			: ['all', MAJOR_LANDMARK_FILTER, ['<=', ['coalesce', ['get', 'rank'], 10], 4]];
		map.setFilter('landmark-major', filter);
	}

	function stopParallax() {
		if (parallaxRaf) cancelAnimationFrame(parallaxRaf);
		parallaxRaf = 0;
		lastJumpBearing = NaN;
		lastJumpPitch = NaN;
	}

	function tickParallax() {
		parallaxRaf = 0;
		if (
			!map ||
			disposed ||
			!mapVisible ||
			reducedMotion ||
			!tilted ||
			userInteracting ||
			status !== 'ready'
		) {
			mapMoving = false;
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
			Number.isNaN(lastJumpBearing) ||
			Math.abs(nextBearing - lastJumpBearing) > 0.08 ||
			Math.abs(nextPitch - lastJumpPitch) > 0.08
		) {
			lastJumpBearing = nextBearing;
			lastJumpPitch = nextPitch;
			map.jumpTo({ bearing: nextBearing, pitch: nextPitch });
		}
		if (Math.abs(targetNx - curNx) > 0.004 || Math.abs(targetNy - curNy) > 0.004) {
			parallaxRaf = requestAnimationFrame(tickParallax);
		} else {
			mapMoving = false;
		}
	}

	function handlePointerEnter() {
		stageRect = stageEl.getBoundingClientRect();
	}

	function handlePointerMove(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || !mapVisible || reducedMotion || !tilted || userInteracting)
			return;
		const rect = stageRect ?? (stageRect = stageEl.getBoundingClientRect());
		if (!rect.width || !rect.height) return;
		targetNx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
		targetNy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
		if (!parallaxRaf && status === 'ready') {
			mapMoving = true;
			parallaxRaf = requestAnimationFrame(tickParallax);
		}
	}

	function handlePointerLeave() {
		stageRect = null;
		if (reducedMotion || !tilted || userInteracting) return;
		targetNx = 0;
		targetNy = 0;
		if (!parallaxRaf && status === 'ready' && mapVisible) {
			mapMoving = true;
			parallaxRaf = requestAnimationFrame(tickParallax);
		}
	}

	function clearMap() {
		stopParallax();
		clearTimeout(startupTimer);
		creditsInitialized = false;
		for (const { marker } of markers.values()) marker.remove();
		markers.clear();
		map?.remove();
		map = undefined;
		previousCity = '';
	}
	function compactCredits() {
		if (creditsInitialized) return;
		const credits = container.querySelector<HTMLDetailsElement>('.maplibregl-ctrl-attrib');
		// The native control gains its content asynchronously from the active sources.
		if (!credits?.classList.contains('maplibregl-compact')) return;
		credits.open = false;
		credits.classList.remove('maplibregl-compact-show');
		creditsInitialized = true;
	}

	function fail() {
		if (disposed) return;
		clearMap();
		status = 'error';
	}

	async function startMap() {
		if (starting || disposed || status === 'ready') return;
		starting = true;
		clearMap();
		status = 'loading';
		try {
			const [engine, worker] = await Promise.all([
				import('maplibre-gl'),
				import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
				import('maplibre-gl/dist/maplibre-gl.css')
			]);
			if (disposed) return;
			library = engine;
			engine.setWorkerUrl(worker.default);
			const view = cityMapView(cityId);
			if (!view) throw new Error('City map view unavailable');
			const initialPoint = selected ? outletMapPoint(selected) : null;
			basePitch = initialPoint ? 34 : 28;
			baseBearing = initialPoint ? -12 : -8;
			map = new engine.Map({
				container,
				center: initialPoint ?? view.center,
				zoom: initialPoint ? 15.1 : 12.4,
				minZoom: 6,
				maxZoom: 18,
				pitch: tilted ? basePitch : 0,
				maxPitch: 52,
				bearing: tilted ? baseBearing : 0,
				cooperativeGestures: true,
				scrollZoom: false,
				dragRotate: true,
				touchPitch: true,
				attributionControl: false,
				locale: {
					'NavigationControl.ZoomIn': 'Perbesar peta',
					'NavigationControl.ZoomOut': 'Perkecil peta',
					'CooperativeGesturesHandler.MobileHelpText': 'Gunakan dua jari untuk menggeser peta',
					'CooperativeGesturesHandler.WindowsHelpText':
						'Gunakan tombol + dan − untuk memperbesar peta',
					'CooperativeGesturesHandler.MacHelpText': 'Gunakan tombol + dan − untuk memperbesar peta',
					'AttributionControl.ToggleAttribution': 'Informasi sumber peta'
				},
				canvasContextAttributes: { preserveDrawingBuffer: false }
			});
			map.setPadding(cameraPadding);
			map.addControl(new engine.NavigationControl({ showCompass: false }), 'top-right');
			map.addControl(new engine.AttributionControl({ compact: true }), 'bottom-right');
			map.on('movestart', () => {
				mapMoving = true;
			});
			map.on('moveend', () => {
				if (!parallaxRaf) mapMoving = false;
			});
			map.on('dragstart', () => {
				userInteracting = true;
				stopParallax();
			});
			map.on('rotatestart', () => {
				userInteracting = true;
				stopParallax();
			});
			map.on('pitchstart', () => {
				userInteracting = true;
				stopParallax();
			});
			map.on('sourcedata', compactCredits);
			map.on('styledata', compactCredits);
			map
				.getCanvas()
				.setAttribute('aria-label', `Peta ${cityName}. Gunakan tombol zoom atau geser peta.`);
			map.once('load', () => {
				if (disposed) return;
				clearTimeout(startupTimer);
				status = 'ready';
				compactCredits();
			});
			map.on('error', () => {
				// Defer removal until MapLibre's event dispatch has completed.
				if (status === 'loading')
					queueMicrotask(() => {
						if (status === 'loading') fail();
					});
			});
			startupTimer = setTimeout(fail, 20000);
			map.setStyle('/maps/zatiaras.json', {
				// MapLibre requires absolute sprite URLs; keep the checked-in style host-independent.
				transformStyle: (_, style) => ({
					...style,
					sprite: Array.isArray(style.sprite)
						? style.sprite.map((sprite) => ({
								...sprite,
								url: new URL(sprite.url, location.origin).href
							}))
						: style.sprite
				})
			});
		} catch {
			fail();
		} finally {
			starting = false;
		}
	}

	function overview() {
		const view = cityMapView(cityId);
		if (map && view) {
			userInteracting = false;
			stopParallax();
			curNx = 0;
			curNy = 0;
			basePitch = 28;
			baseBearing = -8;
			map.stop();
			map.flyTo({
				...view,
				zoom: 12.4,
				pitch: tilted ? basePitch : 0,
				padding: cameraPadding,
				bearing: tilted ? baseBearing : 0,
				duration: reducedMotion ? 0 : 900,
				essential: false,
				easing: cameraEase
			});
		}
	}

	function toggleDimension() {
		tilted = !tilted;
		userInteracting = false;
		stopParallax();
		curNx = 0;
		curNy = 0;
		if (!map) return;
		map.stop();
		map.easeTo({
			pitch: tilted ? basePitch : 0,
			bearing: tilted ? baseBearing : 0,
			duration: reducedMotion ? 0 : 700,
			easing: cameraEase
		});
	}

	$effect(() => {
		const city = cityId;
		const items = outlets;
		const id = selectedOutletId;
		const instant = reducedMotion;
		const padding = cameraPadding;
		if (status !== 'ready' || !map || !library || viewport.height === 0) return;
		map
			.getCanvas()
			.setAttribute('aria-label', `Peta ${cityName}. Gunakan tombol zoom atau geser peta.`);
		const visibleIds = new Set(
			items.filter((outlet) => outletMapPoint(outlet)).map((outlet) => outlet.id)
		);
		for (const [key, record] of markers) {
			if (!visibleIds.has(key)) {
				record.marker.remove();
				markers.delete(key);
			}
		}
		for (const outlet of items) {
			const point = outletMapPoint(outlet);
			if (!point) continue;
			let record = markers.get(outlet.id);
			if (!record) {
				const button = document.createElement('button');
				button.type = 'button';
				button.className = 'z-outlet-marker';
				button.setAttribute('aria-label', `Pilih outlet Zatiaras ${outlet.name}`);
				button.dataset.outlet = outlet.id;
				const pinBody = document.createElement('span');
				pinBody.className = 'marker-pin';
				const gradId = `zpin-${outlet.id}`;
				pinBody.innerHTML =
					`<svg class="marker-shell" viewBox="0 0 68 78" aria-hidden="true">` +
					`<defs><radialGradient id="${gradId}" cx="50%" cy="38%" r="62%">` +
					`<stop offset="0%" stop-color="#fffbf4" />` +
					`<stop offset="72%" stop-color="#ffeef6" />` +
					`<stop offset="100%" stop-color="#ffd9eb" />` +
					`</radialGradient></defs>` +
					`<path fill="url(#${gradId})" d="M34 4C17.43 4 4 17.43 4 34c0 10.6 5.5 19.9 13.8 25.25C24.8 63.8 30.8 70.6 33.1 74.6c.42.74 1.38.74 1.8 0 2.3-4 8.3-10.8 15.3-15.35C58.5 53.9 64 44.6 64 34 64 17.43 50.57 4 34 4Z" />` +
					`</svg>`;
				const icon = document.createElement('img');
				icon.src = kiosk3d;
				icon.alt = '';
				icon.width = 76;
				icon.height = 76;
				icon.decoding = 'async';
				pinBody.appendChild(icon);
				button.appendChild(pinBody);
				const label = document.createElement('span');
				label.className = 'marker-name';
				const name = document.createElement('span');
				name.textContent = `Zatiaras ${outlet.name}`;
				const state = document.createElement('span');
				state.className = 'marker-state';
				state.textContent = 'Outlet pilihan';
				label.appendChild(name);
				label.appendChild(state);
				button.appendChild(label);
				button.addEventListener('click', () => onselect(outlet.id));
				const marker = new library.Marker({
					element: button,
					anchor: 'bottom'
				})
					.setLngLat(point)
					.addTo(map);
				record = { marker, button };
				markers.set(outlet.id, record);
			}
			record.button.setAttribute('aria-pressed', String(outlet.id === id));
		}
		const current = items.find((outlet) => outlet.id === id);
		const point = current ? outletMapPoint(current) : null;
		const view = cityMapView(city);
		syncLandmarkProximity(point);
		userInteracting = false;
		stopParallax();
		curNx = 0;
		curNy = 0;
		map.stop();
		const initialReady = previousCity === '';
		if (point) {
			basePitch = 34;
			baseBearing = -12;
			map.flyTo({
				center: point,
				zoom: 15.7,
				padding,
				pitch: tilted ? basePitch : 0,
				bearing: tilted ? baseBearing : 0,
				duration: instant || initialReady ? 0 : 900,
				easing: cameraEase,
				essential: false
			});
		} else if (view) {
			basePitch = 28;
			baseBearing = -8;
			map.flyTo({
				...view,
				zoom: 12.4,
				padding,
				pitch: tilted ? basePitch : 0,
				bearing: tilted ? baseBearing : 0,
				duration: instant || initialReady || previousCity === city ? 0 : 900,
				easing: cameraEase,
				essential: false
			});
		}
		previousCity = city;
	});

	onMount(() => {
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		const syncMotion = () => {
			reducedMotion = motion.matches;
			if (motion.matches) map?.stop();
		};
		syncMotion();
		motion.addEventListener('change', syncMotion);
		let mapNear = false;
		let scrollSettleTimer: ReturnType<typeof setTimeout> | undefined;
		let lastScrollAt = 0;
		const scheduleWhenIdle = () => {
			if (disposed || starting || status === 'ready' || !mapNear) return;
			clearTimeout(scrollSettleTimer);
			// Direct jump / initial view with no active scroll starts immediately;
			// while scrolling, wait 260ms after input settles so MapLibre WebGL boot never hitches scroll.
			if (lastScrollAt === 0) {
				loadObserver.disconnect();
				cleanupScrollGuards();
				void startMap();
				return;
			}
			scrollSettleTimer = setTimeout(() => {
				if (disposed || starting || status === 'ready' || !mapNear) return;
				if (performance.now() - lastScrollAt < 240) {
					scheduleWhenIdle();
					return;
				}
				loadObserver.disconnect();
				cleanupScrollGuards();
				void startMap();
			}, 260);
		};
		const onUserScrollActivity = () => {
			lastScrollAt = performance.now();
			if (mapNear && !starting && status === 'idle') scheduleWhenIdle();
		};
		const cleanupScrollGuards = () => {
			clearTimeout(scrollSettleTimer);
			window.removeEventListener('scroll', onUserScrollActivity);
			window.removeEventListener('wheel', onUserScrollActivity);
			window.removeEventListener('touchmove', onUserScrollActivity);
		};
		window.addEventListener('scroll', onUserScrollActivity, { passive: true });
		window.addEventListener('wheel', onUserScrollActivity, { passive: true });
		window.addEventListener('touchmove', onUserScrollActivity, { passive: true });
		const loadObserver = new IntersectionObserver(
			([entry]) => {
				mapNear = entry.isIntersecting;
				if (mapNear) scheduleWhenIdle();
				else clearTimeout(scrollSettleTimer);
			},
			{ rootMargin: '120px' }
		);
		loadObserver.observe(container);
		const visObserver = new IntersectionObserver(([entry]) => {
			mapVisible = entry.isIntersecting;
			if (!entry.isIntersecting) {
				stopParallax();
				map?.stop();
				mapMoving = false;
			}
		});
		visObserver.observe(stageEl);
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
		container.addEventListener('keydown', closeCredits);
		const resize = new ResizeObserver(([entry]) => {
			stageRect = null;
			viewport = { width: entry.contentRect.width, height: entry.contentRect.height };
			map?.resize();
		});
		resize.observe(container);
		stageEl.addEventListener('pointerenter', handlePointerEnter, { passive: true });
		stageEl.addEventListener('pointermove', handlePointerMove, { passive: true });
		stageEl.addEventListener('pointerleave', handlePointerLeave);
		return () => {
			disposed = true;
			cleanupScrollGuards();
			loadObserver.disconnect();
			visObserver.disconnect();
			stageEl.removeEventListener('pointerenter', handlePointerEnter);
			stageEl.removeEventListener('pointermove', handlePointerMove);
			stageEl.removeEventListener('pointerleave', handlePointerLeave);
			container.removeEventListener('keydown', closeCredits);
			resize.disconnect();
			motion.removeEventListener('change', syncMotion);
			clearMap();
		};
	});
</script>

<div
	bind:this={stageEl}
	class="outlet-map"
	data-map-state={status}
	data-map-mode={tilted ? '3d' : '2d'}
	data-map-visible={mapVisible}
	data-map-moving={mapMoving}
	data-map-compact={viewport.height - cameraPadding.top - cameraPadding.bottom < 180}
	style={`--map-safe-top: ${cameraPadding.top}px; --map-safe-bottom: ${cameraPadding.bottom}px;`}
>
	<div bind:this={container} class="map-canvas"></div>
	<div class="map-tiltshift" aria-hidden="true"></div>
	<div class="map-atmosphere" aria-hidden="true">
		<div bind:this={sheenEl} class="map-sheen"></div>
	</div>
	{#if status === 'idle' || status === 'loading'}
		<div class="map-loading" role="status">
			<span class="map-skeleton"></span><span>Memuat peta {cityName}…</span>
		</div>
	{:else if status === 'error'}
		<div class="map-error" role="status">
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6ZM9 3v15m6-12v15" /></svg
			>
			<strong>Peta belum bisa dimuat</strong>
			<p>Kamu tetap bisa memilih outlet dari daftar.</p>
			<button type="button" onclick={() => void startMap()}>Coba lagi</button>
		</div>
	{:else}
		<div class="map-actions">
			<button
				class="map-overview"
				type="button"
				aria-label="Lihat area kota"
				title="Lihat area kota"
				onclick={overview}
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.6"
					aria-hidden="true"
					><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /><circle cx="12" cy="12" r="3" /></svg
				>
			</button>
			<button
				class="map-dim"
				type="button"
				aria-pressed={tilted}
				aria-label={tilted ? 'Ubah sudut peta ke 2D datar' : 'Ubah sudut peta ke 3D diorama'}
				title={tilted ? 'Sudut 3D aktif' : 'Aktifkan 3D'}
				onclick={toggleDimension}
			>
				{tilted ? '3D' : '2D'}
			</button>
		</div>
	{/if}
</div>

<style>
	.outlet-map {
		container-type: size;
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: var(--outlet-map-surface, var(--color-cream));
		/* Satu kolom kontrol di kanan atas: zoom, lihat area kota, 3D/2D, lalu kredit peta. */
		--ctrl-size: 30px;
		--ctrl-gap: 6px;
		--ctrl-top: 12px;
		--overview-top: calc(var(--ctrl-top) + var(--ctrl-size) * 2 + var(--ctrl-gap));
		--credits-top: calc(var(--overview-top) + var(--ctrl-size) * 2 + var(--ctrl-gap) * 2);
	}
	.map-canvas {
		position: absolute;
		inset: 0;
	}
	.map-tiltshift {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
		opacity: 0;
		transition: opacity 420ms ease;
	}
	.outlet-map[data-map-mode='3d'] .map-tiltshift {
		opacity: 1;
	}
	.map-tiltshift::before,
	.map-tiltshift::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		pointer-events: none;
	}
	.map-tiltshift::before {
		top: 0;
		height: 26%;
		background: linear-gradient(
			180deg,
			rgb(255 229 242 / 64%) 0%,
			rgb(255 242 248 / 24%) 50%,
			transparent 100%
		);
		mask-image: linear-gradient(180deg, #000 0%, rgb(0 0 0 / 50%) 52%, transparent 100%);
		-webkit-mask-image: linear-gradient(180deg, #000 0%, rgb(0 0 0 / 50%) 52%, transparent 100%);
	}
	.map-tiltshift::after {
		bottom: 0;
		height: 15%;
		background: linear-gradient(0deg, rgb(255 236 245 / 48%) 0%, transparent 100%);
		mask-image: linear-gradient(0deg, #000 0%, transparent 100%);
		-webkit-mask-image: linear-gradient(0deg, #000 0%, transparent 100%);
	}
	.outlet-map[data-map-mode='3d'][data-map-moving='false'][data-map-visible='true']
		.map-tiltshift::before {
		backdrop-filter: blur(2.4px);
		-webkit-backdrop-filter: blur(2.4px);
	}
	.outlet-map[data-map-mode='3d'][data-map-moving='false'][data-map-visible='true']
		.map-tiltshift::after {
		backdrop-filter: blur(1.6px);
		-webkit-backdrop-filter: blur(1.6px);
	}
	.map-atmosphere {
		position: absolute;
		inset: 0;
		z-index: 1;
		overflow: hidden;
		pointer-events: none;
		background:
			radial-gradient(52% 44% at 90% 90%, rgb(255 16 129 / 11%) 0%, transparent 72%),
			radial-gradient(46% 40% at 8% 12%, rgb(255 16 129 / 8%) 0%, transparent 72%);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 65%),
			inset 0 -18px 34px -26px rgb(184 0 87 / 18%);
	}
	.map-sheen {
		position: absolute;
		inset: -24%;
		pointer-events: none;
		will-change: transform;
		background: radial-gradient(44% 38% at 50% 30%, rgb(255 240 248 / 30%) 0%, transparent 70%);
	}
	.map-loading,
	.map-error {
		position: absolute;
		z-index: 3;
		top: var(--map-safe-top);
		bottom: var(--map-safe-bottom);
		left: 16px;
		right: 16px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		text-align: center;
		font-size: 12px;
		color: #71656a;
	}
	.map-error {
		padding: 20px;
		border-radius: 16px;
		background: rgb(255 253 249 / 96%);
		max-width: 320px;
		margin-inline: auto;
	}
	.map-error strong {
		color: var(--color-ink);
		font-size: 14px;
	}
	.map-error svg {
		width: 24px;
		height: 24px;
	}
	.map-error button,
	.map-overview {
		display: grid;
		place-items: center;
		min-height: 44px;
		padding: 10px 16px;
		border: 1px solid #e6ded8;
		border-radius: 999px;
		background: #fffdf9;
		color: var(--color-ink);
		font-size: 11px;
		font-weight: 700;
		transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.map-error button:active,
	.map-overview:active {
		transform: scale(0.98);
	}
	.map-actions {
		position: absolute;
		z-index: 3;
		top: var(--overview-top);
		right: calc(var(--map-edge, 0px) + 12px);
		display: flex;
		flex-direction: column;
		gap: var(--ctrl-gap);
		animation: map-ctrls-in 220ms ease both;
	}
	@keyframes map-ctrls-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	.map-overview,
	.map-dim {
		display: grid;
		place-items: center;
		width: var(--ctrl-size);
		height: var(--ctrl-size);
		min-height: var(--ctrl-size);
		padding: 0;
		border: 1px solid rgb(36 26 32 / 9%);
		border-radius: 50%;
		background: rgb(255 255 255 / 97%);
		color: var(--color-ink);
		font: 800 9.5px/1 var(--font-sans);
		letter-spacing: 0.02em;
		box-shadow: 0 4px 12px -4px rgb(36 26 32 / 14%);
		cursor: pointer;
		transition:
			transform 200ms cubic-bezier(0.22, 1, 0.36, 1),
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}
	.map-dim[aria-pressed='true'] {
		background: #ffffff;
		border-color: rgb(255 16 129 / 32%);
		color: var(--color-brand);
	}
	.map-overview:hover,
	.map-dim:hover {
		background: #fff6fa;
		border-color: rgb(255 16 129 / 28%);
		transform: translateY(-1px);
	}
	.map-dim:active,
	.map-overview:active {
		transform: scale(0.95);
	}
	.map-overview svg {
		width: 13.5px;
		height: 13.5px;
	}
	.map-skeleton {
		height: 6px;
		width: 100px;
		border-radius: 999px;
		background: #e6ded8;
		overflow: hidden;
	}
	.map-skeleton::after {
		content: '';
		display: block;
		width: 50%;
		height: 100%;
		border-radius: inherit;
		background: var(--color-ink);
		animation: map-load 1.2s ease-in-out infinite alternate;
	}
	@keyframes map-load {
		to {
			transform: translateX(100%);
		}
	}
	.outlet-map :global(.maplibregl-control-container) {
		transition: opacity 220ms ease;
	}
	.outlet-map:not([data-map-state='ready']) :global(.maplibregl-control-container) {
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
	}
	.outlet-map :global(.maplibregl-ctrl-top-right) {
		top: var(--ctrl-top);
		right: calc(var(--map-edge, 0px) + 12px);
	}
	.outlet-map :global(.maplibregl-ctrl-top-right .maplibregl-ctrl) {
		margin: 0;
	}
	.outlet-map :global(.maplibregl-ctrl-bottom-right) {
		top: var(--credits-top);
		bottom: auto;
		right: calc(var(--map-edge, 0px) + 12px);
		max-width: calc(100% - 24px - var(--map-edge, 0px));
	}
	.outlet-map :global(.maplibregl-desktop-message),
	.outlet-map :global(.maplibregl-mobile-message) {
		font-family: var(--font-sans);
	}
	.outlet-map :global(.maplibregl-ctrl-attrib.maplibregl-compact) {
		box-sizing: border-box;
		width: var(--ctrl-size);
		height: var(--ctrl-size);
		min-height: var(--ctrl-size);
		max-width: calc(100cqw - 24px - var(--map-edge, 0px));
		padding: 0;
		margin: 0;
		overflow: hidden;
		border: 1px solid rgb(36 26 32 / 9%);
		border-radius: calc(var(--ctrl-size) / 2);
		background: rgb(255 255 255 / 97%);
		color: var(--color-ink);
		box-shadow: 0 4px 12px -4px rgb(36 26 32 / 14%);
		font-family: var(--font-sans);
		font-size: 10px;
		transition: width 360ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.outlet-map :global(.maplibregl-ctrl-attrib.maplibregl-compact-show) {
		width: 340px;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-inner) {
		position: absolute;
		top: 50%;
		left: 12px;
		width: calc(min(340px, 100cqw - 24px - var(--map-edge, 0px)) - 44px);
		transform: translateY(-50%);
		white-space: normal;
		line-height: 13px;
	}
	.outlet-map :global(.maplibregl-compact-show .maplibregl-ctrl-attrib-inner) {
		animation: credit-reveal 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	@keyframes credit-reveal {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-button) {
		top: -1px;
		right: -1px;
		left: auto;
		width: var(--ctrl-size);
		height: var(--ctrl-size);
		border-radius: 50%;
		background-color: transparent;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none'%3E%3Ccircle cx='12' cy='7.4' r='1.45' fill='%23241a20'/%3E%3Cpath d='M12 11.4v5.8' stroke='%23241a20' stroke-width='2.15' stroke-linecap='round'/%3E%3C/svg%3E");
		background-position: center;
		background-size: 16px;
		background-repeat: no-repeat;
		transition:
			background-color 180ms ease-out,
			scale 180ms ease-out;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-button:hover) {
		background-color: #fff6fa;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-button:active) {
		scale: 0.95;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-button:focus) {
		box-shadow: none;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-button:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: -4px;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-inner a) {
		color: var(--color-ink);
		text-underline-offset: 2px;
	}
	.outlet-map :global(.maplibregl-ctrl-attrib-inner a:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 1px;
	}
	.outlet-map :global(.maplibregl-ctrl-group) {
		overflow: hidden;
		border: 0;
		border-radius: calc(var(--ctrl-size) / 2);
		box-shadow:
			0 0 0 1px rgb(36 26 32 / 9%),
			0 4px 12px -4px rgb(36 26 32 / 14%);
		background: rgb(255 255 255 / 97%);
	}
	.outlet-map :global(.maplibregl-ctrl-group button) {
		width: var(--ctrl-size);
		height: var(--ctrl-size);
		transition: background-color 180ms ease;
	}
	.outlet-map :global(.maplibregl-ctrl-group button + button) {
		border-top: 1px solid rgb(36 26 32 / 7%);
	}
	.outlet-map :global(.maplibregl-ctrl-group button:hover) {
		background-color: #fff6fa;
	}
	.outlet-map :global(.maplibregl-ctrl-zoom-in .maplibregl-ctrl-icon) {
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23241a20' stroke-width='2.1' stroke-linecap='round'%3E%3Cpath d='M12 6v12M6 12h12'/%3E%3C/svg%3E");
		background-size: 14px;
	}
	.outlet-map :global(.maplibregl-ctrl-zoom-out .maplibregl-ctrl-icon) {
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23241a20' stroke-width='2.1' stroke-linecap='round'%3E%3Cpath d='M6 12h12'/%3E%3C/svg%3E");
		background-size: 14px;
	}
	.outlet-map :global(.z-outlet-marker) {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: end center;
		width: 62px;
		height: 72px;
		padding: 0;
		border: 0;
		border-radius: 0;
		background: transparent;
		box-shadow: none;
		cursor: pointer;
		transform-style: preserve-3d;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true']) {
		z-index: 4;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true']::before),
	.outlet-map :global(.z-outlet-marker[aria-pressed='true']::after) {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -24px;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		pointer-events: none;
		z-index: -1;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true']::before) {
		border: 2px solid rgb(255 16 129 / 62%);
		background: radial-gradient(circle, rgb(255 16 129 / 22%) 0%, transparent 70%);
		animation: z-beacon-pulse 2.4s cubic-bezier(0.2, 0.7, 0.2, 1) infinite;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true']::after) {
		border: 1.5px solid rgb(255 16 129 / 44%);
		animation: z-beacon-pulse 2.4s cubic-bezier(0.2, 0.7, 0.2, 1) 1.2s infinite;
	}
	.outlet-map[data-map-visible='false'] :global(.z-outlet-marker[aria-pressed='true']::before),
	.outlet-map[data-map-visible='false'] :global(.z-outlet-marker[aria-pressed='true']::after) {
		animation-play-state: paused;
	}
	@keyframes z-beacon-pulse {
		0% {
			opacity: 0.92;
			transform: translateX(-50%) rotateX(58deg) scale(0.32);
		}
		100% {
			opacity: 0;
			transform: translateX(-50%) rotateX(58deg) scale(1.65);
		}
	}
	.outlet-map :global(.marker-pin) {
		position: relative;
		display: block;
		width: 62px;
		height: 72px;
		transform-origin: center bottom;
		scale: 0.84;
		opacity: 0.92;
		filter: drop-shadow(0 8px 14px rgb(36 26 32 / 22%));
		transition:
			scale 260ms cubic-bezier(0.22, 1, 0.36, 1),
			translate 260ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 220ms ease,
			filter 220ms ease;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true'] .marker-pin) {
		scale: 1;
		opacity: 1;
		filter: drop-shadow(0 12px 18px rgb(184 0 87 / 24%)) drop-shadow(0 5px 10px rgb(36 26 32 / 24%));
	}
	.outlet-map :global(.marker-shell) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.outlet-map :global(.marker-shell path) {
		stroke: rgb(36 26 32 / 22%);
		stroke-width: 2.2;
		transition: stroke 220ms ease;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true'] .marker-shell path) {
		stroke: var(--color-brand);
		stroke-width: 2.8;
	}
	.outlet-map :global(.z-outlet-marker img) {
		position: absolute;
		top: -17px;
		left: 50%;
		transform: translateX(-50%);
		display: block;
		width: 76px;
		height: 76px;
		max-width: none;
		object-fit: contain;
		pointer-events: none;
		transform-origin: center 80%;
		filter: drop-shadow(0 7px 7px rgb(36 26 32 / 24%)) drop-shadow(0 2px 3px rgb(184 0 87 / 18%));
		transition:
			translate 260ms cubic-bezier(0.22, 1, 0.36, 1),
			scale 260ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.outlet-map :global(.z-outlet-marker:hover .marker-pin) {
		translate: 0 -2px;
	}
	.outlet-map :global(.z-outlet-marker:hover img) {
		translate: 0 -3px;
		scale: 1.04;
	}
	.outlet-map :global(.z-outlet-marker:active .marker-pin) {
		scale: 0.94;
	}
	@media (prefers-reduced-motion: reduce) {
		.map-actions {
			animation: none;
		}
		.outlet-map :global(.maplibregl-control-container) {
			transition: none;
		}
		.outlet-map :global(.z-outlet-marker[aria-pressed='true']::before),
		.outlet-map :global(.z-outlet-marker[aria-pressed='true']::after) {
			animation: none;
			opacity: 0.35;
			transform: translateX(-50%) rotateX(58deg) scale(1);
		}
	}
	.outlet-map :global(.marker-name) {
		position: absolute;
		bottom: calc(100% + 22px);
		left: 50%;
		transform: translateX(-50%);
		width: max-content;
		padding: 7px 12px;
		border: 1px solid rgb(36 26 32 / 12%);
		border-radius: 12px;
		background: #fffbf4;
		color: var(--color-ink);
		box-shadow: 0 10px 22px -14px rgb(36 26 32 / 36%);
		font-family: var(--font-sans);
		font-size: 11px;
		font-weight: 700;
		line-height: 1.2;
		pointer-events: none;
		text-align: center;
		transition:
			background-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
			color 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.outlet-map :global(.marker-name::after) {
		content: '';
		position: absolute;
		top: 100%;
		left: 50%;
		width: 9px;
		height: 9px;
		margin-top: -5px;
		transform: translateX(-50%) rotate(45deg);
		border-right: 1px solid rgb(36 26 32 / 12%);
		border-bottom: 1px solid rgb(36 26 32 / 12%);
		border-radius: 0 0 2px 0;
		background: inherit;
	}
	.outlet-map :global(.marker-name > span) {
		display: block;
	}
	.outlet-map :global(.marker-name .marker-state) {
		display: none;
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true'] .marker-name) {
		background: var(--color-ink);
		border-color: var(--color-ink);
		color: #fffbf4;
		padding: 8px 14px;
		box-shadow: 0 14px 26px -14px rgb(36 26 32 / 56%);
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true'] .marker-name::after) {
		border-color: var(--color-ink);
	}
	.outlet-map :global(.z-outlet-marker[aria-pressed='true'] .marker-state) {
		display: block;
		font-size: 9.5px;
		font-weight: 500;
		margin-top: 3px;
		color: #f3c4da;
	}
	.outlet-map :global(button:focus-visible) {
		outline: 2px solid var(--color-ink);
		outline-offset: 4px;
	}
	@media (max-width: 767px) {
		.outlet-map {
			--ctrl-top: 12px;
		}
	}
	.outlet-map[data-map-compact='true'] :global(.marker-name),
	.outlet-map[data-map-compact='true'] .map-actions,
	.outlet-map[data-map-compact='true'] .map-error p,
	.outlet-map[data-map-compact='true'] .map-error svg {
		display: none;
	}
	.outlet-map[data-map-compact='true'] .map-error {
		padding: 6px;
		gap: 4px;
	}
	.outlet-map[data-map-compact='true'] :global(.maplibregl-ctrl-bottom-right) {
		top: calc(var(--ctrl-top) + var(--ctrl-size) * 2 + var(--ctrl-gap));
		bottom: auto;
		right: calc(var(--map-edge, 0px) + 12px);
		left: auto;
	}
	@media (prefers-reduced-motion: reduce) {
		.map-skeleton::after {
			animation: none;
		}
		.map-overview,
		.map-error button,
		.outlet-map :global(.maplibregl-ctrl-attrib.maplibregl-compact),
		.outlet-map :global(.maplibregl-ctrl-attrib-button),
		.outlet-map :global(.marker-name),
		.outlet-map :global(.z-outlet-marker img) {
			transition: none;
		}
		.outlet-map :global(.maplibregl-compact-show .maplibregl-ctrl-attrib-inner) {
			animation: none;
		}
	}
	@container (max-height: 240px) {
		.outlet-map :global(.marker-name) {
			display: none;
		}
		.map-actions {
			display: none;
		}
		.outlet-map :global(.maplibregl-ctrl-top-right) {
			top: 2px;
			right: 2px;
		}
		.outlet-map :global(.maplibregl-ctrl-bottom-right) {
			top: 82px;
			bottom: auto;
			right: 2px;
			left: auto;
		}
		.map-loading,
		.map-error {
			top: 12px;
			bottom: 12px;
			padding: 8px;
			gap: 6px;
			font-size: 11px;
		}
		.map-error svg {
			display: none;
		}
	}
</style>
