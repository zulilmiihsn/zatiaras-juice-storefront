<script lang="ts">
	// Lembar pilihan cup: ukuran, manis, es, jumlah. Harga total selalu terlihat.
	// Pilihan terakhir diingat di perangkat supaya pesan berikutnya cukup satu ketukan.
	import { browser } from '$app/environment';
	import type { PublicMenuItem } from '$lib/data/menu';
	import {
		DEFAULT_OPTIONS,
		ICE,
		ICE_LABEL,
		JUMBO_UPCHARGE,
		SIZE_LABEL,
		SIZES,
		SWEET_LABEL,
		SWEETNESS,
		jumboEligible,
		unitPrice,
		type Ice,
		type ItemOptions,
		type Size,
		type Sweetness
	} from '$lib/core/options';
	import { rupiah } from '$lib/core/whatsapp-order';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	interface Props {
		item: PublicMenuItem | null;
		basePrice: number;
		jumboPrice?: number | null;
		onadd: (opts: ItemOptions, qty: number, unit: number) => void;
		onclose: () => void;
	}
	let { item, basePrice, jumboPrice = null, onadd, onclose }: Props = $props();

	const PREF_KEY = 'z-item-pref';
	let dialog: HTMLDialogElement | undefined = $state();
	let opts = $state<ItemOptions>({ ...DEFAULT_OPTIONS });
	let qty = $state(1);

	const flavour = $derived(flavourFor(item?.slug ?? ''));
	const canJumbo = $derived(jumboEligible(item?.category));
	const resolvedJumbo = $derived(
		typeof jumboPrice === 'number' && jumboPrice > 0 ? jumboPrice : unitPrice(basePrice, 'JUMBO')
	);
	const jumboDiff = $derived(Math.max(0, resolvedJumbo - basePrice));
	const unit = $derived(canJumbo && opts.size === 'JUMBO' ? resolvedJumbo : basePrice);

	function loadPref(): ItemOptions {
		if (!browser) return { ...DEFAULT_OPTIONS };
		try {
			const raw = JSON.parse(localStorage.getItem(PREF_KEY) ?? 'null');
			if (!raw) return { ...DEFAULT_OPTIONS };
			return {
				size: SIZES.includes(raw.size) ? raw.size : 'REG',
				sweet: SWEETNESS.includes(raw.sweet) ? raw.sweet : 'NORMAL',
				ice: ICE.includes(raw.ice) ? raw.ice : 'NORMAL'
			};
		} catch {
			return { ...DEFAULT_OPTIONS };
		}
	}

	$effect(() => {
		if (item && dialog && !dialog.open) {
			opts = loadPref();
			if (!jumboEligible(item.category)) opts.size = 'REG';
			qty = 1;
			dialog.showModal();
		}
		if (!item && dialog?.open) dialog.close();
	});

	type Choice = { value: string; label: string; sub?: string };
	const sizeChoices = $derived<Choice[]>(
		SIZES.map((s) => ({
			value: s,
			label: SIZE_LABEL[s],
			sub: rupiah(s === 'JUMBO' ? resolvedJumbo : basePrice)
		}))
	);
	const sweetChoices: Choice[] = SWEETNESS.map((s) => ({ value: s, label: SWEET_LABEL[s] }));
	const iceChoices: Choice[] = ICE.map((s) => ({ value: s, label: ICE_LABEL[s] }));

	function add() {
		const final: ItemOptions = { ...opts, size: canJumbo ? opts.size : 'REG' };
		try {
			localStorage.setItem(PREF_KEY, JSON.stringify(final));
		} catch {
			/* abaikan: penyimpanan tidak wajib */
		}
		onadd(final, qty, unit);
	}
</script>

