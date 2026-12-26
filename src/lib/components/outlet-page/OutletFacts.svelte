<script lang="ts">
	import { normalizeWaNumber } from '$lib/core/whatsapp-order';
	import ArrowIcon from '../ArrowIcon.svelte';

	let {
		hours,
		hoursUnverified,
		address,
		phone,
		grabFoodUrl,
		online,
		interactive,
		mapsUrl,
		route = $bindable(),
		onOrder
	}: {
		hours: string;
		hoursUnverified: boolean;
		address: string;
		phone?: string;
		grabFoodUrl?: string;
		online: boolean;
		interactive: boolean;
		mapsUrl?: string;
		route?: HTMLAnchorElement;
		onOrder: () => void;
	} = $props();

	const whatsapp = $derived(phone ? normalizeWaNumber(phone) : '');
</script>

<div class="visit">
	<div class="facts">
		<div class="motion-arrive">
			<svg viewBox="0 0 24 24" aria-hidden="true"
				><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg
			>
			<strong
				><span class="sr-only">Jam buka </span>{hours}{hours.includes('WITA') || hoursUnverified
					? ''
					: ' WITA'}</strong
			>
		</div>
		<div class="motion-arrive">
			<svg viewBox="0 0 24 24" aria-hidden="true"
				><path d="M20 10c0 5-6 11-8 12-2-1-8-7-8-12a8 8 0 1 1 16 0Z" /><circle
					cx="12"
					cy="10"
					r="2.8"
				/></svg
			>
			<p>{address || 'Alamat lengkap menyusul.'}</p>
		</div>
		{#if phone}
			<div class="motion-arrive">
				<svg viewBox="0 0 24 24" aria-hidden="true"
					><path
						d="m5 3 4 1 1 5-3 2c1.5 3 3 4.5 6 6l2-3 5 1 1 4c0 1-1 2-3 2A16 16 0 0 1 3 6c0-2 1-3 2-3Z"
					/></svg
				>
				<a href={'tel:' + phone.replace(/[^\d+]/g, '')} aria-label={'Telepon outlet ' + phone}
					>{phone}</a
				>
			</div>
		{/if}
	</div>
	{#if !online}<p class="direct">Pesan langsung di kasir.</p>{/if}
	<div class="actions motion-arrive">
		{#if online}
			<button type="button" class="primary tap-scale" disabled={!interactive} onclick={onOrder}
				>Pesan di sini <ArrowIcon class="size-5" /></button
			>
		{/if}
		{#if whatsapp}
			<a
				class="tap-scale"
				href={`https://wa.me/${whatsapp}`}
				target="_blank"
				rel="noopener noreferrer"
			>
				WhatsApp <ArrowIcon direction="up-right" />
			</a>
		{/if}
		{#if grabFoodUrl}
			<a class="tap-scale" href={grabFoodUrl} target="_blank" rel="noopener noreferrer">
				GrabFood <ArrowIcon direction="up-right" />
			</a>
		{/if}
		{#if mapsUrl}
			<a
				class="tap-scale"
				bind:this={route}
				class:primary={!online}
				href={mapsUrl}
				target="_blank"
				rel="noopener noreferrer"
			>
				Petunjuk arah <ArrowIcon direction="up-right" />
			</a>
		{/if}
	</div>
</div>
