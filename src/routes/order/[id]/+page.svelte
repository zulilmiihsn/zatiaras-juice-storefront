<script lang="ts">
	// Halaman pesanan pelanggan. Dibuat untuk orang yang jarang belanja online: satu nominal, satu
	// QRIS, langkah pendek, dan status yang berubah sendiri. Server adalah sumber status; salinan
	// di browser hanya untuk menampilkan isi pesanan di perangkat yang sama.
	import './order-layout.css';
	import './order-status.css';
	import './order-details.css';
	import './order-mobile.css';
	import './order-ready.css';
	import './order-pass.css';
	import './order-states.css';
	import { untrack } from 'svelte';
	import { watchOrder } from '$lib/stores/order-updates';
	import { page } from '$app/state';
	import { getOrder, syncOrderState } from '$lib/stores/orders';
	import type { Order } from '$lib/core/contracts';
	import { outletRouteUrl } from '$lib/location/map';
	import { waLink } from '$lib/support';
	import { witaClock } from '$lib/core/format';
	import { getOutlet } from '$lib/core/outlets';
	import { staticQrisImage } from '$lib/core/static-qris';
	import { formatQueueNumber } from '$lib/core/order-number';
	import {
		orderWatchStatus,
		fetchPublicOrder,
		formatTimeLeft,
		fromPublicOrder,
		stageForState
	} from './order-helpers';
	import OrderStoryHero from './OrderStoryHero.svelte';
	import OrderStatusPanel from './OrderStatusPanel.svelte';
	import RefreshStatusButton from './RefreshStatusButton.svelte';

	const { data } = $props();
	let order = $state<Order | undefined>(undefined);
	let loaded = $state(false);
	let copyStatus = $state<'amount' | 'code' | 'failed' | null>(null);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	let unavailable = $state(false);
	let qrFailed = $state(false);
	let refreshing = $state(false);
	let checked = $state(false);
	let checkTimer: ReturnType<typeof setTimeout> | undefined;
	let clock = $state(Date.now());
	let qrUrl = $state<string>();
	let group = $state(false);
	let reviewExpired = $state(false);

	async function pollOrder(id: string, signal: AbortSignal) {
		const p = await fetchPublicOrder(id, signal);
		if (signal.aborted || id !== data.id) return true;
		loaded = true;
		clock = Date.now();
		if (!p || p.id !== id) {
			unavailable = true;
			return false;
		}
		unavailable = false;
		if (qrUrl !== p.qrUrl) qrFailed = false;
		qrUrl = p.qrUrl;
		group = !!p.group;
		reviewExpired = !!p.reviewExpired;
		try {
			syncOrderState(id, p.state, p.queueNumber, p);
		} catch {
			// Status live harus tetap tampil walau local storage tidak tersedia.
		}
		order = fromPublicOrder(p, order);
		return orderWatchStatus(p, clock);
	}

	let updates: ReturnType<typeof watchOrder> | undefined;
	async function manualRefresh(): Promise<void> {
		if (refreshing) return;
		const current = updates;
		if (!current) return;
		refreshing = true;
		checked = false;
		clearTimeout(checkTimer);
		try {
			await current.refresh();
			if (updates === current && order && !unavailable) {
				checked = true;
				checkTimer = setTimeout(() => (checked = false), 1800);
			}
		} finally {
			if (updates === current) refreshing = false;
		}
	}

	$effect(() => {
		const id = data.id;
		loaded = false;
		checked = false;
		refreshing = false;
		unavailable = false;
		qrFailed = false;
		copyStatus = null;
		clock = Date.now();
		qrUrl = undefined;
		group = false;
		reviewExpired = false;
		order = untrack(() => getOrder(id));
		const current = untrack(() => watchOrder(id, (signal) => pollOrder(id, signal)));
		updates = current;
		return () => {
			clearTimeout(copyTimer);
			clearTimeout(checkTimer);
			updates = undefined;
			current.close();
		};
	});

	const outlet = $derived(order ? getOutlet(order.outletId) : undefined);
	const outletName = $derived(outlet?.name ?? order?.outletId ?? '');
	const payTotal = $derived(order?.payTotal ?? order?.total ?? 0);
	const amountDigits = $derived(String(payTotal).length);
	const cups = $derived(order?.items.reduce((s, it) => s + it.qty, 0) ?? 0);
	const deadline = $derived(order?.expiresAt ? witaClock(new Date(order.expiresAt)) : null);
	const timeUp = $derived(order?.expiresAt ? order.expiresAt <= clock : false);
	const help = $derived(order ? waLink(order, 'butuh bantuan') : null);
	const queueLabel = $derived(formatQueueNumber(order?.queueNumber));
	const stage = $derived(stageForState(order?.state));
	const kiosk = $derived(order?.paymentMode === 'KIOSK_QRIS');
	const staticImage = $derived(
		order?.paymentMode === 'CASHIER' && order.state === 'AWAITING_CASHIER'
			? staticQrisImage(outlet)
			: undefined
	);
	const cashierWait = $derived(
		order?.state === 'AWAITING_CASHIER' && page.data.qrisSim && !kiosk && !staticImage
	);
	const activePayment = $derived(stage === 0 && !timeUp);
	const checkingPayment = $derived(stage === 0 && timeUp);
	const expired = $derived(order?.state === 'EXPIRED');
	const featuredDrink = $derived(order?.items[0]?.menuItemId);
	const pickupName = $derived(order?.contact?.name?.trim() ?? '');
	const reorderUrl = $derived(
		group
			? `/group?outlet=${encodeURIComponent(order?.outletId ?? '')}`
			: outlet
				? `/menu?outlet=${encodeURIComponent(outlet.id)}`
				: '/menu'
	);
	const expiresAt = $derived(order?.expiresAt);
	const timeLeft = $derived(formatTimeLeft(expiresAt, clock));
	const routeUrl = $derived(outletRouteUrl(outlet));
	const qrImage = $derived(
		unavailable ? undefined : order?.state === 'PENDING_PAYMENT' ? qrUrl : staticImage
	);

	$effect(() => {
		if (!activePayment || !expiresAt) return;
		const deadlineMs = expiresAt;
		const timer = setInterval(() => {
			clock = Date.now();
			if (clock >= deadlineMs) void updates?.refresh();
		}, 1000);
		return () => clearInterval(timer);
	});

	async function copy(kind: 'amount' | 'code') {
		const id = data.id;
		try {
			await navigator.clipboard.writeText(kind === 'amount' ? String(payTotal) : id);
			if (id !== data.id) return;
			copyStatus = kind;
		} catch {
			if (id !== data.id) return;
			copyStatus = 'failed';
		}
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => (copyStatus = null), 2500);
	}
