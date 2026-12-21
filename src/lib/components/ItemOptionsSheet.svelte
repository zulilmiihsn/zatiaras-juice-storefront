<script lang="ts">
	// Lembar pilihan cup: ukuran, manis, es, jumlah. Harga total selalu terlihat.
	// Pilihan terakhir diingat di perangkat supaya pesan berikutnya cukup satu ketukan.
	import {
		DEFAULT_OPTIONS,
		addOnTotal,
		selectedExtras,
		type DrinkExtras,
		type ItemOptions
	} from '$lib/core/options';
	import type { AddOn } from '$lib/core/contracts';
	import { loadDrinkOptions, rememberDrinkOptions } from '$lib/stores/drink-options';
	import DrinkOptions from './DrinkOptions.svelte';
	import { rupiah } from '$lib/core/whatsapp-order';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	interface Props {
		item: { slug: string; name: string; imageSrc?: string; addOns?: AddOn[] } | null;
		basePrice: number;
		jumboPrice?: number | null;
		remember?: boolean;
		onadd: (opts: ItemOptions, qty: number, unit: number, extras: DrinkExtras) => void;
		onclose: () => void;
	}
	let { item, basePrice, jumboPrice = null, remember = true, onadd, onclose }: Props = $props();

	let dialog: HTMLDialogElement;
	let opts = $state<ItemOptions>({ ...DEFAULT_OPTIONS });
	let qty = $state(1);
	let note = $state('');
	let addOns = $state<AddOn[]>([]);
	const flavour = $derived(flavourFor(item?.slug ?? '', item?.name));
	const canJumbo = $derived(jumboPrice !== null && jumboPrice > 0);
	const unit = $derived(
		(canJumbo && opts.size === 'JUMBO' ? (jumboPrice ?? basePrice) : basePrice) + addOnTotal(addOns)
	);

	$effect(() => {
		if (!item) return;
		const saved = remember ? loadDrinkOptions() : DEFAULT_OPTIONS;
		opts = { ...saved, size: canJumbo ? saved.size : 'REG' };
		qty = 1;
		note = '';
		addOns = [];
		const root = document.documentElement;
		const overflow = root.style.overflow;
		root.style.overflow = 'hidden';
		dialog.showModal();
		dialog.scrollTop = 0;
		return () => {
			dialog.close();
			root.style.overflow = overflow;
		};
	});

	function add() {
		const final: ItemOptions = { ...opts, size: canJumbo ? opts.size : 'REG' };
		if (remember) rememberDrinkOptions(final);
		onadd(final, qty, unit, selectedExtras(addOns, note));
	}
</script>

<dialog
	bind:this={dialog}
	oncancel={onclose}
	onclick={(event) => {
		// Klik di luar lembar menutup; tidak ada tombol X.
		if (event.target === dialog) onclose();
	}}
	aria-labelledby="opt-title"
>
	{#if item}
		<div class="sheet" style:--fruit={flavour.field}>
			<!-- KEPALA: bidang warna rasa, foto kecil, nama, harga dasar -->
			<div class="intro">
				<div class="visual group">
					<ProductThumb
						slug={item.slug}
						name={item.name}
						imageSrc={item.imageSrc}
						class="size-full"
					/>
				</div>
				<div class="min-w-0">
					<h2 class="motion-title font-editorial font-extrabold text-ink" id="opt-title">
						{item.name}
					</h2>
					<p class="mt-1 text-xl font-extrabold text-brand tabular-nums">
						{#key unit}
							<span class="motion-pop inline-block">{rupiah(unit)}</span>
						{/key}
					</p>
				</div>
			</div>
			<DrinkOptions
				offers={item.addOns}
				bind:note
				bind:addOns
				bind:opts
				bind:qty
				{basePrice}
				jumboPrice={canJumbo ? jumboPrice : null}
				{unit}
				onadd={add}
			/>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		--order-inset: clamp(1rem, 5vw, 1.65rem);
		--order-bottom: 1.4rem;
		width: min(100%, 31rem);
		max-width: none;
		max-height: 92dvh;
		margin: auto;
		padding: 0;
		border: none;
		border-radius: 2rem;
		background: var(--color-cream);
		color: var(--color-ink);
		overflow-y: auto;
		overscroll-behavior: contain;
		box-shadow: 0 22px 80px #241a2030;
	}
	dialog::backdrop {
		background: #241a2066;
		backdrop-filter: blur(5px);
	}
	.intro {
		display: flex;
		align-items: center;
		gap: 1.1rem;
		margin-bottom: 1rem;
		padding: 1.25rem var(--order-inset) 1rem;
		border-radius: 0 0 55% 0 / 0 0 18% 0;
		background: linear-gradient(110deg, var(--fruit), var(--color-brand-wash) 42%);
	}
	.visual {
		width: min(29%, 14dvh);
		aspect-ratio: 1;
		flex: none;
	}
	.visual :global(.thumb:has(.catalog-photo)) {
		border-radius: 1.1rem;
	}
	.visual :global(.thumb:not(:has(.catalog-photo))) {
		background: transparent;
	}
	h2 {
		font-size: clamp(1.65rem, 6vw, 2.25rem);
		line-height: 1.04;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
	}
	@media (max-width: 639px) {
		dialog {
			width: 100%;
			margin: auto auto 0;
			border-radius: 1.75rem 1.75rem 0 0;
		}
	}
	@media (max-height: 740px) {
		dialog {
			--order-bottom: 0.75rem;
			max-height: 96dvh;
		}
		.intro {
			padding-block: 0.625rem;
			margin-bottom: 0.75rem;
		}
		.sheet :global(.options) {
			gap: 0.75rem;
		}
		.sheet :global(.purchase) {
			padding-top: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: rise 0.38s cubic-bezier(0.2, 0.85, 0.28, 1);
			transform-origin: center bottom;
		}
		dialog[open]::backdrop {
			animation: fade 0.25s ease-out;
		}
		dialog[open] .visual {
			animation: lift-thumb 0.46s cubic-bezier(0.2, 0.85, 0.28, 1);
		}
	}
	@keyframes rise {
		from {
			opacity: 0.76;
			transform: translateY(24px) scale(0.985);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes lift-thumb {
		from {
			transform: translateY(6px) scale(0.9) rotate(-3deg);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
</style>
