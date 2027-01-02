<script lang="ts">
	import { getOutlet } from '$lib/core/outlets';
	import { totalCups, type GroupRequest } from '$lib/group/logic';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	interface Props {
		savedDrafts: GroupRequest[];
		draftStatus: string;
		ondelete: (draft: GroupRequest) => void;
	}

	let { savedDrafts, draftStatus, ondelete }: Props = $props();
	let historyDialog: HTMLDialogElement;

	export function showModal(): void {
		historyDialog.showModal();
	}

	export function focusClose(): void {
		historyDialog.querySelector<HTMLButtonElement>('button.close-history')?.focus();
	}
</script>

<dialog
	id="saved-groups"
	bind:this={historyDialog}
	aria-labelledby="drafts-title"
	class="history"
	onclick={(event) => {
		if (event.target === historyDialog) historyDialog.close();
	}}
>
	<div class="history-content">
		<h2 id="drafts-title" class="font-editorial font-bold">Draf saya</h2>
		<p class={{ 'text-center': !savedDrafts.length }} role="status">
			{!savedDrafts.length
				? 'Belum ada draf tersimpan.'
				: draftStatus || 'Draf tersimpan di browser ini.'}
		</p>
		{#each savedDrafts as draft (draft.id)}
			<div class="draft-row">
				<a href={`/group/${draft.id}`} class="tap-scale">
					<span class="min-w-0">
						<b class="block wrap-anywhere"
							>{getOutlet(draft.outletId)?.name ?? draft.outletId} · {totalCups(draft.lines)} item</b
						>
						<span class="block text-sm wrap-anywhere text-muted">{draft.schedule}</span>
						<span class="block text-xs font-semibold text-muted">{draft.id}</span>
					</span>
					<ArrowIcon class="ml-auto size-4 shrink-0 max-[379px]:hidden" />
				</a>
				<button
					type="button"
					class="delete-draft tap-scale"
					aria-label={`Hapus draf ${draft.id}`}
					title="Hapus draf"
					aria-haspopup="dialog"
					onclick={() => ondelete(draft)}
				>
					<svg
						width="19"
						height="19"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.8"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M3 6h18M9 6V3h6v3M5 6l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13M10 10v7m4-7v7" />
					</svg>
				</button>
			</div>
		{/each}
		<button type="button" class="close-history tap-scale" onclick={() => historyDialog.close()}
			>Kembali</button
		>
	</div>
</dialog>

<style>
	h2 {
		font-size: clamp(1.4rem, 2.1vw, 1.7rem);
		letter-spacing: -0.025em;
		line-height: 1.12;
	}
	.history {
		margin: auto;
		padding: 0;
		width: min(100% - 2rem, 27rem);
		border: none;
		border-radius: 1.65rem;
		max-height: 80dvh;
		overflow-y: auto;
		overscroll-behavior: contain;
		background: var(--color-cream);
		color: var(--color-ink);
		box-shadow: 0 16px 50px #241a2026;
	}
	.history::backdrop {
		background: #241a2066;
		backdrop-filter: blur(5px);
	}
	.history-content {
		padding: 1.5rem;
	}
	.history p {
		margin: 0.45rem 0 1rem;
		font-size: 0.875rem;
		color: var(--color-muted);
	}
	.draft-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 44px;
		gap: 0.5rem;
		align-items: center;
		border-top: 1px solid var(--color-line);
	}
	.history a {
		display: flex;
		align-items: center;
		padding: 1rem 0;
		gap: 0.5rem;
	}
	.delete-draft {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		color: var(--color-muted);
	}
	.delete-draft:is(:hover, :focus-visible) {
		background: var(--color-brand-soft);
		color: var(--color-brand-dark);
	}
	.close-history {
		display: block;
		min-height: 44px;
		margin: 0.5rem auto 0;
		font-weight: 750;
		padding: 0 1rem;
		color: var(--color-brand-dark);
	}
	@media (hover: hover) {
		.history a:hover {
			color: var(--color-brand-dark);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.history[open] {
			animation: history-open 290ms var(--ease);
		}
		.history[open]::backdrop {
			animation: history-shade 200ms var(--ease);
		}
		.history a :global(svg) {
			transition: translate 240ms var(--ease);
		}
		.history a:focus-visible :global(svg) {
			translate: 3px 0;
		}
		@media (hover: hover) and (pointer: fine) {
			.history a:hover :global(svg) {
				translate: 3px 0;
			}
		}
	}
	@keyframes history-open {
		from {
			transform: translateY(10px) scale(0.98);
		}
	}
	@keyframes history-shade {
		from {
			opacity: 0.78;
		}
	}
</style>
