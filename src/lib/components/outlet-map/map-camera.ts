import type { Map as LibreMap, Marker } from 'maplibre-gl';
import type { Outlet, OutletId } from '$lib/core/contracts';
import { cityMapView, outletMapPoint } from '$lib/location/map';
import { cameraEase, createOutletMarkerElement, syncLandmarkProximity } from './map-helpers';

export function flyMapOverview(opts: {
	map: LibreMap | undefined;
	library: typeof import('maplibre-gl') | undefined;
	cityId: string;
	outlets: Outlet[];
	selectedOutletId: string;
	tilted: boolean;
	reducedMotion: boolean;
	hasOverviewProp: boolean;
	previousCity: string;
	cameraPadding: { top: number; bottom: number; left: number; right: number };
	onoverview?: () => void;
	onResetParallax: () => void;
}) {
	if (opts.onoverview && opts.selectedOutletId && opts.outlets.length > 1) {
		opts.onoverview();
		return;
	}
	const view = cityMapView(opts.cityId);
	if (!opts.map || !view) return;
	opts.onResetParallax();
	opts.map.stop();
	if (opts.hasOverviewProp && opts.library) {
		const bounds = new opts.library.LngLatBounds();
		for (const outlet of opts.outlets) {
			const point = outletMapPoint(outlet);
			if (point) bounds.extend(point);
		}
		if (!bounds.isEmpty()) {
			opts.map.fitBounds(bounds, {
				padding: { top: 24, right: 62, bottom: 18, left: 52 },
				maxZoom: 15.7,
				pitch: opts.tilted ? 28 : 0,
				bearing: opts.tilted ? -8 : 0,
				duration: opts.reducedMotion || !opts.previousCity ? 0 : 700,
				easing: cameraEase
			});
			return;
		}
	}
	opts.map.flyTo({
		...view,
		zoom: 12.4,
		pitch: opts.tilted ? 28 : 0,
		padding: opts.cameraPadding,
		bearing: opts.tilted ? -8 : 0,
		duration: opts.reducedMotion ? 0 : 900,
		essential: false,
		easing: cameraEase
	});
}

export function syncMapMarkersAndView(opts: {
	map: LibreMap;
	library: typeof import('maplibre-gl');
	markers: Map<OutletId, { marker: Marker; button: HTMLButtonElement }>;
	city: string;
	cityName: string;
	items: Outlet[];
	selectedOutletId: string;
	instant: boolean;
	tilted: boolean;
	padding: { top: number; bottom: number; left: number; right: number };
	previousCity: string;
	hasOverview: boolean;
	onselect: (id: OutletId) => void;
	onoverview: () => void;
	onSetBase: (pitch: number, bearing: number) => void;
	onResetParallax: () => void;
}) {
	opts.map
		.getCanvas()
		.setAttribute('aria-label', `Peta ${opts.cityName}. Gunakan tombol zoom atau geser peta.`);
	const visibleIds = new Set(
		opts.items.filter((outlet) => outletMapPoint(outlet)).map((outlet) => outlet.id)
	);
	for (const [key, record] of opts.markers) {
		if (!visibleIds.has(key)) {
			record.marker.remove();
			opts.markers.delete(key);
		}
	}
	for (const outlet of opts.items) {
		const point = outletMapPoint(outlet);
		if (!point) continue;
		let record = opts.markers.get(outlet.id);
		if (!record) {
			const button = createOutletMarkerElement(outlet, opts.hasOverview, opts.onselect);
			const marker = new opts.library.Marker({ element: button, anchor: 'bottom' })
				.setLngLat(point)
				.addTo(opts.map);
			record = { marker, button };
			opts.markers.set(outlet.id, record);
		}
		record.button.setAttribute('aria-pressed', String(outlet.id === opts.selectedOutletId));
	}
	const current = opts.items.find((outlet) => outlet.id === opts.selectedOutletId);
	const point = current ? outletMapPoint(current) : null;
	const view = cityMapView(opts.city);
	syncLandmarkProximity(opts.map, point);
	opts.onResetParallax();
	opts.map.stop();
	const initialReady = opts.previousCity === '';
	if (point) {
		opts.onSetBase(34, -12);
		opts.map.flyTo({
			center: point,
			zoom: 15.7,
			padding: opts.padding,
			pitch: opts.tilted ? 34 : 0,
			bearing: opts.tilted ? -12 : 0,
			duration: opts.instant || initialReady ? 0 : 900,
			easing: cameraEase,
			essential: false
		});
	} else if (opts.hasOverview) {
		opts.onoverview();
	} else if (view) {
		opts.onSetBase(28, -8);
		opts.map.flyTo({
			...view,
			zoom: 12.4,
			padding: opts.padding,
			pitch: opts.tilted ? 28 : 0,
			bearing: opts.tilted ? -8 : 0,
			duration: opts.instant || initialReady || opts.previousCity === opts.city ? 0 : 900,
			easing: cameraEase,
			essential: false
		});
	}
}
