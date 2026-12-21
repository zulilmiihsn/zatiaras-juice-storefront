<script lang="ts">
	import { rupiah } from '$lib/core/whatsapp-order';
	import type { AddOn } from '$lib/core/contracts';

	interface Props {
		addOns?: readonly AddOn[];
		note?: string;
	}

	const { addOns, note }: Props = $props();

	const trimmedNote = $derived(note?.trim() ?? '');
</script>

{#if addOns?.length || trimmedNote}
	<span class="mt-1 block space-y-0.5 text-xs leading-relaxed [overflow-wrap:anywhere]">
		{#each addOns ?? [] as addOn (addOn.id)}
			<span class="block font-medium text-ink/80">
				<span class="text-brand" aria-hidden="true">+</span>
				{addOn.name}
				<span class="font-normal text-muted tabular-nums">
					· {addOn.price > 0 ? `${rupiah(addOn.price)}/cup` : 'Gratis'}
				</span>
			</span>
		{/each}
		{#if trimmedNote}
			<span class="block text-ink/80">
				<span class="font-semibold text-brand-dark">Catatan:</span>
				{trimmedNote}
			</span>
		{/if}
	</span>
{/if}
