import type { Map as LibreMap } from 'maplibre-gl';
import type { Outlet } from '$lib/core/contracts';
import { cityMapView, outletMapPoint } from '$lib/location/map';
import { isNonFatalMapError } from './map-helpers';

export interface InitMapParams {
	container: HTMLDivElement;
	cityId: string;
	cityName: string;
	selected?: Outlet;
	tilted: boolean;
	cameraPadding: { top: number; bottom: number; left: number; right: number };
	force: boolean;
	canCreateMapNow: () => boolean;
	isDisposed: () => boolean;
	getStatus: () => 'idle' | 'loading' | 'ready' | 'error';
	hasParallaxRaf: () => boolean;
	onSetBase: (pitch: number, bearing: number) => void;
	onMoveState: (moving: boolean) => void;
	onUserInteract: () => void;
	onCompactCredits: () => void;
	onReady: () => void;
	onFail: (kind: 'generic' | 'webgl') => void;
}

export interface InitMapResult {
	kind: 'ready';
	map: LibreMap;
	library: typeof import('maplibre-gl');
	startupTimer: ReturnType<typeof setTimeout>;
}

function loadMapLibre() {
	return Promise.all([
		import('maplibre-gl'),
		import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
		import('maplibre-gl/dist/maplibre-gl.css')
	]);
}

/** Unduh mesin peta lebih dulu supaya "Lihat peta" tinggal memuat ubin. */
export async function preloadMapLibre(): Promise<void> {
	try {
		const [, worker] = await loadMapLibre();
		await fetch(worker.default);
	} catch {
		// Tidak apa-apa: peta mencoba lagi saat dibuka dan menampilkan kesalahannya sendiri.
	}
}

export async function initOutletLibreMap(
	params: InitMapParams
): Promise<InitMapResult | { kind: 'aborted' } | { kind: 'deferred' }> {
	const [engine, worker] = await loadMapLibre();
	if (params.isDisposed()) return { kind: 'aborted' };
	engine.setWorkerUrl(worker.default);
	// Jika pengunjung sudah scroll melewati #outlet selagi MapLibre diunduh/di-parse,
	// tunda pembuatan peta WebGL + kompilasi shader sampai #outlet terlihat dan diam lagi.
	if (!params.force && !params.canCreateMapNow()) {
		return { kind: 'deferred' };
	}
	const view = cityMapView(params.cityId);
	if (!view) throw new Error('City map view unavailable');

	const initialPoint = params.selected ? outletMapPoint(params.selected) : null;
	const basePitch = initialPoint ? 34 : 28;
	const baseBearing = initialPoint ? -12 : -8;
	params.onSetBase(basePitch, baseBearing);

	const map = new engine.Map({
		container: params.container,
		center: initialPoint ?? view.center,
		zoom: initialPoint ? 15.1 : 12.4,
		minZoom: 6,
		maxZoom: 18,
		pitch: params.tilted ? basePitch : 0,
		maxPitch: 52,
		bearing: params.tilted ? baseBearing : 0,
		cooperativeGestures: true,
		scrollZoom: false,
		dragRotate: true,
		touchPitch: true,
		attributionControl: false,
		locale: {
			'NavigationControl.ZoomIn': 'Perbesar peta',
			'NavigationControl.ZoomOut': 'Perkecil peta',
			'CooperativeGesturesHandler.MobileHelpText': 'Gunakan dua jari untuk menggeser peta',
			'CooperativeGesturesHandler.WindowsHelpText': 'Gunakan tombol + dan − untuk memperbesar peta',
			'CooperativeGesturesHandler.MacHelpText': 'Gunakan tombol + dan − untuk memperbesar peta',
			'AttributionControl.ToggleAttribution': 'Informasi sumber peta'
		},
		canvasContextAttributes: { preserveDrawingBuffer: false }
	});
	map.setPadding(params.cameraPadding);
	map.addControl(new engine.NavigationControl({ showCompass: false }), 'top-right');
	map.addControl(new engine.AttributionControl({ compact: true }), 'bottom-right');
	map.on('movestart', () => params.onMoveState(true));
	map.on('moveend', () => {
		if (!params.hasParallaxRaf()) params.onMoveState(false);
	});
	map.on('dragstart', params.onUserInteract);
	map.on('rotatestart', params.onUserInteract);
	map.on('pitchstart', params.onUserInteract);
	map.on('sourcedata', params.onCompactCredits);
	map.on('styledata', params.onCompactCredits);

	const canvas = map.getCanvas();
	canvas.setAttribute(
		'aria-label',
		`Peta ${params.cityName}. Gunakan tombol zoom atau geser peta.`
	);
	canvas.addEventListener(
		'webglcontextlost',
		(event) => {
			event.preventDefault();
			console.warn('[OutletMap] WebGL context lost');
			params.onFail('webgl');
		},
		{ once: true }
	);

	const startupTimer = setTimeout(() => {
		console.warn('[OutletMap] timed out waiting for map load');
		params.onFail('generic');
	}, 20000);

	map.once('load', () => {
		if (params.isDisposed()) return;
		clearTimeout(startupTimer);
		params.onReady();
	});
	map.on('error', (event) => {
		console.warn('[OutletMap] map error:', event.error ?? event);
		if (params.getStatus() !== 'loading' || isNonFatalMapError(event)) return;
		// Tunda penghapusan sampai dispatch event MapLibre selesai.
		queueMicrotask(() => {
			if (params.getStatus() === 'loading') params.onFail('generic');
		});
	});

	if (!params.isDisposed()) {
		map.setStyle('/maps/zatiaras.json', {
			// MapLibre mewajibkan URL sprite absolut; style yang di-commit tetap tidak bergantung pada host.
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
	}

	return { kind: 'ready', map, library: engine, startupTimer };
}
