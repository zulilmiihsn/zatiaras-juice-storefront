<script lang="ts">
	import './checkout-layout.css';
	import './checkout-responsive.css';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, getOutlet } from '$lib/core/outlets';
	import { checkoutGate, hasQrisOrSim } from '$lib/core/checkout-gate';
	import { page } from '$app/state';
	import { finishCheckout, readPendingCheckout } from '$lib/stores/pending-checkout';
	import {
		formatPickup,
		pickupTimestamp,
		sameDayPickupWindow,
		witaDate,
		witaTime
	} from '$lib/group/schedule';
	import { checkoutLines } from '$lib/stores/cart-logic';
	import { orderNoteLimit, orderWhatsapp } from '$lib/core/format';
	import { canonical } from '$lib/seo';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import PinIcon from '$lib/components/PinIcon.svelte';
	import {
		buildCheckoutSubmissionSnapshot,
		postCheckoutOrder,
		saveServerCheckoutOrder,
		validateCheckoutSubmission
	} from './checkout-helpers';
	import CheckoutFormFields from './CheckoutFormFields.svelte';
	import CheckoutUnavailable from './CheckoutUnavailable.svelte';
	import CheckoutSummary from './CheckoutSummary.svelte';

	let name = $state('');
	let nameInput = $state<HTMLInputElement>();
	let whatsapp = $state('');
	let whatsappInput = $state<HTMLInputElement>();
	const previewLimit = 3;
	let expanded = $state(false);
	const visibleLines = $derived(expanded ? cart.lines : cart.lines.slice(0, previewLimit));
	let pickupId = $state('custom');
	let pickupAt = $state(NaN);
	let pickupError = $state('');
	let pickupTimeInput = $state<HTMLInputElement>();
	const customPickup = $derived(pickupId === 'custom');
	let note = $state('');
	let errors = $state<string[]>([]);
	const otherErrors = $derived(
		errors.filter((code) => code !== 'name_required' && code !== 'whatsapp_invalid')
	);
	let isSubmitting = $state(false);
	let sendError = $state('');
	let reviewCart = $state(false);
	let now = $state(new Date());

	const currentOutlet = $derived(getOutlet(cart.outletId));
	const pickupWindow = $derived(
		currentOutlet ? sameDayPickupWindow(currentOutlet.hours, now.getTime()) : null
	);
	const pickupRange = $derived(
		pickupWindow
			? `${witaTime(pickupWindow.earliest).replace(':', '.')}–${witaTime(pickupWindow.latest).replace(':', '.')}`
			: ''
	);
	const pickupClosed = 'Waktu ambil hari ini sudah habis.';
	const catalog = $derived(currentOutlet ? liveMenu.catalogFor(currentOutlet.id) : undefined);
	const pickupLabel = $derived(Number.isFinite(pickupAt) ? formatPickup(pickupAt) : '');
	const noteLimit = $derived(orderNoteLimit(pickupLabel, cart.lines[0]?.note));
	const noteTooLong = $derived(note.trim().length > noteLimit);

	$effect(() => {
		return liveMenu.watch(cart.outletId);
	});
	const gate = $derived(
		checkoutGate({
			outletOpen: currentOutlet ? canAcceptWebOrders(currentOutlet) : false,
			menuVerified: MENU_VERIFIED,
			availabilityVerified: liveMenu.verified(cart.outletId),
			hasQris: page.data.qrisGateway || hasQrisOrSim(currentOutlet, page.data.qrisSim)
		})
	);
	const checkoutAvailable = $derived(gate.open);

	onMount(() => {
		now = new Date();
		cart.sync();
		const pending = readPendingCheckout();
		if (
			pending &&
			pending.outletId === cart.outletId &&
			pending.lines === JSON.stringify(checkoutLines(cart.lines))
		) {
			name = pending.name;
			whatsapp = pending.whatsapp ?? '';
			note = pending.note;
			pickupId = pending.pickupChoiceId;
			pickupAt = pending.pickupAt ?? NaN;
		}
		const clock = window.setInterval(() => (now = new Date()), 1000);
		return () => window.clearInterval(clock);
	});

	function handlePickupInput(value: string): void {
		now = new Date();
		pickupId = 'custom';
		pickupAt = pickupTimestamp(witaDate(now.getTime()), value);
		pickupError = '';
	}

	// Satu ketukan: server mencatat pesanan, menghitung harga, dan memberi kode unik QRIS.
	async function submit(): Promise<void> {
		if (isSubmitting) return;
		const cartSnap = cart.snapshot();
		if (cartSnap.lines.length === 0 || !checkoutAvailable) return;
		sendError = '';
		reviewCart = false;
		isSubmitting = true;

		const base = getOutlet(cartSnap.outletId);
		if (!base) {
			isSubmitting = false;
			return;
		}
		now = new Date();
		pickupError = '';
		const submittedName = name.trim();
		const submittedWhatsapp = whatsapp.trim();
		const submittedPickupId = pickupId;
		const submittedCustomPickup = customPickup;
		const submittedPickupAt = pickupAt;
		const submittedPickupLabel = Number.isFinite(submittedPickupAt)
			? formatPickup(submittedPickupAt)
			: '';
		const submittedNote = note;
		const submittedNoteTooLong =
			submittedNote.trim().length > orderNoteLimit(submittedPickupLabel, cartSnap.lines[0]?.note);
		const slotId = `${base.id}-${submittedPickupId}`;

		errors = validateCheckoutSubmission(
			submittedName,
			base,
			slotId,
			cartSnap.lines,
			submittedWhatsapp
		);
		if (submittedCustomPickup && !Number.isFinite(submittedPickupAt))
			pickupError = pickupWindow ? 'Pilih jam ambil.' : pickupClosed;
		if (errors.length > 0 || submittedNoteTooLong || pickupError) {
			if (errors.includes('name_required')) nameInput?.focus();
			else if (errors.includes('whatsapp_invalid')) whatsappInput?.focus();
			else if (pickupError) pickupTimeInput?.focus();
			isSubmitting = false;
			return;
		}

		const snapshot = buildCheckoutSubmissionSnapshot({
			cartRevision: cartSnap.revision,
			outletId: base.id,
			slotId,
			name: submittedName,
			whatsapp: submittedWhatsapp ? orderWhatsapp(submittedWhatsapp) : undefined,
			pickupChoiceId: submittedPickupId,
			pickupAt: submittedCustomPickup ? submittedPickupAt : undefined,
			pickupLabel: submittedPickupLabel,
			note: submittedNote,
			lines: cartSnap.lines
		});

		const result = await postCheckoutOrder(snapshot.payload);

		if (!result.ok) {
			if (result.kind === 'pickup_invalid') {
				now = new Date();
				pickupError = pickupWindow ? `Pilih jam antara ${pickupRange} WITA.` : pickupClosed;
				pickupTimeInput?.focus();
			} else {
				reviewCart = result.reviewCart;
				sendError = result.message;
			}
			isSubmitting = false;
			return;
		}

		try {
			saveServerCheckoutOrder({
				outletId: snapshot.outletId,
				name: snapshot.name,
				slotId: snapshot.slotId,
				lines: snapshot.lines,
				pickupLabel: snapshot.pickupLabel,
				note: snapshot.note,
				server: result.server
			});
		} catch {
			// Pesanan sudah tercatat di server; halaman pesanan tetap bisa menampilkannya.
		}
		// Kosongkan keranjang hanya jika isinya belum berubah di tab ini atau tab lain selama menunggu server.
		cart.clear(snapshot.cartRevision);
		finishCheckout(result.key);
		goto(`/order/${result.server.id}`);
	}
