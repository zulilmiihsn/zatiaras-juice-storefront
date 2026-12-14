<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, getOutlet } from '$lib/core/outlets';
	import { outlet } from '$lib/stores/outlet.svelte';
	import { validateCheckout } from '$lib/core/checkout';
	import { checkoutGate, hasQrisOrSim } from '$lib/core/checkout-gate';
	import { page } from '$app/state';
	import type { OrderItem, PaymentMode } from '$lib/core/contracts';
	import { beginCheckout, finishCheckout, readPendingCheckout } from '$lib/stores/pending-checkout';
	import { optionSummary } from '$lib/core/options';
	import { lineKey } from '$lib/stores/cart-logic';
	import { PICKUP_CHOICES, pickupText, witaClock } from '$lib/core/whatsapp-order';
	import { createDraft, listOrders, saveOrder } from '$lib/stores/orders';
	import { track } from '$lib/analytics/events';
	import { canonical } from '$lib/seo';
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	let name = $state('');
	let pickupId = $state('now');
	let note = $state('');
	let errors = $state<string[]>([]);
	let isSubmitting = $state(false);
	let now = $state(new Date());

	const currentOutlet = $derived(getOutlet(cart.outletId));

	$effect(() => {
		return liveMenu.watch(cart.outletId);
	});
	const gate = $derived(
		checkoutGate({
			outletOpen: currentOutlet ? canAcceptWebOrders(currentOutlet) : false,
			menuVerified: MENU_VERIFIED,
			availabilityVerified: liveMenu.verified(cart.outletId),
			hasQris: page.data.qrisGateway || hasQrisOrSim(undefined, page.data.qrisSim)
		})
	);
	const checkoutAvailable = $derived(gate.open);

	onMount(() => {
		now = new Date();
		const pending = readPendingCheckout();
		if (
			pending &&
			pending.outletId === cart.outletId &&
			pending.lines === JSON.stringify(checkoutLines())
		) {
			name = pending.name;
			note = pending.note;
			pickupId = pending.pickupChoiceId;
		}
		if (!cart.empty && checkoutAvailable) {
			track('checkout_started', { outlet: cart.outletId, value: cart.subtotal });
		}
	});

	function getErrorMessage(code: string): string {
		switch (code) {
			case 'name_required':
				return 'Nama pemesan wajib diisi.';
			case 'slot_required':
				return 'Silakan pilih perkiraan waktu ambil.';
			case 'cart_empty':
				return 'Keranjang pesanan masih kosong.';
			case 'single_outlet_only':
			case 'outlet_mismatch':
				return 'Pesanan harus berasal dari satu outlet yang sama.';
			case 'soldout_blocked':
				return 'Ada item yang stoknya habis di outlet ini.';
			case 'outlet_paused':
				return 'Outlet sedang jeda menerima pesanan saat ini.';
			default:
				return 'Mohon periksa kembali data pesanan.';
		}
	}

	let sendError = $state('');
	let reviewCart = $state(false);

	function checkoutLines() {
		return cart.lines.map((line) => ({
			slug: line.posProductId && line.menuItemId.startsWith('pos:') ? undefined : line.menuItemId,
			posProductId: line.posProductId,
			qty: line.qty,
			size: line.size,
			sweet: line.sweet,
			ice: line.ice,
			expectedUnitPrice: line.price
		}));
	}

	// Satu ketukan: server mencatat pesanan, menghitung harga, dan memberi kode unik QRIS.
	// Pelanggan lalu membayar nominal persis itu lewat QRIS outlet; kasir mencocokkan uang masuk.
	// Tanpa server pesanan, kode unik tidak bisa dibuat, jadi pesanan tidak dikirim.
	async function submit(): Promise<void> {
		if (cart.empty || !checkoutAvailable || isSubmitting) return;
		sendError = '';
		reviewCart = false;
		isSubmitting = true;

		const base = getOutlet(cart.outletId);
		if (!base) {
			isSubmitting = false;
			return;
		}
		const live = { ...base, load: outlet.getLoad(base.id) };
		const choice = PICKUP_CHOICES.find((c) => c.id === pickupId) ?? PICKUP_CHOICES[0];
		const slotId = `${live.id}-${choice.id}`;

		errors = validateCheckout({
			name: name.trim(),
			whatsapp: '',
			outlet: live,
			pickupSlotId: slotId,
			paymentMode: 'CASHIER',
			cart: cart.lines.map((l) => ({
				menuItemId: l.menuItemId,
				qty: l.qty,
				outletId: l.outletId,
				availability: l.availability,
				price: l.price
			}))
		});
		if (errors.length > 0) {
			isSubmitting = false;
			return;
		}

		const label = pickupText(choice, new Date());
		const draft = createDraft({
			outletId: live.id,
			name: name.trim(),
			whatsapp: '',
			slotId,
			lines: cart.lines,
			paymentMode: 'CASHIER',
			pickupNote: label,
			note,
			existingIds: listOrders().map((o) => o.id)
		});

		try {
			const payload = {
				outletId: live.id,
				name: name.trim(),
				pickupChoiceId: choice.id,
				note,
				items: checkoutLines()
			};
			const key = beginCheckout(payload);
			const res = await fetch('/api/orders', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'idempotency-key': key },
				body: JSON.stringify(payload)
			});
			if (!res.ok) {
				const e = (await res.json().catch(() => null)) as { error?: string } | null;
				if (e?.error === 'payment_expired') {
					finishCheckout(key);
					sendError = 'Pembayaran sebelumnya kedaluwarsa. Kirim ulang untuk membuat pesanan baru.';
					isSubmitting = false;
					return;
				}
				reviewCart = e?.error === 'price_changed' || e?.error === 'item_sold_out';
				sendError =
					e?.error === 'price_changed'
						? 'Harga menu berubah. Periksa kembali total pesanan sebelum melanjutkan.'
						: res.status === 429
							? 'Terlalu banyak pesanan sekaligus. Coba lagi sebentar lagi.'
							: res.status === 503
								? 'Pemesanan online sedang tidak tersedia. Coba lagi sebentar atau pesan langsung di outlet.'
								: e?.error === 'item_sold_out'
									? 'Ada item yang habis di outlet ini. Periksa keranjang.'
									: 'Pesanan belum bisa dikirim. Periksa data lalu coba lagi.';
				isSubmitting = false;
				return;
			}
			// Pakai kode, harga, dan nominal QRIS dari server.
			const s = (await res.json()) as {
				id: string;
				paymentMode: PaymentMode;
				total: number;
				items: OrderItem[];
				pickupNote: string;
				uniqueCode: number;
				payTotal: number;
				expiresAt: number;
			};
			saveOrder({
				...draft,
				id: s.id,
				total: s.total,
				items: s.items,
				pickupNote: s.pickupNote,
				paymentMode: s.paymentMode,
				state: s.paymentMode === 'GATEWAY' ? 'PENDING_PAYMENT' : 'AWAITING_CASHIER',
				uniqueCode: s.uniqueCode,
				payTotal: s.payTotal,
				expiresAt: s.expiresAt
			});
			track('order_placed_qris', { outlet: live.id, value: s.total, pickup: choice.id });
			cart.clear();
			finishCheckout(key);
			goto(`/order/${s.id}`);
		} catch {
			sendError = 'Tidak ada koneksi ke server pesanan. Periksa internet lalu coba lagi.';
			isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Checkout Tamu | Zatiaras Juice</title>
	<link rel="canonical" href={canonical('/checkout')} />
</svelte:head>

<div class="commerce-canvas min-h-[100dvh] py-8 sm:py-12">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<header class="mb-7 flex flex-col gap-3 border-b border-ink/[0.08] pb-6">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<a
					href="/cart"
					class="tap-scale inline-flex min-h-10 w-fit items-center gap-1.5 text-xs font-bold text-muted transition-colors hover:text-berry"
				>
					<svg
						class="h-4 w-4"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="m15 18-6-6 6-6" />
					</svg>
					<span>Kembali ke keranjang</span>
				</a>
				<div class="flex items-center gap-2 text-xs font-bold">
					<span class="text-muted">1. Keranjang</span>
					<span class="text-ink/25" aria-hidden="true">/</span>
					<span class="text-berry">2. Data pickup</span>
					<span class="text-ink/25" aria-hidden="true">/</span>
					<span class="text-muted">3. Bayar QRIS</span>
				</div>
			</div>
			<h1 class="font-editorial text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl">
				{cart.empty ? 'Keranjang kosong' : 'Data pickup'}
			</h1>
		</header>

		{#if cart.empty}
			<div
				class="rounded-[2rem] border border-ink/[0.08] bg-white px-6 py-12 text-center sm:px-12 sm:py-16"
			>
				<div
					class="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-soft/80"
				>
					<span class="empty-cup block h-12 w-12" style:--cup={`url("${zcup}")`} aria-hidden="true"
					></span>
				</div>
				<h2 class="mt-5 font-editorial text-2xl font-extrabold text-ink sm:text-3xl">
					Keranjang masih kosong
				</h2>
				<p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
					Pilih jus dulu dari menu sebelum checkout.
				</p>
				<a
					href="/menu"
					class="tap-scale mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-8 py-3 text-sm font-bold text-white transition hover:bg-berry"
				>
					<span>Lihat menu</span>
					<svg
						class="h-4 w-4"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
					>
						<path d="M5 12h14M12 5l7 7-7 7" />
					</svg>
				</a>
			</div>
		{:else if !checkoutAvailable}
			<section
				class="mx-auto max-w-2xl rounded-[1.75rem] border border-amber-300 bg-white p-6 sm:p-8"
				role="status"
			>
				<h2 class="font-editorial text-2xl font-extrabold text-ink">Belum bisa pesan online</h2>
				<p class="mt-2 text-sm leading-relaxed text-muted">
					{gate.reason === 'outlet_closed'
						? `Outlet ${currentOutlet?.name ?? 'ini'} belum menerima pesanan online. Pilih outlet lain di keranjang.`
						: gate.reason === 'no_qris'
							? 'QRIS outlet ini belum tersedia.'
							: 'Pesan online di outlet ini belum bisa dipakai sekarang. Coba lagi nanti, atau pesan langsung di kasir.'}
				</p>
				<a
					href="/cart"
					class="tap-scale mt-5 inline-flex min-h-12 items-center rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-berry"
				>
					Kembali ke keranjang
				</a>
			</section>
		{:else}
			<div class="grid items-start gap-6 md:grid-cols-12 lg:gap-7">
				<!-- FORM SECTION -->
				<div class="space-y-5 md:col-span-7">
					<!-- STEP 1: CONTACT INFO -->
					<div class="rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 sm:p-7">
						<div class="flex items-center gap-3">
							<span
								class="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
							>
								1
							</span>
							<label for="cust-name" class="text-base font-bold text-ink">Nama kamu</label>
						</div>
						<input
							id="cust-name"
							bind:value={name}
							oninput={() => {
								if (errors.length) errors = [];
							}}
							type="text"
							autocomplete="given-name"
							enterkeyhint="done"
							placeholder="Contoh: Budi"
							aria-describedby="cust-name-hint"
							class="form-control mt-4 min-h-12 text-base"
						/>
						<p id="cust-name-hint" class="mt-2 text-xs text-muted sm:text-sm">
							Kasir memanggil nama ini saat jus siap diambil. Tidak perlu daftar akun.
						</p>
					</div>

					<!-- STEP 2: PICKUP SLOT -->
					<div class="rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 sm:p-7">
						<div class="flex items-center gap-3">
							<span
								class="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
							>
								2
							</span>
							<h2 class="text-base font-bold text-ink">
								Kapan kamu datang ke {currentOutlet?.name ?? 'outlet'}?
							</h2>
						</div>

						<div class="mt-4 grid grid-cols-2 gap-2.5">
							{#each PICKUP_CHOICES as c}
								{@const on = pickupId === c.id}
								<button
									type="button"
									aria-pressed={on}
									onclick={() => {
										pickupId = c.id;
										track('pickup_slot_selected', { outlet: cart.outletId, slot: c.id });
									}}
									class="tap-scale min-h-14 rounded-2xl border p-3.5 text-left transition {on
										? 'border-ink bg-ink text-white'
										: 'border-ink/[0.1] bg-white text-ink hover:border-ink/35'}"
								>
									<p class="text-sm font-bold">{c.label}</p>
									{#if c.minutes}
										<p class="mt-0.5 text-xs tabular-nums {on ? 'text-white/75' : 'text-muted'}">
											sekitar {witaClock(now, c.minutes)} WITA
										</p>
									{/if}
								</button>
							{/each}
						</div>
					</div>

					<!-- CATATAN -->
					<div class="rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 sm:p-7">
						<label for="cust-note" class="text-base font-bold text-ink">
							Catatan <span class="font-normal text-muted">(boleh kosong)</span>
						</label>
						<input
							id="cust-note"
							bind:value={note}
							type="text"
							maxlength="120"
							placeholder="Contoh: es dipisah"
							class="form-control mt-3 min-h-12 text-base"
						/>
					</div>

					{#if sendError}
						<p
							role="alert"
							class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700"
						>
							{sendError}
							{#if reviewCart}
								<a class="ml-1 underline" href="/cart?refresh=1">Periksa keranjang</a>
							{/if}
						</p>
					{/if}

					<!-- VALIDATION ERRORS -->
					{#if errors.length > 0}
						<div
							class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700"
						>
							<p class="font-bold">Periksa lagi:</p>
							<ul class="mt-2 list-inside list-disc space-y-1">
								{#each errors as err}
									<li>{getErrorMessage(err)}</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>

				<!-- SUMMARY SIDEBAR -->
				<div class="md:sticky md:top-24 md:col-span-5">
					<div class="rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 sm:p-7">
						<h2 class="font-editorial text-xl font-extrabold text-ink">Pesananmu</h2>
						<p class="mt-1 text-sm text-muted">
							Ambil di outlet <strong class="text-ink">{currentOutlet?.name ?? ''}</strong>
						</p>

						<!-- ITEMS LIST -->
						<div class="mt-4 max-h-72 divide-y divide-ink/[0.06] overflow-y-auto pr-1 text-sm">
							{#each cart.lines as line (lineKey(line))}
								{@const flavour = flavourFor(line.menuItemId)}
								<div class="flex items-center justify-between gap-3 py-3">
									<div class="flex min-w-0 items-center gap-3">
										<div
											class="h-12 w-12 shrink-0 overflow-hidden rounded-xl"
											style:background={`color-mix(in srgb, ${flavour.field}, white 48%)`}
										>
											<ProductThumb slug={line.menuItemId} class="h-full w-full bg-transparent!" />
										</div>
										<div class="min-w-0">
											<p class="truncate font-bold text-ink">{line.name}</p>
											{#if optionSummary(line)}
												<p class="truncate text-xs text-muted">{optionSummary(line)}</p>
											{/if}
											<p class="text-xs text-muted tabular-nums">
												{line.qty} × Rp{line.price.toLocaleString('id-ID')}
											</p>
										</div>
									</div>
									<span class="shrink-0 font-bold text-ink tabular-nums">
										Rp{(line.price * line.qty).toLocaleString('id-ID')}
									</span>
								</div>
							{/each}
						</div>

						<!-- PRICE BREAKDOWN -->
						<div class="mt-4 border-t border-ink/[0.08] pt-4">
							<div class="flex items-baseline justify-between font-extrabold text-ink">
								<span class="text-sm">Total</span>
								<span class="font-editorial text-2xl text-brand tabular-nums">
									Rp{cart.subtotal.toLocaleString('id-ID')}
								</span>
							</div>
						</div>

						<!-- SUBMIT BUTTON -->
						<button
							type="button"
							onclick={submit}
							disabled={isSubmitting}
							class="tap-scale mt-6 flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-center text-sm font-bold text-white transition hover:bg-berry disabled:opacity-50 sm:text-base"
						>
							{#if isSubmitting}
								<span>Memproses…</span>
							{:else}
								<span>Pesan & bayar pakai QRIS</span>
							{/if}
						</button>

						<p class="mt-4 text-center text-xs leading-relaxed text-muted">
							Dengan memesan, kamu setuju dengan
							<a class="underline underline-offset-2 hover:text-berry" href="/terms">Syarat</a>
							dan
							<a class="underline underline-offset-2 hover:text-berry" href="/privacy">Privasi</a>.
						</p>
					</div>
				</div>
			</div>
		{/if}
	</div>
</div>

<style>
	.empty-cup {
		background: var(--color-brand);
		mask: var(--cup) center / contain no-repeat;
		-webkit-mask: var(--cup) center / contain no-repeat;
		rotate: -6deg;
	}
	@media (forced-colors: active) {
		.empty-cup {
			background: CanvasText;
		}
	}
</style>
