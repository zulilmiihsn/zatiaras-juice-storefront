import type { LayoutServerLoad } from './$types';
import { qrisSimEnabled } from '$lib/core/checkout-gate';

// Teruskan geolokasi kasar Cloudflare (kota/region) ke layout untuk SARAN saja.
// Tidak pernah mengunci outlet. Lokal (dev): platform undefined -> null.
export const load: LayoutServerLoad = async ({ platform }) => {
	const cf = platform?.cf as { city?: string; region?: string; country?: string } | undefined;
	const env = platform?.env as { STAGING_QRIS_SIM?: string } | undefined;
	return {
		cfCity: cf?.city ?? null,
		cfRegion: cf?.region ?? null,
		cfCountry: cf?.country ?? null,
		// Hanya true di Worker staging (env STAGING_QRIS_SIM=1); bukan rahasia.
		qrisSim: qrisSimEnabled(env?.STAGING_QRIS_SIM)
	};
};
