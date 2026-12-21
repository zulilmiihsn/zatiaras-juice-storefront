import * as THREE from 'three';
import type { EnvTarget, FlavorAssetsCtx, TexUniformKey, TopKey, TopUniformKey } from '../types.ts';
import { ENV_YAW, LQ, rIn } from './materials.ts';
import { populateBabyTop } from './topping-baby.ts';
import { populateKocokTop } from './topping-kocok.ts';
import { makeBabyTex, makeKocokTex } from './textures-kit.ts';
import { makeJerukTex, makeSemangkaTex } from './textures-berry.ts';
import { makeStroberiTex } from './textures-stroberi.ts';
import { makeAlpukatTex, makeManggaTex, makeNagaTex } from './textures-puree.ts';

export const FLAV_TEX_DEF: Record<string, [TexUniformKey, () => THREE.DataTexture]> = {
	kocok: ['uKocokTex', makeKocokTex],
	babymango: ['uBabyTex', makeBabyTex],
	jeruk: ['uJerukTex', makeJerukTex],
	semangka: ['uSemangkaTex', makeSemangkaTex],
	stroberi: ['uStroberiTex', makeStroberiTex],
	alpukat: ['uAlpukatTex', makeAlpukatTex],
	mangga: ['uManggaTex', makeManggaTex],
	naga: ['uNagaTex', makeNagaTex]
};

export const TOP_UNIFORMS: Array<[TopKey, TopUniformKey]> = [
	['milo', 'uMilo'],
	['whip', 'uWhip'],
	['jeruk', 'uJeruk'],
	['semangka', 'uSemangka'],
	['stroberi', 'uStroberi'],
	['alpukat', 'uAlpukat'],
	['mangga', 'uMangga'],
	['naga', 'uNaga']
];

export function createFlavorAssets({
	shim,
	renderer,
	scene,
	cam,
	photoStudio,
	juiceU,
	kocokTop,
	babyTop,
	getTopWant,
	isReady
}: FlavorAssetsCtx) {
	let babyTopBuilt = false;
	let babyMats: EnvTarget[] | null = null;
	let kocokTopBuilt = false;
	let miloBumpTex: THREE.DataTexture | null = null;
	let kocokCompiled = false;
	const flavTex: Record<string, THREE.DataTexture> = {};

	const applyEnv = (targets: EnvTarget[]) => {
		const rot = new THREE.Euler(0, THREE.MathUtils.degToRad(ENV_YAW), 0);
		for (const [m, k] of targets) {
			m.envMap = photoStudio.texture;
			m.envMapIntensity = k;
			if (m.envMapRotation) m.envMapRotation.copy(rot);
			m.needsUpdate = true;
		}
	};

	const precompileKocokAsync = () => {
		if (kocokCompiled || !kocokTopBuilt || !isReady() || shim.dead) return;
		kocokCompiled = true;
		const wasVisible = kocokTop.visible;
		if (!wasVisible) {
			kocokTop.scale.setScalar(0.0001);
			kocokTop.visible = true;
		}
		void renderer
			.compileAsync(kocokTop, cam, scene)
			.catch(() => {})
			.finally(() => {
				if (!wasVisible && getTopWant().milo <= 0.01) {
					kocokTop.visible = false;
					kocokTop.scale.setScalar(1);
				}
			});
	};

	const ensureFlavorAssets = (k: string, fromIdle?: boolean) => {
		if (k === 'kocok') {
			if (!kocokTopBuilt) {
				kocokTopBuilt = true;
				miloBumpTex = populateKocokTop(kocokTop, rIn(LQ.YT) * 0.996, LQ.YT);
			}
			if (fromIdle) precompileKocokAsync();
		} else if (k === 'babymango' && !babyTopBuilt) {
			babyTopBuilt = true;
			babyMats = populateBabyTop(babyTop, rIn(LQ.YT), LQ.YT);
			applyEnv(babyMats);
		}
		const def = FLAV_TEX_DEF[k];
		if (!def || flavTex[k]) return;
		const tex = def[1]();
		flavTex[k] = tex;
		juiceU[def[0]].value = tex;
	};

	return {
		applyEnv,
		ensureFlavorAssets,
		getBabyMats: (): EnvTarget[] => babyMats ?? [],
		dispose() {
			for (const key in flavTex) flavTex[key]?.dispose();
			miloBumpTex?.dispose();
		}
	};
}
