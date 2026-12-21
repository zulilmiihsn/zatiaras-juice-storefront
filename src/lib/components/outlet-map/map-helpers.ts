import type { ExpressionSpecification, FilterSpecification, Map as LibreMap } from 'maplibre-gl';
import type { Outlet, OutletId } from '$lib/core/contracts';

const kiosk3d = '/images/outlet-finder/kiosk-3d.webp';

export const cameraEase = (t: number) => 1 - (1 - t) ** 3;

export const MAJOR_LANDMARK_FILTER: ExpressionSpecification = [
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

export function landmarkRadiusPolygon(center: [number, number], radiusKm = 1.15) {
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

export function syncLandmarkProximity(map: LibreMap | undefined, point: [number, number] | null) {
	if (!map || !map.getLayer('landmark-major')) return;
	const filter: FilterSpecification = point
		? ['all', MAJOR_LANDMARK_FILTER, ['within', landmarkRadiusPolygon(point, 1.15)]]
		: ['all', MAJOR_LANDMARK_FILTER, ['<=', ['coalesce', ['get', 'rank'], 10], 4]];
	map.setFilter('landmark-major', filter);
}

export function isNonFatalMapError(event: { error?: unknown; sourceId?: string }): boolean {
	const err = event.error as { name?: string; message?: string; url?: string } | undefined;
	const msg = `${err?.name ?? ''} ${err?.message ?? ''} ${err?.url ?? ''}`.toLowerCase();
	if (err?.name === 'AbortError' || msg.includes('abort')) return true;
	if (event.sourceId === 'ne2_shaded') return true;
	if (
		msg.includes('/sprites/') ||
		msg.includes('/fonts/') ||
		msg.includes('natural_earth') ||
		msg.includes('glyph') ||
		msg.includes('sprite')
	)
		return true;
	return false;
}

export function compactMapCredits(container: HTMLElement): boolean {
	const credits = container.querySelector<HTMLDetailsElement>('.maplibregl-ctrl-attrib');
	// The native control gains its content asynchronously from the active sources.
	if (!credits?.classList.contains('maplibregl-compact')) return false;
	credits.open = false;
	credits.classList.remove('maplibregl-compact-show');
	return true;
}

export function createOutletMarkerElement(
	outlet: Outlet,
	hasOverview: boolean,
	onselect: (id: OutletId) => void
): HTMLButtonElement {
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
	name.textContent = hasOverview ? outlet.name : `Zatiaras ${outlet.name}`;
	const state = document.createElement('span');
	state.className = 'marker-state';
	state.textContent = 'Outlet pilihan';
	label.appendChild(name);
	label.appendChild(state);
	button.appendChild(label);

	button.addEventListener('click', () => onselect(outlet.id));
	return button;
}