</script>

<svelte:head>
	<title>Pesanan {data.id} | Zatiaras Juice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="tracking page-wash mx-auto max-w-6xl px-4 sm:px-6">
	{#if !loaded}
		<div class="loading motion-safe:animate-pulse" role="status" aria-label="Memuat pesanan">
			<div></div>
			<div></div>
		</div>
	{:else if !order}
		<section class="missing">
			<h1 class="motion-title font-editorial">Pesanan tidak ditemukan</h1>
			<p>Periksa kode pesanan atau coba lagi.</p>
			<div class="actions">
				<a href="/track" class="primary tap-scale">Cari kode lain</a>
				<RefreshStatusButton {refreshing} {checked} onclick={manualRefresh} />
				<a class="link tap-scale" href="/menu">Ke menu</a>
			</div>
		</section>
	{:else}
		<div
			class="order-view"
			class:preparing={stage === 1}
			class:ready={stage === 2}
			class:timeout={expired || checkingPayment}
		>
			<OrderStoryHero
				{order}
				{qrImage}
				{stage}
				{kiosk}
				{cashierWait}
				{activePayment}
				{checkingPayment}
				{expired}
				{reviewExpired}
				{featuredDrink}
			/>

			<OrderStatusPanel
				{order}
				{outlet}
				{outletName}
				{stage}
				{kiosk}
				{cashierWait}
				{activePayment}
				{checkingPayment}
				{expired}
				{reviewExpired}
				{payTotal}
				{amountDigits}
				{cups}
				{qrImage}
				{qrFailed}
				{deadline}
				{timeLeft}
				{queueLabel}
				{pickupName}
				{reorderUrl}
				{help}
				{routeUrl}
				{copyStatus}
				{unavailable}
				{refreshing}
				{checked}
				onCopy={copy}
				onQrError={() => (qrFailed = true)}
				onQrRetry={() => (qrFailed = false)}
				onManualRefresh={manualRefresh}
			/>
		</div>
	{/if}
</div>
