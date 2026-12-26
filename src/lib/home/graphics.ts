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
			// Vite mengirim .gz dengan Content-Encoding; dalam kasus itu Fetch sudah membongkarnya.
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
			// Pixel hasil decode dipakai bersama, tetapi tiap context WebGL butuh reflection map sendiri.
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
		/* fallback tetap terlihat */
	}
	if (!shim.dead && !window.ZJ.reduce) {
		// Splash hanya berjalan jika pengunjung tetap di hero (scrollY < 8) atau mengeklik dot hero.
		// Tunda context WebGL2 + PMREM + compile shader miliknya sampai halaman idle di atas (sebelum timer slide 7 dtk)
		// atau saat interaksi dot hero pertama, supaya scroll awal tidak pernah macet karena context WebGL kedua.
		let splashStarted = false;
		const bootSplash = () => {
			if (splashStarted || shim.dead || window.ZJ.reduce) return;
			splashStarted = true;
			void startSplash(shim, assets)
				.catch(() => {
					/* pergantian slide memakai fallback crossfade CSS */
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
