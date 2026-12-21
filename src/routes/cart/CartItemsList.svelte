<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { posImagePath } from '$lib/core/live-menu';
	import type { Outlet } from '$lib/core/contracts';
	import { lineKey, upsizeGain } from '$lib/stores/cart-logic';
	import { optionSummary } from '$lib/core/options';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { flavourFor } from '$lib/data/flavours';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import LineExtras from '$lib/components/LineExtras.svelte';
	import QuantityStepper from '$lib/components/QuantityStepper.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';

	interface Props {
		cartOutlet: Outlet | undefined;
		cartOutletName: string;
		onOpenSelector: () => void;
		onUpdateQuantity: (line: (typeof cart.lines)[number], next: number) => void;
		onUpsize: (key: string, menuItemId: string) => void;
	}

	let { cartOutlet, cartOutletName, onOpenSelector, onUpdateQuantity, onUpsize }: Props = $props();
</script>

<!-- Outlet dan daftar item -->
<div class="min-w-0 space-y-3 md:col-span-7 lg:col-span-8">
	<!-- OUTLET: tempat ambil, bisa diganti -->
	<button
		type="button"
		onclick={onOpenSelector}
		aria-haspopup="dialog"
		class="outlet-change motion-arrive tap-scale flex min-h-16 w-full items-center gap-3 rounded-2xl bg-brand-soft/65 px-3.5 py-2.5 text-left transition-colors hover:bg-brand-soft sm:px-4"
	>
		<span
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brand"
			aria-hidden="true"
		>
			<svg
				viewBox="0 0 24 24"
				class="h-[18px] w-[18px]"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
					cx="12"
					cy="10"
					r="2.5"
				/></svg
			>
		</span>
		<span class="min-w-0 flex-1">
			<span class="block text-xs font-semibold text-muted">Ambil di outlet</span>
			<span class="block text-sm leading-tight font-bold text-ink sm:text-base"
				>{cartOutletName}{cartOutlet?.city ? `, ${cartOutlet.city}` : ''}</span
			>
		</span>
		<ArrowIcon class="size-4 shrink-0 text-brand" />
	</button>

	<!-- CART ITEMS LIST -->
	<div class="divide-y divide-line">
		{#each cart.lines as line, i (lineKey(line))}
			{@const flavour = flavourFor(line.menuItemId, line.name)}
			<div
				class="cart-line py-5"
				style:--enter-delay={Math.min(i, 4) * 46 + 70 + 'ms'}
				animate:flip={{
					duration: prefersReducedMotion.current ? 0 : 280,
					easing: cubicOut
				}}
			>
				<div class="flex min-w-0 items-start gap-3">
					<div
						class="line-photo size-20 shrink-0 overflow-hidden rounded-2xl sm:size-24"
						style:background={`color-mix(in srgb, ${flavour.field}, white 48%)`}
					>
						<ProductThumb
							slug={line.menuItemId}
							name={line.name}
							imageSrc={posImagePath(
								cartOutlet &&
									liveMenu
										.catalogFor(cartOutlet.id)
										?.find((product) => product.id === line.posProductId)?.imageKey
							)}
							class="h-full w-full bg-transparent!"
						/>
					</div>

					<div class="min-w-0">
						<h3
							class="font-editorial text-xl leading-tight font-bold wrap-anywhere text-ink sm:text-2xl"
						>
							{line.name}
						</h3>
						{#if optionSummary(line)}
							<p class="mt-0.5 text-xs text-muted">{optionSummary(line)}</p>
						{/if}
						<LineExtras addOns={line.addOns} note={line.note} />
						{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
							<p class="mt-1 text-xs font-semibold text-muted tabular-nums">
								Rp{line.price.toLocaleString('id-ID')} / cup
							</p>
							{#if upsizeGain(line) > 0}
								<button
									type="button"
									onclick={() => onUpsize(lineKey(line), line.menuItemId)}
									class="tap-scale mt-2 inline-flex min-h-9 items-center rounded-full border border-brand/25 bg-brand-soft/60 px-3 text-xs font-bold text-brand-dark tabular-nums transition hover:border-brand"
								>
									Jadikan Jumbo +{rupiah(upsizeGain(line))}
								</button>
							{/if}
						{/if}
					</div>
				</div>

				<div class="line-controls flex items-center justify-between gap-2">
					<!-- STEPPER -->
					<QuantityStepper
						value={line.qty}
						max={20}
						label={line.name}
						onchange={(next) => onUpdateQuantity(line, next)}
					/>

					<!-- LINE TOTAL -->
					{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
						<div class="min-w-20 text-right">
							{#key line.qty * line.price}<span
									class="motion-pop inline-block text-sm font-extrabold text-ink tabular-nums sm:text-base"
								>
									Rp{(line.price * line.qty).toLocaleString('id-ID')}</span
								>{/key}
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>
</div>
