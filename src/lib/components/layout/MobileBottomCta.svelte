<script lang="ts">
	import { rupiah } from '$lib/core/format';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	let {
		shown,
		cartCount,
		cartBadge,
		cartOutletName,
		cartSubtotal,
		verifiedPrice
	}: {
		shown: boolean;
		cartCount: number;
		cartBadge: string;
		cartOutletName: string;
		cartSubtotal: number;
		verifiedPrice: boolean;
	} = $props();
</script>

<!-- CTA BAWAH KONTEKSTUAL MOBILE -->
<aside
	class={[
		'mobile-cta pointer-events-none fixed right-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-0 z-30 px-4 md:hidden',
		{ 'is-shown': shown }
	]}
	aria-label="Aksi pesan mobile"
	aria-hidden={!shown}
	inert={!shown}
>
	{#if cartCount > 0}
		<a
			href="/cart"
			class="mobile-cta-link tap-scale flex w-full items-center justify-between rounded-2xl border border-brand-line bg-brand-wash px-5 py-3.5 text-ink shadow-xl shadow-brand/15"
		>
			<div class="flex items-center gap-3">
				<span
					class="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-ink"
				>
					{#key cartBadge}<span class="motion-pop inline-block">{cartBadge}</span>{/key}
				</span>
				<div class="text-left leading-tight">
					<p class="text-xs font-semibold text-muted">Pesanan Pickup</p>
					<p class="text-sm font-bold tracking-tight text-ink">
						{cartOutletName}
					</p>
				</div>
			</div>
			<div class="flex items-center gap-2.5">
				{#if verifiedPrice}
					<span class="font-display text-sm font-bold text-ink">{rupiah(cartSubtotal)}</span>
				{:else}
					<span class="text-xs font-semibold text-muted">Lihat pesanan</span>
				{/if}
				<div class="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white">
					<ArrowIcon class="h-4 w-4" />
				</div>
			</div>
		</a>
	{:else}
		<a
			href="/menu"
			class="mobile-cta-link tap-scale flex w-full items-center justify-center gap-2.5 rounded-2xl bg-brand px-5 py-3.5 text-[1.1875rem] font-bold text-white shadow-2xl shadow-brand/30"
		>
			<span>Pesan Sekarang</span>
			<span
				class="flex h-6 w-6 items-center justify-center rounded-full bg-white/20"
				aria-hidden="true"
			>
				<ArrowIcon class="h-3.5 w-3.5" />
			</span>
		</a>
	{/if}
</aside>

<style>
	.mobile-cta {
		opacity: 0;
		translate: 0 calc(100% + 1.5rem);
		transition:
			opacity 240ms cubic-bezier(0.22, 1, 0.36, 1),
			translate 340ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.mobile-cta.is-shown {
		opacity: 1;
		translate: 0 0;
		transition:
			opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
			translate 420ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.mobile-cta .mobile-cta-link {
		pointer-events: none;
	}
	.mobile-cta.is-shown .mobile-cta-link {
		pointer-events: auto;
	}
	@media (prefers-reduced-motion: reduce) {
		.mobile-cta,
		.mobile-cta.is-shown {
			transition: none;
			translate: 0 0;
		}
	}
</style>
