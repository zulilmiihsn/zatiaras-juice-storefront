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
		load: 'NORMAL',
		acceptsWebOrders: true,
		verified: true,
		// Published employer address: G4FP+GX5, Juanda, Samarinda (checked 2026-10-12).
		// Google Open Location Code recovery: 6PFVG4FP+GX5, cell centre.
		coordinates: {
			latitude: -0.4762375,
			longitude: 117.137484375,
			verified: true,
			source: 'https://www.kitalulus.com/company/zatiaras-juice-samarinda-r6vq',
			verifiedAt: '2026-10-12'
		}
	},
	{
		id: 'wahid-hasyim',
		name: 'Wahid Hasyim 1 (M Yamin)',
		city: 'Samarinda',
		cityId: 'samarinda',
		// Update owner 2026-12-07: cabang Slamet Riyadi tutup permanen, pindah ke Wahid Hasyim 1 (M Yamin),
		// titik samping kiri Universitas Widya Gama Mahakam (patokan Google Maps: Nokasamarinda, G5Q2+82).
		address:
			'Jl. KH. Wahid Hasyim I (M. Yamin), samping kiri Universitas Widya Gama Mahakam, Sempaja Selatan, Samarinda Utara, Kota Samarinda, Kalimantan Timur 75119',
		hours: 'Mon-Sun 07:00-23:00',
		load: 'NORMAL',
		// Tutup pesanan web sampai cabang POS dipetakan ke 'wahid-hasyim'.
		acceptsWebOrders: false,
		verified: true,
		coordinates: {
			latitude: -0.4616335,
			longitude: 117.1501141,
			verified: true,
			source:
				'Google Maps: Nokasamarinda (Jl. Wahid Hasyim I, Plus Code G5Q2+82, samping kiri Universitas Widya Gama Mahakam)',
			verifiedAt: '2026-12-07'
		}
	},
	{
		id: 'merah-delima',
		name: 'Merah Delima',
		city: 'Berau',
		cityId: 'berau',
		address:
			'Jl. Merah Delima No. 25, seberang Klinik Berlian Bakti, Tanjung Redeb, Berau, Kalimantan Timur 77315',
		hours: '08:00-22:00 WITA',
		load: 'NORMAL',
		acceptsWebOrders: true,
		phone: '+62813-4988-2015',
		verified: true,
		// Update owner 2026-12-07: seberang persis Klinik Berlian Bakti, Jl. Merah Delima.
		// Google Maps: Zatiaras Juice (Healthy and Fresh), Jl. Merah Delima No. 25, Plus Code 4FWW+5J.
		coordinates: {
			latitude: 2.1454542,
			longitude: 117.4966209,
			verified: true,
			source:
				'Google Maps: Zatiaras Juice (Healthy and Fresh), Jl. Merah Delima No. 25, Plus Code 4FWW+5J',
			verifiedAt: '2026-12-07'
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
		hours: 'Mon-Sun 08:00-22:00',
		load: 'NORMAL',
		acceptsWebOrders: true,
		verified: true,
		coordinates: {
			latitude: -1.2430708,
			longitude: 116.8885731,
			verified: true,
			source: 'Google Maps: Zatiaras Juice Balikpapan, Jl. Kutilang Raya No. 6, Plus Code QV4Q+QC',
			verifiedAt: '2026-12-07'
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
