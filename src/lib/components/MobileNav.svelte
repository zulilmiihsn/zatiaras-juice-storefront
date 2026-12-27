<!-- MobileNav.svelte — drawer navigasi mobile.
Akses: <dialog> bawaan mengurus fokus dan Escape; klik di luar panel menutup; scroll dikunci.
Surface Fruit Cream, aksen Heritage Magenta. Hormat reduced-motion. -->
<script lang="ts">
	import { page } from '$app/state';
	import lockup from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';

	interface Props {
		open: boolean;
		onclose: () => void;
	}

	const { open, onclose }: Props = $props();

	let dialog: HTMLDialogElement;

	const isActive = (prefix: string) => page.url.pathname.startsWith(prefix);
	const outletActive = $derived(
		isActive('/locations') ||
			isActive('/samarinda') ||
			isActive('/berau') ||
			isActive('/balikpapan')
	);
	const mainLinks = $derived([
		{ href: '/menu', label: 'Menu', active: isActive('/menu') },
		{ href: '/locations', label: 'Outlet', active: outletActive },
		{ href: '/group', label: 'Pesan Rame-Rame', active: isActive('/group') }
	]);

	$effect(() => {
		if (!open) return;
		const root = document.documentElement;
		const previousOverflow = root.style.overflow;
		root.style.overflow = 'hidden';
		dialog.showModal();
		return () => {
			dialog.close();
			root.style.overflow = previousOverflow;
		};
	});
</script>

<dialog
	bind:this={dialog}
	id="navigasi-mobile"
	aria-label="Menu navigasi"
	oncancel={onclose}
	onclick={(event) => {
		if (event.target === dialog) onclose();
	}}
	class="mr-0 ml-auto h-dvh max-h-none w-[min(88vw,24rem)] max-w-full bg-cream text-ink shadow-2xl backdrop:bg-ink/40"
>
	<div class="flex h-full flex-col pb-[env(safe-area-inset-bottom)]">
		<div class="flex items-center justify-between border-b border-black/10 px-5 py-4">
			<img src={lockup} alt="Zatiaras Juice" class="h-8 w-auto" />
			<button
				type="button"
				onclick={onclose}
				aria-label="Tutup menu navigasi"
				class="tap-scale -mr-2.5 grid size-11 place-items-center rounded-full text-ink hover:bg-black/5"
			>
				<svg
					width="22"
					height="22"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
					aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg
				>
			</button>
		</div>
		<nav class="flex-1 overflow-y-auto px-5 py-4" aria-label="Menu utama mobile">
			<ul class="space-y-1">
				{#each mainLinks as link (link.href)}
					<li>
						<a
							href={link.href}
							onclick={onclose}
							aria-current={link.active ? 'page' : undefined}
							class="block rounded-2xl px-4 py-3.5 text-base font-bold {link.active
								? 'bg-brand-soft text-brand'
								: 'text-ink hover:bg-black/5'}">{link.label}</a
						>
					</li>
				{/each}
			</ul>
			<p class="mt-6 mb-2 px-4 text-xs font-bold tracking-wider text-neutral-500 uppercase">
				Lainnya
			</p>
			<ul class="space-y-1">
				<li>
					<a
						href="/track"
						onclick={onclose}
						class="block rounded-2xl px-4 py-3 text-sm font-semibold text-ink/70 hover:bg-black/5"
						>Lacak Pesanan</a
					>
				</li>
				<li>
					<a
						href="/feedback"
						onclick={onclose}
						class="block rounded-2xl px-4 py-3 text-sm font-semibold text-ink/70 hover:bg-black/5"
						>Bantuan / Feedback</a
					>
				</li>
			</ul>
		</nav>
		<div class="border-t border-black/10 p-5">
			<a
				href="/menu"
				onclick={onclose}
				class="block rounded-full bg-brand px-6 py-3.5 text-center text-sm font-bold text-white"
				>Pesan Sekarang</a
			>
		</div>
	</div>
</dialog>

<style>
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: slide-menu 0.36s cubic-bezier(0.16, 0.87, 0.27, 1);
		}
		dialog::backdrop {
			animation: fade-veil 0.3s ease-out;
		}
		nav li {
			animation: menu-item 0.33s cubic-bezier(0.2, 0.85, 0.25, 1) backwards;
		}
		nav li:nth-child(2) {
			animation-delay: 50ms;
		}
		nav li:nth-child(3) {
			animation-delay: 95ms;
		}
		nav ul + p + ul li {
			animation-delay: 125ms;
		}
		nav ul + p + ul li + li {
			animation-delay: 160ms;
		}
		nav li:focus-within {
			animation: none;
		}
	}
	@keyframes slide-menu {
		from {
			translate: 100% 0;
		}
	}
	@keyframes fade-veil {
		from {
			opacity: 0;
		}
	}
	@keyframes menu-item {
		from {
			translate: 1rem 0;
			opacity: 0.4;
		}
	}
</style>
