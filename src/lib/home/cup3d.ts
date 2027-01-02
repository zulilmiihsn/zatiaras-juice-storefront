import * as THREE from 'three';
import { buildDarkStudio, createContactShadow, loadLogoTexture } from './cup3d/studio.ts';
import {
	FLAV,
	FOV,
	LQ,
	TOP,
	createBaseMaterials,
	createDummyTex,
	createPulpNoiseTex
} from './cup3d/materials.ts';
import { createJuiceUniforms, patchJuiceMaterial } from './cup3d/juice-shader-core.ts';
import { TOP_UNIFORMS, createFlavorAssets } from './cup3d/flavors.ts';
import { loadCupModel } from './cup3d/model.ts';
import { createCupAnimator } from './cup3d/animator.ts';
import type { HomeAssets, Shim, TopWant } from './types.ts';

export default async function startCup3d(shim: Shim, assets: HomeAssets): Promise<void> {
	if (!shim.state && document.readyState !== 'complete') {
		await new Promise<void>((r) => shim.addEventListener('load', () => r(), { once: true }));
	}
	if (shim.dead) return;
	const [studioPixels, MODEL_BUF] = await Promise.all([assets.loadStudio(), assets.loadCup()]);
	if (shim.dead) return;

	const ZJ = shim.state ?? window.ZJ;
	const canvas = ZJ.canvas ?? (document.getElementById('cup3d') as HTMLCanvasElement | null);
	if (!canvas) return;
	const hidden = () => (shim.state ? !!ZJ.hidden : document.hidden);
	const reduce = !!ZJ.reduce;

	let renderer: THREE.WebGLRenderer;
	try {
		renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: true,
			alpha: true,
			powerPreference: 'high-performance'
		});
	} catch (e) {
		if ('remove' in canvas) canvas.remove();
		throw e;
	}
	const showPhoto = () => {
		ready = false;
		animator.cancel();
		delete ZJ.cup3d;
		shim.root?.classList.remove('gl3d');
		if ('style' in canvas) canvas.style.visibility = 'hidden';
		ZJ.syncHeroCup?.(true);
		ZJ.wakeCup?.();
	};
	// iOS bisa mencabut context WebGL saat memori sempit. Tanpa ini cup hilang karena fotonya tetap tersembunyi.
	const onContextLost = () => {
		if (shim.dead) return;
		if (shim.state) shim.onContextLost?.();
		else showPhoto();
	};
	canvas.addEventListener('webglcontextlost', onContextLost);
	const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
	renderer.setPixelRatio(Math.min(1.5, ZJ.pixelRatio ?? window.devicePixelRatio));
	renderer.setClearColor(0x000000, 0);
	// Membaca log shader menunggu GPU dan membuat halaman macet pada frame pertama.
	renderer.debug.checkShaderErrors = import.meta.env.DEV;
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.18;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	const scene = new THREE.Scene();
	const darkStudio = buildDarkStudio(renderer, !!shim.state);
	scene.environment = darkStudio.texture;
	scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b0b0, 0.6));
	const key = new THREE.DirectionalLight(0xffffff, 1.0);
	key.position.set(-3, 3, 5);
	const fill = new THREE.DirectionalLight(0xffffff, 0.3);
	fill.position.set(4, 0.5, 4);
	scene.add(key, fill);

	const cam = new THREE.PerspectiveCamera(FOV, 1, 10, 100000);
	const { texture: logoTex, loaded: logoLoaded } = loadLogoTexture(shim, maxAniso);
	const { juiceMat, redMat, logoMat } = createBaseMaterials(logoTex);
	const dummyTex = createDummyTex();
	const pulpNoiseTex = createPulpNoiseTex();
	const juiceU = createJuiceUniforms(pulpNoiseTex, dummyTex);
	patchJuiceMaterial(juiceMat, juiceU, !!ZJ.still);

	const toppings = new THREE.Group();
	const babyTop = new THREE.Group();
	const kocokTop = new THREE.Group();
	babyTop.visible = false;
	kocokTop.visible = false;
	toppings.add(babyTop, kocokTop);

	let ready = false;
	let topWant: TopWant = {
		milo: 0,
		whip: 0,
		jeruk: 0,
		semangka: 0,
		stroberi: 0,
		alpukat: 0,
		mangga: 0,
		naga: 0
	};
	const photoStudio = assets.makeEnvironment(renderer, studioPixels);
	const flavorAssets = createFlavorAssets({
		shim,
		renderer,
		scene,
		cam,
		photoStudio,
		juiceU,
		kocokTop,
		babyTop,
		getTopWant: () => topWant,
		isReady: () => ready
	});
	flavorAssets.ensureFlavorAssets(ZJ.flavor || 'alpukat');
	flavorAssets.applyEnv([
		[juiceMat, 0.55],
		[redMat, 0.9],
		[logoMat, 0.5],
		...flavorAssets.getBabyMats()
	]);

	const pivot = new THREE.Group();
	const tilt = new THREE.Group();
	const spin = new THREE.Group();
	const model = new THREE.Group();
	pivot.add(tilt);
	tilt.add(spin);
	spin.add(model);
	scene.add(pivot);
	tilt.rotation.x = THREE.MathUtils.degToRad(15);

	const sun = new THREE.DirectionalLight(0xfffaf2, 1.0);
	sun.position.set(-0.7, 3.2, 1.1);
	sun.target.position.set(0, 0.7, 0);
	sun.castShadow = true;
	sun.shadow.mapSize.set(256, 256);
	sun.shadow.radius = 3;
	sun.shadow.bias = -0.0005;
	tilt.add(sun, sun.target);

	const floor = new THREE.Mesh(
		new THREE.PlaneGeometry(3, 3),
		new THREE.ShadowMaterial({ opacity: 0.14, color: 0x241a20 })
	);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	floor.renderOrder = -2;
	const shadow = createContactShadow(!!shim.state);
	const fit = { h: 1, cy: 0 };
	const target = new THREE.Color(FLAV.alpukat);

	const animator = createCupAnimator({
		shim,
		ZJ,
		canvas,
		renderer,
		scene,
		cam,
		pivot,
		tilt,
		spin,
		sun,
		juiceMat,
		juiceU,
		kocokTop,
		babyTop,
		target,
		getTopWant: () => topWant,
		getFit: () => fit,
		isReady: () => ready,
		ensureFlavorAssets: flavorAssets.ensureFlavorAssets,
		hidden,
		reduce,
		showPhoto
	});

	let currentFlavor: string | null = null;
	const handle = {
		ready: false,
		place: animator.place,
		sync: animator.sync,
		flavor(k: string, now?: boolean, soft?: boolean) {
			if (!FLAV[k] || (k === currentFlavor && !now)) return;
			currentFlavor = k;
			flavorAssets.ensureFlavorAssets(k, false);
			target.set(FLAV[k]);
			topWant = {
				milo: TOP[k] === 'milo' ? 1 : 0,
				whip: TOP[k] === 'whip' ? 1 : 0,
				jeruk: k === 'jeruk' ? 1 : 0,
				semangka: k === 'semangka' ? 1 : 0,
				stroberi: k === 'stroberi' ? 1 : 0,
				alpukat: k === 'alpukat' ? 1 : 0,
				mangga: k === 'mangga' ? 1 : 0,
				naga: k === 'naga' ? 1 : 0
			};
			if (now) {
				juiceMat.color.copy(target);
				for (const [tk, uk] of TOP_UNIFORMS) juiceU[uk].value = topWant[tk];
				kocokTop.visible = topWant.milo > 0.01;
				kocokTop.scale.y = Math.max(0.001, topWant.milo);
				kocokTop.position.y = LQ.YT * (1 - kocokTop.scale.y);
				babyTop.visible = topWant.whip > 0.01;
				babyTop.scale.y = Math.max(0.001, topWant.whip);
				babyTop.position.y = LQ.YT * (1 - babyTop.scale.y);
			} else if (!reduce && !soft) animator.spinTurn();
			animator.wake();
		}
	};
	ZJ.cup3d = handle;

	loadCupModel({
		MODEL_BUF,
		shim,
		ZJ,
		renderer,
		scene,
		cam,
		tilt,
		model,
		floor,
		shadow,
		toppings,
		juiceMat,
		redMat,
		logoMat,
		logoLoaded,
		fit,
		canvas,
		onReady() {
			ready = true;
			handle.ready = true;
			ZJ.wakeCup?.();
			if (ZJ.syncHeroCup) ZJ.syncHeroCup(true);
			else if (!shim.state) handle.flavor(ZJ.flavor || 'alpukat', true);
			ZJ.onCupReady?.();
			animator.schedulePrewarm();
		}
	});

	shim.onDestroy(() => {
		try {
			animator.cancel();
			canvas.removeEventListener('webglcontextlost', onContextLost);
			if ('style' in canvas) canvas.style.visibility = 'hidden';
			delete ZJ.cup3d;
			shim.root?.classList.remove('gl3d');
			globalThis.setTimeout(() => {
				try {
					const geometries = new Set<THREE.BufferGeometry>();
					const materials = new Set<THREE.Material>();
					const collect = (root: THREE.Object3D) => {
						root.traverse((obj) => {
							if (!obj.isMesh) return;
							const mesh = obj as THREE.Mesh;
							if (mesh.geometry) geometries.add(mesh.geometry);
							if (mesh.material) materials.add(mesh.material);
						});
					};
					collect(scene);
					collect(floor);
					collect(shadow);
					collect(toppings);
					materials.add(juiceMat);
					materials.add(redMat);
					materials.add(logoMat);
					for (const geo of geometries) geo.dispose();
					for (const mat of materials) {
						const map = (mat as { map?: THREE.Texture | null }).map;
						if (map && map !== logoTex) map.dispose();
						mat.dispose();
					}
					pulpNoiseTex.dispose();
					dummyTex.dispose();
					flavorAssets.dispose();
					logoTex?.dispose();
					darkStudio.dispose();
					photoStudio.dispose();
					renderer.dispose();
					renderer.forceContextLoss();
				} catch {
					/* abaikan error teardown WebGL yang terlambat */
				}
			}, 60);
		} catch {
			/* abaikan error teardown */
		}
	});
}
