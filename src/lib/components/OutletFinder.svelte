<script lang="ts">
	import { onMount } from 'svelte';
	import cup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import {
		CITIES,
		OUTLETS,
		canAcceptWebOrders,
		formatOutletHours,
		outletPath
	} from '$lib/core/outlets';
	import { readRememberedOutlet } from '$lib/location/suggest';
	import { outletMapPoint } from '$lib/location/map';
	import { track } from '$lib/analytics/events';
	import OutletMap from './OutletMap.svelte';
	import ArrowIcon from './ArrowIcon.svelte';

	let cityId = $state(CITIES[0]?.id ?? '');
	let outletId = $state('');
	let mounted = $state(false);
	let narrow = $state(false);
	let cardsEl: HTMLDivElement | undefined = $state();
	let canScroll = $state(false);
	let fadeTop = $state(false);
	let fadeBottom = $state(false);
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
		if (canScroll && cardsEl) {
			const card = cardsEl.querySelector<HTMLElement>(`[data-outlet="${id}"]`);
			const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
			card?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
		}
	}

	$effect(() => {
		void cityId;
		void outlets.length;
		if (!cardsEl) return;
		cardsEl.scrollTop = 0;
		requestAnimationFrame(syncScroll);
	});

	onMount(() => {
		mounted = true;
		const mq = matchMedia('(max-width: 720px)');
		const syncMq = () => {
			narrow = mq.matches;
		};
		syncMq();
		mq.addEventListener('change', syncMq);
		const remembered = readRememberedOutlet().outlet;
		if (remembered) {
			cityId = remembered.cityId;
			outletId = remembered.id;
		}
		const resize = new ResizeObserver(syncScroll);
		if (cardsEl) {
			resize.observe(cardsEl);
			if (cardsEl.firstElementChild) resize.observe(cardsEl.firstElementChild);
		}
		syncScroll();
		return () => {
			mq.removeEventListener('change', syncMq);
			resize.disconnect();
		};
	});
</script>

<div
	class="finder wrap"
	id="temukan-zatiaras"
	data-city={cityId}
	data-selected-outlet={selected?.id ?? ''}
