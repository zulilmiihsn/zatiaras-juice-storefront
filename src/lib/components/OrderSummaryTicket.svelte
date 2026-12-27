<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ticketNotch } from './ticket-notch';

	interface Props {
		variant: 'cart' | 'checkout' | 'status';
		label?: string;
		children: Snippet;
		footer: Snippet;
	}

	let { variant, label, children, footer }: Props = $props();

	function lineY(ticket: HTMLElement) {
		const foot = ticket.querySelector<HTMLElement>('.ticket-footer')!;
		const total = variant === 'checkout' && foot.querySelector<HTMLElement>('.total');
		return foot.offsetTop + (total ? total.offsetTop + total.offsetHeight - 0.5 : 0.5);
	}
</script>

<svelte:element
	this={variant === 'status' ? 'section' : 'div'}
	class="order-ticket notched ticket-{variant} {variant === 'status' ? 'ticket' : 'receipt'}"
	{@attach ticketNotch(lineY)}
	aria-label={variant === 'status' ? label : undefined}
	data-order-summary={variant === 'status' ? undefined : ''}
>
	{@render children()}
	<div
		class="ticket-footer"
		class:pay={variant === 'checkout'}
		class:receipt-action={variant === 'cart'}
	>
		{@render footer()}
	</div>
</svelte:element>

