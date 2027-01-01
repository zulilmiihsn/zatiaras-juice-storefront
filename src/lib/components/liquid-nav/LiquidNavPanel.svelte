<script lang="ts">
	import './liquid-nav-panel.css';
	import { page } from '$app/state';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import lockup from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';
	import { LIQUID_NAV_LINKS } from './liquid-nav-math';

	let {
		open = $bindable(false),
		originX,
		cartLabel,
		cartBadge
	}: {
		open: boolean;
		originX: number;
		cartLabel: string;
		cartBadge: string;
	} = $props();

	let sheet: HTMLDialogElement;

	function close() {
		open = false;
	}

	$effect(() => {
		if (!open) return;
		sheet.showModal();
		const html = document.documentElement;
		const previous = html.style.overflow;
		html.style.overflow = 'hidden';
		return () => {
			html.style.overflow = previous;
			sheet.close();
		};
	});
</script>

<dialog
	bind:this={sheet}
	id="dot-panel"
	data-lenis-prevent
	aria-label="Menu navigasi"
	oncancel={close}
	onclick={(event) => {
		// Klik di luar panel menutup; tombol X juga selalu tersedia.
		if (event.target === sheet) close();
	}}
	style:--origin={`max(${originX}px, calc(50% + ${originX}px - 36rem))`}
>
	<div class="wrap">
		<div class="top">
			<a href="/" onclick={close}><img src={lockup} alt="Zatiaras Juice" /></a>
			<button type="button" class="panel-close" aria-label="Tutup menu navigasi" onclick={close}>
				<svg
					width="22"
					height="22"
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
		<nav aria-label="Navigasi utama">
			{#each LIQUID_NAV_LINKS as link, i (link.href)}
				<a
					href={link.href}
					onclick={close}
					aria-current={page.url.pathname.startsWith(link.href) ? 'page' : undefined}
					style:--i={i}
					aria-label={link.href === '/cart' ? cartLabel : undefined}
				>
					<small aria-hidden="true">0{i + 1}</small>
					<span>{link.label}</span>
					{#if link.href === '/cart' && cartBadge !== '0'}
						<b>{cartBadge}</b>
					{/if}
					<ArrowIcon direction="up-right" class="ml-auto size-[.55em] shrink-0" />
				</a>
			{/each}
		</nav>
		<div class="extras">
			<a href="/track" onclick={close}>Lacak Pesanan</a>
			<a href="/feedback" onclick={close}>Bantuan / Feedback</a>
			<a href="/menu" onclick={close} class="order">Pesan Sekarang <ArrowIcon /></a>
		</div>
	</div>
</dialog>
