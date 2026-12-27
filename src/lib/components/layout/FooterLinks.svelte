<script lang="ts">
	import { CITIES, OUTLETS } from '$lib/core/outlets';
	import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
</script>

<!-- Outlets -->
<nav
	aria-label="Outlet di footer"
	class="text-sm lg:[&_a]:min-h-7 [@media(any-pointer:coarse)]:[&_a]:min-h-9!"
>
	<h3
		class="text-xs font-extrabold tracking-wider text-white/85 uppercase sm:text-sm sm:tracking-wide sm:text-white"
	>
		Outlet Aktif
	</h3>
	<div class="mt-2.5 space-y-2.5 sm:mt-3 sm:space-y-3">
		{#each CITIES as city (city.id)}
			<div>
				<a
					href={`/${city.id}`}
					class="inline-flex min-h-8 items-center text-[0.95rem] font-bold underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:text-base"
					>{city.name}</a
				>
				<ul>
					{#each OUTLETS.filter((outlet) => outlet.cityId === city.id) as outlet (outlet.id)}
						<li>
							<a
								href={`/${city.id}/${outlet.id}`}
								class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
							>
								<svg
									class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									aria-hidden="true"
									><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle
										cx="12"
										cy="10"
										r="3"
									/></svg
								>
								{outlet.name}
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
	<a
		href="/locations"
		class="group mt-2 inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] font-semibold underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:text-sm"
		><span>Semua Outlet</span><ArrowIcon
			class="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 sm:h-4 sm:w-4"
		/></a
	>
</nav>

<!-- Navigation & Services -->
<nav
	aria-label="Bantuan dan layanan di footer"
	class="text-sm lg:[&_a]:min-h-7 [@media(any-pointer:coarse)]:[&_a]:min-h-9!"
>
	<h3
		class="text-xs font-extrabold tracking-wider text-white/85 uppercase sm:text-sm sm:tracking-wide sm:text-white"
	>
		Bantuan & Layanan
	</h3>
	<ul class="mt-2.5 space-y-0.5 sm:mt-3 lg:mt-2 lg:space-y-0">
		<li>
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
				href="/menu"
				><svg
					class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg
				>Menu Lengkap</a
			>
		</li>
		{#each MENU_GUIDES as guide (guide.slug)}
			<li>
				<a
					class="inline-flex min-h-8 items-center text-[0.8125rem] text-white underline-offset-4 hover:underline sm:text-sm"
					href={guidePath(guide)}>{guide.name}</a
				>
			</li>
		{/each}
		<li>
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
				href="/menu"
				><svg
					class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"><path d="M6 7h12l1 13H5L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg
				>Pesan Sekarang</a
			>
		</li>
		<li>
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
				href="/track"
				><svg
					class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg
				>Lacak Status</a
			>
		</li>
		<li>
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
				href="/group"
				><svg
					class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6" /><path
						d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20c0-3-2-5.5-5-6"
					/></svg
				>Pesan Rame-Rame</a
			>
		</li>
		<li>
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-[0.8125rem] text-white/95 underline-offset-4 hover:underline focus-visible:outline-white sm:min-h-9 sm:gap-2 sm:text-sm sm:text-white"
				href="/feedback"
				><svg
					class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					><path
						d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1L3 21l2-5.3A8.5 8.5 0 1 1 21 11.5Z"
					/></svg
				>Feedback</a
			>
		</li>
	</ul>
</nav>
