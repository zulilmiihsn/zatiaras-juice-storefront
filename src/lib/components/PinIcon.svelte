<script lang="ts">
	interface Props {
		class?: string;
		strokeWidth?: number;
	}

	const { class: className = 'h-[18px] w-[18px]', strokeWidth = 2 }: Props = $props();
</script>

<svg
	class={className}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={strokeWidth}
	aria-hidden="true"
>
	<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" />
	<circle cx="12" cy="10" r="2.5" />
</svg>
