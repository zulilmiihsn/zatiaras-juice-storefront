<script lang="ts">
	import LiquidNav from '$lib/components/LiquidNav.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import lockup from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';

	let {
		isHome,
		overHero,
		compact,
		pastHero,
		collapse,
		showNavCta,
		outletActive,
		pathname,
		cartCount,
		cartLabel,
		cartBadge,
		menuOpen = $bindable(false),
		headerEl = $bindable<HTMLElement | null>(null),
		cartButton = $bindable<HTMLAnchorElement | undefined>(undefined),
		onBrandClick
	}: {
		isHome: boolean;
		overHero: boolean;
		compact: boolean;
		pastHero: boolean;
		collapse: number;
		showNavCta: boolean;
		outletActive: boolean;
		pathname: string;
		cartCount: number;
		cartLabel: string;
		cartBadge: string;
		menuOpen: boolean;
		headerEl: HTMLElement | null;
		cartButton: HTMLAnchorElement | undefined;
		onBrandClick: (e: MouseEvent) => void;
	} = $props();

	const menuActive = $derived(pathname.startsWith('/menu'));
	const groupActive = $derived(pathname.startsWith('/group'));
</script>

<!-- HEADER STOREFRONT: satu navbar terpadu, transparan di atas Hero, frosted cream setelah Hero -->
<header
	bind:this={headerEl}
	data-surface={isHome ? (pastHero ? 'dot' : 'hero') : 'solid'}
	class="{isHome
		? 'pointer-events-none fixed inset-x-0 top-0 pt-[env(safe-area-inset-top)]'
		: 'sticky top-0'} z-40 border-b transition-[background-color,border-color,box-shadow,transform,translate,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none {!isHome
		? compact
			? 'border-ink/[0.08] bg-cream/94 shadow-[0_8px_24px_-18px_rgba(36,26,32,0.22)] backdrop-blur-md'
			: 'border-transparent bg-cream'
		: 'border-transparent bg-transparent'}"
>
	<div
		class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:py-3.5 {isHome
			? 'relative lg:px-8'
			: ''}"
	>
		<a
			href="/"
			onclick={onBrandClick}
			data-liquid={isHome || undefined}
			aria-label="Zatiaras Juice"
			class="tap-scale pointer-events-auto flex shrink-0 items-center gap-2.5 justify-self-start transition-opacity hover:opacity-90"
		>
			<img
				src={lockup}
				alt="Zatiaras Juice"
				class="h-8 w-auto transition-[filter] duration-300 motion-reduce:transition-none sm:h-9 {overHero
					? 'brightness-0 invert'
					: ''}"
			/>
		</a>

		<nav
			class="hidden items-center gap-9 font-sans text-[15px] font-semibold md:flex {isHome
				? '[&>a]:pointer-events-auto'
				: ''}"
			data-liquid-links={isHome || undefined}
			aria-label="Navigasi utama"
		>
			<a
				aria-current={menuActive ? 'page' : undefined}
				class="group relative py-2 transition-colors duration-200 motion-reduce:transition-none {overHero
					? 'text-white/95 hover:text-white'
					: menuActive
						? 'font-semibold text-brand-dark'
						: 'text-ink hover:text-brand-dark'}"
				href="/menu"
				>Menu<span
					class="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full transition-transform duration-200 motion-reduce:transition-none {overHero
						? 'scale-x-0 bg-white group-hover:scale-x-100'
						: menuActive
							? 'scale-x-100 bg-brand'
							: 'scale-x-0 bg-brand group-hover:scale-x-100'}"
					aria-hidden="true"
				></span></a
			>
			<a
				aria-current={outletActive ? 'page' : undefined}
				class="group relative py-2 transition-colors duration-200 motion-reduce:transition-none {overHero
					? 'text-white/95 hover:text-white'
					: outletActive
						? 'font-semibold text-brand-dark'
						: 'text-ink hover:text-brand-dark'}"
				href="/locations"
				>Outlet<span
					class="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full transition-transform duration-200 motion-reduce:transition-none {overHero
						? 'scale-x-0 bg-white group-hover:scale-x-100'
						: outletActive
							? 'scale-x-100 bg-brand'
							: 'scale-x-0 bg-brand group-hover:scale-x-100'}"
					aria-hidden="true"
				></span></a
			>
			<a
				aria-current={groupActive ? 'page' : undefined}
				class="group relative py-2 transition-colors duration-200 motion-reduce:transition-none {overHero
					? 'text-white/95 hover:text-white'
					: groupActive
						? 'font-semibold text-brand-dark'
						: 'text-ink hover:text-brand-dark'}"
				href="/group"
				>Pesan Rame-Rame<span
					class="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full transition-transform duration-200 motion-reduce:transition-none {overHero
						? 'scale-x-0 bg-white group-hover:scale-x-100'
						: groupActive
							? 'scale-x-100 bg-brand'
							: 'scale-x-0 bg-brand group-hover:scale-x-100'}"
					aria-hidden="true"
				></span></a
			>
		</nav>

		<div
			class="flex items-center gap-2 justify-self-end sm:gap-2.5 {isHome
				? 'md:grid md:place-items-center md:[&>a]:col-start-1 md:[&>a]:row-start-1'
				: ''}"
		>
			<!-- Cart -->
			<a
				bind:this={cartButton}
				href="/cart"
				aria-label={cartLabel}
				data-liquid={isHome || undefined}
				class="tap-scale pointer-events-auto relative flex h-11 w-11 items-center justify-center rounded-full border transition {overHero
					? 'border-transparent text-white hover:bg-white/15'
					: 'border-transparent bg-brand text-white shadow-sm shadow-brand/20 hover:bg-brand-hover'}"
			>
				<svg
					class="h-5 w-5 text-white"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="9" cy="21" r="1" />
					<circle cx="20" cy="21" r="1" />
					<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
				</svg>
				{#if cartCount > 0}
					<span
						class="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold shadow-xs {overHero
							? 'bg-ink text-white'
							: 'bg-white text-brand-dark'}"
					>
						{#key cartBadge}<span class="motion-pop inline-block">{cartBadge}</span>{/key}
					</span>
				{/if}
			</a>

			<!-- CTA desktop: menyusut rapi saat di atas Hero (tanpa celah kosong), muncul halus setelah Hero -->
			{#if showNavCta}
				<div class="ml-1 hidden md:block">
					<a
						href="/menu"
						class="group tap-scale inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand py-1 pr-2.5 pl-4.5 text-[1.1875rem] font-bold whitespace-nowrap text-white transition-colors duration-200 hover:bg-brand-hover motion-reduce:transition-none"
					>
						<span>Pesan Sekarang</span>
						<span
							class="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:bg-white/30"
							aria-hidden="true"
						>
							<ArrowIcon class="h-3.5 w-3.5" />
						</span>
					</a>
				</div>
			{/if}

			<!-- Pemicu drawer mobile / DOT NAV (mobile & desktop di homepage) -->
			{#if isHome}
				<LiquidNav
					progress={collapse}
					compact={pastHero}
					{cartLabel}
					{cartBadge}
					bind:open={menuOpen}
				/>
			{:else}
				<button
					type="button"
					class="tap-scale pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border transition md:hidden {overHero
						? 'border-white/35 bg-white/12 text-white hover:bg-white/20'
						: 'border-black/10 bg-white text-ink hover:bg-black/5'}"
					aria-expanded={menuOpen}
					aria-controls="navigasi-mobile"
					aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
					onclick={() => (menuOpen = !menuOpen)}
				>
					<svg
						class="h-5 w-5"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.2"
						stroke-linecap="round"
						aria-hidden="true"
					>
						{#if menuOpen}
							<path d="M6 6l12 12M18 6L6 18" />
						{:else}
							<path d="M4 7h16M4 12h16M4 17h16" />
						{/if}
					</svg>
				</button>
			{/if}
		</div>
	</div>
</header>
