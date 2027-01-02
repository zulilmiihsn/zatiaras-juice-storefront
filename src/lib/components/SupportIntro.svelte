<script lang="ts">
	import mark from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	let { tracking = false }: { tracking?: boolean } = $props();
	const flavor = $derived(tracking ? 'mangga' : 'stroberi');
	const fruit = $derived(tracking ? 'citrus' : 'strawberry');
</script>

<header class={['intro', { tracking }]}>
	<h1 class="motion-heading font-editorial">
		<span>{tracking ? 'Lacak' : 'Butuh'}</span> <span>{tracking ? 'pesanan' : 'bantuan?'}</span>
	</h1>
	<div class="art" aria-hidden="true">
		<img class="cup" src="/images/decor/cup-{flavor}-360.webp" alt="" />
		<img class="fruit" src="/images/decor/{fruit}-240.webp" alt="" />
		<img class="leaf" src="/images/decor/leaf-240.webp" alt="" />
		{#if tracking}
			<div class="slip"><img src={mark} alt="" /><i></i><i></i><i></i><b></b></div>
		{:else}
			<svg class="bubble" viewBox="0 0 64 60" fill="none">
				<path
					fill="white"
					d="M18 3h28c9 0 15 7 15 16v12c0 9-6 15-15 15H28L12 57l2-12C7 43 3 38 3 31V19C3 10 9 3 18 3Z"
				/>
				<path
					fill="currentColor"
					d="M32 38C15 27 16 20 20 16c4-4 9-3 12 1 3-4 8-5 12-1 4 4 5 11-12 22Z"
				/>
			</svg>
		{/if}
	</div>
</header>

<style>
	.intro {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 4px;
		min-width: 0;
	}
	h1 {
		font-size: clamp(2.1rem, 10vw, 3.45rem);
		line-height: 0.99;
		font-weight: 800;
		letter-spacing: -0.035em;
	}
	h1 span {
		display: block;
	}
	h1 span:last-child {
		color: var(--color-brand);
	}
	.art {
		position: relative;
		isolation: isolate;
		flex: none;
		width: clamp(6rem, 31vw, 10rem);
		aspect-ratio: 1.19;
		color: var(--color-brand);
	}
	.art::before {
		content: '';
		position: absolute;
		inset: 8% 0 -3%;
		background: radial-gradient(ellipse closest-side, var(--color-brand-soft), transparent);
	}
	.tracking .art::before {
		background: radial-gradient(ellipse closest-side, #ffe6a8, transparent);
	}
	.art::after {
		content: '';
		position: absolute;
		inset: 90% 1% -3%;
		background: radial-gradient(ellipse closest-side, #52222d28, transparent);
		z-index: -1;
	}
	.art > img {
		position: absolute;
		object-fit: contain;
	}
	.cup {
		height: 100%;
		width: 68%;
		left: 15%;
		bottom: 2%;
		transform: rotate(-9deg);
		filter: drop-shadow(0 7px 6px #57201616);
	}
	.fruit {
		width: 37%;
		height: 38%;
		bottom: 0;
		right: 4%;
		transform: rotate(10deg);
	}
	.leaf {
		width: 28%;
		height: 28%;
		left: 0;
		top: 40%;
		z-index: -1;
		transform: rotate(-30deg);
	}
	.bubble,
	.slip {
		position: absolute;
		top: 1%;
		right: 3%;
		width: 34%;
		transform: rotate(12deg);
		filter: drop-shadow(0 5px 7px #65223f26);
	}
	.slip {
		top: 17%;
		right: 7%;
		padding: 6% 4% 8%;
		background: white;
		clip-path: polygon(
			0 0,
			100% 0,
			100% 100%,
			87% 93%,
			75% 100%,
			63% 93%,
			50% 100%,
			38% 93%,
			25% 100%,
			12% 93%,
			0 100%
		);
		border-radius: 8% 8% 0 0;
		transform: rotate(14deg);
	}
	.slip img {
		width: 32%;
		margin: 0 auto 16%;
	}
	.slip i,
	.slip b {
		display: block;
		margin: 9% 0;
		padding-top: 4%;
		background: var(--color-brand-line);
	}
	.slip i:last-of-type {
		width: 65%;
	}
	.slip b {
		margin-top: 20%;
		padding-top: 18%;
		background: repeating-linear-gradient(
			90deg,
			var(--color-ink) 0 4%,
			transparent 4% 9%,
			var(--color-ink) 9% 11%,
			transparent 11% 16%
		);
	}
	@media (min-width: 55rem) {
		.intro {
			align-items: start;
			flex-direction: column;
			gap: 1.75rem;
		}
		h1 {
			font-size: clamp(3.5rem, 5.6vw, 4.6rem);
		}
		.art {
			width: min(90%, 17rem);
			margin-left: 3%;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.art {
			animation: appear 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
		}
		@keyframes appear {
			from {
				opacity: 0;
				transform: translateY(0.7rem) rotate(-3deg);
			}
		}
	}
</style>
