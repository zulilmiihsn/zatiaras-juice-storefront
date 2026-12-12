<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { listOrders, syncOrderState } from '$lib/stores/orders';
	import { statusLabel } from '$lib/support';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { getOutlet } from '$lib/core/outlets';
	import type { Order, OrderState } from '$lib/core/contracts';
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	const title = 'Lacak Pesanan | Zatiaras Juice';
	const desc = 'Lihat data pesanan Zatiaras Juice yang tersimpan di perangkat ini.';

	const FINAL: OrderState[] = ['COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUNDED'];

	let id = $state('');
	let searchError = $state('');
	let mine = $state<Order[]>([]);

	onMount(() => {
		mine = listOrders().slice().reverse();
		const active = mine
			.filter((o) => o.paymentMode === 'CASHIER' && !FINAL.includes(o.state))
			.slice(0, 5);
		if (active.length === 0) return;
		void Promise.all(
			active.map(async (o) => {
				try {
					const res = await fetch(`/api/orders/${encodeURIComponent(o.id)}`, {
						cache: 'no-store'
					});
					if (!res.ok) return;
					const p = (await res.json()) as { state: OrderState; queueNumber?: number | null };
					syncOrderState(o.id, p.state, p.queueNumber);
				} catch {
					/* offline: pertahankan status lokal terakhir */
				}
			})
		).then(() => {
			mine = listOrders().slice().reverse();
		});
	});

	function handleSearch(): void {
		const clean = id.trim().replace(/^#/, '').toUpperCase();
		if (!clean) {
			searchError = 'Masukkan kode pesanan dulu, contoh ZT-AB12CD.';
			return;
		}
		searchError = '';
		void goto(`/order/${encodeURIComponent(clean)}`);
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Lacak', url: canonical('/track') }
		])
	);

	function getStatusColor(state: string) {
		switch (state) {
			case 'READY':
				return 'bg-emerald-50 text-emerald-700 border-emerald-200';
			case 'PENDING_PAYMENT':
			case 'AWAITING_CASHIER':
				return 'bg-amber-50 text-amber-700 border-amber-200';
			case 'PREPARING':
			case 'PAID':
			case 'CONFIRMED':
				return 'bg-blue-50 text-blue-700 border-blue-200';
			case 'FULFILLMENT_FAILED':
				return 'bg-rose-50 text-rose-700 border-rose-200';
			default:
				return 'bg-neutral-100 text-neutral-700 border-neutral-200';
		}
	}
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/track')} />
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas min-h-[100dvh] py-8 sm:py-12">
	<div class="mx-auto max-w-3xl px-4 sm:px-6">
		<header class="border-b border-ink/[0.08] pb-6">
			<h1 class="font-editorial text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl">
				Lacak pesananmu
			</h1>
			<p class="mt-2 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
				Masukkan kode pesanan, atau pilih riwayat pesanan di perangkat ini untuk melihat statusnya.
			</p>
		</header>

		<!-- Cari pakai kode -->
		<form
			onsubmit={(e) => {
				e.preventDefault();
				handleSearch();
			}}
			class="mt-7 rounded-[1.75rem] border border-ink/[0.08] bg-white p-5 sm:p-7"
		>
			<label for="kode" class="text-sm font-bold text-ink">Kode pesanan</label>
			<div class="mt-2.5 flex flex-col gap-3 sm:flex-row">
				<input
					id="kode"
					bind:value={id}
					oninput={() => {
						if (searchError) searchError = '';
					}}
					type="text"
					autocomplete="off"
					autocapitalize="characters"
					placeholder="Contoh: ZT-AB12CD"
					class="form-control min-h-12 flex-1 uppercase placeholder:text-muted/75 placeholder:normal-case"
				/>
				<button
					type="submit"
					class="tap-scale inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white transition hover:bg-berry sm:text-base"
				>
					<span>Cek pesanan</span>
					<svg
						class="h-4 w-4"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
					>
						<path d="M5 12h14M12 5l7 7-7 7" />
					</svg>
				</button>
			</div>
			{#if searchError}
				<p role="alert" class="mt-2.5 text-xs font-semibold text-rose-700">{searchError}</p>
			{/if}
		</form>

		<!-- Pesanan yang dibuat di HP ini -->
		<section class="mt-10" aria-labelledby="pesananku">
			<div class="flex items-baseline justify-between gap-3">
				<h2 id="pesananku" class="font-editorial text-2xl font-extrabold text-ink sm:text-3xl">
					Riwayat di perangkat ini
				</h2>
				{#if mine.length > 0}
					<span class="text-xs font-bold text-muted tabular-nums">{mine.length} pesanan</span>
				{/if}
			</div>

			{#if mine.length === 0}
				<div
					class="relative mt-4 overflow-hidden rounded-[1.75rem] border border-ink/[0.08] bg-white px-6 py-11 text-center"
				>
					<div
						class="mx-auto flex h-18 w-18 items-center justify-center rounded-2xl bg-brand-soft/80"
					>
						<span
							class="empty-cup block h-11 w-11"
							style:--cup={`url("${zcup}")`}
							aria-hidden="true"
						></span>
					</div>
					<p class="mt-4 font-editorial text-xl font-extrabold text-ink">
						Belum ada pesanan di perangkat ini
					</p>
					<p class="mx-auto mt-1.5 max-w-xs text-sm text-muted">
						Pesanan yang kamu buat dari perangkat ini akan otomatis tersimpan di sini.
					</p>
					<a
						href="/menu"
						class="tap-scale mt-6 inline-flex min-h-12 items-center rounded-full bg-ink px-7 text-sm font-bold text-white transition hover:bg-[#191216]"
					>
						Lihat menu
					</a>
				</div>
			{:else}
				<ul class="mt-4 space-y-3">
					{#each mine as o (o.id)}
						{@const flavour = flavourFor(o.items[0]?.menuItemId ?? '')}
						<li>
							<a
								href={`/order/${o.id}`}
								class="tap-scale flex items-center gap-4 rounded-[1.5rem] border border-ink/[0.08] bg-white p-3.5 pr-5 transition hover:border-ink/25"
							>
								<div
									class="h-16 w-16 shrink-0 overflow-hidden rounded-[1.1rem]"
									style:background={`color-mix(in srgb, ${flavour.field}, white 48%)`}
								>
									<ProductThumb
										slug={o.items[0]?.menuItemId ?? ''}
										class="h-full w-full bg-transparent!"
									/>
								</div>
								<div class="min-w-0 flex-1">
									<p class="truncate text-base font-bold text-ink">
										Outlet {getOutlet(o.outletId)?.name ?? o.outletId}
									</p>
									<p class="mt-0.5 text-xs font-medium text-muted tabular-nums sm:text-sm">
										<span class="font-mono font-bold text-ink/80">{o.id}</span> · Rp{o.total.toLocaleString(
											'id-ID'
										)}
									</p>
								</div>
								<span
									class="shrink-0 rounded-full border px-3 py-1 text-xs font-bold {getStatusColor(
										o.state
									)}"
								>
									{statusLabel(o.state)}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
</div>

<style>
	.empty-cup {
		background: var(--color-brand);
		mask: var(--cup) center / contain no-repeat;
		rotate: -6deg;
	}
	@media (forced-colors: active) {
		.empty-cup {
			background: CanvasText;
		}
	}
</style>
