import * as THREE from 'three';
import { createSheetMaterial, type SheetUniforms } from './splash-shader.ts';
import type { HomeAssets, Shim, SplashPalette } from './types.ts';

export default async function startSplash(sh: Shim, assets: HomeAssets): Promise<void> {
	const { addEventListener, requestAnimationFrame } = sh;
	/* Pergantian slide hero: lembaran cairan 3D menyapu hero; tepi depannya menggulung jadi bibir mengilap,
	   halaman berganti di belakangnya, lalu lembaran menghilang. Biaya saat idle nol. */
	const studioPixels = await assets.loadStudio();
	if (sh.dead) return;
	const ZJ = sh.state ?? window.ZJ;
	const hero = sh.root?.querySelector<HTMLElement>('#atas') ?? null;
	const canvas = ZJ.splashCanvas ?? document.createElement('canvas');
	if (!sh.state && canvas instanceof HTMLCanvasElement) {
		canvas.id = 'splash3d';
		canvas.setAttribute('aria-hidden', 'true');
		// Level root: hero itu sticky (stacking context sendiri), jadi sapuan harus berada di luarnya agar cup ikut tertutup.
		document.body.appendChild(canvas);
	}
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
	renderer.setPixelRatio(Math.min(1.5, ZJ.pixelRatio ?? window.devicePixelRatio));
	renderer.setClearColor(0x000000, 0);
	// Membaca log shader menunggu GPU dan membuat halaman macet pada frame pertama.
	renderer.debug.checkShaderErrors = import.meta.env.DEV;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
	camera.position.set(0, 0, 1 / Math.tan(THREE.MathUtils.degToRad(15))); // tinggi view = 2 unit world pada z=0
	camera.lookAt(0, 0, 0);

	const DIR = new THREE.Vector2(1, 0.3).normalize();
	// Pantulkan studio foto yang sama dengan cup (Poly Haven "studio_small_09", CC0).
	const environment = assets.makeEnvironment(renderer, studioPixels);
	scene.environment = environment.texture;
	scene.environmentIntensity = 0.8;
	const key = new THREE.DirectionalLight(0xffffff, 1.4);
	key.position.set(-2, 3, 4);
	scene.add(key);
	const rim = new THREE.DirectionalLight(0xffffff, 0.6);
	rim.position.set(3, -1, 2);
	scene.add(rim);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.0;

	const sheetU: SheetUniforms = {
		uFront: { value: -9 },
		uBack: { value: -99 },
		uTime: { value: 0 },
		uDir: { value: DIR },
		uDeep: { value: new THREE.Color() },
		uFlow: {
			value: [
				0.124, 0.347, 0.479, 0.535, 0.532, 0.486, 0.411, 0.32, 0.226, 0.138, 0.066, 0.018, 0.0,
				0.018, 0.076, 0.178, 0.326, 0.477, 0.585, 0.653, 0.684, 0.684, 0.658, 0.614, 0.56, 0.506,
				0.46, 0.436, 0.443, 0.492, 0.595, 0.762, 1.0
			]
		},
		uSpan: { value: 2 }
	};
	const sheetMat = createSheetMaterial(sheetU);

	let sheet: THREE.Mesh | undefined;
	function buildSheet(aspectRatio: number) {
		if (sheet) {
			sheet.geometry.dispose();
			scene.remove(sheet);
		}
		const w = 2 * aspectRatio * 1.25;
		const g = new THREE.PlaneGeometry(w, 2.5, Math.round(160 * Math.min(aspectRatio, 2.2)), 96);
		sheet = new THREE.Mesh(g, sheetMat);
		sheet.frustumCulled = false;
		scene.add(sheet);
	}

	let W = 0;
	let H = 0;
	let sMin = 0;
	let sMax = 0;
	function size() {
		const w = ZJ.heroWidth ?? hero?.clientWidth ?? 0;
		const h = ZJ.heroHeight ?? hero?.clientHeight ?? 0;
		if (!w || !h || (w === W && h === H)) return;
		W = w;
		H = h;
		const aspect = w / h;
		renderer.setSize(w, h, false);
		camera.aspect = aspect;
		camera.updateProjectionMatrix();
		buildSheet(aspect);
		const corners = [
			[-aspect, -1],
			[aspect, -1],
			[-aspect, 1],
			[aspect, 1]
		].map(([x, y]) => x * DIR.x + y * DIR.y);
		sMin = Math.min(...corners);
		sMax = Math.max(...corners);
		sheetU.uSpan.value = Math.hypot(aspect, 1);
	}

	const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
	let busy = false;
	let cancelled = false;

	function run(pal: SplashPalette, onCovered?: () => void): boolean {
		if (busy) return false;
		busy = true;
		cancelled = false;
		size();
		sheetMat.color.set(pal.base);
		sheetMat.emissive.set(pal.base);
		sheetMat.emissiveIntensity = 0.38;
		sheetU.uDeep.value.set(pal.deep);
		const TC = 0.85;
		const GAP = 0.05;
		const TU = 0.95;
		const f0 = sMin - 0.45;
		const f1 = sMax + 0.5;
		const b0 = sMin - 0.55;
		const b1 = sMax + 0.6;
		if (!sh.state && 'style' in canvas) canvas.style.visibility = 'visible';
		const t0 = performance.now();
		let covered = false;
		const notifyCovered = () => {
			if (covered) return;
			covered = true;
			try {
				onCovered?.();
			} catch (e) {
				console.error(e);
			}
		};
		const finish = () => {
			busy = false;
			renderer.clear();
			if (sh.state) sh.onSplashEnd?.();
			else if ('style' in canvas) canvas.style.visibility = 'hidden';
		};
		function frame(now: number) {
			if (cancelled) {
				notifyCovered();
				finish();
				return;
			}
			const t = (now - t0) / 1000;
			sheetU.uTime.value = t;
			const fp = Math.min(1, t / TC);
			const bp = Math.max(0, Math.min(1, (t - TC - GAP) / TU));
			sheetU.uFront.value = f0 + (f1 - f0) * ease(fp);
			sheetU.uBack.value = bp <= 0 ? b0 : b0 + (b1 - b0) * ease(bp);
			renderer.render(scene, camera);
			if (fp >= 1) notifyCovered();
			if (bp < 1) requestAnimationFrame(frame);
			else finish();
		}
		requestAnimationFrame(frame);
		return true;
	}

	size();
	void renderer.compileAsync(scene, camera).catch(() => {});
	if (!sh.state && 'style' in canvas) canvas.style.visibility = 'hidden';
	addEventListener(
		'resize',
		() => {
			if (!busy) size();
		},
		{ passive: true }
	);
	ZJ.splash = {
		run,
		cancel() {
			if (busy) cancelled = true;
		},
		get busy() {
			return busy;
		}
	};

	sh.onDestroy(() => {
		try {
			delete ZJ.splash;
			environment.dispose();
			sheet?.geometry.dispose();
			sheetMat.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			if ('remove' in canvas) canvas.remove();
		} catch {
			/* abaikan error teardown */
		}
	});
}
