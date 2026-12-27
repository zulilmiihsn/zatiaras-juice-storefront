// Ringkasan situs untuk asisten AI (llms.txt). Dibuat dari data outlet yang sama dengan situs,
// jadi tidak bisa menyimpang. Alamat yang belum terverifikasi sengaja tidak ditulis.
import {
	CITIES,
	OUTLETS,
	canAcceptWebOrders,
	formatOutletHours,
	outletPath
} from '$lib/core/outlets';
import { FAQ } from '$lib/data/faq';
import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
import { canonical, SITE_NAME } from '$lib/seo';

export function GET(): Response {
	const lines: string[] = [
		`# ${SITE_NAME}`,
		'',
		'> Kedai jus dan minuman buah di Kalimantan Timur, Indonesia. Outlet di Samarinda, Berau, dan Balikpapan. Jus dibuat saat dipesan. Pesan lewat situs lalu ambil di outlet. Ukuran Reguler 16 oz dan Jumbo 22 oz, manis dan es bisa diatur.',
		'',
		'## Halaman utama',
		`- [Menu](${canonical('/menu')}): daftar menu dan harga per outlet`,
		`- [Outlet](${canonical('/locations')}): semua outlet, alamat, dan jam buka`,
		`- [Tentang](${canonical('/about')})`,
		'',
		'## Pilihan menu'
	];
	for (const guide of MENU_GUIDES) {
		lines.push(`- [${guide.title}](${canonical(guidePath(guide))}): ${guide.description}`);
	}
	lines.push('', '## Kota');
	for (const c of CITIES) lines.push(`- [Jus di ${c.name}](${canonical(`/${c.id}`)})`);
	lines.push('', '## Outlet');
	for (const o of OUTLETS) {
		const location = o.verified && !o.address.startsWith('VERIFY') ? `${o.address}. ` : '';
		const hours =
			o.verified && !o.hours.startsWith('VERIFY') ? `Jam: ${formatOutletHours(o.hours)} WITA.` : '';
		const web = canAcceptWebOrders(o)
			? ''
			: ' Pesan online belum tersedia, pesan langsung di outlet.';
		lines.push(
			`- [${SITE_NAME} ${o.name}, ${o.city}](${canonical(outletPath(o))}): ${location}${hours}${web}`.trimEnd()
		);
	}
	lines.push('', '## Pertanyaan umum');
	for (const item of FAQ) lines.push(`- ${item.q} ${item.a}`);
	return new Response(lines.join('\n') + '\n', {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
}
