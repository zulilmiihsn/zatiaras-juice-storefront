// Multi-city outlet truth.
// Sumber operasional (research 2026-09-25):
// - Repo publik resmi tim (zulilmiihsn/zatiaras-juice-storefront, lib/supabase.ts
//   branchInfoData + pages/index.tsx): alamat + jam + telepon Berau & Samarinda.
// - Live site resmi zatiarasjuice.biz.id: kartu Berau (alamat + 08:00-22:00 WITA).
// - Struk GoFood Berau Des 2023 (Scribd F-2303488842): "Jl Merah Delima
//   (Depan Klinik Berlian Bakti)" — koroborasi landmark Berau.
// - Kitalulus company profile: plus-code Juanda G4FP+GX5, Jl. Ir. H. Juanda,
//   Sidodadi, Samarinda Ulu 75243.
// Yang TIDAK ditemukan di sumber mana pun: alamat Slamet Riyadi,
// Kutilang, Gatot Subroto; harga menu terkini (Supabase dinamis, tak
// terakses publik; struk 2023 basi) — tetap VERIFY, jangan invent.
// Update owner 2026-11-16: Balikpapan tinggal satu outlet, MT Haryono (Kutilang dan Gatot Subroto dihapus).
// Update owner 2026-11-16: alamat Juanda yang benar = versi prototype (Jl. Juanda No. 8, Air Hitam,
// depan Kantor Imigrasi); versi "samping Ami Ali Parfum, Sidodadi" dari situs lama sudah tidak dipakai.
// Update owner 2026-09-25: Slamet Riyadi 07:00-22:00, Minggu libur (cocok
// planning truth); Kutilang + Gatot Subroto ikut jam Juanda Mon-Sun
// 07:00-23:00. Alamat Balikpapan + Slamet Riyadi tetap VERIFY.
// Owner reconfirmed 2026-12-22: outlets open daily; Juanda closes 23:00,
// M. Yamin, Merah Delima, and Kutilang close 22:00.
// Later owner instruction supersedes the Kutilang closing time above. Follow its Google Maps listing, 23:30 WITA.
import type { City, CityInfo, Outlet, OutletId } from './contracts';

export const CITIES: CityInfo[] = [
	{ id: 'samarinda', name: 'Samarinda', tagline: 'Juanda · Wahid Hasyim 1' },
	{ id: 'berau', name: 'Berau', tagline: 'Merah Delima' },
	{ id: 'balikpapan', name: 'Balikpapan', tagline: 'Kutilang' }
];

