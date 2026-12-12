<script lang="ts">
	interface Props {
		direction?: 'right' | 'up-right';
		class?: string;
	}

	const { direction = 'right', class: className = 'h-4 w-4' }: Props = $props();
</script>

<svg
	class={className}
	viewBox="0 0 20 20"
	fill="none"
	stroke="currentColor"
	stroke-width="2.65"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if direction === 'up-right'}
		<path d="M5.5 14.5 14.5 5.5" />
		<path d="M7 5.5h7.5V13" />
	{:else}
		<path d="M3.5 10h12.75" />
		<path d="M11 4.75 16.5 10 11 15.25" />
	{/if}
</svg>
