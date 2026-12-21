<script lang="ts">
	import lockup from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';

	let {
		mode,
		pathname,
		minimalHeaderHeight = $bindable<number | undefined>()
	}: {
		mode: 'internal' | 'kiosk' | 'minimal';
		pathname: string;
		minimalHeaderHeight?: number;
	} = $props();
</script>

{#if mode === 'internal'}
	<header class="border-b border-black/[0.08] bg-cream">
		<div
			class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"
		>
			<a href="/" aria-label="Zatiaras Juice" class="flex items-center gap-3">
				<img src={lockup} alt="Zatiaras Juice" class="h-8 w-auto" />
				<span
					class="hidden border-l border-black/10 pl-3 text-xs font-semibold text-neutral-600 sm:block"
				>
					Ruang Operasional
				</span>
			</a>
			<nav
				class="flex w-full items-center gap-5 overflow-x-auto text-xs font-semibold text-ink sm:w-auto sm:gap-6"
				aria-label="Navigasi internal"
			>
				<a
					href="/outlet"
					aria-current={pathname.startsWith('/outlet') ? 'page' : undefined}
					class={pathname.startsWith('/outlet')
						? 'whitespace-nowrap text-brand'
						: 'whitespace-nowrap hover:text-brand'}>Antrean Outlet</a
				>
				<a
					href="/analytics"
					aria-current={pathname.startsWith('/analytics') ? 'page' : undefined}
					class={pathname.startsWith('/analytics')
						? 'whitespace-nowrap text-brand'
						: 'whitespace-nowrap hover:text-brand'}>Analytics</a
				>
				<a
					href="/qa"
					aria-current={pathname.startsWith('/qa') ? 'page' : undefined}
					class={pathname.startsWith('/qa')
						? 'whitespace-nowrap text-brand'
						: 'whitespace-nowrap hover:text-brand'}>QA</a
				>
			</nav>
		</div>
	</header>
{:else if mode === 'kiosk'}
	<header class="flex items-center justify-center bg-cream px-4 py-4 print:hidden">
		<img src={lockup} alt="Zatiaras Juice" class="h-8 w-auto" />
	</header>
{:else}
	<!-- HEADER MINIMAL: checkout / konfirmasi / pelacakan -->
	<header
		bind:offsetHeight={minimalHeaderHeight}
		class="sticky top-0 z-40 border-b border-black/[0.06] bg-cream"
	>
		<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
			<a href="/" aria-label="Zatiaras Juice" class="shrink-0">
				<img src={lockup} alt="Zatiaras Juice" class="h-8 w-auto" />
			</a>
			<a
				href="/feedback"
				class="rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-bold hover:border-brand/40"
				>Bantuan</a
			>
		</div>
	</header>
{/if}