<style>
	.order-ticket {
		--ticket-inset: var(--inset, clamp(1.25rem, 2vw, 1.6rem));
		--divider: 1px dashed rgb(255 251 244 / 42%);
		position: relative;
		overflow: hidden;
		border-radius: 1.5rem;
		background: var(--color-surface);
		color: var(--color-ink);
		box-shadow:
			0 0 0 1px var(--color-line),
			0 18px 36px -28px rgb(36 26 32 / 38%);
	}
	.ticket-checkout {
		display: flex;
		flex-direction: column;
	}
	.ticket-cart,
	.ticket-checkout .ticket-footer,
	.ticket-status :global(.code) {
		border-top: 2px solid var(--color-brand);
		background: var(--color-order-summary);
		color: var(--color-cream);
	}
	.ticket-cart {
		padding: var(--ticket-inset);
	}
	.ticket-footer {
		position: relative;
		flex: none;
	}
	.ticket-cart .ticket-footer {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-top: 1.35rem;
		padding-top: 1.35rem;
		border-top: var(--divider);
	}
	.ticket-checkout .ticket-footer {
		padding: 1.1rem var(--ticket-inset) var(--ticket-inset);
	}
	.ticket-checkout .ticket-footer :global(.primary) {
		width: 100%;
	}
	.ticket-checkout :global(.total) {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.55rem;
		font-weight: 750;
		padding-bottom: 1rem;
		margin-bottom: 1rem;
		border-bottom: var(--divider);
	}
	.ticket-cart :global(.receipt-total),
	.ticket-checkout :global(.total strong) {
		font-size: clamp(1.75rem, 2.8vw, 2.4rem);
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
	.ticket-cart :global(.receipt-count) {
		display: inline-flex;
		align-items: center;
		min-height: 1.75rem;
		padding-inline: 0.65rem;
		border-radius: 999px;
		background: rgb(255 251 244 / 12%);
		font-size: 0.8125rem;
		font-weight: 750;
	}
	.ticket-cart :global(.receipt-total) {
		margin-top: 0.4rem;
	}
	.ticket-cart .ticket-footer :global(p) {
		color: inherit;
	}
	.ticket-cart :global(.receipt-notice) {
		font-size: 0.875rem;
		line-height: 1.3;
	}
	.ticket-cart :global(.price-placeholder) {
		display: inline-block;
		width: 4.5em;
		height: 0.7em;
		vertical-align: middle;
		border-radius: 0.25em;
		background: rgb(255 251 244 / 20%);
	}
	.ticket-cart :global(.receipt-status) {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 50px;
		text-align: center;
		border-radius: 2rem;
		padding: 0.4rem 0.9rem;
		background: rgb(255 251 244 / 8%);
		font-size: 0.875rem;
	}

	.ticket-status :global(.code) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.625rem;
		padding: 1rem var(--ticket-inset);
		position: relative;
	}
	.ticket-status :global(.code span) {
		display: block;
		font-size: 0.8rem;
		font-weight: 600;
	}
	.ticket-status :global(.code strong) {
		font-size: 1.2rem;
		letter-spacing: 0.045em;
		overflow-wrap: anywhere;
	}
	.ticket-status :global(.code .copy) {
		background: white;
		color: var(--color-brand-dark);
	}
	.ticket-footer :global(:focus-visible) {
		outline-color: var(--color-cream);
	}
	@media (prefers-reduced-motion: no-preference) {
		.ticket-cart,
		.ticket-checkout {
			animation: ticket-in 420ms cubic-bezier(0.21, 0.85, 0.29, 1.12);
		}
		.ticket-cart .ticket-footer {
			animation: separate 0.55s ease-out 0.12s backwards;
		}
		.ticket-cart :global(.receipt-total span:not(.price-placeholder)) {
			display: block;
			animation: total-in 260ms cubic-bezier(0.2, 0.7, 0.25, 1);
		}
	}

	@keyframes ticket-in {
		from {
			opacity: 0;
			transform: translateY(1rem) rotate(1.5deg);
		}
	}
	@keyframes total-in {
		from {
			opacity: 0.45;
			transform: translateY(4px);
		}
	}
	@keyframes separate {
		from {
			border-color: transparent;
		}
	}
	@media (max-width: 767px) {
		:global(.has-checkout-dock) .ticket-cart {
			mask: none;
			animation: none;
			position: fixed;
			inset: auto 0 0;
			z-index: 25;
			border-radius: 0;
			padding: 0.65rem 1rem calc(0.7rem + env(safe-area-inset-bottom));
			display: grid;
			grid-template-columns: 1fr auto;
			gap: 0.55rem 1rem;
			align-items: center;
			box-shadow: 0 -4px 24px rgb(36 26 32 / 12%);
		}
		:global(.has-checkout-dock) .ticket-cart > :global(div:first-child) {
			gap: 0.5rem;
		}
		:global(.has-checkout-dock) .ticket-cart :global(h2) {
			font-size: 1rem;
		}
		:global(.has-checkout-dock) .ticket-cart :global(.receipt-count) {
			min-height: 1.4rem;
			padding-inline: 0.45rem;
			font-size: 0.75rem;
		}
		:global(.has-checkout-dock) .ticket-cart :global(.receipt-total) {
			margin: 0;
			text-align: right;
			min-height: 1.1em;
			font-size: 1.45rem;
		}
		:global(.has-checkout-dock) .ticket-cart .ticket-footer {
			grid-column: 1 / -1;
			/* Setinggi tombolnya, supaya dok tidak melompat saat statusnya berganti. */
			justify-content: center;
			min-height: 50px;
			margin: 0;
			padding: 0;
			border: 0;
		}
		:global(.has-checkout-dock) .ticket-footer:has(:global(.receipt-notice)) {
			display: grid;
			grid-template-columns: 1fr auto;
			align-items: center;
			gap: 0.75rem;
		}
		:global(.has-checkout-dock) .ticket-footer :global(.receipt-notice + button) {
			font-size: 0.9375rem;
			padding-inline: 0.85rem;
		}
	}
	@media (max-width: 820px) {
		.ticket-checkout {
			animation: none;
		}
		.ticket-status {
			background: transparent;
			box-shadow: none;
			overflow: visible;
			border-radius: 0;
			mask: none;
		}
		/* Dok bayar yang menempel di bawah layar tidak boleh ikut terpotong mask. */
		:global(.has-payment-dock) .ticket-checkout {
			mask: none;
		}
		:global(.has-payment-dock) .ticket-checkout .ticket-footer {
			position: fixed;
			inset: auto 0 0;
			z-index: 25;
			display: grid;
			gap: 0.55rem;
			border-radius: 0;
			padding: 0.65rem var(--ticket-inset) calc(0.7rem + env(safe-area-inset-bottom));
			box-shadow: 0 -4px 24px rgb(36 26 32 / 12%);
		}
		:global(.has-payment-dock) .ticket-checkout :global(.total) {
			margin: 0;
			padding: 0;
			border: 0;
		}
		:global(.has-payment-dock) .ticket-checkout :global(.total strong) {
			font-size: 1.45rem;
		}
		:global(.has-payment-dock) .ticket-checkout .ticket-footer :global(.warning) {
			max-block-size: 20dvh;
			overflow-y: auto;
			margin: 0;
		}
	}
</style>
