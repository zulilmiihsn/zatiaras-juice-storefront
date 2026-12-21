<script lang="ts">
	import ProductThumb from '$lib/components/ProductThumb.svelte';

	let {
		flight,
		durationMs,
		onDone
	}: {
		flight: { slug: string; path: string } | undefined;
		durationMs: number;
		onDone: () => void;
	} = $props();
</script>

{#if flight}
	{#key flight}
		<div
			class="cart-flight"
			aria-hidden="true"
			style:offset-path={flight.path}
			style:animation-duration={`${durationMs}ms`}
			onanimationend={(event) => {
				if (event.target === event.currentTarget) onDone();
			}}
		>
			<ProductThumb compact illustrated slug={flight.slug} class="size-full" />
		</div>
	{/key}
{/if}

<style>
	.cart-flight {
		position: fixed;
		inset: 0 auto auto 0;
		z-index: 60;
		width: clamp(42px, 5vw, 54px);
		aspect-ratio: 543 / 900;
		pointer-events: none;
		offset-rotate: 0deg;
		filter: drop-shadow(0 5px 5px rgb(48 21 30 / 18%));
		animation: fly-to-cart cubic-bezier(0.32, 0.05, 0.6, 1) both;
	}
	@keyframes fly-to-cart {
		0% {
			opacity: 0;
			transform: scale(0.35) rotate(-10deg);
			offset-distance: 0%;
		}
		18% {
			opacity: 1;
			transform: scale(1.05) rotate(-8deg);
		}
		62% {
			transform: scale(0.85) rotate(12deg);
		}
		88% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: scale(0.16) rotate(0);
			offset-distance: 100%;
		}
	}
</style>
