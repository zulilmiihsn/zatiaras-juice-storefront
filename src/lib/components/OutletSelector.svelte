<!-- OutletSelector: manual city/outlet selection. Selalu tersedia, cepat, plain Indonesian.
Props: open, onselect(outletId), onclose. Akses: dialog modal, Escape/klik luar tutup, fokus restore. -->
<script lang="ts">
	import { CITIES, getCity, getOutlet, getOutletsByCity } from '$lib/core/outlets';
	import { track } from '$lib/analytics/events';
	import OutletOptionRow from './outlet-selector/OutletOptionRow.svelte';

	interface Props {
		open: boolean;
		selectedId?: string;
		suggestedCityId?: string | null;
		onselect?: (outletId: string) => void;
		onclose?: () => void;
	}

	const { open, selectedId, suggestedCityId, onselect, onclose }: Props = $props();
	let dialog: HTMLDialogElement;
	let cityId = $state<string>(CITIES[0].id);
	const suggestedCity = $derived(suggestedCityId ? getCity(suggestedCityId) : undefined);
	const outlets = $derived(getOutletsByCity(cityId));

	$effect(() => {
		if (!open) return;
		const selectedCity = selectedId ? getOutlet(selectedId)?.cityId : undefined;
		cityId = selectedCity ?? suggestedCity?.id ?? CITIES[0].id;
		track('outlet_selector_opened', {
			suggested_city: suggestedCity?.name ?? 'none'
		});
		if (suggestedCity) {
			track('location_suggested', { city: suggestedCity.name, source: 'ip' });
		}

		const root = document.documentElement;
		const previousOverflow = root.style.overflow;
		root.style.overflow = 'hidden';
		dialog.showModal();
		return () => {
			dialog.close();
			root.style.overflow = previousOverflow;
		};
	});
</script>

<dialog
	bind:this={dialog}
	aria-label="Pilih outlet"
	oncancel={onclose}
	onclick={(event) => {
		if (event.target === dialog) onclose?.();
	}}
	class="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-[29rem] overflow-y-auto rounded-t-[2rem] bg-cream text-ink shadow-2xl sm:m-auto sm:rounded-[2rem]"
>
	<div class="panel">
		<div class="illustration relative flex items-center">
			<h2 class="motion-heading font-editorial font-extrabold">
				<span>Ambil di</span>
				<span class="text-brand">mana?</span>
			</h2>
			{#if open}
				<div class="kiosk" aria-hidden="true">
					<img src="/images/outlet-finder/kiosk-3d.webp" alt="" width="640" height="640" />
				</div>
			{/if}
		</div>

		<div
			class="cities relative flex border-b border-line"
			role="group"
			aria-label="Pilih kota"
			style:--index={CITIES.findIndex((city) => city.id === cityId)}
			style:--count={CITIES.length}
		>
			{#each CITIES as city (city.id)}
				<button
					type="button"
					aria-pressed={cityId === city.id}
					onclick={() => (cityId = city.id)}
					class="tap-scale flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1 font-bold hover:text-brand-dark"
					title={city.id === suggestedCity?.id ? 'Perkiraan lokasi, bisa berbeda' : undefined}
				>
					{#if city.id === suggestedCity?.id}
						<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
							<path
								d="M14.6 1.4c-.25-.25-.6-.3-.94-.16L1.9 6.16c-.9.37-.79 1.67.16 1.88l4.87 1.03 1.03 4.87c.21.95 1.51 1.06 1.88.16l4.92-11.76a.85.85 0 0 0-.16-.94Z"
							/>
						</svg>
						<span class="sr-only">Saran berdasarkan perkiraan lokasi, </span>
					{/if}
					{city.name}
				</button>
			{/each}
		</div>

		{#key cityId}
			<ul class="outlets divide-y divide-line" aria-label={getCity(cityId)?.name}>
				{#each outlets as outlet, index (outlet.id)}
					<OutletOptionRow
						{outlet}
						selected={selectedId === outlet.id}
						{index}
						onselect={() => onselect?.(outlet.id)}
					/>
				{/each}
			</ul>
		{/key}
	</div>
</dialog>

<style>
	dialog {
		--gutter: clamp(1.1rem, 5.5vw, 1.75rem);
		overscroll-behavior: contain;
	}
	dialog::backdrop {
		background: rgb(36 26 32 / 0.42);
		backdrop-filter: blur(5px);
	}
	.panel {
		padding-bottom: calc(0.6rem + env(safe-area-inset-bottom));
	}
	.illustration {
		min-height: clamp(7.5rem, 32vw, 9rem);
		padding-left: var(--gutter);
		background: radial-gradient(ellipse at 76% 5%, var(--color-brand-soft), transparent 71%);
	}
	h2 {
		color: var(--color-ink);
		font-size: clamp(1.95rem, 8.6vw, 2.55rem);
		line-height: 0.99;
		letter-spacing: -0.035em;
	}
	.kiosk {
		position: absolute;
		width: 39%;
		right: 9%;
		top: 50%;
		transform: translateY(-49%);
		pointer-events: none;
	}
	.kiosk img {
		width: 100%;
		height: auto;
	}
	.cities,
	.outlets {
		margin-inline: var(--gutter);
	}
	.cities {
		font-size: clamp(0.76rem, 3.5vw, 0.91rem);
		color: var(--color-muted);
	}
	.cities button[aria-pressed='true'] {
		color: var(--color-brand-dark);
	}
	.cities::after {
		content: '';
		position: absolute;
		bottom: -2px;
		width: calc(100% / var(--count));
		height: 4px;
		background: var(--color-brand);
		border-radius: 100% 35% 65% 30%;
		transform: translateX(calc(100% * var(--index))) scaleX(0.76);
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			--sheet-lift: 1.65rem;
			transform-origin: center bottom;
			animation: selector-open 0.42s cubic-bezier(0.18, 0.88, 0.27, 1) backwards;
		}
		dialog[open]::backdrop {
			animation: veil 0.32s ease-out backwards;
		}
		.kiosk img {
			animation: kiosk-land 0.65s cubic-bezier(0.18, 0.86, 0.28, 1) 70ms backwards;
			transform-origin: 50% 82%;
		}
		.cities::after {
			transition: transform 0.36s cubic-bezier(0.19, 0.89, 0.28, 1.12);
		}
	}
	@media (prefers-reduced-motion: no-preference) and (min-width: 640px) {
		dialog[open] {
			--sheet-lift: 0.75rem;
			transform-origin: center;
		}
	}
	@keyframes selector-open {
		from {
			opacity: 0;
			transform: translateY(var(--sheet-lift)) scale(0.98);
		}
	}
	@keyframes kiosk-land {
		from {
			opacity: 0;
			transform: translateY(16%) scale(0.85) rotate(8deg);
		}
		65% {
			transform: translateY(-2%) scale(1.04) rotate(-1deg);
		}
	}
	@keyframes veil {
		from {
			opacity: 0;
		}
	}
</style>
