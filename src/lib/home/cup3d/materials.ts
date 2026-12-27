import * as THREE from 'three';

export const FOV = 16;
export const ENV_YAW = 0;

export const FLAV: Record<string, string> = {
	mangga: '#F69804',
	alpukat: '#BCCD5C',
	naga: '#E00A68',
	stroberi: '#E68F96',
	jeruk: '#F8BC22',
	kocok: '#EFE8DC',
	semangka: '#EC3D4C',
	babymango: '#FCC94E'
};

export const TOP: Record<string, 'milo' | 'whip'> = { kocok: 'milo', babymango: 'whip' };

export const LQ = { RB: 0.275, RT: 0.45, H: 1.33, WALL: 0.007, Y0: 0.028, YT: 1.305 };
export const rIn = (y: number): number => LQ.RB + (LQ.RT - LQ.RB) * (y / LQ.H) - LQ.WALL - 0.0008;

/* PP bening: kecerahan cahaya pantulan menentukan alpha terhadap halaman di belakangnya. */
export function plasticGloss(r: number, cover: number): THREE.MeshStandardMaterial {
	const m = new THREE.MeshStandardMaterial({
		color: 0x000000,
		metalness: 0.04,
		roughness: r,
		envMapIntensity: 1.05,
		transparent: true,
		depthWrite: false,
		side: THREE.FrontSide,
		premultipliedAlpha: false,
		blending: THREE.CustomBlending,
		blendEquation: THREE.AddEquation,
		blendSrc: THREE.OneFactor,
		blendDst: THREE.OneMinusSrcAlphaFactor,
		blendSrcAlpha: THREE.OneFactor,
		blendDstAlpha: THREE.OneMinusSrcAlphaFactor
	});
	const uCover = { value: cover };
	m.customProgramCacheKey = () => 'zj-pgloss';
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uCover = uCover;
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform float uCover;')
			.replace(
				'#include <opaque_fragment>',
				'float zjL = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);\n' +
					'gl_FragColor = vec4(outgoingLight, clamp(zjL * uCover, 0.0, 1.0));'
			);
	};
	return m;
}

/* Lapisan susu pada plastik: lebih buram pada sudut grazing, tekukan, dan flange rim yang bertumpuk. */
export function plasticFilm(
	o: number,
	isLid: boolean,
	ys: number,
	yt: number
): THREE.MeshStandardMaterial {
	const m = new THREE.MeshStandardMaterial({
		vertexColors: true,
		color: 0xfbfbfb,
		roughness: 0.7,
		metalness: 0,
		transparent: true,
		opacity: o,
		depthWrite: false,
		side: THREE.FrontSide,
		envMapIntensity: 0.2
	});
	const uYs = { value: ys };
	const uYt = { value: yt };
	const uIsLid = { value: isLid ? 1.0 : 0.0 };
	m.customProgramCacheKey = () => 'zj-pfilm';
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uYs = uYs;
		sh.uniforms.uYt = uYt;
		sh.uniforms.uIsLid = uIsLid;
		sh.vertexShader = sh.vertexShader
			.replace(
				'#include <common>',
				'#include <common>\nuniform float uYs, uYt;\nvarying float zfY;'
			)
			.replace(
				'#include <begin_vertex>',
				'#include <begin_vertex>\n zfY = position.y * uYs + uYt;'
			);
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform float uIsLid;\nvarying float zfY;')
			.replace(
				'#include <opaque_fragment>',
				`#include <opaque_fragment>
        vec3 zfN = normalize(normal);
        float zfF = 1.0 - clamp(abs(dot(zfN, geometryViewDir)), 0.0, 1.0);
        float zfBend = clamp(length(fwidth(zfN)) * mix(4.0, 9.0, uIsLid), 0.0, 1.0);
        float zfBandLid = smoothstep(1.282, 1.292, zfY) * (1.0 - smoothstep(1.372, 1.386, zfY));
        float zfBandCup = smoothstep(1.286, 1.296, zfY);
        float zfBand = mix(zfBandCup, zfBandLid, uIsLid);
        float zfA = gl_FragColor.a + mix(0.16, 0.30, uIsLid) * zfF * zfF + mix(0.12, 0.26, uIsLid) * zfBend + mix(0.14, 0.16, uIsLid) * zfBand;
        gl_FragColor.a = clamp(zfA, 0.0, 0.85);`
			);
	};
	return m;
}

