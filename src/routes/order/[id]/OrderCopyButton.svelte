<script lang="ts">
	interface Props {
		copied: boolean;
		idleLabel: string;
		copiedLabel?: string;
		ariaLabel?: string;
		onclick: () => void;
	}

	let { copied, idleLabel, copiedLabel = 'Tersalin', ariaLabel, onclick }: Props = $props();
</script>

<button type="button" class="copy tap-scale" aria-label={ariaLabel} {onclick}>
	{#if copied}
		<svg
			width="20"
			height="20"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.6"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path pathLength="1" d="m5 12 4 4L19 6" />
		</svg>
		{copiedLabel}
	{:else}
		<svg
			width="17"
			height="17"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<rect x="8" y="8" width="13" height="13" rx="3" /><path
				d="M15 8V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h2"
			/>
		</svg>
		{idleLabel}
	{/if}
</button>