</script>

<svelte:head>
	<title>Checkout Tamu | Zatiaras Juice</title>
	<link rel="canonical" href={canonical('/checkout')} />
</svelte:head>

<div
	class={[
		'checkout page-wash mx-auto max-w-6xl px-4 sm:px-6',
		{ 'has-payment-dock': !cart.empty && checkoutAvailable }
	]}
>
	<!-- Isi keranjang hanya ada di browser, jadi server tidak boleh menyebutnya kosong. -->
	{#if !browser}
		<p class="sr-only" role="status">Memuat checkout</p>
	{:else if cart.empty}
		<section class="empty scene-host">
			<div class="empty-art"><JuiceStillLife lead="stroberi" /></div>
			<h1 class="motion-title font-editorial">
				Keranjang <span class="text-brand">masih kosong</span>
			</h1>
			<a href="/menu" class="primary tap-scale">Lihat menu <ArrowIcon class="size-5" /></a>
		</section>
	{:else}
		<a class="back tap-scale" href="/cart">
			<ArrowIcon class="size-4 rotate-180" /> Kembali ke keranjang
		</a>
		<div class={['checkout-grid', { 'single-col': !checkoutAvailable }]}>
			<section class="pickup" aria-labelledby="checkout-title">
				<header class="pickup-heading">
					<div>
						<h1 id="checkout-title" class="motion-title font-editorial">Checkout</h1>
						{#if currentOutlet}
							<p class="location motion-arrive">
								<PinIcon class="size-5" />
								<span>Ambil di <strong>{currentOutlet.name}, {currentOutlet.city}</strong></span>
							</p>
						{/if}
					</div>
					<img src="/images/outlet-finder/kiosk-3d.webp" alt="" />
				</header>
				{#if checkoutAvailable}
					<CheckoutFormFields
						bind:name
						bind:nameInput
						bind:whatsapp
						bind:whatsappInput
						bind:pickupTimeInput
						bind:note
						nameError={errors.includes('name_required')}
						whatsappError={errors.includes('whatsapp_invalid')}
						onclearwhatsapperror={() =>
							(errors = errors.filter((code) => code !== 'whatsapp_invalid'))}
						onclearnameerror={() => (errors = errors.filter((code) => code !== 'name_required'))}
						{pickupWindow}
						{pickupAt}
						{pickupRange}
						{pickupError}
						{pickupClosed}
						{customPickup}
						onpickupinput={handlePickupInput}
						{noteLimit}
						{noteTooLong}
					/>
				{:else}
					<CheckoutUnavailable outletId={cart.outletId} gateReason={gate.reason} />
				{/if}
			</section>

			{#if checkoutAvailable}
				<CheckoutSummary
					{catalog}
					{previewLimit}
					bind:expanded
					{visibleLines}
					{sendError}
					{reviewCart}
					{otherErrors}
					{isSubmitting}
					submitDisabled={isSubmitting ||
						noteTooLong ||
						(!pickupWindow && customPickup && !Number.isFinite(pickupAt))}
					onsubmit={submit}
				/>
			{/if}
		</div>
	{/if}
</div>
