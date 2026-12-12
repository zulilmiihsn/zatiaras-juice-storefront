/* eslint-disable */
import * as THREE from 'three';

export default async function startSplash(sh, assets) {
	const { addEventListener, requestAnimationFrame } = sh;
	/* Hero slide change: a sheet of juice sweeps the hero in real 3D.
   The leading edge rolls up into a thick glossy lip; behind it the
   page changes, then the sheet runs on and uncovers the new slide.
   Drawn only while a sweep is running; idle it costs nothing. */
	const studioPixels = await assets.loadStudio();
	if (sh.dead) return;
	const ZJ = window.ZJ;
	const hero = sh.root.querySelector('#atas');
	const canvas = document.createElement('canvas');
	canvas.id = 'splash3d';
	canvas.setAttribute('aria-hidden', 'true');
	document.body.appendChild(
		canvas
	); /* root level: the hero is pinned (sticky = its own stacking context), so the sweep must live outside it to cover the cup too */

	let renderer;
	try {
		renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: true,
			alpha: true,
			powerPreference: 'high-performance'
		});
	} catch (e) {
		canvas.remove();
		throw e;
	}
	renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
	renderer.setClearColor(0x000000, 0);

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
	const DIST = 1 / Math.tan(THREE.MathUtils.degToRad(15)); // view height = 2 world units at z=0
	camera.position.set(0, 0, DIST);
	camera.lookAt(0, 0, 0);

	const DIR = new THREE.Vector2(1, 0.3).normalize(); // sweep runs left to right, a little upward

	// Reflect the same photo studio as the cup (Poly Haven "studio_small_09", CC0).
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

	/* the sheet: a real PBR liquid (wet clearcoat, studio reflections), bent by the sweep in the vertex shader */
	const sheetU = {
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
	const SHAPE = /* glsl */ `
  uniform float uFront, uBack, uTime; uniform vec2 uDir;
  // the front follows the Z-Flow curve (the same flow that closes the hero), not a free splash
  uniform float uFlow[33]; uniform float uSpan;
  float zsFlow(float x){ x = clamp(x, 0.0, 1.0) * 32.0; int i = int(floor(x)); return mix(uFlow[i], uFlow[min(i + 1, 32)], fract(x)); }
  float zsEdge(float u, float t, float k){
    float x = u / (2.0 * uSpan) + 0.5; if (k > 1.0) x = 1.0 - x;
    return 0.34 * (zsFlow(x) - 0.5) + 0.02 * sin(u * 4.1 - t * 3.2 + k * 2.0) + 0.012 * sin(u * 7.3 + t * 2.1 + k);
  }
  vec3 zsShape(vec2 xy, out float f, out float b){
    vec2 perp = vec2(-uDir.y, uDir.x);
    float s = dot(xy, uDir), u = dot(xy, perp);
    f = uFront + zsEdge(u, uTime, 0.0) - s;
    b = s - (uBack - zsEdge(u, uTime * 0.8, 2.1) * 0.8);
    float inside = smoothstep(0.0, 0.25, min(f, b));
    float lip = 0.20 * exp(-pow((f - 0.075) / 0.075, 2.0)) * smoothstep(-0.01, 0.035, f);
    float tail = 0.12 * exp(-pow((b - 0.06) / 0.07, 2.0)) * smoothstep(-0.01, 0.03, b);
    // the body is never still: slow swells, and fine flow lines dragged along by the sweep
    float swell = 0.022 * sin(s * 3.1 - uTime * 3.0 + sin(u * 1.7)) + 0.014 * sin(u * 2.9 + s * 1.3 + uTime * 1.6);
    float lines = 0.0006 * sin(u * 23.0 + sin(s * 2.0 + u * 3.0) * 2.2 - uTime * 0.6) + 0.0003 * sin(u * 47.0 + s * 4.0);
    vec3 p = vec3(xy, lip + tail + (swell + lines) * inside);
    p.xy += uDir * (0.035 * exp(-pow((f - 0.03) / 0.05, 2.0)));
    return p;
  }`;
	const sheetMat = new THREE.MeshPhysicalMaterial({
		color: 0xffffff,
		roughness: 0.16,
		metalness: 0,
		clearcoat: 1,
		clearcoatRoughness: 0.03,
		specularIntensity: 0.8,
		sheen: 0.25,
		sheenRoughness: 0.5,
		sheenColor: new THREE.Color(0xffffff),
		envMapIntensity: 1.0,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	sheetMat.onBeforeCompile = (sh) => {
		Object.assign(sh.uniforms, sheetU);
		sh.vertexShader = sh.vertexShader
			.replace(
				'#include <common>',
				'#include <common>\nvarying float vF, vB;\n' + SHAPE + '\nvec3 zsP;'
			)
			.replace(
				'#include <beginnormal_vertex>',
				`
      float zf, zb, zf1, zb1;
      zsP = zsShape(position.xy, zf, zb);
      const float ze = 0.003;
      vec3 zx = zsShape(position.xy + vec2(ze, 0.0), zf1, zb1), zy = zsShape(position.xy + vec2(0.0, ze), zf1, zb1);
      vec3 objectNormal = normalize(cross(zx - zsP, zy - zsP));
      vF = zf; vB = zb;`
			)
			.replace('#include <begin_vertex>', 'vec3 transformed = zsP;');
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying float vF, vB;\nuniform vec3 uDeep;')
			.replace(
				'#include <color_fragment>',
				`#include <color_fragment>
      // thick at the rolled lip: more juice to look through, a deeper colour
      float zsThick = exp(-pow((vF - 0.07) / 0.09, 2.0)) * 0.55 + exp(-pow((vB - 0.06) / 0.08, 2.0)) * 0.35;
      diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, zsThick);`
			)
			.replace(
				'#include <opaque_fragment>',
				`
      float zaa = fwidth(vF) * 1.2 + 0.001, zab = fwidth(vB) * 1.2 + 0.001;
      float za = smoothstep(0.0, zaa, vF) * smoothstep(0.0, zab, vB);
      float zsh = 0.0;   // soft contact shadow cast on the page ahead of the lip and behind the tail
      if (vF < 0.0) zsh = 0.28 * exp(vF / 0.05) * step(0.0, vB);
      if (vB < 0.0) zsh = max(zsh, 0.18 * exp(vB / 0.05) * step(0.0, vF));
      if (za < 0.001 && zsh < 0.003) discard;
      float zal = max(za, zsh);
      outgoingLight = mix(uDeep * 0.12, outgoingLight, za / max(zal, 1e-4));
      diffuseColor.a = zal;
      #include <opaque_fragment>`
			);
	};
	let sheet;
	function buildSheet(aspect) {
		if (sheet) {
			sheet.geometry.dispose();
			scene.remove(sheet);
		}
		const w = 2 * aspect * 1.25,
			h = 2 * 1.25;
		const g = new THREE.PlaneGeometry(w, h, Math.round(160 * Math.min(aspect, 2.2)), 96);
		sheet = new THREE.Mesh(g, sheetMat);
		sheet.frustumCulled = false;
		scene.add(sheet);
	}

	/* sizing */
	let W = 0,
		H = 0,
		aspect = 1,
		sMin = 0,
		sMax = 0;
	function size() {
		const w = hero.clientWidth,
			h = hero.clientHeight;
		if (w === W && h === H) return;
		W = w;
		H = h;
		aspect = w / h;
		renderer.setSize(w, h, false);
		camera.aspect = aspect;
		camera.updateProjectionMatrix();
		buildSheet(aspect);
		const c = [
			[-aspect, -1],
			[aspect, -1],
			[-aspect, 1],
			[aspect, 1]
		].map(([x, y]) => x * DIR.x + y * DIR.y);
		sMin = Math.min(...c);
		sMax = Math.max(...c);
		sheetU.uSpan.value = Math.hypot(aspect, 1);
	}

	const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
	let busy = false,
		cancelled = false;

	/* run(palette, onCovered): sweep in, call onCovered while the hero is hidden, sweep out */
	function run(pal, onCovered) {
		if (busy) return false;
		busy = true;
		cancelled = false;
		size();
		sheetMat.color.set(pal.base);
		sheetMat.emissive.set(pal.base);
		sheetMat.emissiveIntensity = 0.38;
		sheetU.uDeep.value.set(pal.deep);
		const TC = 0.85,
			GAP = 0.05,
			TU = 0.95;
		const f0 = sMin - 0.45,
			f1 = sMax + 0.5,
			b0 = sMin - 0.55,
			b1 = sMax + 0.6;
		canvas.style.visibility = 'visible';
		let t0 = performance.now(),
			covered = false;
		function frame(now) {
			if (cancelled) {
				// the visitor scrolled away mid-sweep: finish the swap, drop the sheet
				if (!covered) {
					covered = true;
					try {
						onCovered && onCovered();
					} catch (e) {
						console.error(e);
					}
				}
				busy = false;
				renderer.clear();
				canvas.style.visibility = 'hidden';
				return;
			}
			const t = (now - t0) / 1000;
			sheetU.uTime.value = t;
			const fp = Math.min(1, t / TC),
				bp = Math.max(0, Math.min(1, (t - TC - GAP) / TU));
			const F = f0 + (f1 - f0) * ease(fp),
				B = bp <= 0 ? b0 : b0 + (b1 - b0) * ease(bp);
			sheetU.uFront.value = F;
			sheetU.uBack.value = B;
			renderer.render(scene, camera);
			if (!covered && fp >= 1) {
				covered = true;
				try {
					onCovered && onCovered();
				} catch (e) {
					console.error(e);
				}
			}
			if (bp < 1) requestAnimationFrame(frame);
			else {
				busy = false;
				renderer.clear();
				canvas.style.visibility = 'hidden';
			}
		}
		requestAnimationFrame(frame);
		return true;
	}

	size();

	void renderer.compileAsync(scene, camera).catch(() => {});
	canvas.style.visibility = 'hidden';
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
			sheet.geometry.dispose();
			sheetMat.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			canvas.remove();
		} catch (e) {}
	});
}