>
	<div class="directory">
		<h2 id="outlet-judul">Mampir ke <span>outlet</span></h2>
		<p class="intro">Pilih kota Kakak, lalu cek lokasi dan jam buka outlet sebelum mampir.</p>

		<label class="sr-only" for="finder-city">Pilih kota</label>
		<div class="city-picker">
			<span class="city-medallion" aria-hidden="true">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" /><circle
						cx="12"
						cy="10"
						r="2.5"
					/></svg
				>
			</span>
			<select
				id="finder-city"
				value={cityId}
				onchange={(event) => chooseCity(event.currentTarget.value)}
			>
				<button type="button" class="select-trigger">
					<selectedcontent></selectedcontent>
				</button>
				{#each CITIES as item (item.id)}
					{@const count = OUTLETS.filter((o) => o.cityId === item.id).length}
					<option value={item.id}>
						<span class="opt-copy">
							<span class="opt-name">{item.name}</span>
							<span class="opt-sep" aria-hidden="true"> · </span>
							<span class="opt-sub">{item.tagline}</span>
						</span>
						<span class="opt-count">{count} outlet</span>
					</option>
				{/each}
			</select>
			<span class="city-chevron-badge" aria-hidden="true">
				<svg
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2.1"
					stroke-linecap="round"
					stroke-linejoin="round"><path d="m5.5 7.5 4.5 5 4.5-5" /></svg
				>
			</span>
		</div>

		<div class="cards-wrap" data-scroll-top={fadeTop} data-scroll-bottom={fadeBottom}>
			<div
				class="cards-scroll"
				bind:this={cardsEl}
				onscroll={syncScroll}
				data-lenis-prevent={canScroll ? '' : undefined}
			>
				<fieldset class="cards">
					<legend class="sr-only">Pilih outlet untuk dilihat di peta</legend>
					{#each outlets as item (item.id)}
						{@const point = outletMapPoint(item)}
						{@const online = canAcceptWebOrders(item)}
						{@const hasAddress = item.verified && !item.address.startsWith('VERIFY')}
						<article
							class="card"
							class:chosen={selected?.id === item.id}
							class:offline={!online}
							data-outlet={item.id}
						>
							<label class="card-choice">
								<input
									class="sr-only"
									type="radio"
									name="finder-outlet"
									value={item.id}
									aria-label={`Pilih outlet ${item.name}`}
									checked={selected?.id === item.id}
									onchange={() => chooseOutlet(item.id)}
								/>
								<span class="card-copy">
									<strong class="outlet-name">{item.name}</strong>
									<span class="card-sub">
										<svg
											viewBox="0 0 20 20"
											fill="none"
											stroke="currentColor"
											stroke-width="1.9"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
											><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.2l2.6 1.5" /></svg
										>
										<span>{formatOutletHours(item.hours)}</span>
									</span>
									{#if !hasAddress}<span class="sub-pending">Alamat menyusul</span>{/if}
								</span>
								<span class="cup-pin" aria-hidden="true"
									><img src={cup} alt="" width="20" height="27" /></span
								>
							</label>
							<div class="actions">
								{#if online}
									<a
										class="action order-link"
										href={`/menu?outlet=${item.id}`}
										onclick={() =>
											track('outlet_select_clicked', {
												outlet: item.id,
												city: item.cityId,
												source: 'home'
											})}
										><span>Pesan Sekarang</span><span class="arr" aria-hidden="true"
											><ArrowIcon class="arr-svg" /></span
										></a
									>
								{/if}
								<div class="text-actions">
									{#if point}
										<a
											class="text-action"
											href={`https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`}
											target="_blank"
											rel="noopener noreferrer"
											><span>Petunjuk arah</span><span class="arr-ne" aria-hidden="true"
												><ArrowIcon direction="up-right" class="arr-svg-sm" /></span
											></a
										>
									{/if}
									<a class="text-action" href={outletPath(item)}
										><span>Lihat outlet</span><span class="arr" aria-hidden="true"
											><ArrowIcon class="arr-svg-sm" /></span
										></a
									>
								</div>
							</div>
						</article>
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

	<figure class="map-card" aria-label={`Peta outlet Zatiaras di ${city?.name ?? ''}`}>
		<div class="map-frame">
			{#if mounted}
				<OutletMap
					{cityId}
					cityName={city?.name ?? ''}
					{outlets}
					selectedOutletId={selected?.id ?? ''}
					onselect={chooseOutlet}
					{cameraPadding}
				/>
			{:else}
				<p class="map-static">Kakak tetap bisa cek alamat dan jam buka dari daftar outlet.</p>
			{/if}
		</div>
		{#if selected && selectedHasAddress}
			{#key selected.id}
				<div class="map-sheet" data-selected-sheet={selected.id}>
					<p class="sheet-address">
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
							><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" /><circle
								cx="12"
								cy="10"
								r="2.5"
							/></svg
						>
						<span>{selected.address}</span>
					</p>
				</div>
			{/key}
		{/if}
	</figure>
</div>

<style>
	.finder {
		--finder-cream: var(--cream, var(--color-cream));
		--finder-ink: var(--ink, var(--color-ink));
		--finder-muted: var(--muted, var(--color-copy-muted));
		--finder-border: color-mix(in srgb, var(--finder-ink) 10%, transparent);
		--finder-ease: var(--ease, cubic-bezier(0.2, 0.7, 0.1, 1));
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
		align-items: stretch;
		gap: clamp(1.5rem, 3vw, 2.75rem);
		scroll-margin-top: 76px;
	}
	.directory,
	.map-card {
		min-width: 0;
	}
	h2 {
		margin: 0;
		font: 800 clamp(2.45rem, 4.8vw, 4.4rem)/0.94 var(--display, var(--font-display));
		letter-spacing: -0.02em;
		color: var(--finder-ink);
	}
	h2 span {
		display: block;
		color: var(--color-brand);
	}
	.intro {
		max-width: 34ch;
		margin: clamp(0.65rem, 1.4dvh, 1rem) 0 clamp(0.9rem, 1.8dvh, 1.35rem);
		color: var(--finder-muted);
		font-size: clamp(1rem, 1.25vw, 1.125rem);
		line-height: 1.52;
	}
	.city-picker {
		position: relative;
		margin-bottom: clamp(0.6rem, 1.2dvh, 0.85rem);
	}
	.city-medallion,
	.city-chevron-badge {
		position: absolute;
		top: 50%;
		translate: 0 -50%;
		display: grid;
		place-items: center;
		pointer-events: none;
		z-index: 1;
	}
	.city-medallion {
		left: 8px;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: linear-gradient(145deg, #ffe7f3 0%, #ffd3e8 100%);
		color: var(--color-brand);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 70%);
	}
	.city-medallion svg {
		width: 16px;
		height: 16px;
	}
	.city-chevron-badge {
		right: 9px;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--finder-ink) 6%, var(--finder-cream));
		color: var(--finder-ink);
		transition:
			transform 260ms var(--finder-ease),
			background-color 200ms var(--finder-ease),
			color 200ms var(--finder-ease);
	}
	.city-chevron-badge svg {
		width: 15px;
		height: 15px;
	}
	.city-picker:hover .city-chevron-badge {
		background: var(--finder-ink);
		color: var(--finder-cream);
	}
	select {
		width: 100%;
		min-height: clamp(48px, 5.8dvh, 52px);
		appearance: none;
		padding: 0.5rem 2.9rem 0.5rem 3.15rem;
		background: linear-gradient(180deg, #ffffff 0%, #fffaf5 100%);
		border: 1.5px solid color-mix(in srgb, var(--finder-ink) 12%, transparent);
		border-radius: 999px;
		box-shadow:
			0 8px 20px -16px rgb(36 26 32 / 34%),
			inset 0 1px 0 #ffffff;
		font: 700 0.94rem/1.2 var(--font-sans);
		color: var(--finder-ink);
		cursor: pointer;
		transition:
			background-color 220ms var(--finder-ease),
			border-color 220ms var(--finder-ease),
			box-shadow 220ms var(--finder-ease);
	}
	@supports (appearance: base-select) {
		select,
		select::picker(select) {
			appearance: base-select;
		}
		select {
			display: flex;
			align-items: center;
		}
		select .select-trigger {
			all: unset;
			display: flex;
			align-items: center;
			width: 100%;
			min-width: 0;
		}
		select selectedcontent {
			display: flex;
			align-items: baseline;
			gap: 0.45rem;
			min-width: 0;
			overflow: hidden;
		}
		select selectedcontent .opt-copy {
			display: flex;
			align-items: baseline;
			gap: 0.4rem;
			min-width: 0;
			white-space: nowrap;
			overflow: hidden;
		}
		select selectedcontent .opt-name {
			font-size: 0.96rem;
			font-weight: 800;
			color: var(--finder-ink);
			flex: none;
		}
		select selectedcontent .opt-sep {
			color: color-mix(in srgb, var(--finder-ink) 28%, transparent);
			font-weight: 700;
			flex: none;
		}
		select selectedcontent .opt-sub {
			font-size: 0.78rem;
			font-weight: 600;
			color: var(--finder-muted);
			overflow: hidden;
			text-overflow: ellipsis;
		}
		select selectedcontent .opt-count {
			display: none;
		}
		select::picker-icon {
			display: none;
		}
		select:open {
			border-color: color-mix(in srgb, var(--color-brand) 48%, var(--finder-ink) 15%);
			box-shadow:
				0 0 0 3px color-mix(in srgb, var(--color-brand) 12%, transparent),
				0 10px 24px -16px rgb(36 26 32 / 35%);
		}
		select:open ~ .city-chevron-badge {
			transform: rotate(180deg);
			background: var(--color-brand);
			color: #fffbf4;
		}
		select::picker(select) {
			margin-top: 8px;
			padding: 6px;
			border: 1px solid color-mix(in srgb, var(--finder-ink) 13%, transparent);
			border-radius: 1.35rem;
			background: linear-gradient(180deg, #fffdf9 0%, #fff6ef 100%);
			box-shadow:
				0 26px 52px -24px rgb(36 26 32 / 36%),
				0 6px 16px -8px rgb(184 0 87 / 14%);
			min-width: anchor-size(width);
			opacity: 1;
			transform: translateY(0) scale(1);
			transition:
				opacity 220ms var(--finder-ease),
				transform 260ms var(--finder-ease),
				overlay 220ms allow-discrete,
				display 220ms allow-discrete;
		}
		@starting-style {
			select:open::picker(select) {
				opacity: 0;
				transform: translateY(-6px) scale(0.98);
			}
		}
		select option {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.75rem;
			padding: 0.68rem 0.88rem;
			border-radius: 0.95rem;
			color: var(--finder-ink);
			font-family: var(--font-sans);
			cursor: pointer;
			transition:
				background-color 180ms var(--finder-ease),
				color 180ms var(--finder-ease);
		}
		select option::checkmark {
			display: none;
		}
		select option:hover {
			background: color-mix(in srgb, var(--color-brand) 9%, var(--finder-cream));
		}
		select option:checked {
			background: var(--finder-ink);
			color: #fffbf4;
		}
		select option .opt-copy {
			display: flex;
			flex-direction: column;
			gap: 0.14rem;
			min-width: 0;
		}
		select option .opt-sep {
			display: none;
		}
		select option .opt-name {
			font-size: 0.94rem;
			font-weight: 800;
			line-height: 1.15;
		}
		select option .opt-sub {
			font-size: 0.74rem;
			font-weight: 600;
			color: var(--finder-muted);
		}
		select option:checked .opt-sub {
			color: #e8cddb;
		}
		select option .opt-count {
			flex: none;
			padding: 0.24rem 0.58rem;
			border-radius: 999px;
			background: color-mix(in srgb, var(--finder-ink) 7%, transparent);
			font-size: 0.7rem;
			font-weight: 800;
			color: var(--finder-ink);
		}
		select option:checked .opt-count {
			background: var(--color-brand);
			color: #fffbf4;
		}
	}
	select:hover {
		background: #ffffff;
		border-color: color-mix(in srgb, var(--finder-ink) 22%, transparent);
	}
	select:focus-visible {
		outline: none;
		background: #ffffff;
		border-color: var(--finder-ink);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--finder-ink) 10%, transparent);
	}
	.cards {
		display: grid;
		gap: 0.45rem;
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	.card {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		padding: 0.88rem 1rem 0.82rem;
		background: rgb(255 255 255 / 62%);
		border: 1px solid rgb(36 26 32 / 8%);
		transition:
			background-color 200ms var(--finder-ease),
			border-color 200ms var(--finder-ease),
			box-shadow 240ms var(--finder-ease),
			transform 200ms var(--finder-ease);
	}
	@media (hover: hover) {
		.card:not(.chosen):hover {
			background: #ffffff;
			border-color: rgb(36 26 32 / 15%);
			transform: translateY(-1px);
		}
	}
	.card.chosen {
		background: #ffffff;
		border-color: color-mix(in srgb, var(--color-brand) 40%, transparent);
		box-shadow:
			0 12px 26px -20px rgb(184 0 87 / 34%),
			0 2px 6px -2px rgb(36 26 32 / 6%);
	}
	.card-choice {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		cursor: pointer;
	}
	.card-choice:has(input:focus-visible) {
		outline: 2px solid var(--finder-ink);
		outline-offset: 4px;
		border-radius: 0.7rem;
	}
	.card-copy {
		display: grid;
		gap: 0.24rem;
		min-width: 0;
	}
	.outlet-name {
		font: 800 clamp(1.08rem, min(1.6vw, 2.1dvh), 1.32rem)/1.1 var(--display, var(--font-display));
		letter-spacing: -0.02em;
		color: color-mix(in srgb, var(--finder-ink) 84%, transparent);
		transition: color 200ms var(--finder-ease);
	}
	.card.chosen .outlet-name,
	.card:hover .outlet-name {
		color: var(--finder-ink);
	}
	.card-sub {
		display: inline-flex;
		align-items: center;
		gap: 0.32rem;
		font-size: 0.76rem;
		line-height: 1.35;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--finder-muted);
	}
	.card.chosen .card-sub {
		color: var(--finder-ink);
	}
	.card-sub svg {
		width: 13px;
		height: 13px;
		flex: none;
		color: var(--finder-muted);
		transition: color 200ms var(--finder-ease);
	}
	.card.chosen .card-sub svg {
		color: var(--color-brand);
	}
	.sub-pending {
		font-size: 0.75rem;
		line-height: 1.3;
		font-style: italic;
		color: var(--finder-muted);
		opacity: 0.78;
	}
	.cup-pin {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		flex: none;
		border-radius: 50%;
		border: 1px solid rgb(36 26 32 / 8%);
		background: var(--finder-cream);
		transition:
			background-color 220ms var(--finder-ease),
			border-color 220ms var(--finder-ease),
			box-shadow 240ms var(--finder-ease);
	}
	.cup-pin img {
		width: 44%;
		height: auto;
		opacity: 0.66;
		transition:
			opacity 200ms var(--finder-ease),
			filter 200ms var(--finder-ease);
	}
	.card:not(.chosen):hover .cup-pin {
		border-color: color-mix(in srgb, var(--color-brand) 30%, transparent);
		background: #ffffff;
	}
	.card:not(.chosen):hover .cup-pin img {
		opacity: 1;
	}
	.card.chosen .cup-pin {
		background-color: var(--color-brand);
		border-color: transparent;
		box-shadow: 0 6px 14px -6px rgb(184 0 87 / 46%);
	}
	.card.chosen .cup-pin img {
		opacity: 1;
		filter: brightness(0) invert(1);
	}
	.map-card {
		position: relative;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0.45rem;
		border: 1px solid color-mix(in srgb, var(--finder-ink) 12%, transparent);
		border-radius: 1.75rem;
		background: linear-gradient(160deg, #ffffff 0%, #fff6ef 100%);
		box-shadow:
			0 28px 54px -32px rgb(36 26 32 / 0.38),
			0 6px 16px -10px rgb(184 0 87 / 0.16);
	}
	.map-frame {
		position: relative;
		flex: 1;
		isolation: isolate;
		min-height: clamp(22rem, 68dvh, 38rem);
		overflow: hidden;
		border-radius: 1.32rem;
		--outlet-map-surface: var(--finder-cream);
		background: var(--outlet-map-surface);
	}
	.map-sheet {
		position: absolute;
		left: 16px;
		right: 16px;
		bottom: 16px;
		z-index: 4;
		padding: 0.65rem 0.9rem;
		border-radius: 1rem;
		background: rgb(255 255 255 / 96%);
		border: 1px solid rgb(36 26 32 / 9%);
		box-shadow:
			0 14px 28px -18px rgb(36 26 32 / 28%),
			0 4px 10px -6px rgb(184 0 87 / 12%);
		animation: sheet-in 220ms var(--finder-ease) both;
	}
	@keyframes sheet-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.sheet-address {
		display: flex;
		align-items: flex-start;
		gap: 0.45rem;
		margin: 0;
		font-size: 0.79rem;
		line-height: 1.42;
		color: var(--finder-ink);
	}
	.sheet-address svg {
		width: 14px;
		height: 14px;
		margin-top: 2px;
		flex: none;
		color: var(--color-brand);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem 0.75rem;
		margin-top: 0.68rem;
		padding-top: 0.62rem;
		border-top: 1px solid rgb(36 26 32 / 7%);
	}
	.card.offline .actions {
		margin-top: 0.54rem;
		padding-top: 0.48rem;
	}
	.text-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.9rem;
	}
	.action,
	.text-action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 36px;
		text-decoration: none;
		transition:
			background-color 200ms var(--finder-ease),
			color 200ms var(--finder-ease),
			box-shadow 220ms var(--finder-ease),
			transform 200ms var(--finder-ease);
	}
	.card.offline .text-action {
		min-height: 28px;
	}
	.order-link {
		padding: 0 0.95rem;
		border-radius: 999px;
		background-color: var(--color-brand);
		color: #fffbf4;
		font: 700 0.78rem/1 var(--font-sans);
		white-space: nowrap;
		box-shadow: 0 8px 16px -10px rgb(184 0 87 / 55%);
	}
	.order-link:hover {
		background-color: var(--berry, #b80057);
		color: #ffffff;
		transform: translateY(-1px);
	}
	.order-link:active {
		transform: scale(0.98);
	}
	.order-link .arr,
	.text-action .arr,
	.text-action .arr-ne {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition:
			transform 240ms var(--finder-ease),
			background-color 220ms ease;
	}
	.order-link .arr {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 999px;
		background: rgb(255 255 255 / 20%);
	}
	.order-link :global(.arr-svg) {
		width: 0.88rem;
		height: 0.88rem;
		display: block;
	}
	.text-action :global(.arr-svg-sm) {
		width: 0.85rem;
		height: 0.85rem;
		display: block;
	}
	.order-link:hover .arr {
		transform: translateX(3px);
		background: rgb(255 255 255 / 30%);
	}
	.text-action:hover .arr {
		transform: translateX(3px);
	}
	.text-action:hover .arr-ne {
		transform: translate(2px, -2px);
	}
	.text-action {
		padding: 0 0.1rem;
		background: none;
		border: 0;
		font: 700 0.76rem/1 var(--font-sans);
		white-space: nowrap;
		color: var(--finder-ink);
	}
	.text-action .arr,
	.text-action .arr-ne {
		color: var(--berry, #b80057);
	}
	.text-action:hover {
		color: var(--berry, #b80057);
	}
	.text-action:active {
		transform: scale(0.98);
	}
	.map-static {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		padding: 1rem;
		text-align: center;
		color: var(--finder-muted);
		font-size: 0.9rem;
	}
	@media (min-width: 821px) and (min-height: 600px) {
		.finder {
			height: calc(100dvh - clamp(6.25rem, 11.8dvh, 8.75rem));
			grid-template-rows: minmax(0, 1fr);
		}
		.directory {
			display: flex;
			flex-direction: column;
			justify-content: center;
			min-height: 0;
		}
		.directory > :not(.cards-wrap) {
			flex-shrink: 0;
		}
		.map-card {
			min-height: 0;
		}
		.map-frame {
			min-height: 0;
			height: 100%;
		}
		.cards-wrap {
			position: relative;
			flex: 0 1 auto;
			min-height: 0;
			display: flex;
			flex-direction: column;
		}
		.cards-wrap::before,
		.cards-wrap::after {
			content: '';
			position: absolute;
			left: -4px;
			right: -4px;
			height: 28px;
			z-index: 2;
			pointer-events: none;
			opacity: 0;
			transition: opacity 200ms var(--finder-ease);
		}
		.cards-wrap::before {
			top: -2px;
			background: linear-gradient(180deg, var(--finder-cream) 0%, transparent 100%);
		}
		.cards-wrap::after {
			bottom: -4px;
			background: linear-gradient(0deg, var(--finder-cream) 0%, transparent 100%);
		}
		.cards-wrap[data-scroll-top='true']::before,
		.cards-wrap[data-scroll-bottom='true']::after {
			opacity: 1;
		}
		.cards-scroll {
			flex: 1;
			min-height: 0;
			overflow-y: auto;
			overscroll-behavior: contain;
			scrollbar-width: thin;
			scrollbar-color: color-mix(in srgb, var(--finder-ink) 20%, transparent) transparent;
			padding: 4px 6px 8px 2px;
			margin: -4px -6px -8px -2px;
		}
		.cards-scroll::-webkit-scrollbar {
			width: 5px;
		}
		.cards-scroll::-webkit-scrollbar-track {
			background: transparent;
		}
		.cards-scroll::-webkit-scrollbar-thumb {
			border-radius: 999px;
			background: color-mix(in srgb, var(--finder-ink) 18%, transparent);
		}
		.cards-scroll::-webkit-scrollbar-thumb:hover {
			background: color-mix(in srgb, var(--finder-ink) 32%, transparent);
		}
	}
	@media (min-width: 721px) and (max-width: 1024px) {
		.finder {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
			gap: 1.5rem;
		}
		.directory {
			display: flex;
			flex-direction: column;
			justify-content: center;
		}
		.map-frame {
			min-height: 24rem;
		}
	}
	@media (max-width: 720px) {
		.finder {
			grid-template-columns: minmax(0, 1fr);
		}
		.map-frame {
			min-height: clamp(19rem, 74vw, 25rem);
		}
		.map-sheet {
			position: static;
			margin-top: 0.45rem;
			box-shadow: none;
			border-color: rgb(36 26 32 / 7%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.map-sheet {
			animation: none;
		}
		.card,
		.cup-pin,
		.cup-pin img,
		.action,
		.text-action,
		.order-link .arr,
		.text-action .arr,
		.text-action .arr-ne,
		select {
			transition: none;
		}
		.card:not(.chosen):hover,
		.order-link:hover,
		.order-link:active,
		.text-action:active,
		.order-link:hover .arr,
		.text-action:hover .arr,
		.text-action:hover .arr-ne {
			transform: none;
		}
	}
</style>
