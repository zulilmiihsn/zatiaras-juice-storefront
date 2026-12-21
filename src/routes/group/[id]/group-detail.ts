import type { GroupOrderState, Outlet } from '$lib/core/contracts';
import { getMenuItem } from '$lib/data/menu';
import { totalCups, type GroupRequest } from '$lib/group/logic';
import { outletMapPoint } from '$lib/location/map';

export const GROUP_STATUS_LABEL: Record<GroupOrderState, string> = {
	REQUESTED: 'Draf tersimpan',
	REVIEWING: 'Draf tersimpan',
	APPROVED: 'Disetujui outlet',
	REJECTED: 'Tidak dapat diproses',
	PENDING_PAYMENT: 'Menunggu pembayaran',
	CONFIRMED: 'Terkonfirmasi',
	SCHEDULED_PREPARATION: 'Dijadwalkan disiapkan',
	READY: 'Siap diambil',
	COMPLETED: 'Selesai'
};

export function getGroupRouteUrl(targetOutlet: Outlet | undefined): string | undefined {
	if (!targetOutlet) return undefined;
	const point = outletMapPoint(targetOutlet);
	return point
		? `https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`
		: targetOutlet.mapsUrl;
}

export function buildGroupSummaryText(
	g: GroupRequest | undefined,
	targetOutlet: Outlet | undefined
): string {
	if (!g) return '';
	const outletName = targetOutlet?.name ?? g.outletId;
	const city = targetOutlet?.city ? ` (${targetOutlet.city})` : '';
	const items = g.lines.map(
		(l, i) => `${i + 1}. ${getMenuItem(l.menuItemId)?.name ?? l.name ?? l.menuItemId} x${l.qty}`
	);
	return [
		`Halo Zatiaras Juice, saya mau pesan rame-rame (${g.id})`,
		'',
		`Outlet: ${outletName}${city}`,
		`Jadwal ambil: ${g.schedule}`,
		`Nama/Instansi: ${g.name}`,
		`WhatsApp: ${g.whatsapp}`,
		'',
		...items,
		'',
		`Total: ${totalCups(g.lines)} cup`,
		'Mohon konfirmasi stok, harga, dan jadwal ambilnya.'
	].join('\n');
}
