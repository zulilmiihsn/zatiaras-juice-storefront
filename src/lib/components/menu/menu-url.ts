import { browser } from '$app/environment';
import { replaceState } from '$app/navigation';
import type { OutletId } from '$lib/core/contracts';
import { isValidOutletId } from '$lib/core/outlets';
import { cart } from '$lib/stores/cart.svelte';
import { liveMenu } from '$lib/stores/live-menu.svelte';

export type MenuUrlOutletAction =
	| { type: 'none' }
	| { type: 'lock'; outlet: OutletId }
	| { type: 'switch'; outlet: OutletId; announce: boolean }
	| { type: 'confirm'; outlet: OutletId };

export interface MenuUrlSyncPlan {
	searchQuery: string;
	requestedOutlet: OutletId | null;
	outletAction: MenuUrlOutletAction;
}

export function parseMenuSearch(searchParams: URLSearchParams): string {
	return (searchParams.get('cari') ?? '').trim().slice(0, 100);
}

export function parseMenuOutlet(searchParams: URLSearchParams): OutletId | null {
	const raw = searchParams.get('outlet');
	return raw && isValidOutletId(raw) ? (raw as OutletId) : null;
}

/**
 * Satu jalur sinkronisasi query `/menu` (`cari` & `outlet`) saat navigasi SPA maupun maju/mundur.
 * Tidak menimpa pilihan manual saat URL tidak menyebut outlet; tetap meminta konfirmasi jika
 * keranjang aktif berisi item dari outlet berbeda.
 */
export function resolveMenuUrlSync(input: {
	searchParams: URLSearchParams;
	activeOutlet: OutletId;
	cartOutletId: string;
	cartEmpty: boolean;
	cartOutletChosen: boolean;
}): MenuUrlSyncPlan {
	const searchQuery = parseMenuSearch(input.searchParams);
	const requestedOutlet = parseMenuOutlet(input.searchParams);
	if (!requestedOutlet) {
		return { searchQuery, requestedOutlet: null, outletAction: { type: 'none' } };
	}
	if (!input.cartEmpty && input.cartOutletId !== requestedOutlet) {
		return {
			searchQuery,
			requestedOutlet,
			outletAction: { type: 'confirm', outlet: requestedOutlet }
		};
	}
	if (input.activeOutlet === requestedOutlet) {
		return {
			searchQuery,
			requestedOutlet,
			outletAction: input.cartOutletChosen
				? { type: 'none' }
				: { type: 'lock', outlet: requestedOutlet }
		};
	}
	return {
		searchQuery,
		requestedOutlet,
		outletAction: { type: 'switch', outlet: requestedOutlet, announce: true }
	};
}

export function buildMenuUrlWithOutlet(currentUrl: URL, nextOutlet: OutletId): URL {
	const next = new URL(currentUrl);
	next.searchParams.set('outlet', nextOutlet);
	return next;
}

export function syncMenuOutletInUrl(
	currentUrl: URL,
	targetOutlet: OutletId,
	state: App.PageState
): void {
	if (!browser || currentUrl.searchParams.get('outlet') === targetOutlet) return;
	try {
		replaceState(buildMenuUrlWithOutlet(currentUrl, targetOutlet), state);
	} catch {
		/* abaikan bila router belum siap */
	}
}

export type AppliedMenuUrlResult = {
	searchQuery: string;
	clearPending: boolean;
	outletChosen: boolean;
	nextOutlet?: OutletId;
	confirmOutlet?: { outlet: OutletId; revision: string };
};

export function applyMenuUrlParams(
	searchParams: URLSearchParams,
	activeOutlet: OutletId
): AppliedMenuUrlResult {
	cart.sync();
	const plan = resolveMenuUrlSync({
		searchParams,
		activeOutlet,
		cartOutletId: cart.outletId,
		cartEmpty: cart.empty,
		cartOutletChosen: cart.outletChosen
	});
	if (plan.outletAction.type === 'none') {
		return {
			searchQuery: plan.searchQuery,
			clearPending: !plan.requestedOutlet,
			outletChosen: false
		};
	}
	if (plan.outletAction.type === 'confirm' || !cart.setOutlet(plan.outletAction.outlet)) {
		return {
			searchQuery: plan.searchQuery,
			clearPending: false,
			outletChosen: true,
			confirmOutlet: { outlet: plan.outletAction.outlet, revision: cart.revision }
		};
	}
	return {
		searchQuery: plan.searchQuery,
		clearPending: true,
		outletChosen: true,
		nextOutlet: plan.outletAction.outlet
	};
}

export type OutletSwitchActionResult =
	| { kind: 'noop' }
	| { kind: 'switched'; outlet: OutletId; announce: boolean }
	| { kind: 'confirm'; outlet: OutletId; revision: string };

export function applyMenuOutletSelection(
	targetOutlet: string,
	activeOutlet: OutletId
): OutletSwitchActionResult {
	cart.sync();
	if (!isValidOutletId(targetOutlet)) return { kind: 'noop' };
	if (activeOutlet === targetOutlet) {
		if (!cart.outletChosen) cart.setOutlet(targetOutlet);
		return { kind: 'switched', outlet: targetOutlet, announce: false };
	}
	if ((!cart.empty && cart.outletId !== targetOutlet) || !cart.setOutlet(targetOutlet)) {
		return { kind: 'confirm', outlet: targetOutlet, revision: cart.revision };
	}
	return { kind: 'switched', outlet: targetOutlet, announce: true };
}

export function commitPendingOutletSwitch(
	targetOutlet: OutletId,
	expectedRevision: string | null
): { ok: true; outlet: OutletId } | { ok: false; revision: string; notice: string } {
	cart.sync();
	if (expectedRevision && !cart.empty && cart.revision !== expectedRevision) {
		return {
			ok: false,
			revision: cart.revision,
			notice: 'Keranjang diperbarui di tab lain. Periksa ulang sebelum pindah outlet.'
		};
	}
	cart.switchOutletWithRevalidation(targetOutlet, liveMenu.resolverFor(targetOutlet));
	return { ok: true, outlet: targetOutlet };
}
