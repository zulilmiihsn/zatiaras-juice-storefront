<script lang="ts">
	interface Props {
		notice: { message: string; added: boolean } | null;
		cartCount: number;
	}

	let { notice, cartCount }: Props = $props();
</script>

<div role="status" aria-atomic="true" class="sr-only">
	{#if notice}
		{#key notice}
			{notice.message}{notice.added ? ` ditambahkan. Keranjang berisi ${cartCount} item.` : ''}
		{/key}
	{/if}
</div>
{#if notice && !notice.added}
	<div class={['menu-notice', { 'above-basket': cartCount > 0 }]} aria-hidden="true">
		{notice.message}
	</div>
{/if}

<style>
	.menu-notice {
		position: fixed;
		z-index: 50;
		left: 0;
		right: 0;
		margin-inline: auto;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		pointer-events: none;
		width: fit-content;
		max-width: calc(100% - 2rem);
		padding: 0.7rem 1.1rem;
		border: 1px solid var(--color-line);
		border-radius: 1.25rem;
		background: var(--color-cream);
		color: var(--color-ink);
		box-shadow: 0 5px 20px rgb(36 26 32 / 12%);
		font-size: 0.875rem;
		font-weight: 700;
	}
	.menu-notice.above-basket {
		bottom: calc(7.5rem + env(safe-area-inset-bottom));
	}
	@media (prefers-reduced-motion: no-preference) {
		.menu-notice {
			animation: notice-entry 0.32s cubic-bezier(0.2, 0.8, 0.24, 1) backwards;
		}
	}
	@keyframes notice-entry {
		from {
			opacity: 0.72;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
