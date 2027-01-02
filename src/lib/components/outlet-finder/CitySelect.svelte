<script lang="ts">
	import { CITIES, OUTLETS } from '$lib/core/outlets';

	let {
		cityId,
		onchoose
	}: {
		cityId: string;
		onchoose: (id: string) => void;
	} = $props();
</script>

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
	<select id="finder-city" value={cityId} onchange={(event) => onchoose(event.currentTarget.value)}>
		<button type="button" class="select-trigger">
			<selectedcontent></selectedcontent>
		</button>
		{#each CITIES as item (item.id)}
			{const count = $derived(OUTLETS.filter((o) => o.cityId === item.id).length)}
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
