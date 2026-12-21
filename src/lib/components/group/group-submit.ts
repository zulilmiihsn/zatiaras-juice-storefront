import type { OutletId } from '$lib/core/contracts';
import { posImagePath, posLineId } from '$lib/core/live-menu';
import { menuSections } from '$lib/core/menu-sections';
import { groupWhatsapp } from '$lib/core/whatsapp-order';
import { MAX_GROUP_LINES, MAX_GROUP_QTY } from '$lib/group/limits';
import { submitGroup } from '$lib/group/logic';
import { MAX_PICKUP_DELAY_MS, formatPickup, pickupTimestamp } from '$lib/group/schedule';
import { liveMenu } from '$lib/stores/live-menu.svelte';
import { getOrder, saveOrder } from '$lib/stores/orders';
import { track } from '$lib/analytics/events';
import {
	PENDING_GROUP_KEY,
	RETRY_MESSAGE,
	type GroupLine,
	type GroupMenuSection,
	type GroupOrderResponse,
	type GroupPayload,
	type PendingGroup
} from './group-types';

export function buildGroupSections(activeOutlet: OutletId): GroupMenuSection[] {
	return menuSections(liveMenu.catalogFor(activeOutlet)).flatMap((section) => {
		const items = section.items.flatMap(({ name, website, pos }) => {
			const posProductId = pos?.id ?? (website && liveMenu.productIdFor(website, activeOutlet));
			const available =
				pos?.available ??
				(website && liveMenu.availabilityFor(website, activeOutlet) !== 'SOLD_OUT');
			const price = pos?.price ?? (website && liveMenu.priceFor(website, activeOutlet));
			if (!posProductId || !available || !price || !Number.isSafeInteger(price)) return [];
			return [
				{
					id: website?.slug ?? posLineId(posProductId),
					slug: website?.slug,
					posProductId,
					name: website ? liveMenu.nameFor(website, activeOutlet) : name,
					price,
					imageSrc: posImagePath(pos?.imageKey)
				}
			];
		});
		return items.length ? [{ slug: section.slug, name: section.name, items }] : [];
	});
}

export function validateGroupDetails(input: {
	name: string;
	whatsapp: string;
	pickupDate: string;
	pickupTime: string;
	lines: GroupLine[];
}): { error: string } | { details: { name: string; whatsapp: string; pickupAt: number } } {
	const cleanName = input.name.trim();
	const phone = groupWhatsapp(input.whatsapp);
	const pickupAt = pickupTimestamp(input.pickupDate, input.pickupTime);
	const now = Date.now();
	if (
		!cleanName ||
		!input.whatsapp.trim() ||
		!input.pickupDate ||
		!input.pickupTime ||
		!input.lines.length
	) {
		return {
			error: 'Isi nama, nomor WhatsApp, tanggal dan jam ambil, lalu pilih minimal satu minuman.'
		};
	}
	if (!phone) return { error: 'Gunakan nomor WhatsApp berawalan 08 atau +628.' };
	if (!Number.isFinite(pickupAt) || pickupAt <= now) {
		return { error: 'Pilih tanggal dan jam ambil yang masih akan datang (WITA).' };
	}
	if (pickupAt > now + MAX_PICKUP_DELAY_MS) {
		return { error: 'Pilih jadwal ambil dalam 59 hari ke depan.' };
	}
	if (
		input.lines.length > MAX_GROUP_LINES ||
		input.lines.some((line) => line.qty > MAX_GROUP_QTY)
	) {
		return {
			error: `Maksimal ${MAX_GROUP_LINES} jenis minuman, ${MAX_GROUP_QTY} cup per jenis.`
		};
	}
	return { details: { name: cleanName, whatsapp: phone, pickupAt } };
}

export function persistGroupDraft(input: {
	outletId: OutletId;
	name: string;
	whatsapp: string;
	pickupDate: string;
	pickupTime: string;
	lines: GroupLine[];
}): { id: string } | { error: string } {
	const validated = validateGroupDetails(input);
	if ('error' in validated) return { error: validated.error };
	try {
		const g = submitGroup({
			outletId: input.outletId,
			...validated.details,
			schedule: formatPickup(validated.details.pickupAt),
			lines: input.lines.map(({ menuItemId, qty, name }) => ({ menuItemId, qty, name }))
		});
		return { id: g.id };
	} catch {
		return {
			error: 'Draf tidak dapat disimpan di browser. Coba lagi atau hubungi outlet langsung.'
		};
	}
}

