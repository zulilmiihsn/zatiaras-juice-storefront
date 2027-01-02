<script lang="ts">
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import LegalIllustration from './legal/LegalIllustration.svelte';
	import './legal/legal-base.css';
	import './legal/legal-responsive.css';

	let {
		heading,
		accent,
		intro,
		kind,
		sections,
		children
	}: {
		heading: string;
		accent: string;
		intro: string;
		kind: 'privacy' | 'terms';
		sections: readonly (readonly [string, string])[];
		children: Snippet;
	} = $props();
	let active = $state(-1);
	let contents = $state<HTMLDetailsElement>();
	let policy: HTMLElement;

	onMount(() => {
		const headings = policy.querySelectorAll('h2');
		function updateSection() {
			const offset = Math.max(150, Math.min(window.innerHeight * 0.4, 200));
			let current = 0;
			for (const [i, heading] of headings.entries()) {
				if (heading.getBoundingClientRect().top > offset) break;
				current = i;
			}
			active = current;
		}
		updateSection();
		window.addEventListener('scroll', updateSection, { passive: true });
		window.addEventListener('resize', updateSection);
		return () => {
			window.removeEventListener('scroll', updateSection);
			window.removeEventListener('resize', updateSection);
		};
	});
</script>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape' && contents?.open && contents.contains(document.activeElement)) {
			contents.open = false;
			contents.querySelector('summary')?.focus();
		}
	}}
/>

{#snippet indexLinks()}
	<nav aria-label="Daftar isi">
		{#each sections as [id, label], i (id)}
			<a
				href={'#' + id}
				aria-current={i === active ? 'location' : undefined}
				onclick={() => {
					if (contents) contents.open = false;
				}}
			>
				{label}
			</a>
		{/each}
	</nav>
{/snippet}

<article
	class={[
		'legal-document zj-legal-document page-wash mx-auto max-w-6xl px-4 sm:px-6',
		{ 'terms-document': kind === 'terms' }
	]}
>
	<header>
		<h1 class="motion-heading font-editorial">
			<span>{heading}</span> <span class="text-brand">{accent}</span>
		</h1>
		<LegalIllustration {kind} />
		<p class="motion-arrive">{intro}</p>
	</header>

	<div class="reading">
		<aside class="motion-arrive">{@render indexLinks()}</aside>
		<details class={['mobile-index', { 'sticky-index': active >= 0 }]} bind:this={contents}>
			<summary>
				Daftar isi
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					fill="none"
					aria-hidden="true"
				>
					<path d="m5 9 7 7 7-7" />
				</svg>
			</summary>
			{@render indexLinks()}
		</details>
		<div class="policy" bind:this={policy}>{@render children()}</div>
	</div>
</article>
