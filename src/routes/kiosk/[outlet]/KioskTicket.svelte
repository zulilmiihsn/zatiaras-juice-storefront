<script lang="ts">
	import { MAX_LINE_QTY, receiptOptions } from '$lib/core/options';
	import { rupiah } from '$lib/core/format';
	import { lineKey, type Line } from '$lib/stores/cart-logic';
	import QuantityStepper from '$lib/components/QuantityStepper.svelte';
	import LineExtras from '$lib/components/LineExtras.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	interface Props {
		lines: Line[];
		cups: number;
		total: number;
		name: string;
		problem: string;
		locked: boolean;
		sending: boolean;
		uncertain: boolean;
		ready: boolean;
		onqtychange: (key: string, qty: number) => void;
		onsubmit: (event: SubmitEvent) => void;
	}

	let {
		lines,
		cups,
		total,
		name = $bindable(),
		problem,
		locked,
		sending,
		uncertain,
		ready,
		onqtychange,
		onsubmit
	}: Props = $props();

	let ticket: HTMLElement;

	export function scrollIntoViewAndFocus(): void {
		ticket.scrollIntoView({ block: 'start' });
		ticket.focus({ preventScroll: true });
	}
</script>

<aside bind:this={ticket} aria-labelledby="ticket-title" tabindex="-1">
	<form {onsubmit}>
		<OrderSummaryTicket variant="checkout">
			<div class="heading">
				<h2 id="ticket-title" class="font-editorial">Pesananmu</h2>
				<strong aria-live="polite">{cups} item</strong>
			</div>
			{#if lines.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (Pengguna keyboard bisa men-scroll pesanan panjang.) -->
				<ul tabindex="0" aria-label="Menu pilihan">
					{#each lines as line (lineKey(line))}
						<li>
							<strong>{line.name}</strong>
							<small>{receiptOptions(line)}</small>
							<LineExtras addOns={line.addOns} note={line.note} />
							<div class="count">
								{#if !locked}
									<QuantityStepper
										editable
										value={line.qty}
										max={MAX_LINE_QTY}
										label={line.name}
										onchange={(qty) => onqtychange(lineKey(line), qty)}
									/>
								{:else}<span>{line.qty} item</span>{/if}
								<b>{rupiah(line.price * line.qty)}</b>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="empty">Pilih menu untuk memulai.</p>
			{/if}
			<div class="identity">
				<label for="kiosk-name">Nama panggilan</label>
				<input
					id="kiosk-name"
					class="form-control"
					maxlength="40"
					autocomplete="off"
					placeholder="Nama untuk dipanggil"
					bind:value={name}
					required
					readonly={locked}
				/>
				{#if problem}<p role="alert">{problem}</p>{/if}
			</div>
			{#snippet footer()}
				<div class="total">
					<span>Total</span><strong class="font-editorial">{rupiah(total)}</strong>
				</div>
				<button
					class="primary tap-scale"
					type="submit"
					disabled={sending || !cups || (!ready && !uncertain)}
				>
					{sending ? 'Mengirim…' : uncertain ? 'Cek kiriman' : 'Kirim ke kasir'}
					<ArrowIcon class="size-5" />
				</button>
				<p class="hint">Bayar lewat QRIS di kasir sesuai total.</p>
			{/snippet}
		</OrderSummaryTicket>
	</form>
</aside>

<style>
	.heading,
	.count,
	.primary {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.heading,
	.count {
		justify-content: space-between;
	}
	h2 {
		line-height: 1.05;
		font-weight: 800;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
		font-size: clamp(1.45rem, 2.5vw, 1.8rem);
	}
	aside {
		position: sticky;
		top: 5rem;
		--inset: 1.25rem;
		scroll-margin-top: 0;
		min-width: 0;
	}
	.heading,
	.identity,
	.empty {
		padding: var(--inset);
	}
	.heading strong {
		font-size: 0.9rem;
		white-space: nowrap;
		color: var(--color-brand-dark);
	}
	.empty {
		padding-top: 0;
		color: var(--color-muted);
		font-size: 0.925rem;
	}
	ul {
		max-height: clamp(8rem, 100dvh - 32rem, 26rem);
		margin-inline: var(--inset);
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--color-brand-line) transparent;
	}
	ul:focus-visible {
		outline-offset: -2px;
	}
	li,
	.identity {
		border-top: 1px solid var(--color-line);
	}
	li {
		padding: 0.8rem 0;
		overflow-wrap: anywhere;
	}
	small {
		display: block;
		color: var(--color-muted);
		margin: 0.2rem 0;
	}
	.count {
		margin-top: 0.5rem;
		font-size: 0.9rem;
	}
	label {
		font-weight: 750;
		font-size: 0.9rem;
	}
	.identity input {
		margin-top: 0.35rem;
		border-radius: 0.8rem;
	}
	[role='alert'] {
		color: var(--color-brand-dark);
		font-size: 0.9rem;
		margin-top: 0.7rem;
	}
	.primary {
		width: 100%;
		border-radius: 4rem;
		background: var(--color-brand);
		font-size: 1.1rem;
		font-weight: 800;
		justify-content: center;
		color: white;
		min-height: 3.25rem;
	}
	.primary:disabled {
		background: #eee8e7;
		color: #67595f;
	}
	.hint {
		text-align: center;
		margin-top: 0.65rem;
		font-size: 0.82rem;
	}
	@media (max-width: 820px) {
		aside {
			position: static;
			--inset: 1rem;
		}
		ul {
			max-height: 35svh;
		}
	}
	@media (max-height: 600px) {
		aside {
			position: static;
		}
	}
</style>
