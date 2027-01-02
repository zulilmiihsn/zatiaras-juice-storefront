<script lang="ts">
	import { deleteGroupDraft, totalCups, type GroupRequest } from '$lib/group/logic';
	import { getOutlet } from '$lib/core/outlets';

	const { ondeleted }: { ondeleted: (id: string) => void } = $props();
	let dialog: HTMLDialogElement;
	let draft = $state<GroupRequest>();
	let failed = $state(false);

	export function open(item: GroupRequest) {
		draft = item;
		failed = false;
		dialog.showModal();
	}

	function remove() {
		if (!draft) return;
		try {
			deleteGroupDraft(draft.id);
		} catch {
			failed = true;
			return;
		}
		dialog.close();
		ondeleted(draft.id);
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="delete-draft-title"
	aria-describedby="delete-draft-summary"
	class="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-cream p-0 text-ink shadow-xl backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<div class="p-6">
		<h2 id="delete-draft-title" class="font-editorial text-2xl font-bold">Hapus draf?</h2>
		<p id="delete-draft-summary" class="mt-2 text-sm text-muted">
			{#if draft}
				<strong class="text-ink">
					{getOutlet(draft.outletId)?.name ?? draft.outletId} · {totalCups(draft.lines)} item
				</strong><br />
				{draft.schedule} · {draft.id}
			{/if}
		</p>
		{#if failed}
			<p role="alert" class="mt-3 text-sm text-brand-dark">
				Draf gagal dihapus. Muat ulang untuk memeriksa daftar.
			</p>
		{/if}
		<div class="mt-6 flex gap-3">
			<button
				type="button"
				class="tap-scale min-h-11 flex-1 rounded-full border border-line bg-white font-bold"
				onclick={() => dialog.close()}
			>
				Batal
			</button>
			<button
				type="button"
				class="tap-scale min-h-11 flex-1 rounded-full bg-brand text-[1.1875rem] font-extrabold text-white hover:bg-brand-hover"
				onclick={remove}
			>
				Hapus
			</button>
		</div>
	</div>
</dialog>

<style>
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: confirm-open 250ms cubic-bezier(0.2, 0.85, 0.24, 1);
		}
		dialog[open]::backdrop {
			animation: confirm-shade 200ms ease-out;
		}
		@keyframes confirm-open {
			from {
				transform: translateY(7px) scale(0.975);
			}
		}
		@keyframes confirm-shade {
			from {
				opacity: 0.78;
			}
		}
	}
</style>
