<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { CITIES, OUTLETS, getOutlet, outletPath } from '$lib/core/outlets';
	import { readRememberedOutlet } from '$lib/location/suggest';
	import { cart } from '$lib/stores/cart.svelte';
	import CitySelect from './outlet-finder/CitySelect.svelte';
	import FinderCard from './outlet-finder/FinderCard.svelte';
	import FinderMapCard from './outlet-finder/FinderMapCard.svelte';
	import './outlet-finder/finder-layout.css';
	import './outlet-finder/finder-select.css';
	import './outlet-finder/finder-cards.css';
	import './outlet-finder/finder-actions.css';
	import './outlet-finder/finder-desktop.css';
	import './outlet-finder/finder-mobile.css';

	let cityId = $state(CITIES[0]?.id ?? '');
	let outletId = $state('');
	let mounted = $state(false);
	let narrow = $state(false);
	let cardsEl: HTMLDivElement | undefined = $state();
	let canScroll = $state(false);
	let fadeTop = $state(false);
	let fadeBottom = $state(false);
	let scrollSyncTimer: ReturnType<typeof setTimeout> | undefined;
	let programmaticUntil = 0;
	const city = $derived(CITIES.find((item) => item.id === cityId));
	const outlets = $derived(OUTLETS.filter((item) => item.cityId === cityId));
	const selected = $derived(outlets.find((item) => item.id === outletId) ?? outlets[0]);
	const selectedHasAddress = $derived(
		selected ? selected.verified && !selected.address.startsWith('VERIFY') : false
	);
	const cameraPadding = $derived(
		narrow
			? { top: 52, bottom: 44, left: 32, right: 54 }
			: { top: 56, bottom: selectedHasAddress ? 96 : 44, left: 40, right: 58 }
	);

	function syncScroll() {
		if (!cardsEl) return;
		if (narrow) {
			canScroll = false;
			fadeTop = false;
			fadeBottom = false;
			if (Date.now() < programmaticUntil) return;
			clearTimeout(scrollSyncTimer);
			scrollSyncTimer = setTimeout(() => {
				if (!cardsEl || !narrow || Date.now() < programmaticUntil) return;
				const padLeft = parseFloat(getComputedStyle(cardsEl).paddingLeft) || 16;
				const targetX = cardsEl.getBoundingClientRect().left + padLeft;
				let bestId = '';
				let bestDist = Infinity;
				for (const card of cardsEl.querySelectorAll<HTMLElement>('[data-outlet]')) {
					const dist = Math.abs(card.getBoundingClientRect().left - targetX);
					if (dist < bestDist) {
						bestDist = dist;
						bestId = card.dataset.outlet ?? '';
					}
				}
				if (bestId && bestId !== selected?.id) {
					outletId = bestId;
				}
			}, 90);
			return;
		}
		const overflow = cardsEl.scrollHeight - cardsEl.clientHeight;
		canScroll = overflow > 4;
		fadeTop = canScroll && cardsEl.scrollTop > 4;
		fadeBottom = canScroll && cardsEl.scrollTop < overflow - 4;
	}

	function chooseCity(id: string) {
		if (!CITIES.some((item) => item.id === id)) return;
		cityId = id;
		outletId = '';
	}

	function chooseOutlet(id: string) {
		if (!outlets.some((item) => item.id === id)) return;
		outletId = id;
		if (!cardsEl) return;
		const card = cardsEl.querySelector<HTMLElement>(`[data-outlet="${id}"]`);
		if (!card) return;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (narrow) {
			const padLeft = parseFloat(getComputedStyle(cardsEl).paddingLeft) || 16;
			const delta =
				card.getBoundingClientRect().left - cardsEl.getBoundingClientRect().left - padLeft;
			if (Math.abs(delta) > 2) {
				programmaticUntil = Date.now() + 450;
				cardsEl.scrollTo({
					left: cardsEl.scrollLeft + delta,
					behavior: reduced ? 'auto' : 'smooth'
				});
			}
			return;
		}
		if (canScroll) {
			card.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
		}
	}

	$effect(() => {
		void cityId;
		void outlets.length;
		if (!cardsEl) return;
		clearTimeout(scrollSyncTimer);
		programmaticUntil = Date.now() + 200;
		cardsEl.scrollTop = 0;
		cardsEl.scrollLeft = 0;
		requestAnimationFrame(syncScroll);
	});

	// Ikuti outlet awal, termasuk bila GPS memperbaruinya, sampai pengunjung memilih sendiri di sini.
	let followed = '';
	$effect(() => {
		const guess = getOutlet(cart.outletId);
		const next = readRememberedOutlet().outlet ?? guess;
		if (!next || untrack(() => outletId) !== followed) return;
		cityId = next.cityId;
		outletId = followed = next.id;
	});

	onMount(() => {
		mounted = true;
		const mq = matchMedia('(max-width: 720px)');
		const syncMq = () => {
			narrow = mq.matches;
		};
		syncMq();
		mq.addEventListener('change', syncMq);
		const onPointerDown = () => {
			programmaticUntil = 0;
		};
		const resize = new ResizeObserver(syncScroll);
		if (cardsEl) {
			cardsEl.addEventListener('pointerdown', onPointerDown, { passive: true });
			resize.observe(cardsEl);
			if (cardsEl.firstElementChild) resize.observe(cardsEl.firstElementChild);
		}
		syncScroll();
		return () => {
			clearTimeout(scrollSyncTimer);
			cardsEl?.removeEventListener('pointerdown', onPointerDown);
			mq.removeEventListener('change', syncMq);
			resize.disconnect();
		};
	});
</script>

<div
	class="finder zj-outlet-finder wrap"
	id="temukan-zatiaras"
	data-city={cityId}
	data-selected-outlet={selected?.id ?? ''}
>
	<div class="directory">
		<h2 id="outlet-judul">Temukan <span>outlet</span></h2>
		<p class="intro">Pilih kota, lalu cek lokasi dan jam buka outlet.</p>

		<CitySelect {cityId} onchoose={chooseCity} />

		{#if outlets.length > 1}
			<div class="carousel-dots" role="group" aria-label="Pilih outlet">
				{#each outlets as item (item.id)}
					<button
						type="button"
						class="carousel-dot"
						class:active={selected?.id === item.id}
						aria-label={`Outlet ${item.name}`}
						aria-current={selected?.id === item.id ? 'true' : undefined}
						onclick={() => chooseOutlet(item.id)}
					></button>
				{/each}
			</div>
		{/if}

		<div class="cards-wrap" data-scroll-top={fadeTop} data-scroll-bottom={fadeBottom}>
			<div
				class="cards-scroll"
				bind:this={cardsEl}
				onscroll={syncScroll}
				data-lenis-prevent={canScroll ? '' : undefined}
			>
				<fieldset class="cards" class:single={outlets.length === 1}>
					<legend class="sr-only">Pilih outlet untuk dilihat di peta</legend>
					{#each outlets as item (item.id)}
						<FinderCard outlet={item} selected={selected?.id === item.id} onchoose={chooseOutlet} />
					{/each}
				</fieldset>
			</div>
		</div>
		<noscript>
			<p>Pilih halaman outlet:</p>
			<ul>
				{#each OUTLETS as item (item.id)}<li>
						<a href={outletPath(item)}>{item.city} — {item.name}</a>
					</li>{/each}
			</ul>
		</noscript>
	</div>

	<FinderMapCard
		{mounted}
		{cityId}
		cityName={city?.name ?? ''}
		{outlets}
		{selected}
		{selectedHasAddress}
		{cameraPadding}
		onselect={chooseOutlet}
	/>
</div>
