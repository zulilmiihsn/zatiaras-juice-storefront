<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { OrderState } from '$lib/core/contracts';
	import { FINAL_ORDER_STATES } from '$lib/core/order-machine';
	import { statusLabel } from '$lib/support';
	import { createOrderAnnouncer, ringOrderBell } from './order-bell';

	let { state: status }: { state: OrderState | undefined } = $props();
	let context: AudioContext | undefined;
	let audioSupported = $state(false);
	let enabled = $state(false);
	let muted = false;
	let button = $state<HTMLButtonElement>();
	function unlock(event: MouseEvent) {
		if (!audioSupported || !event.isTrusted || !button || button.contains(event.target as Node))
			return;
		void enable(false);
	}
	let audioError = $state(false);
	let notice = $state('');
	let dismiss: ReturnType<typeof setTimeout>;

	function show(message: string) {
		clearTimeout(dismiss);
		notice = message;
		dismiss = setTimeout(() => (notice = ''), 4800);
	}

	async function enable(preview: boolean) {
		if (
			!audioSupported ||
			muted ||
			context?.state === 'running' ||
			typeof AudioContext === 'undefined'
		)
			return;
		try {
			audioError = false;
			const audio = (context ??= new AudioContext());
			audio.onstatechange = () => (enabled = audio.state === 'running');
			await audio.resume();
			if (audio !== context || muted) return;
			enabled = audio.state === 'running';
			if (preview && enabled) ringOrderBell(audio, false);
		} catch {
			if (preview) audioError = true;
		}
	}

	function toggle() {
		muted = enabled;
		if (muted) {
			closeAudio();
		} else {
			void enable(true);
		}
	}

	function closeAudio() {
		if (!context) return;
		context.onstatechange = null;
		void context.close().catch(() => {});
		context = undefined;
		enabled = false;
	}

	const announcer = createOrderAnnouncer((next) => {
		show(statusLabel(next));
		if (context?.state === 'running') ringOrderBell(context, next === 'READY');
	});

	onMount(() => {
		audioSupported = typeof AudioContext !== 'undefined';
	});

	$effect(() => announcer.update(status));

	onDestroy(() => {
		announcer.stop();
		clearTimeout(dismiss);
		closeAudio();
	});
</script>

<svelte:window onclick={unlock} />
<svelte:document onvisibilitychange={announcer.flush} />

{#snippet bell()}
	<svg
		width="18"
		height="18"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path
			d="M18.5 10a6.5 6.5 0 0 0-13 0c0 4-2.5 5-2.5 7h18c0-2-2.5-3-2.5-7ZM10 20a2.5 2.5 0 0 0 4 0M12 2v1.5"
		/>
	</svg>
{/snippet}

{#if audioSupported && (!status || !FINAL_ORDER_STATES.includes(status))}
	<button
		bind:this={button}
		type="button"
		class="tap-scale"
		aria-pressed={enabled}
		aria-label="Bunyi notifikasi pesanan"
		onclick={toggle}
	>
		{@render bell()}
		{enabled ? 'Bunyi aktif' : 'Aktifkan bunyi'}
	</button>
	{#if audioError}<p role="status" class="text-sm">Bunyi tidak tersedia di peramban ini.</p>{/if}
{/if}

{#if notice}
	{#key notice}
		<div class="notice" aria-hidden="true">
			{@render bell()}
			{notice}
		</div>
	{/key}
{/if}

<style>
	button,
	.notice {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		font-weight: 750;
		border-radius: 2rem;
	}
	button {
		margin-top: 0.45rem;
		min-height: 44px;
		padding-inline: 0.85rem;
		color: var(--color-brand-dark);
		background: white;
		box-shadow: inset 0 0 0 1px var(--color-brand-line);
		font-size: 0.8125rem;
	}
	button[aria-pressed='true'] {
		background: var(--color-brand-wash);
	}
	.notice {
		pointer-events: none;
		position: fixed;
		z-index: 45;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		left: 50%;
		translate: -50% 0;
		width: max-content;
		max-width: calc(100vw - 2rem);
		padding: 0.85rem 1.25rem;
		color: white;
		background: var(--color-order-summary);
		font-size: 0.9375rem;
		box-shadow:
			0 0 0 2px white,
			0 8px 22px rgb(36 26 32 / 18%);
	}
	.notice svg {
		flex: none;
		transform-origin: 50% 10%;
	}
	@media (prefers-reduced-motion: no-preference) {
		.notice {
			animation: arrive 320ms cubic-bezier(0.2, 0.85, 0.3, 1.15);
		}
		.notice svg {
			animation: chime 700ms ease-in-out 2;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.75rem);
		}
	}
	@keyframes chime {
		20%,
		60% {
			rotate: 22deg;
		}
		40%,
		80% {
			rotate: -18deg;
		}
	}
</style>
