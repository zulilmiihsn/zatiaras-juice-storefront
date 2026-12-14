<script lang="ts">
	// Halaman pesanan pelanggan. Dibuat untuk orang yang jarang belanja online: satu nominal, satu
	// QRIS, langkah pendek, dan status yang berubah sendiri. Server adalah sumber status; salinan
	// di browser hanya untuk menampilkan isi pesanan di perangkat yang sama.
	import { untrack } from 'svelte';
	import { watchOrder } from '$lib/stores/order-updates';
	import { page } from '$app/state';
	import { getOrder, syncOrderState } from '$lib/stores/orders';
	import type { Order, OrderState } from '$lib/core/contracts';
	import { waLink } from '$lib/support';
	import { rupiah, witaClock } from '$lib/core/whatsapp-order';
	import { optionSummary } from '$lib/core/options';
	import { getOutlet } from '$lib/core/outlets';
	import { track } from '$lib/analytics/events';

	interface PublicOrder {
		id: string;
		paymentMode: 'CASHIER' | 'GATEWAY';
		qrUrl?: string;
		outletId: string;
		state: OrderState;
		total: number;
		uniqueCode: number;
		payTotal: number;
		pickupNote: string | null;
		expiresAt: number;
		queueNumber: number | null;
	}

	const { data } = $props();
	let order = $state<Order | undefined>(undefined);
	let loaded = $state(false);
	let copied = $state(false);
	let copiedCode = $state(false);
	let refreshing = $state(false);
	let clock = $state(Date.now());
	let qrUrl = $state<string>();

	const FINAL: OrderState[] = ['COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUNDED'];

	// Pesanan dibuka di perangkat lain (atau data browser terhapus): pakai status publik dari server.
	function fromPublic(p: PublicOrder): Order {
		return {
			id: p.id,
			outletId: p.outletId as Order['outletId'],
			paymentMode: p.paymentMode,
			state: p.state,
			total: p.total,
			uniqueCode: p.uniqueCode,
			payTotal: p.payTotal,
			expiresAt: p.expiresAt,
			...(p.queueNumber ? { queueNumber: p.queueNumber } : {}),
			...(p.pickupNote ? { pickupNote: p.pickupNote } : {}),
			contact: { name: '', whatsapp: '' },
			items: [],
			pickupSlotId: ''
		};
	}

	async function fetchPublic(id: string, signal: AbortSignal): Promise<PublicOrder | null> {
		try {
			const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
				cache: 'no-store',
				signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
			});
			return res.ok ? ((await res.json()) as PublicOrder) : null;
		} catch {
			return null; // offline: tampilkan yang terakhir diketahui
		}
	}

	async function pollOrder(id: string, signal: AbortSignal): Promise<boolean> {
		const p = await fetchPublic(id, signal);
		if (signal.aborted || id !== data.id) return true;
		loaded = true;
		clock = Date.now();
		if (!p || p.id !== id) return false;
		qrUrl = p.qrUrl;
		try {
			syncOrderState(id, p.state, p.queueNumber);
		} catch {
			// The live status must still render if local storage is unavailable.
		}
		order = order
			? { ...order, state: p.state, queueNumber: p.queueNumber ?? order.queueNumber }
			: fromPublic(p);
		return FINAL.includes(p.state);
	}

	let updates: ReturnType<typeof watchOrder> | undefined;
	async function manualRefresh(): Promise<void> {
		if (refreshing) return;
		refreshing = true;
		try {
			await updates?.refresh();
		} finally {
			refreshing = false;
		}
	}

	$effect(() => {
		const id = data.id;
		loaded = false;
		qrUrl = undefined;
		order = untrack(() => getOrder(id));
		const current = untrack(() => watchOrder(id, (signal) => pollOrder(id, signal)));
		updates = current;
		return current.close;
	});

	const outlet = $derived(order ? getOutlet(order.outletId) : undefined);
	const outletName = $derived(outlet?.name ?? order?.outletId ?? '');
	const payTotal = $derived(order?.payTotal ?? order?.total ?? 0);
	// Nominal sebesar mungkin tanpa melebar keluar kartu di layar 320px; makin banyak digit, makin kecil.
	const amountSize = $derived(
		payTotal >= 1_000_000
			? 'text-[clamp(2.25rem,12vw,4rem)]'
			: payTotal >= 100_000
				? 'text-[clamp(2.5rem,14vw,4.5rem)]'
				: 'text-[clamp(2.75rem,16.5vw,4.5rem)]'
	);
	const cups = $derived(order?.items.reduce((s, it) => s + it.qty, 0) ?? 0);
	const deadline = $derived(order?.expiresAt ? witaClock(new Date(order.expiresAt)) : null);
	const timeUp = $derived(order?.expiresAt ? order.expiresAt <= clock : false);
	const help = $derived(order ? waLink(order, 'butuh bantuan') : null);
	// Format sama dengan POS (formatNomorHarian): 3 digit, 1000+ apa adanya.
	const queueLabel = $derived(
		order?.queueNumber && order.queueNumber >= 1 ? String(order.queueNumber).padStart(3, '0') : null
	);

	// Tiga tahap yang dipahami pelanggan: bayar, dibuat, siap diambil.
	const STAGE: Partial<Record<OrderState, number>> = {
		AWAITING_CASHIER: 0,
		PENDING_PAYMENT: 0,
		PAID: 1,
		CONFIRMED: 1,
		PREPARING: 1,
		READY: 2,
		COMPLETED: 3
	};
	const stage = $derived(order ? (STAGE[order.state] ?? -1) : -1);
	const STEPS = ['Bayar', 'Dibuat', 'Siap diambil'];

	async function copyAmount(): Promise<void> {
		try {
			await navigator.clipboard.writeText(String(payTotal));
			copied = true;
			setTimeout(() => (copied = false), 2500);
		} catch {
			copied = false;
		}
	}

	async function copyCode(): Promise<void> {
		if (!order) return;
		try {
			await navigator.clipboard.writeText(order.id);
			copiedCode = true;
			setTimeout(() => (copiedCode = false), 2500);
		} catch {
			copiedCode = false;
		}
	}
