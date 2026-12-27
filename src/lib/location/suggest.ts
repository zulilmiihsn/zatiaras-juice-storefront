// Lokasi pintar: yang diingat > saran IP > manual > geo browser (hanya jika diminta).
// IP hanya outlet awal pengunjung baru, tidak pernah mengunci pilihan. Browser geo hanya setelah klik "Gunakan Lokasi Saya".
import { browser } from '$app/environment';
import type { CityInfo, LocationSource, Outlet } from '$lib/core/contracts';
import { OUTLETS, getCity, getOutlet, suggestCityFromLabel } from '$lib/core/outlets';

export { suggestCityFromLabel };

export const LAST_OUTLET_KEY = 'z-last-outlet';
export const LAST_SOURCE_KEY = 'z-last-source';

export interface LocationSuggestion {
	city?: CityInfo;
	outlets: Outlet[];
	source: LocationSource;
	label: string;
}

export function readRememberedOutlet(): { outlet?: Outlet; source?: LocationSource } {
	if (!browser) return {};
	try {
		const id = localStorage.getItem(LAST_OUTLET_KEY);
		const source = localStorage.getItem(LAST_SOURCE_KEY) as LocationSource | null;
		if (!id) return {};
		const outlet = getOutlet(id);
		if (!outlet) return {};
		return { outlet, source: source ?? 'remembered' };
	} catch {
		return {};
	}
}

export function rememberOutlet(id: string, source: LocationSource = 'manual'): void {
	if (!browser) return;
	try {
		localStorage.setItem(LAST_OUTLET_KEY, id);
		localStorage.setItem(LAST_SOURCE_KEY, source);
	} catch {
		/* abaikan */
	}
}

// Prioritas: override QA ?simcity= > IP Cloudflare. Bukan pengunci outlet.
export function resolveSuggestedCityId(
	searchParams: URLSearchParams,
	cfCity: string | null | undefined,
	cfRegion: string | null | undefined
): string | null {
	try {
		const q = searchParams.get('simcity');
		if (q && getCity(q)) return q;
	} catch {
		/* abaikan */
	}
	return (
		suggestCityFromLabel(cfCity ?? null)?.id ?? suggestCityFromLabel(cfRegion ?? null)?.id ?? null
	);
}

// Cloudflare cf object (city/region/country/lat/long) -> suggestion kota saja.
export function suggestFromCf(
	cf:
		| {
				city?: string;
				region?: string;
				country?: string;
				latitude?: string;
				longitude?: string;
		  }
		| null
		| undefined
): LocationSuggestion | null {
	if (!cf) return null;
	const city = suggestCityFromLabel(cf.city) ?? suggestCityFromLabel(cf.region);
	if (!city) {
		return {
			source: 'ip',
			outlets: [],
			label: 'Lokasi kamu belum terdeteksi — pilih kota manual.'
		};
	}
	const outlets = OUTLETS.filter((o) => o.cityId === city.id);
	return {
		city,
		outlets,
		source: 'ip',
		label: `Sepertinya kamu berada di ${city.name}.`
	};
}

// Centroid kota kasar (publik, untuk saran kota saja — BUKAN pin outlet).
// Samarinda dari repo resmi tim; Balikpapan pusat kota umum.
// Berau dikoreksi 2026-10-12 dari profil terbitan Kelurahan Tanjung Redeb:
// https://kel-tanjungredeb.beraukab.go.id/profil (117.5186 E, 2.1406 N).
// Jangan pernah dipakai untuk klaim jarak presisi / lock outlet otomatis.
export const CITY_CENTROIDS: { cityId: string; lat: number; lon: number }[] = [
	{ cityId: 'samarinda', lat: -0.5021, lon: 117.1536 },
	{ cityId: 'berau', lat: 2.1406, lon: 117.5186 },
	// Node OSM place=city 2417847197, dicek 2026-10-17. Hanya acuan kota, tidak pernah jadi pin outlet.
	// https://api.openstreetmap.org/api/0.6/node/2417847197.json
	{ cityId: 'balikpapan', lat: -1.2398711, lon: 116.8593379 }
];

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const R = 6371;
	const dLat = ((lat2 - lat1) * Math.PI) / 180;
	const dLon = ((lon2 - lon1) * Math.PI) / 180;
	const a =
		Math.sin(dLat / 2) * Math.sin(dLat / 2) +
		Math.cos((lat1 * Math.PI) / 180) *
			Math.cos((lat2 * Math.PI) / 180) *
			Math.sin(dLon / 2) *
			Math.sin(dLon / 2);
	return 2 * R * Math.asin(Math.sqrt(a));
}

// Koordinat kasar browser -> saran KOTA (bukan outlet). Di luar Kalimantan
// Timur (>500 km dari semua centroid) -> null, fallback manual.
export function nearestCityFromCoords(lat: number, lon: number): CityInfo | undefined {
	let best: { cityId: string; d: number } | undefined;
	for (const c of CITY_CENTROIDS) {
		const d = haversineKm(lat, lon, c.lat, c.lon);
		if (!best || d < best.d) best = { cityId: c.cityId, d };
	}
	if (!best || best.d > 500) return undefined;
	return getCity(best.cityId);
}

/** Kota terdekat dari GPS. Browser meminta izin, kecuali izinnya sudah pernah diberikan. */
export function locateCity(): Promise<CityInfo | 'denied' | 'outside'> {
	return new Promise((resolve) => {
		if (!navigator.geolocation) return resolve('denied');
		navigator.geolocation.getCurrentPosition(
			({ coords }) =>
				resolve(nearestCityFromCoords(coords.latitude, coords.longitude) ?? 'outside'),
			() => resolve('denied'),
			{ timeout: 10000, maximumAge: 300000 }
		);
	});
}

/** Kota dari GPS tanpa memunculkan permintaan izin: hanya bila izinnya sudah pernah diberikan. */
export async function locateCityQuietly(): Promise<CityInfo | undefined> {
	try {
		const { state } = await navigator.permissions.query({ name: 'geolocation' });
		if (state !== 'granted') return;
	} catch {
		return;
	}
	const found = await locateCity();
	return typeof found === 'string' ? undefined : found;
}