{#snippet group(
	title: string,
	choices: Choice[],
	current: string,
	set: (v: string) => void,
	hint?: string
)}
	<fieldset class="min-w-0">
		<legend class="mb-2 text-sm font-bold text-ink"
			>{title}{#if hint}<span class="ml-1.5 text-xs font-semibold text-ink/60">{hint}</span
				>{/if}</legend
		>
		<div
			class="grid gap-2"
			style:grid-template-columns={`repeat(${choices.length}, minmax(0, 1fr))`}
		>
			{#each choices as c (c.value)}
				{@const on = current === c.value}
				<button
					type="button"
					aria-pressed={on}
					onclick={() => set(c.value)}
					class="tap-scale relative flex min-h-14 min-w-0 flex-col items-center justify-center rounded-2xl px-2 py-2 text-center leading-tight ring-1 transition {on
						? 'bg-ink text-white ring-ink'
						: 'bg-white text-ink ring-ink/12 hover:ring-ink/35'}"
				>
					<span class="text-sm font-bold">{c.label}</span>
					{#if c.sub}<span
							class="mt-0.5 text-xs font-semibold tabular-nums {on
								? 'text-white/80'
								: 'text-muted'}">{c.sub}</span
						>{/if}
				</button>
			{/each}
		</div>
	</fieldset>
{/snippet}

<dialog
	bind:this={dialog}
	{onclose}
	aria-labelledby="opt-title"
	class="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-[28rem] overflow-y-auto overscroll-contain rounded-t-[2rem] border-0 bg-cream p-0 text-ink shadow-2xl backdrop:bg-black/45 sm:my-auto sm:w-[28rem] sm:rounded-[2rem]"
>
	{#if item}
		<form method="dialog" class="flex flex-col" onsubmit={(e) => e.preventDefault()}>
			<!-- KEPALA: bidang warna rasa, foto kecil, nama, harga dasar -->
			<div class="relative flex items-center gap-4 p-5" style:background={flavour.field}>
				<ProductThumb
					slug={item.slug}
					class="h-20 w-20 shrink-0 rounded-2xl ring-2 ring-white/70"
				/>
				<div class="min-w-0 flex-1 pr-10">
					<h2
						id="opt-title"
						class="font-editorial text-2xl leading-[1.05] font-extrabold break-words text-ink"
					>
						{item.name}
					</h2>
					<p class="mt-1 text-base font-extrabold text-ink tabular-nums">
						Mulai {rupiah(basePrice)}
					</p>
				</div>
				<button
					type="button"
					class="tap-scale absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-ink hover:bg-white"
					aria-label="Tutup"
					onclick={onclose}
				>
					<svg
						class="h-5 w-5"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</div>

			<div class="flex flex-col gap-5 p-5">
				{#if canJumbo}
					{@render group(
						'Ukuran',
						sizeChoices,
						opts.size ?? 'REG',
						(v) => (opts.size = v as Size),
						`Jumbo +${rupiah(jumboDiff || JUMBO_UPCHARGE)}`
					)}
				{/if}
				{@render group(
					'Manisnya',
					sweetChoices,
					opts.sweet ?? 'NORMAL',
					(v) => (opts.sweet = v as Sweetness)
				)}
				{@render group('Es', iceChoices, opts.ice ?? 'NORMAL', (v) => (opts.ice = v as Ice))}
			</div>

			<!-- BAWAH: jumlah + tombol tambah, satu baris -->
			<div
				class="sticky bottom-0 flex items-center gap-2.5 border-t border-black/[0.06] bg-cream p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
			>
				<div
					class="inline-flex shrink-0 items-center rounded-full bg-white ring-1 ring-black/15"
					role="group"
					aria-label="Jumlah"
				>
					<button
						type="button"
						class="tap-scale min-h-12 min-w-10 text-xl font-bold"
						aria-label="Kurangi"
						onclick={() => (qty = Math.max(1, qty - 1))}>−</button
					>
					<b class="min-w-6 text-center text-base" aria-live="polite">{qty}</b>
					<button
						type="button"
						class="tap-scale min-h-12 min-w-10 text-xl font-bold"
						aria-label="Tambah jumlah"
						onclick={() => (qty = Math.min(20, qty + 1))}>+</button
					>
				</div>
				<button
					type="button"
					onclick={add}
					class="tap-scale flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-full bg-brand px-4 text-[15px] font-extrabold whitespace-nowrap text-white tabular-nums transition hover:bg-berry sm:text-base"
				>
					Tambah · {rupiah(unit * qty)}
				</button>
			</div>
		</form>
	{/if}
</dialog>
