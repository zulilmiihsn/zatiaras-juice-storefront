<!-- OutletSelector: manual city/outlet selection. Selalu tersedia, cepat, plain Indonesian.
Props: open, onselect(outletId), onclose. Akses: dialog modal, Escape tutup, fokus restore. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		CITIES,
		OUTLETS,
		canAcceptWebOrders,
		formatOutletHours,
		getCity,
		getOutlet
	} from '$lib/core/outlets';
	import { track } from '$lib/analytics/events';

	interface Props {
		open: boolean;
		selectedId?: string;
		suggestedCityId?: string | null;
		onselect?: (outletId: string) => void;
		onclose?: () => void;
	}

	const { open, selectedId, suggestedCityId, onselect, onclose }: Props = $props();

	let cityId = $state('samarinda');
	let panel: HTMLElement | null = $state(null);

	const suggestedCity = $derived(suggestedCityId ? getCity(suggestedCityId) : undefined);

	function pick(id: string): void {
		onselect?.(id);
	}

	function onkeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose?.();
		}
	}

	$effect(() => {
		if (open) {
			const selectedCity = selectedId ? getOutlet(selectedId)?.cityId : undefined;
			if (selectedCity) {
				cityId = selectedCity;
			} else if (suggestedCityId) {
				cityId = suggestedCityId;
			}
			document.body.style.overflow = 'hidden';
			track('outlet_selector_opened', {
				suggested_city: suggestedCity?.name ?? 'none'
			});
			if (suggestedCity) {
				track('location_suggested', { city: suggestedCity.name, source: 'ip' });
			}
			requestAnimationFrame(() => panel?.querySelector<HTMLElement>('button')?.focus());
		} else {
			document.body.style.overflow = '';
		}
		return () => {
			document.body.style.overflow = '';
		};
	});

	onDestroy(() => {
		if (typeof document !== 'undefined') document.body.style.overflow = '';
	});
</script>

{#if open}
	<div
		class="fixed inset-0 z-50"
		role="dialog"
		aria-modal="true"
		aria-label="Pilih outlet"
		tabindex="-1"
		{onkeydown}
	>
		<button
			type="button"
			class="absolute inset-0 bg-ink/40"
			aria-label="Tutup pemilih outlet"
			onclick={onclose}
			tabindex="-1"
		></button>
		<div
			bind:this={panel}
			class="absolute right-0 bottom-0 left-0 mx-auto max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:top-1/2 sm:right-auto sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-6"
		>
			<div class="flex items-center justify-between">
				<h2 class="font-editorial text-2xl font-extrabold text-ink">Mau ambil di mana?</h2>
				<button
					type="button"
					onclick={onclose}
					aria-label="Tutup"
					class="tap-scale flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white text-ink transition hover:border-brand/40"
				>
					<svg
						class="h-4 w-4"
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

			<div class="mt-4 flex gap-2" role="group" aria-label="Pilih kota">
				{#each CITIES as c (c.id)}
					<button
						type="button"
						aria-pressed={cityId === c.id}
						onclick={() => (cityId = c.id)}
						class="tap-scale min-h-11 flex-1 rounded-full px-3 py-2.5 text-sm font-bold transition {cityId ===
						c.id
							? 'bg-ink text-white'
							: 'bg-white text-ink ring-1 ring-ink/12 hover:ring-ink/35'}"
					>
						{c.name}
					</button>
				{/each}
			</div>

			{#if suggestedCity}
				<p class="mt-3 rounded-xl bg-neutral-50 px-3 py-2 text-center text-xs text-neutral-500">
					Saran berdasarkan lokasimu: <strong class="text-ink">{suggestedCity.name}</strong>. Bisa
					salah — silakan pilih manual.
				</p>
			{/if}

			<ul class="mt-4 space-y-2.5">
				{#each OUTLETS.filter((o) => o.cityId === cityId) as o (o.id)}
					{@const online = canAcceptWebOrders(o)}
					<li>
						<button
							type="button"
							onclick={() => pick(o.id)}
							aria-current={selectedId === o.id ? 'true' : undefined}
							class="tap-scale flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition {selectedId ===
							o.id
								? 'border-brand bg-white shadow-xs'
								: 'border-black/10 bg-white hover:border-brand/40'}"
						>
							<span>
								<span class="block text-base font-bold text-ink">Zatiaras {o.name}</span>
								<span class="mt-0.5 block text-sm text-neutral-600">{o.city}</span>
								{#if o.hours && !o.hours.startsWith('VERIFY')}
									<span class="block text-sm text-neutral-600">{formatOutletHours(o.hours)}</span>
								{/if}
								{#if !online}
									<span class="mt-1 inline-block text-xs font-semibold text-amber-800">
										Pesan langsung di outlet
									</span>
								{/if}
							</span>
							<span
								class="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold {selectedId === o.id
									? 'bg-brand text-white'
									: 'bg-ink text-white'}"
							>
								{selectedId === o.id ? 'Dipilih' : 'Pilih'}
							</span>
						</button>
					</li>
				{/each}
			</ul>

			<p class="mt-4 text-center text-xs text-neutral-500">
				Satu pesanan untuk satu outlet. Harga/ketersediaan ikut outlet yang dipilih.
			</p>
		</div>
	</div>
{/if}