export function createPendingSubmission(input: {
	outletId: OutletId | '';
	menuReady: boolean;
	needsReview: boolean;
	remaining: number;
	minimumLabel: string;
	name: string;
	whatsapp: string;
	pickupDate: string;
	pickupTime: string;
	lines: GroupLine[];
}): { submission: PendingGroup } | { error: string } {
	if (input.remaining > 0) return { error: input.minimumLabel };
	const validated = validateGroupDetails(input);
	if ('error' in validated) return { error: validated.error };
	if (!input.outletId || !input.menuReady || input.needsReview) {
		return { error: 'Periksa menu yang tersedia di outlet sebelum mengirim.' };
	}
	try {
		const payload: GroupPayload = {
			outletId: input.outletId,
			name: validated.details.name,
			group: { whatsapp: validated.details.whatsapp, pickupAt: validated.details.pickupAt },
			items: input.lines.flatMap(({ item, qty }) =>
				item
					? [
							{
								slug: item.slug,
								posProductId: item.posProductId,
								qty,
								expectedUnitPrice: item.price
							}
						]
					: []
			)
		};
		const submission: PendingGroup = { key: crypto.randomUUID(), payload };
		sessionStorage.setItem(PENDING_GROUP_KEY, JSON.stringify(submission));
		return { submission };
	} catch {
		return {
			error: 'Browser belum bisa menyimpan kiriman. Izinkan penyimpanan browser, lalu coba lagi.'
		};
	}
}

function mapGroupApiError(
	code: string | undefined,
	minimumLabel: string
): { error: string; keepPending?: boolean; refreshMenu?: boolean } {
	switch (code) {
		case 'group_minimum_not_met':
			return { error: minimumLabel };
		case 'pickup_invalid':
			return {
				error: 'Jadwal ambil sudah lewat atau tidak valid. Pilih tanggal dan jam lain (WITA).'
			};
		case 'whatsapp_invalid':
			return { error: 'Gunakan nomor WhatsApp berawalan 08 atau +628.' };
		case 'item_sold_out':
		case 'item_unknown':
			return { error: 'Stok minuman berubah. Periksa kembali pilihanmu.', refreshMenu: true };
		case 'price_changed':
			return {
				error: 'Harga menu berubah. Periksa kembali total sebelum mengirim.',
				refreshMenu: true
			};
		case 'ordering_closed':
		case 'outlet_paused':
			return {
				error: 'Outlet sedang menutup pesanan online. Pilih outlet lain atau coba lagi nanti.'
			};
		case 'too_many_lines':
			return { error: `Pesanan bisa memuat maksimal ${MAX_GROUP_LINES} jenis minuman.` };
		case 'bad_request':
		case 'outlet_invalid':
		case 'name_required':
		case 'cart_empty':
		case 'option_invalid':
			return { error: 'Data pesanan belum valid. Periksa jadwal, outlet, dan pilihan minuman.' };
		case 'idempotency_conflict':
			return { error: 'Kiriman tidak dapat dicocokkan. Periksa pesananmu lalu kirim ulang.' };
		case 'payment_unavailable':
			return { error: 'Pembayaran belum tersedia. Coba lagi nanti.' };
		case 'rate_limited':
			return {
				error: 'Terlalu banyak percobaan. Tunggu sebentar, lalu ketuk Cek kiriman.',
				keepPending: true
			};
		default:
			return { error: RETRY_MESSAGE, keepPending: true };
	}
}

export type GroupSubmitResult =
	| { ok: true; orderId: string }
	| { ok: false; error: string; clearPending: boolean; refreshMenu: boolean };

export async function postPendingGroupOrder(
	pending: PendingGroup,
	minimumLabel: string
): Promise<GroupSubmitResult> {
	const { key, payload } = pending;
	try {
		const response = await fetch('/api/orders', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'idempotency-key': key },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(20000)
		});
		if (!response.ok) {
			const problem = (await response.json().catch(() => null)) as { error?: string } | null;
			const mapped = mapGroupApiError(problem?.error, minimumLabel);
			return {
				ok: false,
				error: mapped.error,
				clearPending: !mapped.keepPending,
				refreshMenu: Boolean(mapped.refreshMenu)
			};
		}
		const order = (await response.json()) as GroupOrderResponse;
		if (!order.id || !order.state || !Array.isArray(order.items)) throw new Error('invalid_order');
		if (!getOrder(order.id)) {
			saveOrder({
				...order,
				outletId: payload.outletId,
				contact: { name: order.name ?? payload.name, whatsapp: '' },
				pickupSlotId: `${payload.outletId}-group`
			});
			track('group_order_submitted', { outlet: payload.outletId, value: order.total });
		}
		return { ok: true, orderId: order.id };
	} catch {
		return { ok: false, error: RETRY_MESSAGE, clearPending: false, refreshMenu: false };
	}
}