export const OUTLETS: Outlet[] = [
	{
		id: 'juanda',
		name: 'Juanda',
		city: 'Samarinda',
		cityId: 'samarinda',
		address:
			'Jl. Juanda No. 8, Air Hitam, Samarinda Ulu, Kota Samarinda. Turunan flyover Juanda, depan Kantor Imigrasi Kelas I Samarinda',
		hours: 'Mon-Sun 07:00-23:00',
		mapsUrl: 'https://share.google/dv6FEiBoVfq9loduK',
		grabFoodUrl:
			'https://food.grab.com/id/id/restaurant/zatiaras-jus-healthy-fresh-jalan-juanda-delivery/6-C35THCJVGJXANX',
		load: 'NORMAL',
		acceptsWebOrders: true,
		phone: '+62813-5007-6071',
		verified: true,
		// Owner-provided Maps pin supersedes the older employer-profile coordinate.
		coordinates: {
			latitude: -0.4760393,
			longitude: 117.1375474,
			verified: true,
			source: 'Owner-provided Google Maps pin',
			verifiedAt: '2026-12-22'
		}
	},
	{
		id: 'wahid-hasyim',
		name: 'Wahid Hasyim 1 (M Yamin)',
		city: 'Samarinda',
		cityId: 'samarinda',
		// Owner-provided Maps pin identifies the M. Yamin / Kampus Biru location.
		address:
			'Jl. M. Yamin, Gg. Kampus Biru, samping kiri Universitas Widya Gama Mahakam, Sempaja Selatan, Samarinda Utara, Kota Samarinda, Kalimantan Timur 75119',
		hours: 'Mon-Sun 07:00-22:00',
		mapsUrl: 'https://share.google/zBleXyOMVHeG8HRJY',
		load: 'NORMAL',
		phone: '+62813-5007-6071',
		// Tutup pesanan web sampai cabang POS dipetakan ke 'wahid-hasyim'.
		acceptsWebOrders: false,
		verified: true,
		coordinates: {
			latitude: -0.4616434,
			longitude: 117.1501873,
			verified: true,
			source: 'Owner-provided Google Maps pin',
			verifiedAt: '2026-12-22'
		}
	},
	{
		id: 'merah-delima',
		name: 'Merah Delima',
		city: 'Berau',
		cityId: 'berau',
		address:
			'Jl. Merah Delima No. 25, seberang Klinik Berlian Bakti, Tanjung Redeb, Berau, Kalimantan Timur 77315',
		hours: 'Mon-Sun 07:00-22:00',
		mapsUrl: 'https://share.google/DVPYEY8TuyieVOM7l',
		grabFoodUrl:
			'https://food.grab.com/id/id/restaurant/zatiaras-juice-tanjung-redeb-delivery/6-C36KGVAXKE6FL6',
		load: 'NORMAL',
		acceptsWebOrders: true,
		phone: '+62813-5035-4856',
		verified: true,
		// Update owner 2026-12-07: seberang persis Klinik Berlian Bakti, Jl. Merah Delima.
		// Google Maps: Zatiaras Juice (Healthy and Fresh), Jl. Merah Delima No. 25, Plus Code 4FWW+5J.
		coordinates: {
			latitude: 2.1454542,
			longitude: 117.4966209,
			verified: true,
			source: 'Owner-provided Google Maps pin',
			verifiedAt: '2026-12-22'
		}
	},
	{
		id: 'kutilang',
		name: 'Kutilang',
		city: 'Balikpapan',
		cityId: 'balikpapan',
		// Update owner 2026-12-07: cabang Balikpapan adalah Zatiaras Juice Kutilang (menggantikan MT Haryono).
		// Google Maps: Zatiaras Juice Balikpapan, Jl. Kutilang Raya No. 6, Plus Code QV4Q+QC.
		address:
			'Jl. Kutilang Raya No. 6, Gunung Bahagia, Balikpapan Selatan, Kota Balikpapan, Kalimantan Timur 76114',
		hours: 'Mon-Sun 07:00-23:30',
		mapsUrl: 'https://share.google/6v6xBFPqwqr32CJhr',
		grabFoodUrl:
			'https://food.grab.com/id/id/restaurant/zatiaras-juice-balikpapan-gunung-bahagia-delivery/6-C7NUNKEGTELZPE',
		load: 'NORMAL',
		acceptsWebOrders: true,
		phone: '+62813-5035-4856',
		verified: true,
		coordinates: {
			latitude: -1.2430708,
			longitude: 116.8885731,
			verified: true,
			source: 'Owner-provided Google Maps pin',
			verifiedAt: '2026-12-22'
		}
	}
];

export function getOutlet(id: string): Outlet | undefined {
	return OUTLETS.find((o) => o.id === id);
}

export function getOutletsByCity(cityId: string): Outlet[] {
	return OUTLETS.filter((o) => o.cityId === cityId);
}

export function getCity(cityId: string): CityInfo | undefined {
	return CITIES.find((c) => c.id === cityId);
}

export function outletPath(o: Outlet): string {
	return `/${o.cityId}/${o.id}`;
}

export function formatOutletHours(hours: string): string {
	if (hours === 'Mon-Sun 07:00-23:00') return 'Setiap hari · 07.00–23.00';
	if (hours === 'Mon-Sun 07:00-23:30') return 'Setiap hari · 07.00–23.30';
	if (hours === 'Mon-Sun 07:00-22:00') return 'Setiap hari · 07.00–22.00';
	if (hours === 'Mon-Sun 08:00-22:00') return 'Setiap hari · 08.00–22.00';
	if (hours === 'Mon-Sat 07:00-22:00; Sunday closed') {
		return 'Senin–Sabtu · 07.00–22.00 · Minggu libur';
	}
	if (hours.startsWith('VERIFY')) return 'Jam buka menyusul';
	return hours;
}

export function isValidOutletId(id: string): id is OutletId {
	return (OUTLETS as Outlet[]).some((o) => o.id === id);
}

// PAUSED tidak terima order web baru. FR-OUTLET-005 + QUALITY gate.
export function canAcceptWebOrders(outlet: Outlet): boolean {
	if (!outlet.acceptsWebOrders) return false;
	if (outlet.load === 'PAUSED') return false;
	return true;
}

// IP suggestion: nama kota kasar -> cityId. Tidak pernah lock outlet otomatis.
export function suggestCityFromLabel(label: string | null | undefined): CityInfo | undefined {
	if (!label) return undefined;
	const l = label.toLowerCase();
	if (l.includes('samarinda')) return getCity('samarinda');
	if (l.includes('berau') || l.includes('tanjung redeb')) return getCity('berau');
	if (l.includes('balikpapan')) return getCity('balikpapan');
	return undefined;
}

export type { City };
