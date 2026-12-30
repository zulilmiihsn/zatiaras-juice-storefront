<script lang="ts">
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';

	let { kind }: { kind: 'privacy' | 'terms' } = $props();
</script>

{#if kind === 'privacy'}
	<div class="illustration" aria-hidden="true">
		<div class="lock">
			<svg viewBox="0 0 200 226" fill="none">
				<defs>
					<linearGradient id="shackle" x1="0" y1="0" x2="1" y2="0">
						<stop stop-color="#ff86b9" /><stop offset=".22" stop-color="#ffc0dc" /><stop
							offset=".53"
							stop-color="#fff1f5"
						/><stop offset=".87" stop-color="#ff95bf" /><stop offset="1" stop-color="#ff629d" />
					</linearGradient>
					<linearGradient id="lock-face" x1=".2" y1="0" x2=".8" y2="1">
						<stop stop-color="#ff63ab" /><stop offset=".54" stop-color="var(--color-brand)" /><stop
							offset="1"
							stop-color="#ee066f"
						/>
					</linearGradient>
				</defs>
				<g class="handle" stroke-width="24">
					<path d="M47 103V72a53 53 0 0 1 106 0v31" stroke="#f85495" />
					<path d="M47 98V68a53 53 0 0 1 106 0v30" stroke="url(#shackle)" />
					<path
						d="M41 79V68a59 59 0 0 1 48-58"
						stroke="white"
						stroke-opacity=".75"
						stroke-width="4"
						stroke-linecap="round"
					/>
				</g>
				<rect x="10" y="85" width="180" height="136" rx="36" fill="#df0767" />
				<rect x="9" y="80" width="181" height="134" rx="36" fill="url(#lock-face)" />
				<path
					d="M18 119Q18 89 48 89H108"
					stroke="white"
					stroke-width="5"
					stroke-linecap="round"
					opacity=".4"
				/>
			</svg>
			<img class="mark" src={zcup} alt="" />
		</div>
		<img class="fruit orange" src="/images/decor/citrus-360.webp" alt="" fetchpriority="low" />
		<img class="fruit berry" src="/images/decor/strawberry-360.webp" alt="" fetchpriority="low" />
		<img class="fruit leaf" src="/images/decor/leaf-360.webp" alt="" fetchpriority="low" />
	</div>
{:else}
	<div class="illustration" aria-hidden="true">
		<div class="terms-sheet">
			<img class="terms-mark" src={zcup} alt="" />
			<div class="terms-lines"><i></i><i></i><i></i></div>
		</div>
		<img class="terms-cup" src="/home/img/cup-stroberi.webp" alt="" width="543" height="900" />
	</div>
{/if}
