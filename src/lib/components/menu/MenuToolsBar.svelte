<script lang="ts">
	import type { OutletId } from '$lib/core/contracts';
	import type { MenuSection } from '$lib/core/menu-sections';
	import { buildMenuHref } from './menu-helpers';

	interface Props {
		outletSections: MenuSection[];
		activeCategorySlug: string | undefined;
		activeOutlet: OutletId;
		searchQuery: string;
		availableOnly: boolean;
		hasCatalog: boolean;
		stockFilterOn: boolean;
	}

	let {
		outletSections,
		activeCategorySlug,
		activeOutlet,
		searchQuery = $bindable(),
		availableOnly = $bindable(),
		hasCatalog,
		stockFilterOn
	}: Props = $props();

	let categoryNav: HTMLElement | undefined = $state();

	// Jaga kategori aktif tetap terlihat saat datang dari link di homepage.
	$effect(() => {
		const row = categoryNav;
		const slug = activeCategorySlug;
		const hasSelectedCategory = outletSections.some((section) => section.slug === slug);
		if (!row) return;
		if (!hasSelectedCategory) {
			row.scrollLeft = 0;
			return;
		}
		const selected = row.querySelector<HTMLElement>('[aria-current="page"]');
		if (!selected) return;
		const start = selected.offsetLeft;
		const end = start + selected.offsetWidth;
		if (start < row.scrollLeft || end > row.scrollLeft + row.clientWidth)
			row.scrollLeft = (start + end - row.clientWidth) / 2;
	});
</script>

<!-- STICKY CONTROL BAR: kategori + cari + filter tersedia dalam satu baris bersih -->
<div class="menu-tools sticky z-20 border-b border-line bg-cream">
	<div class="tool-row mx-auto flex max-w-6xl flex-col px-4 sm:px-6">
		<nav
			aria-label="Kategori menu"
			bind:this={categoryNav}
			class="categories relative flex min-w-0 [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
		>
			{#each [{ slug: '', name: 'Semua' }, ...outletSections] as entry (entry.slug)}
				{const on = $derived((activeCategorySlug ?? '') === entry.slug)}
				<a
					href={buildMenuHref(activeOutlet, entry.slug)}
					aria-label={entry.name}
					aria-current={on ? 'page' : undefined}
					class="tap-scale relative inline-flex shrink-0 items-center text-sm font-bold whitespace-nowrap text-muted hover:text-brand-dark"
				>
					{#if entry.name === 'Jus Buah & Sayur'}
						<span class="hidden sm:inline">Jus&nbsp;</span>Buah & Sayur
					{:else}
						{entry.name}
					{/if}
				</a>
			{/each}
		</nav>

		<div class="search-tools flex items-center gap-3 sm:gap-5">
			<div class="relative min-w-0 flex-1 lg:w-60 lg:flex-none">
				<label for="menu-search" class="sr-only">Cari menu</label>
				<svg
					class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="11" cy="11" r="8" />
					<path d="m21 21-4.3-4.3" />
				</svg>
				<input
					id="menu-search"
					type="search"
					bind:value={searchQuery}
					placeholder="Cari menu"
					class="w-full rounded-full border border-line bg-white px-10 text-base text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => (searchQuery = '')}
						class="tap-scale absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-ink"
						aria-label="Hapus pencarian"
					>
						<svg
							class="h-3 w-3"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
						>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</button>
				{/if}
			</div>

			{#if hasCatalog}
				<button
					type="button"
					aria-pressed={stockFilterOn}
					onclick={() => (availableOnly = !availableOnly)}
					class="toggle tap-scale"
				>
					<span aria-hidden="true"></span> Tersedia
				</button>
			{/if}
		</div>
	</div>
</div>

<style>
	.menu-tools {
		top: 4.5rem;
		margin-top: 1rem;
	}
	.tool-row {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		gap: 1.5rem;
	}
	.search-tools {
		flex-shrink: 0;
		padding: 0.6rem 0;
	}
	.search-tools input {
		height: 44px;
	}
	.search-tools input::-webkit-search-cancel-button {
		display: none;
	}
	.categories {
		gap: 0.25rem;
		padding-block: 0.5rem;
	}
	.categories a {
		min-height: 44px;
		padding-inline: clamp(0.7rem, 1vw, 1.2rem);
		border-radius: 99px;
		outline-offset: -3px;
	}
	.categories a:focus-visible {
		outline: 2px solid var(--color-brand-dark);
	}
	.categories a[aria-current] {
		background: var(--color-brand-soft);
		color: var(--color-ink);
		box-shadow: inset 0 0 0 1.5px var(--color-brand);
	}
	@media (hover: hover) {
		.categories a:not([aria-current]):hover {
			background: var(--color-brand-soft);
			color: var(--color-brand-dark);
		}
	}
	.toggle {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
		gap: 8px;
		color: var(--color-ink);
		font-size: 13px;
		font-weight: 700;
	}
	.toggle span {
		display: flex;
		align-items: center;
		width: 31px;
		height: 19px;
		border-radius: 20px;
		padding: 3px;
		background: #dcd6d3;
	}
	.toggle span::before {
		content: '';
		border-radius: 50%;
		width: 13px;
		height: 13px;
		background: white;
		box-shadow: 0 1px 3px #241a2030;
	}
	.toggle[aria-pressed='true'] span {
		background: var(--color-brand);
	}
	.toggle[aria-pressed='true'] span::before {
		translate: 12px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.categories a {
			transition:
				background-color 220ms ease,
				color 200ms ease,
				box-shadow 220ms ease;
		}
		.toggle span::before {
			transition:
				scale 0.3s ease-out,
				translate 0.3s cubic-bezier(0.16, 0.8, 0.28, 1.2),
				rotate 0.32s cubic-bezier(0.16, 0.8, 0.28, 1.2);
		}
		.toggle span {
			transition: background-color 0.2s ease;
		}
	}
	@media (max-width: 1050px) {
		.tool-row {
			gap: 0.8rem;
		}
	}
	@media (max-width: 940px) {
		.tool-row {
			flex-direction: column-reverse;
			align-items: stretch;
			gap: 0;
		}
		.search-tools {
			padding: 0.5rem 0 0;
		}
		.categories {
			margin-inline: -0.35rem;
			padding-inline: 0.35rem;
		}
	}
	@media (max-width: 767px) {
		.menu-tools {
			margin-top: 0;
			top: var(--mobile-nav-offset, 4.5rem);
		}
		@media (prefers-reduced-motion: no-preference) {
			.menu-tools {
				transition: top 0.36s cubic-bezier(0.22, 1, 0.36, 1);
			}
		}
	}
	@media (max-width: 639px) {
		.menu-tools {
			top: var(--mobile-nav-offset, 4.25rem);
		}
		.categories {
			margin-inline: -1rem;
			padding-inline: 1rem;
		}
		.categories a {
			font-size: 0.84rem;
			padding-inline: 0.82rem;
		}
	}
</style>
