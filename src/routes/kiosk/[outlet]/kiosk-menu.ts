import type { Order, OutletId } from '$lib/core/contracts';
import { posLineId } from '$lib/core/live-menu';
import type { MenuCard } from '$lib/core/menu-sections';
import type { DrinkExtras, ItemOptions } from '$lib/core/options';
import { addLine, checkoutLines, type Line } from '$lib/stores/cart-logic';
import { saveOrder } from '$lib/stores/orders';
import { liveMenu } from '$lib/stores/live-menu.svelte';

export function setupTabletIdleWatch(options: {
	idleUrl: () => string;
	isSending: () => boolean;
	getPrompt: () => HTMLDialogElement | undefined;
}): () => void {
	const idleMs = 5 * 60_000;
	const warningMs = 30_000;
	let lastInput = Date.now();
	let timer: ReturnType<typeof setTimeout>;
	const events = ['pointerdown', 'keydown', 'click', 'input', 'wheel', 'touchmove'];

	function checkIdle() {
		clearTimeout(timer);
		const left = lastInput + idleMs - Date.now();
		if (options.isSending()) {
			timer = setTimeout(checkIdle, 1000);
		} else if (left <= 0) {
			location.replace(options.idleUrl());
		} else if (left <= warningMs) {
			const prompt = options.getPrompt();
			if (prompt && !prompt.open) prompt.showModal();
			timer = setTimeout(checkIdle, left);
		} else {
			timer = setTimeout(checkIdle, left - warningMs);
		}
	}

	function interact(event: Event) {
		if (!event.isTrusted) return;
		if (Date.now() - lastInput < idleMs) lastInput = Date.now();
		checkIdle();
	}

	for (const event of events) {
		window.addEventListener(event, interact, { passive: true, capture: true });
	}
	document.addEventListener('visibilitychange', checkIdle);
	checkIdle();

	return () => {
		clearTimeout(timer);
		for (const event of events) window.removeEventListener(event, interact, true);
		document.removeEventListener('visibilitychange', checkIdle);
	};
}

export function addKioskCardLine(
	lines: Line[],
	card: MenuCard,
	opts: ItemOptions,
	qty: number,
	price: number,
	outletId: OutletId,
	extras: DrinkExtras
): { lines?: Line[]; problem?: string } {
	if (!card.pos) return {};
	const pos = card.pos;
	const next = addLine(
		lines,
		liveMenu.withoutDrinkOptions({
			menuItemId: card.website?.slug ?? posLineId(pos.id),
			posProductId: pos.id,
			name: pos.name,
			price,
			qty,
			...opts,
			...extras,
			outletId,
			availability: 'AVAILABLE'
		})
	);
	if (next.length > 20 || next.some((line) => line.qty > 20)) {
		return { problem: 'Maksimal 20 pilihan dan 20 item per pilihan.' };
	}
	return { lines: next };
}

export type KioskSubmitOutcome =
	{ ok: true } | { ok: false; uncertain?: boolean; problem?: string; refreshMenu?: boolean };

export async function submitKioskOrder(params: {
	outletId: OutletId;
	sessionId: string;
	menuProof: string;
	name: string;
	lines: Line[];
	total: number;
	tablet: boolean;
}): Promise<KioskSubmitOutcome> {
	const { outletId, sessionId, menuProof, name, lines, total, tablet } = params;
	try {
		const response = await fetch('/api/orders', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'x-kiosk-session': sessionId,
				'x-kiosk-menu': menuProof
			},
			body: JSON.stringify({
				outletId,
				name: name.trim(),
				items: checkoutLines(lines)
			}),
			signal: AbortSignal.timeout(15000)
		});
		if (!response.ok) {
			const result = (await response.json()) as { error: string };
			if (
				response.status === 410 ||
				response.status === 403 ||
				result.error === 'idempotency_conflict'
			) {
				location.reload();
				return { ok: true };
			}
			if (
				response.status >= 500 &&
				!['busy', 'ordering_closed', 'kiosk_unavailable'].includes(result.error)
			) {
				throw new Error('Order unavailable');
			}
			if (
				['price_changed', 'item_sold_out', 'add_on_unavailable', 'item_unknown'].includes(
					result.error
				)
			) {
				return {
					ok: false,
					uncertain: false,
					problem: 'Menu berubah. Hapus pilihan yang berubah dan pilih kembali.',
					refreshMenu: true
				};
			}
			if (result.error === 'pickup_closed') {
				return { ok: false, uncertain: false, problem: 'Outlet sudah tutup. Hubungi kasir.' };
			}
			if (response.status === 429 || result.error === 'busy') {
				return {
					ok: false,
					uncertain: false,
					problem: 'Antrean sedang ramai. Coba lagi sebentar.'
				};
			}
			return {
				ok: false,
				uncertain: false,
				problem: 'Periksa pilihan menu atau minta bantuan kasir.'
			};
		}

		const result = (await response.json()) as Pick<
			Order,
			'id' | 'items' | 'total' | 'payTotal' | 'state' | 'paymentMode' | 'pickupNote' | 'expiresAt'
		> & { name: string };
		if (
			!/^ZT-[A-Z2-9]{6}$/.test(result.id) ||
			result.paymentMode !== 'KIOSK_QRIS' ||
			result.total !== total ||
			result.payTotal !== total
		) {
			throw new Error('Invalid receipt');
		}
		if (tablet) {
			// Di perangkat bersama, hanya tampilkan kode pesanan dan nominal.
			location.reload();
			return { ok: true };
		}
		const order: Order = {
			id: result.id,
			outletId,
			items: result.items,
			total: result.total,
			payTotal: result.payTotal,
			uniqueCode: 0,
			state: result.state,
			paymentMode: 'KIOSK_QRIS',
			pickupSlotId: 'kiosk',
			pickupNote: result.pickupNote,
			expiresAt: result.expiresAt,
			contact: { name: result.name, whatsapp: '' }
		};
		try {
			saveOrder(order);
		} catch {
			/* Struk dari server tetap bisa diakses tanpa local storage. */
		}
		location.replace('/order/' + order.id);
		return { ok: true };
	} catch {
		return {
			ok: false,
			uncertain: true,
			problem: 'Kiriman belum terkonfirmasi. Periksa lagi dengan sesi ini.'
		};
	}
}
