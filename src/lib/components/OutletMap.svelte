<script lang="ts">
	import { onMount } from 'svelte';
	import type { Map as LibreMap, Marker } from 'maplibre-gl';
	import type { Outlet, OutletId } from '$lib/core/contracts';
	import { cameraEase, compactMapCredits } from './outlet-map/map-helpers';
	import { createMapParallax } from './outlet-map/map-parallax';
	import { initOutletLibreMap } from './outlet-map/map-engine';
	import { flyMapOverview, syncMapMarkersAndView } from './outlet-map/map-camera';
	import { mountMapObservers } from './outlet-map/map-observers';
	import MapOverlay from './outlet-map/MapOverlay.svelte';
	import './outlet-map/outlet-map-stage.css';
	import './outlet-map/outlet-map-controls.css';
	import './outlet-map/outlet-map-markers.css';
	import './outlet-map/outlet-map-responsive.css';

	let {
		cityId,
		cityName,
		outlets,
		selectedOutletId,
		onselect,
		onoverview,
		cameraPadding = { top: 96, bottom: 64, left: 80, right: 80 }
	}: {
		cityId: string;
		cityName: string;
		outlets: Outlet[];
		selectedOutletId: string;
		onselect: (id: OutletId) => void;
		onoverview?: () => void;
		cameraPadding?: { top: number; bottom: number; left: number; right: number };
	} = $props();
	let stageEl: HTMLDivElement;
	let container: HTMLDivElement;
	let sheenEl = $state<HTMLDivElement>();
	let status = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
	let errorKind = $state<'generic' | 'webgl'>('generic');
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
	// MapLibre yang mengurus update marker; registry lifecycle ini tidak boleh memicu ulang effect Svelte.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const markers = new Map<OutletId, { marker: Marker; button: HTMLButtonElement }>();
	const selected = $derived(outlets.find((outlet) => outlet.id === selectedOutletId));
	let canCreateMapNow = () => true;

	const parallax = createMapParallax(
		() => ({
			map,
			disposed,
			mapVisible,
			reducedMotion,
			tilted,
			userInteracting,
			status,
			stageEl,
			sheenEl
		}),
		(moving) => (mapMoving = moving)
	);

	function resetParallaxInteraction() {
		userInteracting = false;
		parallax.stop();
		parallax.resetOffset();
	}

	function clearMap() {
		parallax.stop();
		clearTimeout(startupTimer);
		creditsInitialized = false;
		for (const { marker } of markers.values()) marker.remove();
		markers.clear();
		map?.remove();
		map = undefined;
		previousCity = '';
	}

	function compactCredits() {
		if (!creditsInitialized && compactMapCredits(container)) creditsInitialized = true;
	}

	function fail(kind: 'generic' | 'webgl' = 'generic') {
		if (disposed) return;
		clearMap();
		errorKind = kind;
		status = 'error';
	}

	async function startMap(force = false) {
		if (starting || disposed || status === 'ready') return;
		starting = true;
		clearMap();
		errorKind = 'generic';
		status = 'loading';
		try {
			const res = await initOutletLibreMap({
				container,
				cityId,
				cityName,
				selected,
				tilted,
				cameraPadding,
				force,
				canCreateMapNow,
				isDisposed: () => disposed,
				getStatus: () => status,
				hasParallaxRaf: parallax.hasRaf,
				onSetBase: parallax.setBase,
				onMoveState: (moving) => (mapMoving = moving),
				onUserInteract: () => {
					userInteracting = true;
					parallax.stop();
				},
				onCompactCredits: compactCredits,
				onReady: () => {
					status = 'ready';
					compactCredits();
				},
				onFail: fail
			});
			if (res.kind === 'aborted') return;
			if (res.kind === 'deferred') {
				status = 'idle';
				return;
			}
			map = res.map;
			library = res.library;
			startupTimer = res.startupTimer;
		} catch (err) {
			console.warn('[OutletMap] init failed:', err);
			fail(/webgl/i.test(String(err)) ? 'webgl' : 'generic');
		} finally {
			starting = false;
		}
	}

	function overview() {
		flyMapOverview({
			map,
			library,
			cityId,
			outlets,
			selectedOutletId,
			tilted,
			reducedMotion,
			hasOverviewProp: Boolean(onoverview),
			previousCity,
			cameraPadding,
			onoverview,
			onResetParallax: () => {
				resetParallaxInteraction();
				parallax.setBase(28, -8);
			}
		});
	}

	function toggleDimension() {
		tilted = !tilted;
		resetParallaxInteraction();
		if (!map) return;
		const { pitch, bearing } = parallax.getBase();
		map.stop();
		map.easeTo({
			pitch: tilted ? pitch : 0,
			bearing: tilted ? bearing : 0,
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
		syncMapMarkersAndView({
			map,
			library,
			markers,
			city,
			cityName,
			items,
			selectedOutletId: id,
			instant,
			tilted,
			padding,
			previousCity,
			hasOverview: Boolean(onoverview),
			onselect,
			onoverview: overview,
			onSetBase: parallax.setBase,
			onResetParallax: resetParallaxInteraction
		});
		previousCity = city;
	});

	onMount(() =>
		mountMapObservers({
			stageEl,
			container,
			getMap: () => map,
			getStatus: () => status,
			isDisposed: () => disposed,
			isStarting: () => starting,
			hasOverview: () => Boolean(onoverview),
			hasSelection: () => Boolean(selectedOutletId),
			isUserInteracting: () => userInteracting,
			onReducedMotion: (reduced) => (reducedMotion = reduced),
			onVisibleChange: (visible) => (mapVisible = visible),
			onMovingChange: (moving) => (mapMoving = moving),
			onViewportChange: (size) => (viewport = size),
			onSetCanCreate: (fn) => (canCreateMapNow = fn),
			onStartMap: () => void startMap(),
			onOverview: overview,
			parallax,
			onDispose: () => {
				disposed = true;
				clearMap();
			}
		})
	);
</script>

<div
	bind:this={stageEl}
	class={['outlet-map zj-outlet-map', { overview: onoverview && !selectedOutletId }]}
	data-map-state={status}
	data-map-mode={tilted ? '3d' : '2d'}
	data-map-visible={mapVisible}
	data-map-moving={mapMoving}
	data-map-compact={viewport.height - cameraPadding.top - cameraPadding.bottom < 180}
	style={`--map-safe-top: ${cameraPadding.top}px; --map-safe-bottom: ${cameraPadding.bottom}px;`}
>
	<div bind:this={container} class="map-canvas"></div>
	<MapOverlay
		{status}
		{errorKind}
		{cityName}
		hasOverview={Boolean(onoverview)}
		{tilted}
		bind:sheenEl
		onretry={() => void startMap(true)}
		onoverview={overview}
		ontoggledimension={toggleDimension}
	/>
</div>
