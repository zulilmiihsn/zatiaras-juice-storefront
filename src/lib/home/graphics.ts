import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import startCup3d from './cup3d.ts';
import startSplash from './splash.ts';
import type { HomeAssets, NetworkNavigator, Shim, StudioPixels } from './types.ts';

async function loadPackedAsset(
	url: string,
	magic: string,
	signal: AbortSignal
): Promise<ArrayBuffer> {
	try {
		const decoder = new DecompressionStream('gzip');
		const packed = await fetch(`${url}.gz`, { signal });
		if (packed.ok && packed.body) {
			// Vite sends .gz with Content-Encoding; Fetch has already unpacked it in that case.
			const data = await (packed.headers.get('content-encoding') === 'gzip'
				? packed.arrayBuffer()
				: new Response(packed.body.pipeThrough(decoder)).arrayBuffer());
			if (data.byteLength >= 4 && String.fromCharCode(...new Uint8Array(data, 0, 4)) === magic) {
				return data;
			}
		}
	} catch (error) {
		if (signal.aborted) throw error;
	}
	const raw = await fetch(url, { signal });
	if (!raw.ok) throw new Error(`Could not load ${url}`);
	return raw.arrayBuffer();
}

export function createHomeAssets(signal: AbortSignal): HomeAssets {
	let studio: Promise<StudioPixels> | undefined;
	const assets: HomeAssets = {
		loadCup() {
			return loadPackedAsset('/home/cup.glb', 'glTF', signal);
		},
		loadStudio() {
			return (studio ??= loadPackedAsset('/home/studio.hdr', '#?RA', signal).then((data) =>
				new RGBELoader().parse(data)
			));
		},
		makeEnvironment(renderer, pixels) {
			// The decoded pixels are shared, but each WebGL context needs its own reflection map.
			const texture = new THREE.DataTexture(
				pixels.data,
				pixels.width,
				pixels.height,
				THREE.RGBAFormat,
				pixels.type
			);
			texture.colorSpace = THREE.LinearSRGBColorSpace;
			texture.minFilter = texture.magFilter = THREE.LinearFilter;
			texture.flipY = true;
			texture.needsUpdate = true;
			texture.mapping = THREE.EquirectangularReflectionMapping;
			const pmrem = new THREE.PMREMGenerator(renderer);
			try {
				return pmrem.fromEquirectangular(texture);
			} finally {
				pmrem.dispose();
				texture.dispose();
			}
		},
		clearStudio() {
			studio = undefined;
		}
	};
	return assets;
}

export async function startHomeGraphics(shim: Shim): Promise<void> {
	const nav = navigator as NetworkNavigator;
	if (
		shim.dead ||
		nav.connection?.saveData ||
		(nav.deviceMemory && nav.deviceMemory <= 2) ||
		(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
	)
		return;

	const loading = new AbortController();
	shim.onDestroy(() => loading.abort());
	const assets = createHomeAssets(loading.signal);

	try {
		await startCup3d(shim, assets);
	} catch {
		/* fallback stays visible */
	}
	if (!shim.dead && !window.ZJ.reduce) {
		// Splash only runs when the visitor stays at the hero (scrollY < 8) or clicks a hero dot.
		// Defer its WebGL2 context + PMREM + shader compile until the page is idle at top (before the 7s slide timer)
		// or on first hero dot interaction, so early scrolling never stalls on a second WebGL context.
		let splashStarted = false;
		const bootSplash = () => {
			if (splashStarted || shim.dead || window.ZJ.reduce) return;
			splashStarted = true;
			void startSplash(shim, assets)
				.catch(() => {
					/* slide swap falls back to CSS crossfade */
				})
				.finally(() => {
					assets.clearStudio();
				});
		};
		const heroDots = shim.root?.querySelector('.hero .dots');
		if (heroDots) {
			heroDots.addEventListener('pointerenter', bootSplash, { once: true, passive: true });
			heroDots.addEventListener('pointerdown', bootSplash, { once: true, passive: true });
			shim.onDestroy(() => {
				heroDots.removeEventListener('pointerenter', bootSplash);
				heroDots.removeEventListener('pointerdown', bootSplash);
			});
		}
		const scheduleSplash = () => {
			shim.setTimeout(() => {
				if (window.scrollY < 8 && !(window.ZJ.lenis && window.ZJ.lenis.isSmooth)) bootSplash();
				else assets.clearStudio();
			}, 3500);
		};
		if (window.ZJ.cup3d?.ready) scheduleSplash();
		else window.ZJ.onCupReady = scheduleSplash;
	} else {
		assets.clearStudio();
	}
}