export function createLiquidGeometry(): THREE.BufferGeometry {
	const RS = 64;
	const HS = 16;
	const RR = 16;
	const pos: number[] = [];
	const uv: number[] = [];
	const idx: number[] = [];
	const ring = (y: number, r: number, v: number) => {
		const s0 = pos.length / 3;
		for (let j = 0; j <= RS; j++) {
			const a = (j / RS) * Math.PI * 2;
			pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
			uv.push(j / RS, v);
		}
		return s0;
	};
	const strip = (a: number, b: number) => {
		for (let j = 0; j < RS; j++) {
			idx.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j);
		}
	};
	let prev: number | null = null;
	for (let i = 0; i <= HS; i++) {
		const y = LQ.Y0 + ((LQ.YT - LQ.Y0) * i) / HS;
		const s0 = ring(y, rIn(y), y / 1.6);
		if (prev !== null) strip(s0, prev);
		prev = s0;
	}
	let pr = prev ?? 0;
	for (let k = 1; k <= RR; k++) {
		const t = 1 - k / RR;
		const s0 = ring(LQ.YT, rIn(LQ.YT) * Math.max(t, 0.0001), 0.85 + 0.15 * t);
		strip(s0, pr);
		pr = s0;
	}
	const b0 = ring(LQ.Y0, rIn(LQ.Y0), 0);
	const c0 = pos.length / 3;
	pos.push(0, LQ.Y0, 0);
	uv.push(0.5, 0);
	for (let j = 0; j < RS; j++) idx.push(b0 + j, c0, b0 + j + 1);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(idx);
	g.computeVertexNormals();
	g.setAttribute(
		'color',
		new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)
	);
	const n = g.attributes.normal;
	for (let i = 0; i < n.count; i++) {
		if (
			Math.abs(pos[i * 3 + 1] - LQ.YT) < 1e-6 &&
			Math.hypot(pos[i * 3], pos[i * 3 + 2]) < rIn(LQ.YT) - 1e-4
		) {
			n.setXYZ(i, 0, 1, 0);
		}
	}
	return g;
}

export function createDummyTex(): THREE.DataTexture {
	const tex = new THREE.DataTexture(new Uint8Array([128, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.needsUpdate = true;
	return tex;
}

export function createPulpNoiseTex(): THREE.DataTexture {
	const N = 64;
	const data = new Uint8Array(N * N * 4);
	let seed = 1337;
	for (let i = 0; i < N * N; i++) {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		const v = seed >>> 24;
		data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
		data[i * 4 + 3] = 255;
	}
	const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.needsUpdate = true;
	return tex;
}

export function createBaseMaterials(logoTex: THREE.Texture) {
	const juiceMat = new THREE.MeshPhysicalMaterial({
		color: new THREE.Color(FLAV.alpukat),
		roughness: 0.32,
		metalness: 0,
		vertexColors: true,
		clearcoat: 1.0,
		clearcoatRoughness: 0.06,
		envMapIntensity: 0.9,
		emissive: new THREE.Color(FLAV.alpukat),
		emissiveIntensity: 0.14
	});
	const redMat = new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		color: 0xd8141e,
		roughness: 0.3,
		clearcoat: 0.6,
		clearcoatRoughness: 0.12,
		envMapIntensity: 1.2
	});
	const logoMat = new THREE.MeshStandardMaterial({
		map: logoTex,
		transparent: true,
		alphaTest: 0.35,
		roughness: 0.45,
		metalness: 0,
		polygonOffset: true,
		polygonOffsetFactor: -2,
		polygonOffsetUnits: -2,
		envMapIntensity: 0.4
	});
	return { juiceMat, redMat, logoMat };
}