</script>

<svelte:head>
	<title>Pesanan {data.id} | Zatiaras Juice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="commerce-canvas min-h-[100dvh] py-8 sm:py-12">
	<div class="mx-auto max-w-lg px-4 sm:px-6">
		{#if !loaded}
			<div
				role="status"
				aria-label="Memuat pesanan"
				class="animate-pulse space-y-4 rounded-[2rem] border border-ink/[0.08] bg-white p-6 sm:p-8"
			>
				<div class="mx-auto h-3.5 w-28 rounded-full bg-ink/[0.08]"></div>
				<div class="mx-auto h-9 w-56 rounded-full bg-ink/[0.1]"></div>
				<div class="grid grid-cols-3 gap-2 pt-2">
					<div class="h-2 rounded-full bg-ink/[0.08]"></div>
					<div class="h-2 rounded-full bg-ink/[0.08]"></div>
					<div class="h-2 rounded-full bg-ink/[0.08]"></div>
				</div>
				<div class="h-44 rounded-3xl bg-ink/[0.06]"></div>
			</div>
		{:else if !order}
			<section class="rounded-[2rem] border border-ink/[0.08] bg-white p-8 text-center">
				<h1 class="font-editorial text-3xl font-extrabold text-ink">Pesanan tidak ditemukan</h1>
				<p class="mt-2 text-sm text-muted">Periksa lagi kode pesananmu.</p>
				<div class="mt-6 flex flex-wrap justify-center gap-2.5">
					<a
						href="/track"
						class="tap-scale inline-flex min-h-12 items-center rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-berry"
					>
						Cari kode lain
					</a>
					<a
						href="/menu"
						class="tap-scale inline-flex min-h-12 items-center rounded-full border border-ink/15 bg-white px-6 text-sm font-bold text-ink hover:border-ink/35"
					>
						Ke menu
					</a>
				</div>
			</section>
		{:else}
			<!-- Kepala: outlet, lalu satu judul yang menjawab "sekarang aku harus apa" -->
			<header class="text-center">
				<p class="text-sm font-semibold text-muted">Outlet {outletName}</p>
				<h1
					aria-live="polite"
					class="mt-1 font-editorial text-3xl leading-[1.02] font-extrabold text-ink sm:text-5xl"
				>
					{#if order.state === 'AWAITING_CASHIER' && !timeUp}
						Satu langkah lagi
					{:else if order.state === 'AWAITING_CASHIER' || order.state === 'EXPIRED'}
						Belum sempat dibayar
					{:else if order.state === 'PENDING_PAYMENT'}
						Menunggu pembayaran
					{:else if stage === 1}
						Pesananmu sedang dibuat
					{:else if order.state === 'READY'}
						Siap diambil sekarang
					{:else if order.state === 'COMPLETED'}
						Terima kasih
					{:else if order.state === 'CANCELLED'}
						Pesanan dibatalkan
					{:else}
						Ada kendala pesanan
					{/if}
				</h1>
			</header>

			<!-- Tahap pesanan -->
			{#if stage >= 0}
				<ol class="mt-6 grid grid-cols-3 gap-2.5" aria-label="Tahap pesanan">
					{#each STEPS as label, i (label)}
						{@const done = i < stage || stage === 3}
						{@const active = i <= stage}
						<li class="flex flex-col gap-1.5">
							<span class="h-1.5 rounded-full {active ? 'bg-brand' : 'bg-ink/10'}"></span>
							<span
								class="flex items-center justify-center gap-1 text-center text-xs font-bold {active
									? 'text-ink'
									: 'text-muted/65'}"
								aria-current={i === stage ? 'step' : undefined}
							>
								{#if done}
									<svg
										class="h-3.5 w-3.5 shrink-0 text-berry"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="3"
										stroke-linecap="round"
										stroke-linejoin="round"
										aria-hidden="true"
									>
										<polyline points="20 6 9 17 4 12" />
									</svg>
								{/if}
								<span>{label}</span>
							</span>
						</li>
					{/each}
				</ol>
			{/if}

			{#if order.state === 'AWAITING_CASHIER' && !timeUp}
				<!-- BAYAR: satu nominal, satu QRIS -->
				<section
					class="mt-6 rounded-[2rem] border border-ink/[0.09] bg-white p-6 text-center sm:p-8"
					aria-labelledby="bayar"
				>
					<p id="bayar" class="text-sm font-semibold text-muted">Total bayar QRIS</p>
					<div class="mt-2 flex flex-col items-center gap-3">
						<p
							class="{amountSize} font-editorial leading-none font-extrabold text-ink tabular-nums"
						>
							{rupiah(payTotal)}
						</p>
						<button
							type="button"
							onclick={copyAmount}
							class="tap-scale inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-white transition hover:bg-ink/90"
						>
							{copied ? 'Nominal tersalin' : 'Salin nominal'}
						</button>
					</div>
					{#if order.uniqueCode && !page.data.qrisSim}
						<p class="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
							Bayar persis sampai rupiah terakhir supaya kasir langsung tahu ini pesananmu.
						</p>
					{/if}

					{#if page.data.qrisSim}
						<div class="mt-6 rounded-2xl border border-ink/15 bg-cream p-5">
							<p class="text-sm font-bold text-ink">SIMULASI STAGING</p>
							<p class="mt-1 text-sm text-muted">
								Jangan bayar. Kasir POS staging akan mengonfirmasi pesanan uji ini.
							</p>
						</div>
					{:else if outlet?.qrisImage}
						<div
							class="mx-auto mt-6 max-w-64 rounded-[1.5rem] border border-ink/[0.08] bg-cream p-3"
						>
							<img
								src={outlet.qrisImage}
								alt="QRIS Zatiaras {outletName}"
								class="w-full rounded-xl bg-white p-2"
							/>
						</div>
						<a
							href={outlet.qrisImage}
							download="QRIS-Zatiaras-{outlet.id}.png"
							onclick={() => track('payment_created', { outlet: outlet?.id ?? '' })}
							class="tap-scale mt-4 flex min-h-13 w-full items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white transition hover:bg-berry sm:text-base"
						>
							Simpan gambar QRIS
						</a>

						<ol
							class="mx-auto mt-6 max-w-sm space-y-3 border-t border-ink/[0.08] pt-6 text-left text-sm text-ink"
						>
							<li class="flex gap-3">
								<span
									class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
									>1</span
								>
								<span>Simpan gambar QRIS di atas.</span>
							</li>
							<li class="flex gap-3">
								<span
									class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
									>2</span
								>
								<span
									>Buka aplikasi bank atau e-wallet, pilih Scan, lalu ambil QRIS dari galeri.</span
								>
							</li>
							<li class="flex gap-3">
								<span
									class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-white"
									>3</span
								>
								<span
									>Isi nominal <strong class="tabular-nums">{rupiah(payTotal)}</strong>, lalu bayar.</span
								>
							</li>
						</ol>
					{:else}
						<div
							class="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-left text-sm leading-relaxed text-ink"
						>
							<p class="font-bold">QRIS outlet belum tersedia di web</p>
							<p class="mt-1 text-muted">
								Tunjukkan kode <strong class="font-mono text-ink">{order.id}</strong> dan bayar
								nominal <strong class="text-ink tabular-nums">{rupiah(payTotal)}</strong> langsung
								di kasir {outletName}.
							</p>
						</div>
					{/if}

					{#if deadline}
						<p
							class="mt-6 rounded-2xl bg-warm-bg px-4 py-3 text-xs leading-relaxed text-ink sm:text-sm"
						>
							Pesananmu kami tunggu sampai <strong class="tabular-nums">{deadline} WITA</strong>.
							Setelah kasir menerima pembayaran, halaman ini berubah otomatis.
						</p>
					{/if}
					<button
						type="button"
						onclick={manualRefresh}
						disabled={refreshing}
						class="tap-scale mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-ink/15 bg-white px-5 text-xs font-bold text-ink transition hover:border-ink/35 disabled:opacity-60"
					>
						{refreshing ? 'Mengecek status…' : 'Cek status sekarang'}
					</button>
				</section>
			{:else if order.state === 'AWAITING_CASHIER' || order.state === 'EXPIRED'}
				<section
					class="mt-6 rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 text-center sm:p-7"
				>
					<p class="text-sm leading-relaxed text-ink">
						Pesanan ini belum dibayar sampai batas waktunya, jadi belum kami buatkan.
					</p>
					<p class="mt-2 text-sm leading-relaxed text-muted">
						Sudah terlanjur bayar? Tunjukkan bukti bayar ke kasir {outletName}, uangmu dikembalikan.
					</p>
					<a
						href="/menu"
						class="tap-scale mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-berry"
					>
						Pesan lagi
					</a>
				</section>
			{:else if stage === 1 || order.state === 'READY'}
				<!-- DIBUAT / SIAP: nomor antrean POS, sama dengan yang dilihat kasir -->
				<section class="mt-6 rounded-[2rem] bg-ink p-7 text-center text-white sm:p-9">
					{#if queueLabel}
						<p class="text-sm font-semibold text-white/75">Nomor antrean</p>
						<p
							data-testid="queue-number"
							class="mt-2 font-editorial text-8xl leading-none font-extrabold text-cream tabular-nums sm:text-9xl"
						>
							{queueLabel}
						</p>
						<p class="mt-4 text-base font-semibold text-white/95">
							{order.state === 'READY'
								? `Ambil di kasir ${outletName}, sebut nomor ini.`
								: 'Saat siap, ambil di kasir dan sebut nomor ini.'}
						</p>
					{:else}
						<p class="text-base font-semibold text-white/95">
							{order.state === 'READY'
								? `Ambil di kasir ${outletName}, sebut nama ${order.contact.name || 'pemesan'}.`
								: 'Nomor antrean muncul di sini sebentar lagi.'}
						</p>
					{/if}
					{#if outlet && !outlet.address.startsWith('VERIFY')}
						<p class="mt-3 text-xs leading-relaxed text-white/70 sm:text-sm">{outlet.address}</p>
					{/if}
					<button
						type="button"
						onclick={manualRefresh}
						disabled={refreshing}
						class="tap-scale mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-white/25 px-5 text-xs font-bold text-white transition hover:bg-white/10 disabled:opacity-60"
					>
						{refreshing ? 'Mengecek status…' : 'Segarkan status'}
					</button>
				</section>
			{:else if order.state === 'COMPLETED'}
				<section
					class="mt-6 rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 text-center sm:p-7"
				>
					<p class="text-sm text-ink">Pesananmu sudah diambil. Selamat menikmati!</p>
					<a
						href="/menu"
						class="tap-scale mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-berry"
					>
						Pesan lagi
					</a>
				</section>
			{:else if order.state === 'PENDING_PAYMENT'}
				<section
					class="mt-6 rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 text-center sm:p-7"
				>
					{#if timeUp}
						<p class="text-sm text-ink">
							Waktu bayar berakhir. Tunggu konfirmasi sebelum memesan lagi.
						</p>
					{:else if qrUrl}
						<p class="font-bold text-ink">Bayar {rupiah(payTotal)} lewat QRIS</p>
						<img
							class="mx-auto my-4 w-full max-w-64"
							src={qrUrl}
							alt="QRIS pembayaran pesanan {order.id}"
						/>
						<p class="text-sm text-muted">
							Pindai sebelum {deadline} WITA. Status diperbarui otomatis.
						</p>
					{:else}
						<p class="text-sm text-ink">Menunggu QRIS dari penyedia pembayaran.</p>
					{/if}
				</section>
			{:else}
				<!-- Dibatalkan, gagal, atau refund -->
				<section
					class="mt-6 rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 text-center sm:p-7"
				>
					<p class="text-sm leading-relaxed text-ink">
						Kalau kamu sudah membayar, tunjukkan bukti bayar ke kasir {outletName}, uangmu
						dikembalikan.
					</p>
					{#if help}
						<a
							href={help}
							target="_blank"
							rel="noopener noreferrer"
							onclick={() => order && track('whatsapp_support_clicked', { outlet: order.outletId })}
							class="tap-scale mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-berry"
						>
							Chat outlet lewat WhatsApp
						</a>
					{/if}
				</section>
			{/if}

			<!-- Isi pesanan: disembunyikan agar layar bayar tetap ringkas -->
			{#if order.items.length > 0}
				<details
					class="group mt-4 rounded-[1.75rem] border border-ink/[0.08] bg-white px-5 sm:px-6"
				>
					<summary
						class="flex min-h-14 cursor-pointer list-none items-center justify-between text-sm font-bold text-ink"
					>
						<span>Lihat rincian pesanan ({cups} cup)</span>
						<svg
							class="h-4 w-4 text-muted transition-transform duration-200 group-open:rotate-180"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="m6 9 6 6 6-6" />
						</svg>
					</summary>
					<ul class="divide-y divide-ink/[0.06] border-t border-ink/[0.06] pb-2 text-sm">
						{#each order.items as it, i (i)}
							<li class="flex justify-between gap-3 py-3">
								<span>
									<span class="font-bold text-ink">{it.qty}× {it.name ?? it.menuItemId}</span>
									{#if optionSummary(it)}
										<span class="block text-xs text-muted">{optionSummary(it)}</span>
									{/if}
								</span>
								<span class="font-bold text-ink tabular-nums">{rupiah(it.unitPrice * it.qty)}</span>
							</li>
						{/each}
						<li class="flex items-center justify-between gap-3 py-3 text-muted">
							<span>Kode pesanan</span>
							<span class="flex items-center gap-2">
								<span class="font-mono font-bold text-ink">{order.id}</span>
								<button
									type="button"
									onclick={copyCode}
									class="tap-scale rounded-full border border-ink/12 bg-cream px-2.5 py-1 text-xs font-bold text-ink hover:border-ink/35"
								>
									{copiedCode ? 'Tersalin' : 'Salin'}
								</button>
							</span>
						</li>
						<li class="flex justify-between gap-3 py-3 text-muted">
							<span>Atas nama</span>
							<span class="font-semibold text-ink">{order.contact.name || '-'}</span>
						</li>
						{#if order.pickupNote}
							<li class="flex justify-between gap-3 py-3 text-muted">
								<span>Diambil</span>
								<span class="text-right font-semibold text-ink">{order.pickupNote}</span>
							</li>
						{/if}
					</ul>
				</details>
			{/if}
		{/if}
	</div>
</div>
