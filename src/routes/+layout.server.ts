import type { LayoutServerLoad } from './$types';
import { simulationEnabled, gatewayConfig } from '$lib/server/qris';
import type { ServerEnv } from '$lib/server/staff-session';

// Teruskan geolokasi kasar Cloudflare (kota/region) ke layout untuk SARAN saja.
// Tidak pernah mengunci outlet. Lokal (dev): platform undefined -> null.
export const load: LayoutServerLoad = async ({ platform, url }) => {
	const cf = platform?.cf as { city?: string; region?: string; country?: string } | undefined;
	const env = platform?.env as unknown as ServerEnv | undefined;
	return {
		cfCity: cf?.city ?? null,
		cfRegion: cf?.region ?? null,
		cfCountry: cf?.country ?? null,
		// Hanya true di Worker staging (env STAGING_QRIS_SIM=1); bukan rahasia.
		qrisSim: simulationEnabled(env, url.hostname),
		qrisGateway: Boolean(gatewayConfig(env, url))
	};
};
