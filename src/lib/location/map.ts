import type { Outlet } from '$lib/core/contracts';
import { CITY_CENTROIDS } from './suggest';

/** Hanya untuk tampilan kota: jangan pernah pakai centroid sebagai marker outlet atau klaim jarak. */
export function cityMapView(
	cityId: string
): { center: [number, number]; zoom: number } | undefined {
	const city = CITY_CENTROIDS.find((item) => item.cityId === cityId);
	return city ? { center: [city.lon, city.lat], zoom: 11 } : undefined;
}

/** Verifikasi koordinat terpisah dari flag lama outlet.verified. */
export function outletMapPoint(outlet: Outlet): [number, number] | null {
	const point = outlet.coordinates;
	if (
		!point?.verified ||
		!point.source.trim() ||
		!point.verifiedAt ||
		!Number.isFinite(point.latitude) ||
		!Number.isFinite(point.longitude) ||
		Math.abs(point.latitude) > 90 ||
		Math.abs(point.longitude) > 180
	)
		return null;
	return [point.longitude, point.latitude];
}

/** Petunjuk arah Google Maps ke titik [longitude, latitude]. */
export function directionsUrl([longitude, latitude]: [number, number]): string {
	return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function outletRouteUrl(outlet: Outlet | undefined): string | undefined {
	const point = outlet && outletMapPoint(outlet);
	return point ? directionsUrl(point) : outlet?.mapsUrl;
}
