<script lang="ts">
	interface Props {
		savedDraftsCount: number;
		onopendrafts: () => void;
	}

	let { savedDraftsCount, onopendrafts }: Props = $props();
</script>

<header class="intro" data-group-banner>
	<div class="intro-copy">
		<h1 class="motion-title font-editorial font-extrabold">Pesan <span>rame-rame</span></h1>
		<p class="motion-arrive">
			Pilih minuman dan jadwal ambil. Outlet akan mengecek pesananmu sebelum kamu bayar lewat QRIS.
		</p>
		{#if savedDraftsCount}
			<button
				type="button"
				class="drafts-button tap-scale"
				aria-haspopup="dialog"
				aria-controls="saved-groups"
				onclick={onopendrafts}
			>
				<svg
					width="17"
					height="17"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
				</svg>
				Draf saya ({savedDraftsCount})
			</button>
		{/if}
	</div>
	<div class="cups" aria-hidden="true">
		<img src="/home/img/cup-alpukat.webp" alt="" width="543" height="900" />
		<img src="/home/img/cup-mangga.webp" alt="" width="543" height="900" />
		<img src="/home/img/cup-naga.webp" alt="" width="543" height="900" />
	</div>
</header>

<style>
	.intro {
		display: flex;
		align-items: center;
		position: relative;
		overflow: hidden;
		padding: clamp(1.5rem, 3vw, 2.75rem) 4%;
		background: linear-gradient(110deg, #fff6dc 20%, #ffe49a);
		border-radius: clamp(1.35rem, 3.2vw, 2rem);
		isolation: isolate;
	}
	h1 {
		font-size: clamp(2rem, 4.4vw, 3.65rem);
		line-height: 1;
		letter-spacing: -0.035em;
	}
	h1 span {
		color: var(--color-brand);
		white-space: nowrap;
	}
	.intro p {
		margin-top: 0.75rem;
		max-width: 37ch;
		font-size: clamp(0.875rem, 1.32vw, 1rem);
		font-weight: 550;
		line-height: 1.45;
		text-wrap: pretty;
	}
	.drafts-button {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.7rem;
		padding: 0 0.95rem;
		min-height: 44px;
		font-size: 0.875rem;
		font-weight: 750;
		background: var(--color-cream);
		color: var(--color-ink);
		border-radius: 99px;
	}
	.cups {
		position: absolute;
		right: 4%;
		bottom: 0;
		width: 31%;
		height: 100%;
		z-index: -1;
	}
	.cups::before {
		content: '';
		position: absolute;
		inset: 17% -12% -65% -6%;
		background: #ffd56b;
		border-radius: 56% 44% 0 0;
		rotate: -7deg;
	}
	.cups img {
		position: absolute;
		bottom: -34%;
		height: 117%;
		width: 39%;
		object-fit: contain;
		object-position: center top;
		rotate: -14deg;
		filter: drop-shadow(3px 6px 8px #69342128);
	}
	.cups img:nth-child(2) {
		left: 31%;
		bottom: -25%;
		rotate: 3deg;
		z-index: 1;
	}
	.cups img:last-child {
		right: 0;
		rotate: 15deg;
		bottom: -37%;
	}
	@media (hover: hover) {
		.drafts-button:hover {
			color: var(--color-brand-dark);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.cups img {
			animation: rise 0.56s var(--ease) both;
			transition: rotate 0.5s var(--ease);
		}
		.cups img:nth-child(2) {
			animation-delay: 0.07s;
		}
		.cups img:last-child {
			animation-delay: 0.14s;
		}
		.intro:hover img:first-child {
			rotate: -18deg;
		}
		.intro:hover img:last-child {
			rotate: 19deg;
		}
	}
	@keyframes rise {
		from {
			translate: 0 15%;
			opacity: 0;
		}
		to {
			translate: 0;
			opacity: 1;
		}
	}
	@media (max-width: 1099px) {
		.cups {
			width: 34%;
		}
	}
	@media (min-width: 821px) and (max-width: 940px) {
		.intro p {
			max-width: 26rem;
		}
	}
	@media (max-width: 820px) {
		.intro-copy {
			max-width: 60%;
		}
	}
	@media (max-width: 639px) {
		.intro {
			padding: 1.25rem 1.15rem 1.3rem;
			min-height: 10.5rem;
		}
		.intro-copy {
			max-width: 55%;
		}
		h1 {
			font-size: clamp(2.05rem, 8.6vw, 2.55rem);
		}
		h1 span {
			display: block;
		}
		.intro p {
			font-size: 0.815rem;
			line-height: 1.45;
			margin-top: 0.5rem;
		}
		.cups {
			right: -0.55rem;
			width: min(40%, 9.4rem);
			height: 92%;
		}
		.cups::before {
			inset: 22% -18% -52% -8%;
		}
		.cups img {
			width: 48%;
			height: auto;
			bottom: -4%;
		}
		.cups img:nth-child(2) {
			left: 28%;
			bottom: 4%;
		}
		.cups img:last-child {
			bottom: -7%;
			right: -2%;
		}
	}
	@media (max-width: 365px) {
		.intro {
			padding: 1rem 0.9rem;
		}
		.cups {
			height: 76%;
			width: 33%;
		}
		h1 {
			font-size: 1.8rem;
		}
		.intro p {
			font-size: 0.76rem;
		}
	}
</style>
