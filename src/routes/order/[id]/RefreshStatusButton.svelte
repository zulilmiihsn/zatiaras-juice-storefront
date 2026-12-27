<script lang="ts">
	interface Props {
		refreshing: boolean;
		onclick: () => void;
	}

	let { refreshing, onclick }: Props = $props();
</script>

<button
	type="button"
	class="refresh tap-scale"
	{onclick}
	disabled={refreshing}
	aria-busy={refreshing}
>
	<svg
		width="16"
		height="16"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="M3 4v6h6M3.5 10a9 9 0 1 1 1 7" />
	</svg>
	<span>{refreshing ? 'Memeriksa…' : 'Coba lagi'}</span>
</button>
