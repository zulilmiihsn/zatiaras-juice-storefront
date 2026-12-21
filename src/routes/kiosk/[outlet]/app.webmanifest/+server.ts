import { error, json } from '@sveltejs/kit';
import { canAcceptWebOrders, getOutlet } from '$lib/core/outlets';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const outlet = getOutlet(params.outlet);
	if (!outlet || !canAcceptWebOrders(outlet)) error(404, 'Outlet tidak ditemukan.');
	const scope = `/kiosk/${outlet.id}`;
	return json(
		{
			id: scope + '?tablet=1',
			name: `Zatiaras Kios · ${outlet.name}`,
			short_name: 'Zatiaras Kios',
			lang: 'id',
			start_url: scope + '?tablet=1',
			scope,
			display: 'fullscreen',
			display_override: ['fullscreen', 'standalone'],
			background_color: '#fffbf4',
			theme_color: '#fffbf4',
			icons: [192, 512].map((size) => ({
				src: `/icons/kiosk-${size}.png`,
				sizes: `${size}x${size}`,
				type: 'image/png'
			}))
		},
		{ headers: { 'content-type': 'application/manifest+json' } }
	);
};
