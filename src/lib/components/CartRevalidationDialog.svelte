<script lang="ts">
	import { rupiah } from '$lib/core/format';
	import { onMount } from 'svelte';
	import { getOutlet } from '$lib/core/outlets';
	import type { OutletId } from '$lib/core/contracts';
	import { lineKey, type RevalidationResult } from '$lib/stores/cart-logic';
	import { optionSummary } from '$lib/core/options';
	import LineExtras from '$lib/components/LineExtras.svelte';
	import { AVAILABILITY_VERIFIED, MENU_VERIFIED } from '$lib/data/menu';

	interface Props {
		fromOutletId: string;
		toOutletId: OutletId;
		preview: RevalidationResult;
		verified?: boolean;
		notice?: string;
		onconfirm: () => void;
		oncancel: () => void;
	}

	const { fromOutletId, toOutletId, preview, verified, notice, onconfirm, oncancel }: Props =
		$props();

	let dialog: HTMLDialogElement;

	const fromOutlet = $derived(getOutlet(fromOutletId));
	const toOutlet = $derived(getOutlet(toOutletId));
	const sameOutlet = $derived(fromOutletId === toOutletId);
	const changedDataVerified = $derived(
		verified !== undefined ? verified : MENU_VERIFIED && AVAILABILITY_VERIFIED
	);

	onMount(() => {
		const root = document.documentElement;
		const previousOverflow = root.style.overflow;
		const opener = document.activeElement;
		root.style.overflow = 'hidden';
		dialog.showModal();
		return () => {
			root.style.overflow = previousOverflow;
			if (opener instanceof HTMLElement) opener.focus();
		};
	});
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="revalidate-title"
	aria-describedby="revalidate-description"
	{oncancel}
	onclick={(event) => {
		if (event.target === dialog) oncancel();
	}}
	class="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream text-ink shadow-2xl backdrop:bg-ink/55 sm:m-auto sm:rounded-3xl"
>
	<div class="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
		<h2 id="revalidate-title" class="font-editorial text-2xl font-extrabold text-ink">
			Periksa ulang pesananmu
		</h2>
		<p id="revalidate-description" class="mt-2 text-sm leading-relaxed text-muted">
			{#if sameOutlet}
				Harga atau ketersediaan di {toOutlet?.name ?? toOutletId} berubah. Periksa perubahan sebelum melanjutkan.
			{:else}
				Keranjangmu dibuat untuk <strong class="text-ink">{fromOutlet?.name ?? fromOutletId}</strong
				>. Harga atau ketersediaan bisa berbeda di
				<strong class="text-ink">{toOutlet?.name ?? toOutletId}</strong>.
			{/if}
		</p>

		{#if notice}
			<p
				role="status"
				class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
			>
				{notice}
			</p>
		{/if}

		{#if !changedDataVerified}
			<div
				class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-ink"
			>
				Data harga dan ketersediaan outlet belum terverifikasi.
				{#if preview.removed.length}
					Produk khusus outlet berikut akan dikeluarkan dari keranjang jika kamu pindah:
					{preview.removed.map((line) => line.name).join(', ')}.
				{:else}
					Item keranjang tetap ditampilkan. Konfirmasi harga sebelum pembayaran.
				{/if}
			</div>
		{:else}
			<ul class="mt-4 space-y-2 text-sm">
				{#each preview.unchanged as line (lineKey(line))}
					{@const opts = optionSummary(line)}
					<li
						class="flex items-center justify-between gap-3 rounded-xl border border-ink/[0.08] bg-white px-3.5 py-2.5"
					>
						<span class="min-w-0">
							<span class="block font-bold text-ink">{line.name} × {line.qty}</span>
							{#if opts}<span class="block text-xs text-muted">{opts}</span>{/if}
							<LineExtras addOns={line.addOns} note={line.note} />
						</span>
						<span class="shrink-0 text-xs font-bold text-emerald-700">Tetap tersedia</span>
					</li>
				{/each}
				{#each preview.priceChanged as line (lineKey(line))}
					{@const opts = optionSummary(line)}
					<li class="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
						<p class="font-bold text-ink">{line.name} × {line.qty}</p>
						{#if opts}<p class="text-xs text-muted">{opts}</p>{/if}
						<LineExtras addOns={line.addOns} note={line.note} />
						<p class="mt-0.5 text-xs font-semibold text-amber-900 tabular-nums">
							Harga berubah: {rupiah(line.oldPrice ?? line.price)} → {rupiah(line.price)}
						</p>
					</li>
				{/each}
				{#each preview.removed as line (lineKey(line))}
					{@const opts = optionSummary(line)}
					<li
						class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5"
					>
						<span class="min-w-0">
							<span class="block font-bold text-ink">{line.name} × {line.qty}</span>
							{#if opts}<span class="block text-xs text-muted">{opts}</span>{/if}
							<LineExtras addOns={line.addOns} note={line.note} />
						</span>
						<span class="shrink-0 text-xs font-bold text-rose-700">Tidak tersedia</span>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
			<button
				type="button"
				onclick={oncancel}
				class="tap-scale min-h-11 shrink-0 rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-bold text-ink hover:border-ink/35"
			>
				{sameOutlet ? 'Kembali' : 'Tetap di outlet ini'}
			</button>
			<button
				type="button"
				onclick={onconfirm}
				class="tap-scale min-h-11 rounded-full bg-brand px-5 py-2.5 text-[1.1875rem] font-bold text-white hover:bg-brand-hover"
			>
				{sameOutlet ? 'Perbarui keranjang' : `Ganti ke ${toOutlet?.name ?? toOutletId}`}
			</button>
		</div>
	</div>
</dialog>

<style>
	@media (prefers-reduced-motion: no-preference) {
		dialog::backdrop {
			animation: shade 0.25s ease-out;
		}
		dialog {
			transform-origin: 50% 80%;
			animation: enter 0.37s cubic-bezier(0.2, 0.83, 0.25, 1.08);
		}
	}
	@keyframes shade {
		from {
			opacity: 0;
		}
	}
	@keyframes enter {
		from {
			opacity: 0.5;
			translate: 0 1.3rem;
			scale: 0.98;
		}
	}
</style>
