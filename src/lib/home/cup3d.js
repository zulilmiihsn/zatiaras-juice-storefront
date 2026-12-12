/* eslint-disable */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export default async function startCup3d(shim, assets) {
	const { addEventListener, requestAnimationFrame, docAdd } = shim;
	/* Zatiaras cup, real-time 3D.
   Geometry: the Blender model built from the supplier spec (top 90 mm, bottom 55 mm, height 133 mm, lid 23 mm).
   The page's mover decides where the cup sits (place); this file draws it and turns it. */
	/* Paint the page first, then load the 3D assets. */
	if (document.readyState !== 'complete')
		await new Promise((r) => addEventListener('load', r, { once: true }));
	if (shim.dead) return;
	const [studioPixels, MODEL_BUF] = await Promise.all([assets.loadStudio(), assets.loadCup()]);
	if (shim.dead) return;

	const ZJ = window.ZJ || (window.ZJ = { listeners: [] });
	const canvas = document.getElementById('cup3d');
	const reduce = !!ZJ.reduce;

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
	const PHONE = innerWidth <= 820;
	renderer.setPixelRatio(
		PHONE ? Math.min(1.5, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1)
	);
	renderer.setClearColor(0x000000, 0);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.18;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;

	const scene = new THREE.Scene();

	/* studio for reflections: a dark room lit only by a few softboxes.
   Clear plastic then shows what it shows in a product photo: crisp highlight strips, dark elsewhere,
   so it looks the same over magenta and over cream. */
	function studio() {
		const env = new THREE.Scene();
		env.add(
			new THREE.Mesh(
				new THREE.BoxGeometry(20, 20, 20),
				new THREE.MeshBasicMaterial({ color: 0x060606, side: THREE.BackSide })
			)
		);
		// a softbox: bright core, edges falling off, like a diffuser panel
		const g = document.createElement('canvas');
		g.width = 64;
		g.height = 256;
		const c = g.getContext('2d');
		const gx = c.createLinearGradient(0, 0, 64, 0);
		gx.addColorStop(0, '#000');
		gx.addColorStop(0.3, '#fff');
		gx.addColorStop(0.7, '#fff');
		gx.addColorStop(1, '#000');
		c.fillStyle = gx;
		c.fillRect(0, 0, 64, 256);
		c.globalCompositeOperation = 'multiply';
		const gy = c.createLinearGradient(0, 0, 0, 256);
		gy.addColorStop(0, '#000');
		gy.addColorStop(0.15, '#fff');
		gy.addColorStop(0.85, '#fff');
		gy.addColorStop(1, '#000');
		c.fillStyle = gy;
		c.fillRect(0, 0, 64, 256);
		const soft = new THREE.CanvasTexture(g);
		soft.colorSpace = THREE.SRGBColorSpace;
		const panel = (w, h, x, y, z, k) => {
			const m = new THREE.Mesh(
				new THREE.PlaneGeometry(w, h),
				new THREE.MeshBasicMaterial({
					color: new THREE.Color(k, k, k),
					map: soft,
					side: THREE.DoubleSide
				})
			);
			m.position.set(x, y, z);
			m.lookAt(0, 0.8, 0);
			env.add(m);
		};
		panel(1.8, 8, -2.2, 1, 4.4, 2.6); // front-left strip: the long line on the left of the cup
		panel(1.2, 8, 2.6, 1, 4.0, 1.8); // front-right strip
		panel(4, 3, 0, 7, 0.5, 3); // top softbox: the sheen on the lid
		panel(0.6, 7, -3.4, 1, -2.6, 2.5); // rims
		panel(0.6, 7, 3.4, 1, -2.6, 2.5);
		const pm = new THREE.PMREMGenerator(renderer);
		try {
			return pm.fromScene(env, 0.012);
		} finally {
			pm.dispose();
			env.traverse((obj) => {
				if (!obj.isMesh) return;
				obj.geometry.dispose();
				obj.material.dispose();
			});
			soft.dispose();
		}
	}
	const darkStudio = studio();
	scene.environment = darkStudio.texture;
	scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b0b0, 0.6));
	const key = new THREE.DirectionalLight(0xffffff, 1.0);
	key.position.set(-3, 3, 5);
	scene.add(key);
	const fill = new THREE.DirectionalLight(0xffffff, 0.3);
	fill.position.set(4, 0.5, 4);
	scene.add(fill);

	/* camera in CSS pixels: x right, y down (we flip y when placing) */
	/* a long lens, as in product photography: a little perspective, the near side of the cup reads nearer */
	const FOV = 16;
	const ENV_YAW = 0;
	const cam = new THREE.PerspectiveCamera(FOV, 1, 10, 100000);

	/* materials */
	const FLAV = {
		mangga: '#F69804',
		alpukat: '#BCCD5C',
		naga: '#E00A68',
		stroberi: '#E68F96',
		jeruk: '#F8BC22',
		kocok: '#EFE8DC',
		semangka: '#EC3D4C',
		babymango: '#FCC94E'
	};
	// what sits on top, per menu (SOP): Kocok gets layered avocado + milk/ice + wall chocolate drips + 3D Milo mound;
	// Baby Mango gets marbled golden-mango slush + piped whipped-cream collar + grated cheese + glossy diced mango cubes.
	const TOP = { kocok: 'milo', babymango: 'whip' };
	// clear PP: what it reflects is drawn as light; how bright that light is becomes how much it covers the page behind
	function plasticGloss(r, cover) {
		const m = new THREE.MeshPhysicalMaterial({
			color: 0x000000,
			metalness: 0,
			roughness: r,
			envMapIntensity: 1.0,
			// A single specular lobe carries the PP highlight. Its strength replaces the
			// former weak clearcoat lobe without evaluating two specular lobes per fragment.
			specularIntensity: 0.7,
			ior: 1.49,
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
		m.onBeforeCompile = (sh) => {
			sh.fragmentShader = sh.fragmentShader.replace(
				'#include <opaque_fragment>',
				'float zjL = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);\n' +
					'gl_FragColor = vec4(outgoingLight, clamp(zjL * ' +
					cover.toFixed(2) +
					', 0.0, 1.0));'
			);
		};
		return m;
	}
	/* the milky film of the plastic. It is not evenly clear:
   - where the surface turns away from you (and at every bend of the lid) you look through more material: hazier;
   - where the lid's flange wraps the cup's rim there are two layers pressed together: a thicker, whiter band. */
	function plasticFilm(o, isLid, ys, yt) {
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
		m.onBeforeCompile = (sh) => {
			sh.vertexShader = sh.vertexShader
				.replace('#include <common>', '#include <common>\nvarying float zfY;')
				.replace(
					'#include <begin_vertex>',
					'#include <begin_vertex>\n zfY = position.y * ' +
						ys.toFixed(5) +
						' + ' +
						yt.toFixed(5) +
						';'
				);
			sh.fragmentShader = sh.fragmentShader
				.replace('#include <common>', '#include <common>\nvarying float zfY;')
				.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
        vec3 zfN = normalize(normal);
        float zfF = 1.0 - clamp(abs(dot(zfN, geometryViewDir)), 0.0, 1.0);
        float zfBend = clamp(length(fwidth(zfN)) * ${isLid ? '9.0' : '4.0'}, 0.0, 1.0);          // creases and corners of the moulding
        float zfBand = ${
					isLid
						? 'smoothstep(1.282, 1.292, zfY) * (1.0 - smoothstep(1.372, 1.386, zfY))'
						: 'smoothstep(1.286, 1.296, zfY)'
				};                                // lid flange over the cup rim
        float zfA = gl_FragColor.a + ${isLid ? '0.30' : '0.16'} * zfF * zfF + ${isLid ? '0.26' : '0.12'} * zfBend + ${isLid ? '0.16' : '0.14'} * zfBand;
        gl_FragColor.a = clamp(zfA, 0.0, 0.85);`
				);
		};
		return m;
	}

	const juiceMat = new THREE.MeshPhysicalMaterial({
		color: new THREE.Color(FLAV.alpukat),
		roughness: 0.62,
		metalness: 0,
		vertexColors: true,
		sheen: 0.35,
		sheenRoughness: 0.8,
		sheenColor: new THREE.Color(0xffffff),
		envMapIntensity: 0.25,
		emissive: new THREE.Color(FLAV.alpukat),
		emissiveIntensity: 0.14
	}); // light that scatters inside a thick, creamy drink
	// juice colour stays even: streak textures read as stripes, not as cream
	juiceMat.clearcoat = 1.0;
	juiceMat.clearcoatRoughness = 0.06;
	juiceMat.roughness = 0.32;
	juiceMat.sheen = 0.15; // wet and glossy: it is a liquid
	juiceMat.envMapIntensity = 0.9;
	/* the drink as a real liquid: our own mesh (spec dimensions of the cup's inside), filled to just under the rim,
   with a free surface that ripples all the time, tips and sways when the cup turns, and climbs the wall a little */
	const LQ = { RB: 0.275, RT: 0.45, H: 1.33, WALL: 0.007, Y0: 0.028, YT: 1.305 };
	const rIn = (y) => LQ.RB + (LQ.RT - LQ.RB) * (y / LQ.H) - LQ.WALL - 0.0008;
	function liquidGeometry() {
		const RS = 64,
			HS = 16,
			RR = 16,
			pos = [],
			uv = [],
			idx = [];
		const ring = (y, r, v) => {
			const s0 = pos.length / 3;
			for (let j = 0; j <= RS; j++) {
				const a = (j / RS) * Math.PI * 2;
				pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
				uv.push(j / RS, v);
			}
			return s0;
		};
		const strip = (a, b) => {
			for (let j = 0; j < RS; j++) {
				idx.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j);
			}
		};
		// wall
		let prev = null;
		for (let i = 0; i <= HS; i++) {
			const y = LQ.Y0 + ((LQ.YT - LQ.Y0) * i) / HS,
				s0 = ring(y, rIn(y), y / 1.6);
			if (prev !== null) strip(s0, prev);
			prev = s0;
		}
		// free surface: rings from the wall to the centre
		let pr = prev;
		for (let k = 1; k <= RR; k++) {
			const t = 1 - k / RR,
				s0 = ring(LQ.YT, rIn(LQ.YT) * Math.max(t, 0.0001), 0.85 + 0.15 * t);
			strip(s0, pr);
			pr = s0;
		}
		// bottom
		const b0 = ring(LQ.Y0, rIn(LQ.Y0), 0),
			c0 = pos.length / 3;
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
		); // material reads vertex colours
		// surface normals straight up (the shader bends them with the waves)
		const n = g.attributes.normal;
		for (let i = 0; i < n.count; i++)
			if (
				Math.abs(pos[i * 3 + 1] - LQ.YT) < 1e-6 &&
				Math.hypot(pos[i * 3], pos[i * 3 + 2]) < rIn(LQ.YT) - 1e-4
			)
				n.setXYZ(i, 0, 1, 0);
		return g;
	}
	/* toppings */
	const toppings = new THREE.Group();

	/* Baby Mango 3D topping: low ruffled piped whipped-cream bed + shredded cheddar cheese nest + glossy diced mango cubes */
	const babyTop = new THREE.Group();
	babyTop.visible = false;
	const babyR = rIn(LQ.YT);
	const babyWhipMat = new THREE.MeshStandardMaterial({
		color: 0xf7f2e7,
		roughness: 0.62,
		metalness: 0,
		envMapIntensity: 0.35
	});
	const babyWhip = (() => {
		// Low, flat-topped 2-tier ruffled piped whipped-cream cushion fitting snugly inside the sip lid
		const RS = 72,
			RR = 20;
		const pos = [],
			idx = [];
		const pushV = (x, z, rn, a) => {
			const outerDrop = Math.pow(Math.max(0, 1 - Math.pow(rn, 7.5)), 0.72);
			// 2 soft concentric piped star-tip tiers + gentle radial flutes
			const tiers = 0.01 * Math.sin(rn * Math.PI * 3.2) * (1 - rn * 0.3);
			const flutes = 0.0045 * Math.sin(a * 14 + rn * 5.0) * Math.sin(rn * Math.PI);
			const y = LQ.YT - 0.004 + (0.042 + tiers + flutes) * outerDrop;
			pos.push(x, y, z);
		};
		pushV(0, 0, 0, 0);
		for (let k = 1; k <= RR; k++) {
			const rn = k / RR;
			const r = babyR * 0.97 * rn;
			for (let j = 0; j <= RS; j++) {
				const a = (j / RS) * Math.PI * 2;
				const edgeScallop = 1 + 0.018 * Math.sin(a * 14) * rn;
				pushV(Math.cos(a) * r * edgeScallop, Math.sin(a) * r * edgeScallop, rn, a);
			}
		}
		const stride = RS + 1;
		for (let j = 0; j < RS; j++) idx.push(0, 1 + j + 1, 1 + j);
		for (let k = 1; k < RR; k++) {
			const r0 = 1 + (k - 1) * stride;
			const r1 = 1 + k * stride;
			for (let j = 0; j < RS; j++) {
				idx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setIndex(idx);
		g.computeVertexNormals();
		const m = new THREE.Mesh(g, babyWhipMat);
		m.castShadow = true;
		m.receiveShadow = true;
		m.renderOrder = 0;
		return m;
	})();
	const babyCheeseMat = new THREE.MeshPhysicalMaterial({
		color: 0xffffff,
		vertexColors: true,
		roughness: 0.72,
		metalness: 0,
		sheen: 0.34,
		sheenRoughness: 0.85,
		sheenColor: new THREE.Color(0xfff8e6),
		side: THREE.DoubleSide,
		envMapIntensity: 0.35
	});
	const babyCheese = (() => {
		// Soft, fluffy, generous bed of grated cheddar (keju parut lembut):
		// 1) Uneven soft cheese cushion filling underneath so there are zero sparse gaps,
		// 2) 780 flat, gently draped & curled horizontal ribbon strands (no stiff spikes!).
		const grp = new THREE.Group();
		const bedYAt = (x, z) => {
			const rn = Math.min(1, Math.hypot(x, z) / (babyR * 0.94));
			const rim = Math.pow(Math.max(0, 1 - Math.pow(rn, 5.2)), 0.78);
			const dome = 0.036 * Math.pow(Math.max(0, 1 - rn * rn * 0.72), 1.15);
			const wave =
				0.008 * Math.sin(x * 26 + z * 19) * Math.cos(z * 23 - x * 17) +
				0.004 * Math.sin(x * 58 - z * 51);
			return LQ.YT + 0.028 + (0.02 + dome + wave) * rim;
		};
		// Soft fluffy under-cushion
		{
			const RS = 64,
				RR = 18;
			const pos = [],
				col = [],
				idx = [];
			const cLo = new THREE.Color(0xe6d7ae);
			const cHi = new THREE.Color(0xf6ebc9);
			const tmp = new THREE.Color();
			const pushV = (x, z, rn) => {
				const y = bedYAt(x, z);
				pos.push(x, y, z);
				const t = Math.min(1, Math.max(0, (y - (LQ.YT + 0.03)) / 0.055 - rn * 0.25));
				tmp.lerpColors(cLo, cHi, t);
				col.push(tmp.r, tmp.g, tmp.b);
			};
			pushV(0, 0, 0);
			for (let k = 1; k <= RR; k++) {
				const rn = k / RR;
				const r = babyR * 0.94 * rn;
				for (let j = 0; j <= RS; j++) {
					const a = (j / RS) * Math.PI * 2;
					pushV(Math.cos(a) * r, Math.sin(a) * r, rn);
				}
			}
			const stride = RS + 1;
			for (let j = 0; j < RS; j++) idx.push(0, 1 + j + 1, 1 + j);
			for (let k = 1; k < RR; k++) {
				const r0 = 1 + (k - 1) * stride;
				const r1 = 1 + k * stride;
				for (let j = 0; j < RS; j++) {
					idx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
				}
			}
			const bg = new THREE.BufferGeometry();
			bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
			bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
			bg.setIndex(idx);
			bg.computeVertexNormals();
			const bm = new THREE.Mesh(bg, babyCheeseMat);
			bm.castShadow = true;
			bm.receiveShadow = true;
			bm.renderOrder = 0;
			grp.add(bm);
		}
		// 780 overlapping soft flat curled cheddar shreds draped horizontally across the pile
		const N = 780;
		const SEGS = 5;
		const vertsPerShred = SEGS * 6;
		const pos = new Float32Array(N * vertsPerShred * 3);
		const col = new Float32Array(N * vertsPerShred * 3);
		const cDeep = new THREE.Color(0xe3d2a4);
		const cMid = new THREE.Color(0xf3e6c0);
		const cTop = new THREE.Color(0xfcf4d9);
		const tmp = new THREE.Color();
		let s = 314159;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const pA = new THREE.Vector3(),
			pB = new THREE.Vector3(),
			pC = new THREE.Vector3(),
			pD = new THREE.Vector3();
		let cursor = 0;
		const pushTri = (a, b, c, cr, cg, cb) => {
			for (const pt of [a, b, c]) {
				pos[cursor] = pt.x;
				col[cursor++] = cr;
				pos[cursor] = pt.y;
				col[cursor++] = cg;
				pos[cursor] = pt.z;
				col[cursor++] = cb;
			}
		};
		for (let i = 0; i < N; i++) {
			const layer = i % 3; // 3 overlapping strata: base, mid, fluffy top
			const frac = (i + 0.5) / N;
			// Generous full coverage out to 92% radius with extra plush density around the mango base
			const rn = Math.pow(frac, 0.54) * 0.91;
			const ang = i * 2.3999632 + (rnd() - 0.5) * 0.45;
			const r = babyR * rn;
			const cx = Math.cos(ang) * r;
			const cz = Math.sin(ang) * r;
			const len = 0.082 + rnd() * 0.078;
			const halfW = 0.011 + rnd() * 0.0055; // soft flat ribbon width, blunt ends (not needles!)
			const yaw = rnd() * Math.PI * 2;
			const cosY = Math.cos(yaw),
				sinY = Math.sin(yaw);
			const curlAmp = (0.014 + rnd() * 0.018) * (rnd() > 0.5 ? 1 : -1);
			const drapeLift = 0.004 + layer * 0.0075 + rnd() * 0.006;
			const gentleArch = 0.004 + rnd() * 0.008;
			const roll = (rnd() - 0.5) * 0.45; // soft ribbon roll so light catches curved cheese faces
			const shade = layer * 0.38 + rnd() * 0.24;
			if (shade < 0.5) tmp.lerpColors(cDeep, cMid, shade * 2);
			else tmp.lerpColors(cMid, cTop, (shade - 0.5) * 2);

			const evalPt = (t, side) => {
				const lx = (t - 0.5) * len;
				// Soft S-curve horizontal curl draped right onto the underlying cheese bed
				const lz = Math.sin((t - 0.5) * Math.PI * 1.45) * curlAmp;
				const wx = cx + lx * cosY - lz * sinY;
				const wz = cz + lx * sinY + lz * cosY;
				// Keep shreds tucked softly inside the cup wall
				const dist = Math.hypot(wx, wz);
				const maxR = babyR * 0.955;
				const sc = dist > maxR ? maxR / dist : 1;
				const fx = wx * sc,
					fz = wz * sc;
				const surfaceY = bedYAt(fx, fz);
				const rollAng = roll + (t - 0.5) * 0.55;
				// Uniform blunt flat ribbon width (softly rounded corners, never pointy thorns)
				const w = halfW * (0.9 + 0.1 * Math.sin(t * Math.PI));
				const tx = -sinY,
					tz = cosY;
				const wy =
					surfaceY + drapeLift + Math.sin(t * Math.PI) * gentleArch + side * w * Math.sin(rollAng);
				return new THREE.Vector3(
					fx + tx * side * w * Math.cos(rollAng),
					wy,
					fz + tz * side * w * Math.cos(rollAng)
				);
			};
			for (let k = 0; k < SEGS; k++) {
				const t0 = k / SEGS;
				const t1 = (k + 1) / SEGS;
				pA.copy(evalPt(t0, -1));
				pB.copy(evalPt(t0, 1));
				pC.copy(evalPt(t1, -1));
				pD.copy(evalPt(t1, 1));
				pushTri(pA, pB, pC, tmp.r, tmp.g, tmp.b);
				pushTri(pB, pD, pC, tmp.r, tmp.g, tmp.b);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		g.computeVertexNormals();
		const m = new THREE.Mesh(g, babyCheeseMat);
		m.castShadow = true;
		m.receiveShadow = true;
		m.renderOrder = 0;
		grp.add(m);
		return grp;
	})();
	const mangoCubeMat = new THREE.MeshPhysicalMaterial({
		color: 0xffa600,
		roughness: 0.17,
		metalness: 0,
		ior: 1.38,
		clearcoat: 1.0,
		clearcoatRoughness: 0.06,
		sheen: 0.22,
		sheenRoughness: 0.5,
		sheenColor: new THREE.Color(0xffdc55),
		emissive: new THREE.Color(0xd96b00),
		emissiveIntensity: 0.13,
		envMapIntensity: 1.4
	});
	const babyMangoCubes = (() => {
		// 7 chunky beveled glossy fresh mango cubes packed in a tight 2-tier crown inside the sip lid
		const grp = new THREE.Group();
		const makeCube = (w, h, d, seed) => {
			const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
			const p = g.attributes.position;
			for (let i = 0; i < p.count; i++) {
				const x = p.getX(i),
					y = p.getY(i),
					z = p.getZ(i);
				const nx = Math.abs(x) / (w * 0.5);
				const ny = Math.abs(y) / (h * 0.5);
				const nz = Math.abs(z) / (d * 0.5);
				const corner = nx * ny * nz;
				const edge = Math.max(nx * ny, ny * nz, nx * nz);
				const bevel = 1 - 0.08 * corner - 0.03 * Math.max(0, edge - 0.75);
				const organic = 1 + 0.025 * Math.sin(x * 42 + y * 37 + seed) * Math.cos(z * 45 - seed);
				p.setXYZ(i, x * bevel * organic, y * bevel * organic, z * bevel * organic);
			}
			g.computeVertexNormals();
			const m = new THREE.Mesh(g, mangoCubeMat);
			m.castShadow = true;
			m.receiveShadow = true;
			m.renderOrder = 0;
			return m;
		};
		// 15 big chunky diced mango cubes packed tightly with subtle central overlap, safely clear of lid ceiling & shoulder
		const specs = [
			// Center hero cube
			{
				x: 0.0,
				y: 0.09,
				z: 0.0,
				w: 0.162,
				h: 0.114,
				d: 0.158,
				rx: 0.06,
				ry: 0.35,
				rz: -0.07,
				s: 1.1
			},
			// Tight inner hex ring (6 chunky cubes touching center & each other, r ~ 0.15)
			{
				x: 0.15,
				y: 0.086,
				z: 0.012,
				w: 0.156,
				h: 0.11,
				d: 0.152,
				rx: 0.08,
				ry: 0.95,
				rz: -0.1,
				s: 2.1
			},
			{
				x: 0.072,
				y: 0.088,
				z: 0.136,
				w: 0.16,
				h: 0.112,
				d: 0.15,
				rx: 0.1,
				ry: 0.22,
				rz: -0.05,
				s: 3.1
			},
			{
				x: -0.082,
				y: 0.087,
				z: 0.13,
				w: 0.154,
				h: 0.11,
				d: 0.156,
				rx: 0.09,
				ry: 1.85,
				rz: 0.08,
				s: 4.1
			},
			{
				x: -0.148,
				y: 0.086,
				z: -0.008,
				w: 0.158,
				h: 0.108,
				d: 0.152,
				rx: -0.05,
				ry: 2.55,
				rz: 0.1,
				s: 5.1
			},
			{
				x: -0.07,
				y: 0.087,
				z: -0.136,
				w: 0.156,
				h: 0.112,
				d: 0.154,
				rx: -0.09,
				ry: 0.72,
				rz: 0.06,
				s: 6.1
			},
			{
				x: 0.082,
				y: 0.086,
				z: -0.13,
				w: 0.152,
				h: 0.108,
				d: 0.158,
				rx: -0.1,
				ry: 2.15,
				rz: -0.08,
				s: 7.1
			},
			// Snugly nestled outer pocket cubes (tucked safely inside stepped lid shoulder, r ~ 0.238)
			{
				x: 0.198,
				y: 0.078,
				z: 0.132,
				w: 0.148,
				h: 0.104,
				d: 0.144,
				rx: 0.12,
				ry: 0.58,
				rz: -0.11,
				s: 8.1
			},
			{
				x: -0.01,
				y: 0.08,
				z: 0.236,
				w: 0.152,
				h: 0.106,
				d: 0.144,
				rx: 0.12,
				ry: 1.32,
				rz: 0.04,
				s: 9.1
			},
			{
				x: -0.206,
				y: 0.078,
				z: 0.118,
				w: 0.146,
				h: 0.104,
				d: 0.148,
				rx: 0.09,
				ry: 2.38,
				rz: 0.12,
				s: 10.1
			},
			{
				x: -0.198,
				y: 0.078,
				z: -0.126,
				w: 0.15,
				h: 0.106,
				d: 0.144,
				rx: -0.11,
				ry: 1.72,
				rz: 0.1,
				s: 11.1
			},
			{
				x: 0.2,
				y: 0.078,
				z: -0.122,
				w: 0.148,
				h: 0.104,
				d: 0.146,
				rx: -0.1,
				ry: 2.85,
				rz: -0.11,
				s: 12.1
			},
			// Subtle second-tier overlap (3 chunky cubes nestled over center, max top ~0.168 well below lid ceiling)
			{
				x: -0.052,
				y: 0.118,
				z: 0.048,
				w: 0.148,
				h: 0.092,
				d: 0.142,
				rx: 0.14,
				ry: 0.62,
				rz: 0.11,
				s: 13.1
			},
			{
				x: 0.068,
				y: 0.114,
				z: 0.02,
				w: 0.146,
				h: 0.09,
				d: 0.14,
				rx: -0.11,
				ry: 1.54,
				rz: -0.13,
				s: 14.1
			},
			{
				x: -0.008,
				y: 0.116,
				z: -0.064,
				w: 0.144,
				h: 0.09,
				d: 0.138,
				rx: -0.12,
				ry: 2.38,
				rz: 0.1,
				s: 15.1
			}
		];
		for (const c of specs) {
			const cube = makeCube(c.w, c.h, c.d, c.s);
			cube.position.set(c.x, LQ.YT + c.y, c.z);
			cube.rotation.set(c.rx, c.ry, c.rz);
			grp.add(cube);
		}
		return grp;
	})();
	babyTop.add(babyWhip, babyCheese, babyMangoCubes);

	/* Alpukat Kocok 3D topping: single-tone light cocoa Milo mound + dense granules + peeking ice cubes */
	const kocokTop = new THREE.Group();
	kocokTop.visible = false;
	const MILO_COLOR = 0xa96840;
	const miloBumpTex = (() => {
		const N = 256;
		const bData = new Uint8Array(N * N * 4);
		let s = 42421;
		const next = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const G = 128;
		const grid = new Float32Array(G * G);
		for (let i = 0; i < G * G; i++) grid[i] = next();
		const sample = (x, y, freq) => {
			const fx = (((x * freq) % G) + G) % G;
			const fy = (((y * freq) % G) + G) % G;
			const x0 = Math.floor(fx),
				y0 = Math.floor(fy);
			const x1 = (x0 + 1) % G,
				y1 = (y0 + 1) % G;
			const tx = fx - x0,
				ty = fy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * G + x0] * (1 - sx) + grid[y0 * G + x1] * sx;
			const b = grid[y1 * G + x0] * (1 - sx) + grid[y1 * G + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		for (let y = 0; y < N; y++) {
			for (let x = 0; x < N; x++) {
				// Ultra-fine powdery cocoa dust grain
				const fine = sample(x, y, 2.4);
				const micro = next();
				const h = fine * 0.3 + micro * 0.7;
				const idx = (y * N + x) * 4;
				const bByte = Math.max(0, Math.min(255, Math.round(h * 255)));
				bData[idx] = bData[idx + 1] = bData[idx + 2] = bByte;
				bData[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(bData, N, N, THREE.RGBAFormat);
		tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
		tex.repeat.set(16, 16);
		tex.minFilter = THREE.LinearMipmapLinearFilter;
		tex.magFilter = THREE.LinearFilter;
		tex.generateMipmaps = true;
		tex.needsUpdate = true;
		return tex;
	})();
	const miloMat = new THREE.MeshPhysicalMaterial({
		color: MILO_COLOR,
		roughness: 1.0,
		metalness: 0,
		sheen: 0.28,
		sheenRoughness: 0.95,
		sheenColor: new THREE.Color(0xc78b62),
		bumpMap: miloBumpTex,
		bumpScale: 0.024,
		envMapIntensity: 0.22
	});
	const miloCrumbMat = new THREE.MeshStandardMaterial({
		color: MILO_COLOR,
		roughness: 1.0,
		metalness: 0,
		envMapIntensity: 0.22
	});
	const miloR = rIn(LQ.YT) * 0.996;
	const miloNoise = (() => {
		const G = 48;
		const g = new Float32Array(G * G);
		let s = 77123;
		for (let i = 0; i < G * G; i++) {
			s = (s * 1664525 + 1013904223) >>> 0;
			g[i] = s / 4294967296;
		}
		const n2 = (u, v) => {
			const gx = ((u % G) + G) % G;
			const gy = ((v % G) + G) % G;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % G,
				y1 = (y0 + 1) % G;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = g[y0 * G + x0] * (1 - sx) + g[y0 * G + x1] * sx;
			const b = g[y1 * G + x0] * (1 - sx) + g[y1 * G + x1] * sx;
			return a * (1 - sy) + b * sy - 0.5;
		};
		return (x, z) => {
			const u = x * 7.5 + 11.3,
				v = z * 7.5 + 17.9;
			return (
				n2(u, v) * 0.52 +
				n2(u * 2.15 + 4.1, v * 2.15 - 2.7) * 0.28 +
				n2(u * 4.6 - 7.3, v * 4.6 + 5.2) * 0.14 +
				n2(u * 9.5 + 1.9, v * 9.5 - 6.4) * 0.06
			);
		};
	})();
	const miloHeightAt = (x, z) => {
		const a = Math.atan2(z, x);
		const rimWarp = 1 + 0.012 * Math.sin(a * 3 + 0.8) + 0.008 * Math.cos(a * 5 - 1.4);
		const rn = Math.min(1, Math.hypot(x, z) / (miloR * rimWarp));
		// Fill powder bed all the way out to ~96% radius, leaving only a razor-thin milk rim at the wall
		const edgeMask = Math.pow(Math.max(0, 1 - Math.pow(rn, 11.0)), 0.65);
		const coreMask = Math.pow(Math.max(0, 1 - Math.pow(rn, 2.2)), 1.15);
		const d0 = Math.hypot(x - 0.04, z + 0.03) / miloR;
		const d1 = Math.hypot(x + 0.14, z - 0.09) / miloR;
		const d2 = Math.hypot(x - 0.13, z - 0.12) / miloR;
		const d3 = Math.hypot(x + 0.06, z + 0.15) / miloR;
		const scoops =
			0.062 * Math.exp(-d0 * d0 * 1.9) +
			0.036 * Math.exp(-d1 * d1 * 3.4) +
			0.032 * Math.exp(-d2 * d2 * 3.8) +
			0.028 * Math.exp(-d3 * d3 * 3.5);
		// Keep full outer powder ledge well above the +0.016 liquid meniscus right to the outer lip
		const shelf = 0.036 * edgeMask + 0.022 * coreMask;
		const n = miloNoise(x, z);
		const crag = n * 0.042 * (0.28 + 0.72 * edgeMask);
		const fine =
			(Math.sin(x * 78 + z * 61) * Math.cos(z * 83 - x * 59) * 0.004 +
				Math.sin(x * 145 - z * 132) * 0.002) *
			edgeMask;
		return LQ.YT - 0.001 + Math.max(0, scoops * coreMask + shelf + crag + fine);
	};
	const miloMound = (() => {
		const RS = 84,
			RR = 30;
		const pos = [],
			uv = [],
			idx = [];
		const pushV = (x, z) => {
			const y = miloHeightAt(x, z);
			pos.push(x, y, z);
			uv.push(x / (miloR * 2) + 0.5, z / (miloR * 2) + 0.5);
		};
		pushV(0, 0);
		for (let k = 1; k <= RR; k++) {
			const rn = k / RR;
			const r = miloR * rn;
			for (let j = 0; j <= RS; j++) {
				const a = (j / RS) * Math.PI * 2;
				pushV(Math.cos(a) * r, Math.sin(a) * r);
			}
		}
		const stride = RS + 1;
		for (let j = 0; j < RS; j++) idx.push(0, 1 + j + 1, 1 + j);
		for (let k = 1; k < RR; k++) {
			const r0 = 1 + (k - 1) * stride;
			const r1 = 1 + k * stride;
			for (let j = 0; j < RS; j++) {
				idx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setIndex(idx);
		g.computeVertexNormals();
		const m = new THREE.Mesh(g, miloMat);
		m.castShadow = true;
		m.receiveShadow = true;
		m.renderOrder = 0;
		return m;
	})();
	const miloCrumbs = (() => {
		// Ultra-fine single-draw-call cocoa powder grains densely coating the mound
		const baseGeo = new THREE.TetrahedronGeometry(1, 0);
		const bp = baseGeo.attributes.position;
		const bCount = bp.count;
		const N = 3200;
		const pos = new Float32Array(N * bCount * 3);
		const v = new THREE.Vector3();
		const q = new THREE.Quaternion();
		const eul = new THREE.Euler();
		let seed = 9876543;
		const rnd = () => {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			return seed / 4294967296;
		};
		for (let i = 0; i < N; i++) {
			const frac = (i + 0.5) / N;
			const rn = Math.pow(frac, 0.52) * 0.99;
			const ang = i * 2.3999632 + (rnd() - 0.5) * 0.6;
			const r = miloR * rn;
			const cx = Math.cos(ang) * r;
			const cz = Math.sin(ang) * r;
			const cy = miloHeightAt(cx, cz);
			const sz = (0.0011 + Math.pow(rnd(), 1.6) * 0.0019) * (1.05 - rn * 0.2);
			const sx = sz * (0.75 + rnd() * 0.5);
			const sy = sz * (0.65 + rnd() * 0.45);
			const szz = sz * (0.75 + rnd() * 0.5);
			eul.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
			q.setFromEuler(eul);
			const off = i * bCount;
			for (let j = 0; j < bCount; j++) {
				const jitter = 0.82 + (0.32 * ((j * 7 + i * 13) % 11)) / 10;
				v.set(bp.getX(j) * sx * jitter, bp.getY(j) * sy * jitter, bp.getZ(j) * szz * jitter);
				v.applyQuaternion(q);
				const o3 = (off + j) * 3;
				pos[o3] = cx + v.x;
				pos[o3 + 1] = cy + v.y + sy * 0.1;
				pos[o3 + 2] = cz + v.z;
			}
		}
		baseGeo.dispose();
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.computeVertexNormals();
		const m = new THREE.Mesh(g, miloCrumbMat);
		m.castShadow = true;
		m.receiveShadow = true;
		m.renderOrder = 0;
		return m;
	})();
	const iceMat = new THREE.MeshPhysicalMaterial({
		color: 0xd8ecff,
		roughness: 0.04,
		metalness: 0,
		ior: 1.31,
		specularIntensity: 1.0,
		clearcoat: 1.0,
		clearcoatRoughness: 0.03,
		envMapIntensity: 2.6,
		transparent: true,
		opacity: 0.32,
		depthWrite: false
	});
	const miloIce = new THREE.Group();
	{
		const cubeGeo = new THREE.BoxGeometry(0.11, 0.082, 0.095, 2, 2, 2);
		const p = cubeGeo.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i),
				y = p.getY(i),
				z = p.getZ(i);
			const k = 1 - 0.18 * ((Math.abs(x) / 0.055) * (Math.abs(y) / 0.041) * (Math.abs(z) / 0.0475));
			p.setXYZ(i, x * k, y * k, z * k);
		}
		cubeGeo.computeVertexNormals();
		const cubes = [
			{ a: 0.65, r: 0.74, rx: 0.25, ry: 0.4, rz: -0.18, s: 1.0 },
			{ a: 2.35, r: 0.76, rx: -0.2, ry: 1.1, rz: 0.25, s: 0.94 },
			{ a: 4.15, r: 0.73, rx: 0.16, ry: 2.2, rz: -0.22, s: 0.9 }
		];
		for (const c of cubes) {
			const m = new THREE.Mesh(cubeGeo, iceMat);
			m.position.set(Math.cos(c.a) * miloR * c.r, LQ.YT + 0.02, Math.sin(c.a) * miloR * c.r);
			m.rotation.set(c.rx, c.ry, c.rz);
			m.scale.setScalar(c.s);
			m.renderOrder = 0;
			miloIce.add(m);
		}
	}
	kocokTop.add(miloMound, miloCrumbs, miloIce);
	toppings.add(babyTop, kocokTop);
	let topWant = {
		milo: 0,
		whip: 0,
		jeruk: 0,
		semangka: 0,
		stroberi: 0,
		alpukat: 0,
		mangga: 0,
		naga: 0
	};
	function setTopping(k) {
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
	}

	// Pure 3D procedural 512x512 seamless texture for Alpukat Kocok (no photo paste):
	// R = glossy wall chocolate drips (fading into milk), G = mashed avocado chunks, B = fine shaved-ice grain.
	const kocokTex = (() => {
		const W = 512,
			H = 512;
		const data = new Uint8Array(W * H * 4);
		let s = 202609;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.54 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.16;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		// Original clean 3D chocolate drips with teardrop tips, extended longer down the cup
		// Exact first version shown to user (kocok-front-v2): 18 wispy streaky SKM chocolate rivulets
		const drips = [
			{ u: 0.03, len: 0.42, w: 0.015, wb: 0.008, wf: 12, str: 0.95 },
			{ u: 0.08, len: 0.24, w: 0.011, wb: 0.006, wf: 15, str: 0.72 },
			{ u: 0.14, len: 0.5, w: 0.018, wb: 0.01, wf: 11, str: 1.0 },
			{ u: 0.17, len: 0.33, w: 0.01, wb: 0.007, wf: 16, str: 0.68 },
			{ u: 0.24, len: 0.28, w: 0.016, wb: 0.008, wf: 10, str: 0.88 },
			{ u: 0.3, len: 0.18, w: 0.013, wb: 0.005, wf: 13, str: 0.75 },
			{ u: 0.36, len: 0.46, w: 0.019, wb: 0.009, wf: 12, str: 0.98 },
			{ u: 0.39, len: 0.27, w: 0.009, wb: 0.006, wf: 17, str: 0.65 },
			{ u: 0.45, len: 0.22, w: 0.014, wb: 0.007, wf: 11, str: 0.82 },
			{ u: 0.51, len: 0.38, w: 0.016, wb: 0.008, wf: 13, str: 0.92 },
			{ u: 0.57, len: 0.2, w: 0.012, wb: 0.005, wf: 14, str: 0.74 },
			{ u: 0.63, len: 0.52, w: 0.02, wb: 0.011, wf: 12, str: 1.0 },
			{ u: 0.67, len: 0.31, w: 0.01, wb: 0.007, wf: 16, str: 0.7 },
			{ u: 0.73, len: 0.34, w: 0.015, wb: 0.008, wf: 11, str: 0.86 },
			{ u: 0.79, len: 0.19, w: 0.013, wb: 0.006, wf: 13, str: 0.78 },
			{ u: 0.85, len: 0.45, w: 0.017, wb: 0.009, wf: 12, str: 0.96 },
			{ u: 0.89, len: 0.26, w: 0.009, wb: 0.006, wf: 15, str: 0.66 },
			{ u: 0.95, len: 0.3, w: 0.015, wb: 0.007, wf: 10, str: 0.85 }
		];
		for (let y = 0; y < H; y++) {
			const v = y / (H - 1); // 0 = bottom, 1 = top rim
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const nCoarse = fbm(u, v, 10, 10);
				const nMed = fbm(u, v, 22, 22);
				const nFine = noise(u, v, 56, 56);
				const nMicro = noise(u, v, 112, 112) * 0.6 + rnd() * 0.4;
				const nStreak = fbm(u, v, 42, 7);

				// R: wispy, streaky chocolate SKM drips (no heavy opaque wall band)
				let drip = 0;
				const rimLine = 0.915 + (nCoarse - 0.5) * 0.1 + (nStreak - 0.5) * 0.06;
				const rimGlaze = ss(rimLine - 0.04, rimLine + 0.025, v) * (0.45 + 0.55 * nStreak);
				drip = Math.max(drip, rimGlaze);
				for (let d = 0; d < drips.length; d++) {
					const D = drips[d];
					const topY = 0.99;
					const botY = topY - D.len;
					if (v < botY - 0.05) continue;
					const t = Math.max(0, Math.min(1, (topY - v) / D.len));
					const uCenter = D.u + Math.sin(v * D.wf + d * 1.9) * D.wb + (nMed - 0.5) * 0.014;
					let du = Math.abs(u - uCenter);
					if (du > 0.5) du = 1 - du;
					const halfW = D.w * (1.45 * Math.pow(1 - t, 0.55) + 0.24) * (0.65 + 0.7 * nStreak);
					const core = 1 - ss(halfW * 0.18, halfW * 1.25, du);
					const tipMask = ss(botY - 0.025, botY + 0.045, v);
					const striation = 0.45 + 0.55 * nStreak;
					const val = core * tipMask * D.str * striation;
					if (val > drip) drip = val;
				}
				const wash = ss(0.62, 0.98, v) * Math.max(0, nStreak - 0.56) * 0.85 * nMed;
				drip = Math.min(1, Math.max(drip, wash));

				// G & B: clean creamy mashed-avocado relief + bright fine shaved-ice crystal grain (no dirty blotches)
				const avoGrain = Math.max(
					0,
					Math.min(1, fbm(u, v, 24, 24) * 0.45 + nFine * 0.35 + nMicro * 0.2)
				);
				const iceGrain = Math.max(
					0,
					Math.min(1, fbm(u, v, 34, 34) * 0.35 + nFine * 0.35 + nMicro * 0.3)
				);

				const idx = (y * W + x) * 4;
				data[idx] = Math.round(drip * 255);
				data[idx + 1] = Math.round(avoGrain * 255);
				data[idx + 2] = Math.round(iceGrain * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Baby Mango wall:
	// R = diagonal marbled vanilla-cream ribbons (~8%–82% height),
	// G = upper piped whipped-cream collar (83%–100%) with soft horizontal piping ridges,
	// B = frosty mango-slush crystal micro-grain.
	const babyTex = (() => {
		const W = 512,
			H = 512;
		const data = new Uint8Array(W * H * 4);
		let s = 884422;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.54 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.16;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		for (let y = 0; y < H; y++) {
			const v = y / (H - 1); // 0 = bottom, 1 = top rim
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const nCoarse = fbm(u, v, 6, 6);
				const nMed = fbm(u, v, 16, 16);
				const nFine = noise(u, v, 52, 52);
				const nMicro = noise(u, v, 112, 112) * 0.65 + rnd() * 0.35;

				// R: 3-4 broad diagonal organic cream ribbons (~18-22 deg tilt) wrapping seamlessly around 360 deg
				const warpU = u + (nCoarse - 0.5) * 0.14 + (nMed - 0.5) * 0.05;
				const warpV = v + (nCoarse - 0.5) * 0.16 + (nMed - 0.5) * 0.06;
				const diagPhase = warpU * Math.PI * 2 * 3 + warpV * Math.PI * 2 * 1.45;
				const ribbon1 = Math.pow(0.5 + 0.5 * Math.sin(diagPhase), 1.65);
				const diagPhase2 = warpU * Math.PI * 2 * 2 - warpV * Math.PI * 2 * 1.1 + 1.8;
				const ribbon2 = Math.pow(0.5 + 0.5 * Math.sin(diagPhase2), 2.2) * 0.55;
				const rawSwirl = Math.max(ribbon1, ribbon2) * (0.62 + 0.48 * nMed);
				const bodyMask = ss(0.05, 0.14, v) * (1 - ss(0.79, 0.86, v));
				const swirl = Math.max(0, Math.min(1, ss(0.36, 0.84, rawSwirl) * bodyMask));

				// G: Upper piped whipped-cream collar (83% -> 100%) with scalloped bottom & horizontal piping ridges
				const scallop = 0.832 + 0.016 * Math.sin(u * Math.PI * 2 * 9) + (nMed - 0.5) * 0.018;
				const collarMask = ss(scallop - 0.016, scallop + 0.012, v);
				const tiers =
					0.5 +
					0.5 *
						Math.sin(((v - 0.83) / 0.17) * Math.PI * 5.0 + Math.sin(u * Math.PI * 2 * 12) * 0.45);
				const collar = collarMask * (0.76 + 0.24 * tiers);

				// B: Clean frosty mango-slush crystal micro-grain
				const slush = Math.max(
					0,
					Math.min(1, fbm(u, v, 30, 30) * 0.35 + nFine * 0.35 + nMicro * 0.3)
				);

				const idx = (y * W + x) * 4;
				data[idx] = Math.round(swirl * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, collar)) * 255);
				data[idx + 2] = Math.round(slush * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Blended Jus Jeruk (JBS-04 — aerated blended puree, NOT clear es jeruk):
	// R = clean velvety micro-pulp & aerated puree grain, G = clinging micro-bubble foam collar at meniscus (94%–100%),
	// B = fine aerated micro-bubble lace & blender froth variation.
	const jerukTex = (() => {
		const W = 512,
			H = 512;
		const data = new Uint8Array(W * H * 4);
		let s = 447711;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.52 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.18;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		// Sparse clinging micro-bubbles along upper meniscus foam band (91%–99.5% height)
		const bubbles = [];
		for (let i = 0; i < 130; i++) {
			const isLarge = rnd() > 0.78;
			bubbles.push({
				u: rnd(),
				v: 0.915 + Math.pow(rnd(), 0.7) * 0.082,
				r: isLarge ? 0.005 + rnd() * 0.0055 : 0.002 + rnd() * 0.003
			});
		}
		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const nSoft = fbm(u, v, 14, 14);
				const nFine = noise(u, v, 64, 64);
				const nMicro = noise(u, v, 124, 124) * 0.65 + rnd() * 0.35;

				// R: velvety micro-pulp stipple + soft cloudy puree variation (clean tone-on-tone)
				const pulp = Math.max(0, Math.min(1, nSoft * 0.3 + nFine * 0.38 + nMicro * 0.32));

				// G: clinging micro-bubble foam collar right at the top meniscus (~94%–100%)
				const foamLine = 0.942 + (nSoft - 0.5) * 0.026 + (nFine - 0.5) * 0.01;
				let collar = ss(foamLine - 0.018, foamLine + 0.02, v) * (0.68 + 0.32 * nMicro);
				if (v > 0.9) {
					for (let k = 0; k < bubbles.length; k++) {
						const B = bubbles[k];
						if (Math.abs(v - B.v) > B.r * 1.4) continue;
						let du = Math.abs(u - B.u);
						if (du > 0.5) du = 1 - du;
						if (du > B.r * 1.4) continue;
						const dist = Math.hypot(du, v - B.v) / B.r;
						if (dist < 1.1) {
							// Bright bubble rim with soft aerated highlight
							const rim = (1 - ss(0.55, 1.05, dist)) * (0.45 + 0.55 * ss(0.25, 0.72, dist));
							collar = Math.max(collar, Math.min(1, 0.55 + rim * 0.65));
						}
					}
				}

				// B: fine cellular foam & aerated sparkle for top crown and upper aerated band
				const froth = Math.max(0, Math.min(1, nFine * 0.55 + nMicro * 0.45));

				const idx = (y * W + x) * 4;
				data[idx] = Math.round(pulp * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, collar)) * 255);
				data[idx + 2] = Math.round(froth * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Blended Jus Semangka (JBS-03):
	// R = watery-slushy watermelon pulp & ice crystal grain,
	// G = rising upper micro-bubbles coalescing into a distinct lacy frothy foam band (88%–100%),
	// B = bubble-rim sparkle & top-surface frothy foam pocket clusters.
	const semangkaTex = (() => {
		const W = 512,
			H = 512;
		const data = new Uint8Array(W * H * 4);
		let s = 553319;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.52 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.18;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		// Stratified rising bubbles: sparse in mid-upper body (48%–86%), dense clustered honeycomb in foam band (86%–100%)
		const bubbles = [];
		for (let i = 0; i < 320; i++) {
			const inBand = i < 220;
			const v = inBand
				? 0.855 + Math.pow(rnd(), 0.72) * 0.142
				: 0.45 + Math.pow(rnd(), 0.55) * 0.43;
			const isBig = inBand ? rnd() > 0.68 : rnd() > 0.86;
			bubbles.push({
				u: rnd(),
				v,
				r: isBig ? 0.0055 + rnd() * 0.0065 : 0.002 + rnd() * 0.0034,
				bright: inBand ? 0.75 + rnd() * 0.25 : 0.45 + rnd() * 0.4
			});
		}
		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const nSoft = fbm(u, v, 12, 12);
				const nMed = fbm(u, v, 26, 26);
				const nFine = noise(u, v, 68, 68);
				const nMicro = noise(u, v, 126, 126) * 0.65 + rnd() * 0.35;

				// R: fine juicy crushed-ice & watermelon pulp crystal grain (clean, luminous)
				const pulp = Math.max(0, Math.min(1, nSoft * 0.24 + nFine * 0.42 + nMicro * 0.34));

				// G: layered frothy foam band at top (~89%–100%) + aerated transition skirt below (~81%–89%)
				const foamWave =
					0.892 + 0.018 * Math.sin(u * Math.PI * 2 * 5 + 0.7) + (nSoft - 0.5) * 0.032;
				const mainLayer = ss(foamWave - 0.028, foamWave + 0.022, v) * (0.72 + 0.28 * nMed);
				const subSkirt =
					ss(foamWave - 0.085, foamWave - 0.005, v) * Math.max(0, nMed - 0.35) * 0.52;
				let foam = Math.max(mainLayer, subSkirt);

				// B: cellular bubble rim crests (hollow ruby center + bright blush-pink ring!)
				let bubRim = 0;
				if (v > 0.42) {
					for (let k = 0; k < bubbles.length; k++) {
						const B = bubbles[k];
						if (Math.abs(v - B.v) > B.r * 1.4) continue;
						let du = Math.abs(u - B.u);
						if (du > 0.5) du = 1 - du;
						if (du > B.r * 1.4) continue;
						const dist = Math.hypot(du, v - B.v) / B.r;
						if (dist < 1.12) {
							// Lacy ring highlight + airy bubble fill
							const ring = (1 - ss(0.6, 1.1, dist)) * (0.35 + 0.65 * ss(0.28, 0.78, dist));
							const fill = (1 - ss(0.0, 1.0, dist)) * 0.48;
							bubRim = Math.max(bubRim, ring * B.bright);
							foam = Math.max(foam, (fill + ring * 0.55) * B.bright);
						}
					}
				}
				// Blend subtle lacy micro-froth texture into top foam layer
				bubRim = Math.max(bubRim, mainLayer * (0.3 + 0.55 * nMicro));

				const idx = (y * W + x) * 4;
				data[idx] = Math.round(pulp * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, foam)) * 255);
				data[idx + 2] = Math.round(Math.max(0, Math.min(1, bubRim)) * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Blended Jus Stroberi (JBS-23):
	// Creamy opaque pastel strawberry-pink aerated smoothie pressed against the cup wall.
	// R = dense uniform pinprick micro-aeration pores + velvety creamy emulsion (0–100%),
	// G = frothy meniscus collar (92%–100%) + scattered clinging froth bubbles,
	// B = sparse tiny ovoid golden-amber strawberry seeds (achenes, ~5–7 visible from front),
	// A = subtle soft-edged crushed berry-pulp flecks suspended in the pink matrix.
	const stroberiTex = (() => {
		const W = 512,
			H = 512;
		const data = new Uint8Array(W * H * 4);
		let s = 772319;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.52 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.18;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		const wrapDu = (u1, u2) => {
			let d = u1 - u2;
			if (d > 0.5) d -= 1;
			if (d < -0.5) d += 1;
			return d;
		};
		// Aspect ratio of cylinder circumference (~2.38) to liquid height (~1.28)
		const ASPECT = 1.85;

		// 1) Dense uniform pinprick aeration pores across the entire wall (0–100%)
		const pores = [];
		for (let i = 0; i < 620; i++) {
			pores.push({
				u: rnd(),
				v: 0.02 + rnd() * 0.96,
				r: 0.0014 + rnd() * 0.0024,
				depth: 0.45 + rnd() * 0.55
			});
		}

		// 2) Frothy meniscus bubbles (90%–100%) + subtle wall aeration pockets
		const foamBubs = [];
		for (let i = 0; i < 185; i++) {
			const topBand = i < 140;
			const isBig = topBand ? rnd() > 0.72 : rnd() > 0.85;
			foamBubs.push({
				u: rnd(),
				v: topBand ? 0.905 + Math.pow(rnd(), 0.75) * 0.092 : 0.14 + rnd() * 0.77,
				r: isBig ? 0.0044 + rnd() * 0.0048 : 0.0019 + rnd() * 0.0026,
				bright: topBand ? 0.72 + rnd() * 0.28 : 0.35 + rnd() * 0.35
			});
		}

		// 3) Sparse ovoid strawberry seeds (16 across full 360deg -> ~5–7 visible from front)
		const seeds = [];
		for (let tries = 0; tries < 240 && seeds.length < 16; tries++) {
			const su = rnd();
			const sv = 0.09 + rnd() * 0.81;
			let tooClose = false;
			for (let j = 0; j < seeds.length; j++) {
				const du = wrapDu(su, seeds[j].u) * ASPECT;
				if (Math.hypot(du, sv - seeds[j].v) < 0.13) {
					tooClose = true;
					break;
				}
			}
			if (tooClose) continue;
			const theta = rnd() * Math.PI * 2;
			seeds.push({
				u: su,
				v: sv,
				rx: 0.0052 + rnd() * 0.0022,
				ry: 0.0028 + rnd() * 0.0012,
				ca: Math.cos(theta),
				sa: Math.sin(theta)
			});
		}

		// 4) Soft crushed strawberry pulp flecks (~52 subtle organic flecks)
		const flecks = [];
		for (let i = 0; i < 52; i++) {
			flecks.push({
				u: rnd(),
				v: 0.05 + rnd() * 0.87,
				r: 0.0045 + rnd() * 0.0065,
				w: 0.45 + rnd() * 0.55
			});
		}

		// Splat discrete features into W x H Float32 buffers in O(features * r^2) (~3 ms instead of O(W*H*features))
		const creamBuf = new Float32Array(W * H);
		const collarBuf = new Float32Array(W * H);
		const seedBuf = new Float32Array(W * H);
		const fleckBuf = new Float32Array(W * H);

		for (let k = 0; k < pores.length; k++) {
			const P = pores[k];
			const radU = (P.r * 1.4) / ASPECT;
			const radV = P.r * 1.4;
			const xSpan = Math.ceil(radU * W);
			const y0 = Math.max(0, Math.floor((P.v - radV) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((P.v + radV) * (H - 1)));
			const cx = Math.floor(P.u * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - P.v;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, P.u) * ASPECT;
					const d = Math.hypot(du, dv) / P.r;
					if (d < 1.35) {
						const pit = (1 - ss(0.0, 0.88, d)) * P.depth;
						const halo = (1 - ss(0.75, 1.35, d)) * ss(0.45, 0.95, d) * 0.22 * P.depth;
						creamBuf[y * W + x] += halo - pit * 0.34;
					}
				}
			}
		}

		for (let k = 0; k < foamBubs.length; k++) {
			const B = foamBubs[k];
			const radU = (B.r * 1.25) / ASPECT;
			const radV = B.r * 1.25;
			const xSpan = Math.ceil(radU * W);
			const y0 = Math.max(0, Math.floor((B.v - radV) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((B.v + radV) * (H - 1)));
			const cx = Math.floor(B.u * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - B.v;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, B.u) * ASPECT;
					const d = Math.hypot(du, dv) / B.r;
					if (d < 1.15) {
						const ring = (1 - ss(0.55, 1.12, d)) * (0.38 + 0.62 * ss(0.28, 0.78, d));
						const centerDip = (1 - ss(0.0, 0.65, d)) * 0.26;
						const idx = y * W + x;
						const cVal = (ring * 0.85 + 0.22) * B.bright;
						if (cVal > collarBuf[idx]) collarBuf[idx] = cVal;
						creamBuf[idx] -= centerDip * B.bright;
					}
				}
			}
		}

		for (let k = 0; k < seeds.length; k++) {
			const S = seeds[k];
			const radU = (S.rx * 1.45) / ASPECT;
			const radV = S.rx * 1.45;
			const xSpan = Math.ceil(radU * W);
			const y0 = Math.max(0, Math.floor((S.v - radV) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((S.v + radV) * (H - 1)));
			const cx = Math.floor(S.u * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - S.v;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, S.u) * ASPECT;
					const lx = du * S.ca + dv * S.sa;
					const ly = -du * S.sa + dv * S.ca;
					const d = Math.hypot(lx / S.rx, ly / S.ry);
					if (d < 1.25) {
						const sv = 1 - ss(0.18, 1.22, d);
						const idx = y * W + x;
						if (sv > seedBuf[idx]) seedBuf[idx] = sv;
					}
				}
			}
		}

		for (let k = 0; k < flecks.length; k++) {
			const F = flecks[k];
			const radU = (F.r * 1.4) / ASPECT;
			const radV = F.r * 1.4;
			const xSpan = Math.ceil(radU * W);
			const y0 = Math.max(0, Math.floor((F.v - radV) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((F.v + radV) * (H - 1)));
			const cx = Math.floor(F.u * W);
			for (let y = y0; y <= y1; y++) {
				const v = y / (H - 1);
				const dv = v - F.v;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const u = x / W;
					const du = wrapDu(u, F.u) * ASPECT;
					const d = Math.hypot(du, dv) / (F.r * (0.72 + 0.55 * noise(u, v, 68, 68)));
					if (d < 1.15) {
						const fv = (1 - ss(0.15, 1.12, d)) * F.w;
						const idx = y * W + x;
						if (fv > fleckBuf[idx]) fleckBuf[idx] = fv;
					}
				}
			}
		}

		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const pIdx = y * W + x;
				const nSoft = fbm(u, v, 10, 10);
				const nMed = fbm(u, v, 24, 24);
				const nFine = noise(u, v, 68, 68);
				const nMicro = noise(u, v, 132, 132) * 0.65 + rnd() * 0.35;

				// R: creamy velvety base centered ~0.46, punctured by splatted pinprick aeration pores
				const cream =
					0.46 +
					(nSoft - 0.5) * 0.14 +
					(nFine - 0.5) * 0.16 +
					(nMicro - 0.5) * 0.16 +
					creamBuf[pIdx];

				// G: thin frothy meniscus collar (~92.5%–100%) + splatted clinging aeration froth bubbles
				const collarLine =
					0.93 + 0.011 * Math.sin(u * Math.PI * 2 * 4 + 0.9) + (nSoft - 0.5) * 0.022;
				const collar = Math.max(
					ss(collarLine - 0.022, collarLine + 0.022, v) * (0.62 + 0.38 * nMed),
					collarBuf[pIdx]
				);

				const idx = pIdx * 4;
				data[idx] = Math.round(Math.max(0, Math.min(1, cream)) * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, collar)) * 255);
				data[idx + 2] = Math.round(Math.max(0, Math.min(1, seedBuf[pIdx])) * 255);
				data[idx + 3] = Math.round(Math.max(0, Math.min(1, fleckBuf[pIdx])) * 255);
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Shared seamless tileable noise & splat helpers for Alpukat, Mangga, and Buah Naga (O(n) fast bake)
	function makeTexKit(seed) {
		let s = seed >>> 0;
		const rnd = () => {
			s = (s * 1664525 + 1013904223) >>> 0;
			return s / 4294967296;
		};
		const N = 64;
		const grid = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) grid[i] = rnd();
		const noise = (u, v, fx, fy) => {
			const gx = (((u * fx) % N) + N) % N;
			const gy = (((v * fy) % N) + N) % N;
			const x0 = Math.floor(gx),
				y0 = Math.floor(gy);
			const x1 = (x0 + 1) % N,
				y1 = (y0 + 1) % N;
			const tx = gx - x0,
				ty = gy - y0;
			const sx = tx * tx * (3 - 2 * tx),
				sy = ty * ty * (3 - 2 * ty);
			const a = grid[y0 * N + x0] * (1 - sx) + grid[y0 * N + x1] * sx;
			const b = grid[y1 * N + x0] * (1 - sx) + grid[y1 * N + x1] * sx;
			return a * (1 - sy) + b * sy;
		};
		const fbm = (u, v, fx, fy) =>
			noise(u, v, fx, fy) * 0.52 +
			noise(u, v, fx * 2, fy * 2) * 0.3 +
			noise(u, v, fx * 4, fy * 4) * 0.18;
		const ss = (e0, e1, x) => {
			const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
			return t * t * (3 - 2 * t);
		};
		const wrapDu = (u1, u2) => {
			let d = u1 - u2;
			if (d > 0.5) d -= 1;
			if (d < -0.5) d += 1;
			return d;
		};
		return { rnd, noise, fbm, ss, wrapDu };
	}

	// Pre-baked 512x512 seamless texture for Pure Blended Jus Alpukat (JBS-24):
	// Preserves #BCCD5C base color (0% chocolate); adds velvety buttery micro-grain,
	// ultra-subtle creamy/olive marbling, sparse wall air pinpricks, and thin meniscus micro-bubbles.
	// R = velvety buttery micro-grain + subtle marbling, G = thin top rim micro-bubbles (95%–100%), B = sparse wall pinpricks.
	const alpukatTex = (() => {
		const W = 512,
			H = 512,
			ASPECT = 1.85;
		const data = new Uint8Array(W * H * 4);
		const { rnd, noise, fbm, ss, wrapDu } = makeTexKit(248811);
		const pinBuf = new Float32Array(W * H);
		const rimBuf = new Float32Array(W * H);

		// Sparse tiny trapped wall air pinpricks (minimal aeration — thick buttery avocado)
		for (let i = 0; i < 120; i++) {
			const pu = rnd(),
				pv = 0.05 + rnd() * 0.89,
				pr = 0.0012 + rnd() * 0.002;
			const pw = 0.45 + rnd() * 0.55;
			const xSpan = Math.ceil(((pr * 1.4) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((pv - pr * 1.4) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((pv + pr * 1.4) * (H - 1)));
			const cx = Math.floor(pu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - pv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, pu) * ASPECT;
					const d = Math.hypot(du, dv) / pr;
					if (d < 1.25) {
						const val = (1 - ss(0.0, 1.1, d)) * pw;
						const idx = y * W + x;
						if (val > pinBuf[idx]) pinBuf[idx] = val;
					}
				}
			}
		}

		// Delicate thin rim-meniscus micro-bubbles (top 3%–5%)
		for (let i = 0; i < 110; i++) {
			const bu = rnd(),
				bv = 0.952 + Math.pow(rnd(), 0.72) * 0.046,
				br = 0.0016 + rnd() * 0.0026;
			const bw = 0.55 + rnd() * 0.45;
			const xSpan = Math.ceil(((br * 1.3) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((bv - br * 1.3) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((bv + br * 1.3) * (H - 1)));
			const cx = Math.floor(bu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - bv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, bu) * ASPECT;
					const d = Math.hypot(du, dv) / br;
					if (d < 1.15) {
						const ring = (1 - ss(0.5, 1.1, d)) * (0.4 + 0.6 * ss(0.25, 0.78, d)) * bw;
						const idx = y * W + x;
						if (ring > rimBuf[idx]) rimBuf[idx] = ring;
					}
				}
			}
		}

		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const pIdx = y * W + x;
				const nSoft = fbm(u, v, 8, 8);
				const nFine = noise(u, v, 64, 64);
				const nMicro = noise(u, v, 128, 128) * 0.65 + rnd() * 0.35;
				const cream = 0.5 + (nSoft - 0.5) * 0.32 + (nFine - 0.5) * 0.2 + (nMicro - 0.5) * 0.16;
				const rimLine = 0.962 + 0.008 * Math.sin(u * Math.PI * 2 * 3 + 0.5) + (nSoft - 0.5) * 0.015;
				const rim = Math.max(
					ss(rimLine - 0.014, rimLine + 0.014, v) * (0.55 + 0.45 * nFine),
					rimBuf[pIdx]
				);
				const idx = pIdx * 4;
				data[idx] = Math.round(Math.max(0, Math.min(1, cream)) * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, rim)) * 255);
				data[idx + 2] = Math.round(Math.max(0, Math.min(1, pinBuf[pIdx])) * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Blended Jus Mangga (JBS-16):
	// Deep saturated ripe-mango velvety puree; zero white foam collar — only razor-thin golden meniscus bubbles.
	// R = silky puree micro-grain + organic dense pulp pockets, G = razor-thin golden meniscus bubbles (96%–100%), B = sparse wall pinpricks.
	const manggaTex = (() => {
		const W = 512,
			H = 512,
			ASPECT = 1.85;
		const data = new Uint8Array(W * H * 4);
		const { rnd, noise, fbm, ss, wrapDu } = makeTexKit(169804);
		const pinBuf = new Float32Array(W * H);
		const rimBuf = new Float32Array(W * H);

		for (let i = 0; i < 95; i++) {
			const pu = rnd(),
				pv = 0.05 + rnd() * 0.9,
				pr = 0.0012 + rnd() * 0.0019;
			const pw = 0.4 + rnd() * 0.5;
			const xSpan = Math.ceil(((pr * 1.35) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((pv - pr * 1.35) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((pv + pr * 1.35) * (H - 1)));
			const cx = Math.floor(pu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - pv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, pu) * ASPECT;
					const d = Math.hypot(du, dv) / pr;
					if (d < 1.2) {
						const val = (1 - ss(0.0, 1.05, d)) * pw;
						const idx = y * W + x;
						if (val > pinBuf[idx]) pinBuf[idx] = val;
					}
				}
			}
		}

		// Razor-thin golden micro-bubble meniscus ring (1–3 mm, 96.2%–100%)
		for (let i = 0; i < 125; i++) {
			const bu = rnd(),
				bv = 0.962 + Math.pow(rnd(), 0.7) * 0.036,
				br = 0.0015 + rnd() * 0.0024;
			const bw = 0.6 + rnd() * 0.4;
			const xSpan = Math.ceil(((br * 1.3) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((bv - br * 1.3) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((bv + br * 1.3) * (H - 1)));
			const cx = Math.floor(bu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - bv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, bu) * ASPECT;
					const d = Math.hypot(du, dv) / br;
					if (d < 1.15) {
						const ring = (1 - ss(0.5, 1.1, d)) * (0.45 + 0.55 * ss(0.25, 0.78, d)) * bw;
						const idx = y * W + x;
						if (ring > rimBuf[idx]) rimBuf[idx] = ring;
					}
				}
			}
		}

		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const pIdx = y * W + x;
				const nPocket = fbm(u, v, 11, 11);
				const nFiber = noise(u, v, 58, 72);
				const nMicro = noise(u, v, 124, 124) * 0.65 + rnd() * 0.35;
				const puree = 0.5 + (nPocket - 0.5) * 0.36 + (nFiber - 0.5) * 0.22 + (nMicro - 0.5) * 0.16;
				const rimLine = 0.97 + 0.006 * Math.sin(u * Math.PI * 2 * 4 + 1.1) + (nPocket - 0.5) * 0.01;
				const rim = Math.max(
					ss(rimLine - 0.011, rimLine + 0.011, v) * (0.45 + 0.55 * nFiber),
					rimBuf[pIdx]
				);
				const idx = pIdx * 4;
				data[idx] = Math.round(Math.max(0, Math.min(1, puree)) * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, rim)) * 255);
				data[idx + 2] = Math.round(Math.max(0, Math.min(1, pinBuf[pIdx])) * 255);
				data[idx + 3] = 255;
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 512x512 seamless texture for Blended Jus Buah Naga (JBS-19):
	// Vivid electric magenta-fuchsia thick sorbet-puree with 2-layer sparse black dragonfruit seeds.
	// R = finely granulated dragonfruit pulp / micro-slush grain, G = thin beaded pink meniscus (96.5%–100%),
	// B = Layer A sharp wall-contact charcoal-black teardrop seeds (~3–4 visible front),
	// A = Layer B depth-faded subsurface dark-maroon ghost seeds (~12–16 visible front).
	const nagaTex = (() => {
		const W = 512,
			H = 512,
			ASPECT = 1.85;
		const data = new Uint8Array(W * H * 4);
		const { rnd, noise, fbm, ss, wrapDu } = makeTexKit(190068);
		const rimBuf = new Float32Array(W * H);
		const ghostSeedBuf = new Float32Array(W * H);

		// Thin beaded pink meniscus collar (top ~2%–3%)
		for (let i = 0; i < 120; i++) {
			const bu = rnd(),
				bv = 0.966 + Math.pow(rnd(), 0.72) * 0.032,
				br = 0.0016 + rnd() * 0.0024;
			const bw = 0.65 + rnd() * 0.35;
			const xSpan = Math.ceil(((br * 1.3) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((bv - br * 1.3) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((bv + br * 1.3) * (H - 1)));
			const cx = Math.floor(bu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - bv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, bu) * ASPECT;
					const d = Math.hypot(du, dv) / br;
					if (d < 1.15) {
						const ring = (1 - ss(0.5, 1.1, d)) * (0.42 + 0.58 * ss(0.24, 0.78, d)) * bw;
						const idx = y * W + x;
						if (ring > rimBuf[idx]) rimBuf[idx] = ring;
					}
				}
			}
		}

		// Subtle subsurface depth-faded ghost seeds suspended behind cup wall (16 across 360deg -> ~5-6 faint seeds front; zero harsh black seeds)
		for (let k = 0; k < 16; k++) {
			const gu = rnd(),
				gv = 0.07 + rnd() * 0.84;
			const rx = 0.0064 + rnd() * 0.0032,
				ry = 0.0038 + rnd() * 0.002;
			const theta = rnd() * Math.PI * 2;
			const ca = Math.cos(theta),
				sa = Math.sin(theta);
			const depthFade = 0.28 + rnd() * 0.42;
			const xSpan = Math.ceil(((rx * 1.6) / ASPECT) * W);
			const y0 = Math.max(0, Math.floor((gv - rx * 1.6) * (H - 1)));
			const y1 = Math.min(H - 1, Math.ceil((gv + rx * 1.6) * (H - 1)));
			const cx = Math.floor(gu * W);
			for (let y = y0; y <= y1; y++) {
				const dv = y / (H - 1) - gv;
				for (let dx = -xSpan; dx <= xSpan; dx++) {
					const x = (((cx + dx) % W) + W) % W;
					const du = wrapDu(x / W, gu) * ASPECT;
					const lx = du * ca + dv * sa;
					const ly = -du * sa + dv * ca;
					const d = Math.hypot(lx / rx, ly / ry);
					if (d < 1.55) {
						const gvVal = (1 - ss(0.05, 1.5, d)) * depthFade;
						const idx = y * W + x;
						if (gvVal > ghostSeedBuf[idx]) ghostSeedBuf[idx] = gvVal;
					}
				}
			}
		}

		for (let y = 0; y < H; y++) {
			const v = y / (H - 1);
			for (let x = 0; x < W; x++) {
				const u = x / W;
				const pIdx = y * W + x;
				const nSoft = fbm(u, v, 14, 14);
				const nFine = noise(u, v, 68, 68);
				const nMicro = noise(u, v, 134, 134) * 0.65 + rnd() * 0.35;
				const grain = 0.5 + (nSoft - 0.5) * 0.3 + (nFine - 0.5) * 0.28 + (nMicro - 0.5) * 0.22;
				const rimLine = 0.972 + 0.006 * Math.sin(u * Math.PI * 2 * 5 + 0.3) + (nSoft - 0.5) * 0.01;
				const rim = Math.max(
					ss(rimLine - 0.01, rimLine + 0.01, v) * (0.55 + 0.45 * nFine),
					rimBuf[pIdx]
				);
				const idx = pIdx * 4;
				data[idx] = Math.round(Math.max(0, Math.min(1, grain)) * 255);
				data[idx + 1] = Math.round(Math.max(0, Math.min(1, rim)) * 255);
				data[idx + 2] = 0;
				data[idx + 3] = Math.round(Math.max(0, Math.min(1, ghostSeedBuf[pIdx])) * 255);
			}
		}
		const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.ClampToEdgeWrapping;
		tex.minFilter = tex.magFilter = THREE.LinearFilter;
		tex.needsUpdate = true;
		return tex;
	})();

	// Pre-baked 64x64 seamless noise texture replaces 8x per-fragment 3D hash ALU on integrated GPUs.
	const pulpNoiseTex = (() => {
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
	})();

	const juiceU = {
		uTime: { value: 0 },
		uSlosh: { value: 0 },
		uHeavySlosh: { value: 0 },
		uAvoSlosh: { value: 0 },
		uYT: { value: LQ.YT },
		uY0: { value: LQ.Y0 },
		uR: { value: rIn(LQ.YT) },
		uMilo: { value: 0 },
		uWhip: { value: 0 },
		uJeruk: { value: 0 },
		uSemangka: { value: 0 },
		uStroberi: { value: 0 },
		uAlpukat: { value: 0 },
		uMangga: { value: 0 },
		uNaga: { value: 0 },
		uPulp: { value: pulpNoiseTex },
		uKocokTex: { value: kocokTex },
		uBabyTex: { value: babyTex },
		uJerukTex: { value: jerukTex },
		uSemangkaTex: { value: semangkaTex },
		uStroberiTex: { value: stroberiTex },
		uAlpukatTex: { value: alpukatTex },
		uManggaTex: { value: manggaTex },
		uNagaTex: { value: nagaTex }
	};
	const SURF = `
  uniform float uTime, uSlosh, uHeavySlosh, uYT, uR, uMilo, uWhip, uJeruk, uSemangka, uStroberi, uAlpukat, uMangga, uNaga;
  float zjHeavyAmt() { return clamp(uMilo + uWhip + uJeruk * 0.55 + uSemangka * 0.25 + uStroberi * 0.72 + uAlpukat * 0.88 + uMangga * 0.85 + uNaga * 0.88, 0.0, 1.0); }
  float zjActiveSlosh() { return mix(uSlosh, uHeavySlosh, zjHeavyAmt()); }
  float zjAmp() { return (0.7 + 3.0 * abs(zjActiveSlosh())) * mix(1.0, 0.45, clamp(uMilo + uWhip + uJeruk * 0.3 + uSemangka * 0.15 + uStroberi * 0.52 + uAlpukat * 0.72 + uMangga * 0.68 + uNaga * 0.72, 0.0, 1.0)); }
  float zjSlope() { return clamp(zjActiveSlosh(), -0.9, 0.9) * 0.11 * mix(1.0, 0.52, clamp(uMilo + uWhip + uJeruk * 0.3 + uSemangka * 0.15 + uStroberi * 0.48 + uAlpukat * 0.65 + uMangga * 0.62 + uNaga * 0.65, 0.0, 1.0)); }
  vec3 zjPhase(vec2 p) {
    float spd = mix(1.0, 0.42, clamp(uMilo + uWhip + uJeruk * 0.35 + uSemangka * 0.18 + uStroberi * 0.55 + uAlpukat * 0.72 + uMangga * 0.68 + uNaga * 0.72, 0.0, 1.0));
    return vec3(p.x * 9.0 + uTime * 1.25 * spd, p.y * 11.0 - uTime * 1.05 * spd + p.x * 3.0,
                (p.x + p.y) * 17.0 + uTime * 1.7 * spd);
  }
  float zjRadial(vec2 p) {
    float radius = length(p);
    float rim = smoothstep(0.80, 1.0, radius / uR);
    return 0.0035 * zjAmp() * sin(radius * 22.0 - uTime * 2.1) + 0.016 * rim * rim;
  }
  float zjTopDome(vec2 p) {
    float dSum = uStroberi + uAlpukat + uNaga;
    if (dSum <= 0.001) return 0.0;
    float r = clamp(length(p) / uR, 0.0, 1.0);
    float edgeFade = 1.0 - smoothstep(0.66, 0.98, r);
    float outH = 0.0;
    if (uStroberi > 0.001) {
      float dome = (1.0 - r * r) * 0.024;
      float f1 = sin(p.x * 13.5 + p.y * 8.0 + 0.6) * cos(p.y * 11.0 - p.x * 5.0 - 0.4);
      float f2 = sin(p.x * 21.0 - p.y * 17.0 + 1.9) * 0.42;
      outH += (dome + (0.5 + 0.5 * f1 + f2 * 0.35) * 0.014 * edgeFade) * uStroberi;
    }
    if (uAlpukat > 0.001) {
      float ang = atan(p.y, p.x);
      float dome = (1.0 - r * r) * 0.021;
      float spiral = sin(r * 19.0 - ang + 0.4 * sin(ang * 2.0));
      float folds = (0.5 + 0.5 * spiral) * 0.0085 * edgeFade * smoothstep(0.05, 0.28, r);
      outH += (dome + folds) * uAlpukat;
    }
    if (uNaga > 0.001) {
      float ang = atan(p.y, p.x);
      float dome = (1.0 - r * r) * 0.022;
      float ridge = sin(r * 17.5 - ang * 1.0 + 0.45 * sin(p.x * 10.0 + p.y * 8.0));
      outH += (dome + (0.5 + 0.5 * ridge) * 0.010 * edgeFade) * uNaga;
    }
    return outH;
  }
  float zjSurf(vec2 p) {
    return dot(vec3(0.0055, 0.0045, 0.0025), sin(zjPhase(p))) * zjAmp() + p.x * zjSlope() + zjRadial(p) + zjTopDome(p);
  }
  vec2 zjGradient(vec2 p) {
    // sin(a+b)-sin(a-b) = 2*cos(a)*sin(b). Keep the same central difference
    // used for highlights, but sample the full two-sided gradient only for radial terms.
    const float e = 0.006;
    vec3 c = vec3(0.0055, 0.0045, 0.0025) * cos(zjPhase(p));
    vec2 linear = vec2(dot(c, sin(e * vec3(9.0, 3.0, 17.0))),
                       dot(c, sin(e * vec3(0.0, 11.0, 17.0))));
    vec2 x = vec2(e, 0.0), z = vec2(0.0, e);
    vec2 radial = vec2(zjRadial(p + x) - zjRadial(p - x), zjRadial(p + z) - zjRadial(p - z));
    vec2 domeG = vec2(zjTopDome(p + x) - zjTopDome(p - x), zjTopDome(p + z) - zjTopDome(p - z));
    return linear * (zjAmp() / e) + (radial + domeG) / (2.0 * e) + vec2(zjSlope(), 0.0);
  }`;
	juiceMat.onBeforeCompile = (sh) => {
		Object.assign(sh.uniforms, juiceU);
		sh.vertexShader = sh.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 zjP;\n' + SURF)
			.replace(
				'#include <beginnormal_vertex>',
				`#include <beginnormal_vertex>
      if (position.y > uYT - 1e-4) {   // the whole top, its rim ring included (that ring sits on the wall too)
        vec2 gradient = zjGradient(position.xz);
        objectNormal = normalize(vec3(-gradient.x, 1.0, -gradient.y));
      }`
			)
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
      zjP = position;
      if (position.y > uYT - 0.22) {
        transformed.y += smoothstep(uYT - 0.22, uYT, position.y) * zjSurf(position.xz);
      }`
			);
		sh.fragmentShader = sh.fragmentShader
			.replace(
				'#include <opaque_fragment>',
				'float zjF = clamp(dot(normalize(normal), geometryViewDir), 0.0, 1.0);\n' +
					'float zjWall = 1.0 - smoothstep(uYT - 0.06, uYT - 0.02, zjP.y);\n' +
					'outgoingLight = outgoingLight * mix(1.0, mix(0.82, 1.04, smoothstep(0.0, 0.7, zjF)), zjWall);\n' /* more drink to look through at the sides: deeper */ +
					// a whisper of photographic grain + soft blended pulp via single hardware-filtered texture lookup
					'vec2 zgp = fract(gl_FragCoord.xy * vec2(0.1031, 0.1030)); zgp += dot(zgp, zgp.yx + 33.33);\n' +
					'outgoingLight += (fract((zgp.x + zgp.y) * zgp.x) - 0.5) * 0.03;\n' +
					'float zn = texture2D(uPulp, vec2(atan(zjP.z, zjP.x) * 1.9 + zjP.y * 0.6, zjP.y * 5.5 + length(zjP.xz) * 2.4)).r;\n' +
					'outgoingLight *= 1.0 + (zn - 0.5) * mix(0.07, 0.012, clamp(uMilo + uWhip + uJeruk + uSemangka + uStroberi + uAlpukat + uMangga + uNaga, 0.0, 1.0));\n' +
					// Luminous rim & grazing subsurface wrap glow per flavor
					'outgoingLight += vec3(0.075, 0.052, 0.004) * pow(1.0 - zjF, 2.2) * zjWall * uJeruk;\n' +
					'outgoingLight += vec3(0.115, 0.018, 0.024) * pow(1.0 - zjF, 2.0) * zjWall * uSemangka;\n' +
					'outgoingLight += vec3(0.075, 0.028, 0.034) * pow(1.0 - zjF, 2.3) * zjWall * uStroberi;\n' +
					'outgoingLight += vec3(0.052, 0.062, 0.012) * pow(1.0 - zjF, 2.4) * zjWall * uAlpukat;\n' +
					'outgoingLight += vec3(0.110, 0.048, 0.002) * pow(1.0 - zjF, 2.2) * zjWall * uMangga;\n' +
					'outgoingLight += vec3(0.145, 0.008, 0.052) * pow(1.0 - zjF, 2.0) * zjWall * uNaga;\n#include <opaque_fragment>'
			)
			.replace(
				'#include <common>',
				'#include <common>\nvarying vec3 zjP;\nuniform float uYT, uY0, uR, uMilo, uWhip, uJeruk, uSemangka, uStroberi, uAlpukat, uMangga, uNaga, uTime, uSlosh, uHeavySlosh, uAvoSlosh;\nuniform sampler2D uPulp, uKocokTex, uBabyTex, uJerukTex, uSemangkaTex, uStroberiTex, uAlpukatTex, uManggaTex, uNagaTex;'
			)
			.replace(
				'#include <color_fragment>',
				`#include <color_fragment>
      if (uMilo > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Heavy viscous fluid dynamics: milk & avocado lag with dense, slow inertia (not watery)
        float milkSlosh = clamp(uHeavySlosh, -0.9, 0.9);
        float avoSlosh  = clamp(uAvoSlosh, -0.9, 0.9);

        // Slow heavy breathing + viscous inertial tilt for milk (middle/top) and denser avocado (bottom)
        float milkBreath = sin(uTime * 0.42 + angRad * 2.0) * 0.0055;
        float avoBreath  = sin(uTime * 0.28 + angRad * 2.0 - 0.6) * 0.0045;
        float uMilkDyn = fract(uWrap + milkSlosh * 0.048 * smoothstep(0.18, 0.92, h));
        float hMilkDyn = clamp(h + milkSlosh * 0.042 * cos(angRad) * smoothstep(0.14, 0.95, h) + milkBreath * smoothstep(0.22, 0.9, h), 0.0, 1.0);
        float uAvoDyn  = fract(uWrap + avoSlosh * 0.032 * smoothstep(0.02, 0.36, h));
        float hAvoDyn  = clamp(h + avoSlosh * 0.034 * cos(angRad) * smoothstep(0.03, 0.38, h) + avoBreath * smoothstep(0.04, 0.36, h), 0.0, 1.0);

        // Sample wall drips + milk slush with heavy milk inertia, and avocado with denser avocado inertia
        vec3 kMap = texture2D(uKocokTex, vec2(uMilkDyn, hMilkDyn)).rgb;
        float avoTex = texture2D(uKocokTex, vec2(uAvoDyn, hAvoDyn)).g;

        // 1) Bottom ~30%: rich creamy avocado (natural depth + soft buttery pulp, zero dirty spots)
        float wave = 0.020 * sin(uAvoDyn * 18.8495) + 0.012 * cos(uAvoDyn * 31.4159 + 1.1) + (avoTex - 0.5) * 0.024;
        float milkBlend = smoothstep(0.265 + wave, 0.355 + wave, hAvoDyn);

        float avoDepth = smoothstep(0.0, 0.30, hAvoDyn);
        vec3 avoDeep   = vec3(0.320, 0.460, 0.052);
        vec3 avoFresh  = vec3(0.425, 0.575, 0.078);
        vec3 avoButter = vec3(0.545, 0.665, 0.112);
        vec3 avoCol = mix(avoDeep, avoFresh, 0.45 + 0.55 * avoDepth);
        avoCol = mix(avoCol, avoButter, smoothstep(0.34, 0.80, avoTex) * 0.48);

        // 2) Middle-to-top: clean luminous creamy milk + subtle shaved-ice crystal sheen
        float milkLift = smoothstep(0.30, 0.88, hMilkDyn);
        vec3 milkWarm  = vec3(0.875, 0.830, 0.765);
        vec3 milkCream = vec3(0.925, 0.890, 0.835);
        vec3 milkSpark = vec3(0.975, 0.955, 0.920);
        vec3 milkCol = mix(milkWarm, milkCream, 0.35 + 0.65 * milkLift);
        milkCol = mix(milkCol, milkSpark, smoothstep(0.38, 0.86, kMap.b) * 0.52);

        // Soft pistachio-cream kiss right along the heavy avocado-milk boundary
        vec3 kocokCol = mix(avoCol, milkCol, milkBlend);
        float kiss = milkBlend * (1.0 - milkBlend) * 4.0;
        kocokCol = mix(kocokCol, vec3(0.76, 0.81, 0.54), kiss * 0.22);

        // 3) Wall chocolate/SKM drips hanging down from rim (exact first shown 3D version)
        float isWall = 1.0 - smoothstep(uYT - 0.008, uYT - 0.001, zjP.y);
        float drip = kMap.r * isWall;
        vec3 chocoTint = vec3(0.28, 0.082, 0.018);
        vec3 chocoDeep = vec3(0.068, 0.012, 0.002);
        vec3 dripCol = mix(chocoTint, chocoDeep, smoothstep(0.28, 0.78, drip));
        kocokCol = mix(kocokCol, dripCol, smoothstep(0.08, 0.62, drip) * 0.92);

        // 4) Top surface around 3D Milo mound: fill Milo dust nearly to wall, leaving just a thin milk rim
        if (zjP.y > uYT - 0.003) {
          float sp = fract(sin(dot(floor(zjP.xz * 300.0), vec2(12.9898, 78.233))) * 43758.5453);
          float sp2 = fract(sin(dot(floor(zjP.xz * 120.0), vec2(39.346, 11.135))) * 24634.6345);
          float rNorm = length(zjP.xz) / uR;
          float miloSpread = 1.0 - smoothstep(0.93, 0.995, rNorm + (sp2 - 0.5) * 0.03);
          vec3 miloDust = vec3(0.397, 0.138, 0.051);
          vec3 topMilk = vec3(0.925, 0.890, 0.835);
          kocokCol = mix(topMilk, miloDust, miloSpread * (0.85 + 0.15 * sp));
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, kocokCol, uMilo);
      }
      if (uWhip > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Heavy viscous mango-slush dynamics driven by uHeavySlosh
        float bSlosh = clamp(uHeavySlosh, -0.9, 0.9);
        float bBreath = sin(uTime * 0.4 + angRad * 2.0) * 0.005;
        float uBabyDyn = fract(uWrap + bSlosh * 0.045 * smoothstep(0.12, 0.92, h));
        float hBabyDyn = clamp(h + bSlosh * 0.038 * cos(angRad) * smoothstep(0.1, 0.92, h) + bBreath * smoothstep(0.15, 0.85, h), 0.0, 1.0);
        vec3 bMap = texture2D(uBabyTex, vec2(uBabyDyn, hBabyDyn)).rgb;

        // 1) 0%–83%: Pale frosty golden-yellow mango slush (distinct from intense amber mango cubes on top)
        float mangoDepth = smoothstep(0.0, 0.78, hBabyDyn);
        vec3 mangoBase = vec3(0.76, 0.34, 0.012);
        vec3 mangoGold = vec3(0.96, 0.58, 0.055);
        vec3 mangoFrost = vec3(1.0, 0.76, 0.19);
        vec3 slushCol = mix(mangoBase, mangoGold, 0.4 + 0.6 * mangoDepth);
        slushCol = mix(slushCol, mangoFrost, smoothstep(0.35, 0.86, bMap.b) * 0.48);

        // 2) Diagonal marbled vanilla-cream ribbons sweeping across inner wall (~68% readable marbling)
        vec3 creamSwirl = vec3(0.95, 0.89, 0.73);
        vec3 babyCol = mix(slushCol, creamSwirl, bMap.r * 0.68);

        // 3) 83%–100%: Piped warm-ivory whipped-cream collar inside upper cup wall
        float collarMask = smoothstep(0.08, 0.65, bMap.g);
        vec3 whipShadow = vec3(0.78, 0.72, 0.64);
        vec3 whipLit    = vec3(0.94, 0.91, 0.85);
        vec3 collarCol  = mix(whipShadow, whipLit, clamp((bMap.g - 0.72) / 0.28, 0.0, 1.0));
        babyCol = mix(babyCol, collarCol, collarMask);

        // 4) Top surface under 3D whipped cream, cheese & mango cubes: warm ivory cream
        if (zjP.y > uYT - 0.003) {
          babyCol = whipLit;
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, babyCol, uWhip);
      }
      if (uJeruk > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Medium-thick blended citrus puree dynamics (smoother & creamier than water, livelier than kocok)
        float jSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.55), -0.9, 0.9);
        float jBreath = sin(uTime * 0.65 + angRad * 2.0) * 0.0045;
        float uJDyn = fract(uWrap + jSlosh * 0.055 * smoothstep(0.08, 0.95, h));
        float hJDyn = clamp(h + jSlosh * 0.044 * cos(angRad) * smoothstep(0.08, 0.96, h) + jBreath * smoothstep(0.15, 0.95, h), 0.0, 1.0);
        vec3 jMap = texture2D(uJerukTex, vec2(uJDyn, hJDyn)).rgb;

        // 1) Continuous vertical aerated gradient: warm honey-amber base -> luminous golden-marigold -> sunny aerated upper
        vec3 jBottom = vec3(0.76, 0.30, 0.004);
        vec3 jMid    = vec3(0.93, 0.47, 0.012);
        vec3 jUpper  = vec3(1.00, 0.63, 0.045);
        vec3 jCol = mix(jBottom, jMid, smoothstep(0.0, 0.36, hJDyn));
        jCol = mix(jCol, jUpper, smoothstep(0.72, 0.96, hJDyn));

        // 2) Clean velvety suspended micro-pulp & aerated citrus fibers (subtle tone-on-tone, zero dark specks)
        vec3 jPulpHi = vec3(1.00, 0.78, 0.19);
        jCol = mix(jCol, jPulpHi, smoothstep(0.38, 0.88, jMap.r) * 0.32);

        // 3) Meniscus micro-bubble foam collar clinging to upper inner wall (94%–100%)
        vec3 foamGold  = vec3(0.98, 0.72, 0.16);
        vec3 foamCream = vec3(0.99, 0.89, 0.54);
        vec3 collarCol = mix(foamGold, foamCream, smoothstep(0.45, 0.95, jMap.g));
        jCol = mix(jCol, collarCol, smoothstep(0.12, 0.75, jMap.g) * 0.86);

        // 4) Top frothy blender-swirl surface: swirled golden froth + lacy pale butter-cream bubble rim
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float swirlA = atan(zjP.z, zjP.x) + rNorm * 5.2 - uTime * 0.12;
          float swirlWave = 0.5 + 0.5 * sin(swirlA * 3.0 + sin(rNorm * 14.0) * 0.8);
          float frothNoise = texture2D(uJerukTex, zjP.xz * 2.4 + vec2(0.5)).b;
          float fineBub = fract(sin(dot(floor(zjP.xz * 220.0), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 wetValley = vec3(0.95, 0.52, 0.015);
          vec3 litFroth  = vec3(0.99, 0.76, 0.24);
          vec3 rimBub    = vec3(0.99, 0.91, 0.60);
          float frothMask = smoothstep(0.28, 0.82, swirlWave * 0.55 + frothNoise * 0.45);
          jCol = mix(wetValley, litFroth, frothMask * 0.82);
          // Delicate lacy micro-bubble collar hugging the outer cup wall + wispy aerated patches
          float rimLace = smoothstep(0.72, 0.98, rNorm) * (0.55 + 0.45 * smoothstep(0.42, 0.88, fineBub));
          float centerLace = smoothstep(0.76, 0.96, frothNoise * swirlWave) * 0.45;
          jCol = mix(jCol, rimBub, clamp(rimLace * 0.85 + centerLace, 0.0, 0.9));
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, jCol, uJeruk);
      }
      if (uSemangka > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Refreshing watery-slushy dynamics (livelier than thick kocok, with smooth frothy buoyancy)
        float sSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.28), -0.9, 0.9);
        float sBreath = sin(uTime * 0.8 + angRad * 2.0) * 0.005;
        float uSDyn = fract(uWrap + sSlosh * 0.062 * smoothstep(0.06, 0.96, h));
        float hSDyn = clamp(h + sSlosh * 0.052 * cos(angRad) * smoothstep(0.06, 0.97, h) + sBreath * smoothstep(0.15, 0.96, h), 0.0, 1.0);
        vec3 sMap = texture2D(uSemangkaTex, vec2(uSDyn, hSDyn)).rgb;

        // 1) Vivid ruby-pink-red body (B >= G so it stays fresh rosy-ruby, never flat orange-salmon)
        vec3 sDeep  = vec3(0.68, 0.024, 0.036); // #D72834 dense ruby base
        vec3 sMid   = vec3(0.84, 0.048, 0.068); // #EC3C4B vibrant ruby-pink
        vec3 sUpper = vec3(0.92, 0.115, 0.145); // #F55C69 aerated upper rosy-red
        vec3 sCol = mix(sDeep, sMid, smoothstep(0.0, 0.42, hSDyn));
        sCol = mix(sCol, sUpper, smoothstep(0.64, 0.92, hSDyn));

        // 2) Juicy crushed-ice + watermelon fiber crystal sparkle (non-flat, clean & refreshing)
        vec3 sCrystal = vec3(0.98, 0.26, 0.30);
        sCol = mix(sCol, sCrystal, smoothstep(0.40, 0.90, sMap.r) * 0.34);

        // 3) Rising bubbles & distinct lacy blush-pink foam layer at top (88%–100%)
        vec3 foamMid   = vec3(0.94, 0.36, 0.40); // #F7A1A6 aerated pink froth
        vec3 foamCrest = vec3(0.99, 0.72, 0.75); // #FED8DC lacy blush-pink bubble rims
        vec3 foamCol = mix(foamMid, foamCrest, smoothstep(0.25, 0.85, sMap.b));
        sCol = mix(sCol, foamCol, smoothstep(0.08, 0.78, sMap.g) * 0.88);
        // Extra crisp specular highlight on individual bubble rings rising toward the top
        sCol = mix(sCol, vec3(1.0, 0.86, 0.88), smoothstep(0.55, 0.96, sMap.b) * 0.55);

        // 4) Top surface: wet rosy-ruby slush crown + lacy blush-pink foam ring & floating bubble pockets
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float topA = atan(zjP.z, zjP.x);
          float topNoise = texture2D(uSemangkaTex, zjP.xz * 2.1 + vec2(0.5)).r;
          float pocketN  = texture2D(uSemangkaTex, zjP.xz * 1.4 + vec2(0.37, 0.61)).g;
          float microB   = fract(sin(dot(floor(zjP.xz * 210.0), vec2(12.9898, 78.233))) * 43758.5453);

          vec3 topValley = vec3(0.84, 0.055, 0.075);
          vec3 topSlush  = vec3(0.95, 0.19, 0.23);
          sCol = mix(topValley, topSlush, smoothstep(0.25, 0.82, topNoise));

          // Continuous lacy blush-pink foam ring hugging outer perimeter (12%–22% width)
          float ringWob = 0.76 + 0.06 * sin(topA * 4.0 + 1.1) + 0.04 * cos(topA * 7.0 - 0.5);
          float rimRing = smoothstep(ringWob, 0.96, rNorm) * (0.68 + 0.32 * smoothstep(0.35, 0.85, microB));
          // 3–4 organic scattered lacy bubble clusters resting on top of the ruby slush
          float dP1 = length(zjP.xz - vec2(0.11, 0.08)) / uR;
          float dP2 = length(zjP.xz - vec2(-0.14, 0.05)) / uR;
          float dP3 = length(zjP.xz - vec2(0.02, -0.15)) / uR;
          float pockets = max(
            1.0 - smoothstep(0.08, 0.28, dP1),
            max(1.0 - smoothstep(0.06, 0.24, dP2), 1.0 - smoothstep(0.06, 0.22, dP3))
          ) * (0.45 + 0.55 * smoothstep(0.32, 0.85, microB + pocketN * 0.3));

          float topFoam = clamp(rimRing * 0.92 + pockets * 0.82, 0.0, 0.95);
          vec3 topFoamCol = mix(vec3(0.96, 0.44, 0.48), vec3(1.0, 0.82, 0.85), smoothstep(0.4, 0.9, microB));
          sCol = mix(sCol, topFoamCol, topFoam);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, sCol, uSemangka);
      }
      if (uStroberi > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Creamy medium-thick whipped smoothie dynamics (damped, velvety wobble)
        float stSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.72), -0.9, 0.9);
        float stBreath = sin(uTime * 0.65 + angRad * 2.0) * 0.003;
        float uStDyn = fract(uWrap + stSlosh * 0.042 * smoothstep(0.06, 0.96, h));
        float hStDyn = clamp(h + stSlosh * 0.036 * cos(angRad) * smoothstep(0.06, 0.97, h) + stBreath * smoothstep(0.15, 0.96, h), 0.0, 1.0);
        vec4 stMap = texture2D(uStroberiTex, vec2(uStDyn, hStDyn));

        // 1) Homogeneous opaque creamy pastel strawberry-pink body (JBS-23 canonical palette)
        vec3 stFloor = vec3(0.46, 0.078, 0.098); // #B8525B thin base pooling (0–3%)
        vec3 stMid   = vec3(0.75, 0.235, 0.268); // #E2878F–#E68F96 creamy strawberry pink
        vec3 stUpper = vec3(0.84, 0.310, 0.345); // #EE939B–#F09CA3 softly lit upper body
        vec3 stCol = mix(stFloor, stMid, smoothstep(0.0, 0.055, hStDyn));
        stCol = mix(stCol, stUpper, smoothstep(0.55, 0.93, hStDyn));

        // 2) Uniform pinprick micro-aeration pores & velvety whipped froth texture (0–100%)
        vec3 stPore = vec3(0.58, 0.145, 0.175);  // #CE6E77 micro-bubble pit tint
        vec3 stMilk = vec3(0.92, 0.50, 0.53);    // #F7C2C6 milky aeration highlight
        float pitAmt = smoothstep(0.46, 0.14, stMap.r);
        float hiAmt  = smoothstep(0.54, 0.88, stMap.r);
        stCol = mix(stCol, stPore, pitAmt * 0.36);
        stCol = mix(stCol, stMilk, hiAmt * 0.28);

        // 3) Subtle soft-edged crushed berry-pulp flecks suspended inside creamy emulsion
        vec3 stBerry = vec3(0.58, 0.125, 0.165); // #CF6774 crushed strawberry flesh
        stCol = mix(stCol, stBerry, smoothstep(0.12, 0.88, stMap.a) * 0.38);

        // 4) Thin frothy collar at top meniscus (92%–100%) + clinging froth bubble rings
        vec3 stFoam = vec3(0.95, 0.56, 0.60);    // #F6B6BC frothy strawberry collar
        vec3 stCrest = vec3(0.985, 0.76, 0.79);  // #FCE0E3 bright micro-foam rim
        stCol = mix(stCol, mix(stFoam, stCrest, smoothstep(0.42, 0.92, stMap.g)), smoothstep(0.14, 0.84, stMap.g) * 0.68);

        // 5) Sparse golden-ochre strawberry seeds (achenes) on the wall
        vec3 seedRim  = vec3(0.26, 0.08, 0.008); // #8C5318 tiny amber outline
        vec3 seedCore = vec3(0.69, 0.33, 0.032); // #D89C32 golden-yellow achene
        stCol = mix(stCol, seedRim, smoothstep(0.16, 0.46, stMap.b) * 0.78);
        stCol = mix(stCol, seedCore, smoothstep(0.46, 0.84, stMap.b) * 0.92);

        // 6) Sculpted pillowy whipped-foam top crown (soft mounds + lacy perimeter ring + 4 floating seeds)
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float topA = atan(zjP.z, zjP.x);
          float topCream = texture2D(uStroberiTex, zjP.xz * 2.2 + vec2(0.5)).r;
          float topBubs  = texture2D(uStroberiTex, zjP.xz * 1.9 + vec2(0.21, 0.73)).g;
          float microP   = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);

          // Mirror the sculpted pillow folds from vertex dome to shade valleys vs peaks
          float f1 = sin(zjP.x * 13.5 + zjP.z * 8.0 + 0.6) * cos(zjP.z * 11.0 - zjP.x * 5.0 - 0.4);
          float f2 = sin(zjP.x * 21.0 - zjP.z * 17.0 + 1.9) * 0.42;
          float mound = clamp(0.5 + 0.44 * f1 + f2 * 0.25, 0.0, 1.0);

          vec3 tCrevice = vec3(0.71, 0.195, 0.235); // #DD7884 soft foam crevice
          vec3 tMid     = vec3(0.87, 0.34, 0.38);   // #F1949E–#F4A1AA foam mound
          vec3 tPeak    = vec3(0.97, 0.69, 0.72);   // #FDD7DB wet satin foam peak
          stCol = mix(tCrevice, tMid, smoothstep(0.12, 0.58, mound));
          stCol = mix(stCol, tPeak, smoothstep(0.52, 0.92, mound) * 0.82);

          // Velvety micro-foam pores & scattered glossy bubble patches across central mounds
          stCol = mix(stCol, tCrevice, smoothstep(0.45, 0.12, topCream) * 0.30);
          stCol = mix(stCol, vec3(0.985, 0.78, 0.81), smoothstep(0.62, 0.95, microP) * 0.32);

          // Distinct narrow perimeter ring of slightly larger lacy bubbles hugging inner plastic rim
          float rimWob = 0.80 + 0.04 * sin(topA * 5.0 + 0.8) + 0.025 * cos(topA * 9.0 - 0.3);
          float rimRing = smoothstep(rimWob, 0.96, rNorm);
          vec3 rimCol = mix(vec3(0.96, 0.60, 0.64), vec3(0.99, 0.82, 0.84), smoothstep(0.35, 0.88, microP + topBubs * 0.25));
          stCol = mix(stCol, rimCol, rimRing * 0.86);
          stCol = mix(stCol, tCrevice, rimRing * smoothstep(0.74, 0.94, fract(microP * 7.3)) * 0.28);

          // 4 sparse golden-ochre ovoid seeds resting on the top foam crown
          float ts = 0.0;
          vec2 p1 = zjP.xz - vec2(0.125, 0.085);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.011, length(vec2(p1.x * 0.78 + p1.y * 0.62, (-p1.x * 0.62 + p1.y * 0.78) * 1.65))));
          vec2 p2 = zjP.xz - vec2(-0.155, 0.045);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.0105, length(vec2(p2.x * 0.45 - p2.y * 0.89, (p2.x * 0.89 + p2.y * 0.45) * 1.6))));
          vec2 p3 = zjP.xz - vec2(0.035, -0.175);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.010, length(vec2(p3.x * 0.92 + p3.y * 0.38, (-p3.x * 0.38 + p3.y * 0.92) * 1.7))));
          vec2 p4 = zjP.xz - vec2(-0.075, -0.115);
          ts = max(ts, 1.0 - smoothstep(0.0038, 0.0098, length(vec2(p4.x * 0.65 - p4.y * 0.76, (p4.x * 0.76 + p4.y * 0.65) * 1.65))));
          stCol = mix(stCol, seedRim, smoothstep(0.14, 0.45, ts) * 0.82);
          stCol = mix(stCol, seedCore, smoothstep(0.45, 0.85, ts) * 0.94);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, stCol, uStroberi);
      }
      if (uAlpukat > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Heavy buttery avocado smoothie dynamics (slow, dense, minimal ripple)
        float aSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.88), -0.9, 0.9);
        float aBreath = sin(uTime * 0.52 + angRad * 2.0) * 0.002;
        float uADyn = fract(uWrap + aSlosh * 0.034 * smoothstep(0.06, 0.96, h));
        float hADyn = clamp(h + aSlosh * 0.028 * cos(angRad) * smoothstep(0.06, 0.97, h) + aBreath * smoothstep(0.15, 0.96, h), 0.0, 1.0);
        vec3 aMap = texture2D(uAlpukatTex, vec2(uADyn, hADyn)).rgb;

        // 1) Strictly preserve the current #BCCD5C base color; modulate tightly around diffuseColor.rgb
        vec3 aBase  = diffuseColor.rgb;
        vec3 aOlive = aBase * vec3(0.84, 0.88, 0.78);
        vec3 aCream = aBase * vec3(1.10, 1.08, 1.24);
        vec3 aCol   = mix(aOlive, aBase, smoothstep(0.0, 0.08, hADyn));
        aCol = mix(aCol, aOlive, smoothstep(0.46, 0.14, aMap.r) * 0.34);
        aCol = mix(aCol, aCream, smoothstep(0.54, 0.88, aMap.r) * 0.32);

        // 2) Very sparse tiny trapped wall air pinpricks (subtle dark-olive micro-dimples)
        aCol = mix(aCol, aBase * 0.74, smoothstep(0.22, 0.85, aMap.b) * 0.38);

        // 3) Thin rim-meniscus micro-bubble band (top ~3%–5%)
        vec3 aRimBub = mix(aBase * 1.18, vec3(0.84, 0.88, 0.56), 0.38);
        aCol = mix(aCol, aRimBub, smoothstep(0.18, 0.88, aMap.g) * 0.55);

        // 4) Top crown: self-supporting concentric pour swirl + velvety micro-pebble + pinhole dimples + delicate rim bubbles
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float topA = atan(zjP.z, zjP.x);
          float topGrain = texture2D(uAlpukatTex, zjP.xz * 2.3 + vec2(0.5)).r;
          float microP   = fract(sin(dot(floor(zjP.xz * 220.0), vec2(12.9898, 78.233))) * 43758.5453);

          // Mirror concentric pour swirl from zjTopDome to shade troughs vs creamy ridge crests
          float spiral = sin(rNorm * 19.0 - topA + 0.4 * sin(topA * 2.0));
          float ridge = 0.5 + 0.5 * spiral * smoothstep(0.05, 0.25, rNorm);
          aCol = mix(aOlive, aBase, smoothstep(0.15, 0.58, ridge));
          aCol = mix(aCol, aCream, smoothstep(0.55, 0.92, ridge) * 0.72);
          aCol = mix(aCol, aOlive, smoothstep(0.42, 0.12, topGrain) * 0.22);
          aCol = mix(aCol, aCream, smoothstep(0.62, 0.92, topGrain) * 0.18);

          // 4 sparse tiny popped-bubble pinhole dimples in shallow troughs
          float ph = 0.0;
          ph = max(ph, 1.0 - smoothstep(0.003, 0.009, length(zjP.xz - vec2(0.13, -0.08))));
          ph = max(ph, 1.0 - smoothstep(0.003, 0.0085, length(zjP.xz - vec2(-0.14, 0.09))));
          ph = max(ph, 1.0 - smoothstep(0.0025, 0.008, length(zjP.xz - vec2(0.04, 0.16))));
          ph = max(ph, 1.0 - smoothstep(0.0025, 0.0075, length(zjP.xz - vec2(-0.07, -0.15))));
          aCol = mix(aCol, aBase * 0.68, ph * 0.52);

          // Delicate ring of tiny pinprick bubbles hugging outer rim meniscus
          float rimRing = smoothstep(0.84, 0.97, rNorm);
          aCol = mix(aCol, aRimBub, rimRing * (0.45 + 0.45 * smoothstep(0.45, 0.92, microP)) * 0.62);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, aCol, uAlpukat);
      }
      if (uMangga > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Thick velvety ripe-mango puree dynamics (heavy, luscious, slow wobble)
        float mSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.85), -0.9, 0.9);
        float mBreath = sin(uTime * 0.56 + angRad * 2.0) * 0.0022;
        float uMDyn = fract(uWrap + mSlosh * 0.036 * smoothstep(0.06, 0.96, h));
        float hMDyn = clamp(h + mSlosh * 0.030 * cos(angRad) * smoothstep(0.06, 0.97, h) + mBreath * smoothstep(0.15, 0.96, h), 0.0, 1.0);
        vec3 mMap = texture2D(uManggaTex, vec2(uMDyn, hMDyn)).rgb;

        // 1) Rich saturated ripe-mango amber-orange body (JBS-16: deeper/warmer than Jeruk & Baby Mango)
        vec3 mDeep  = vec3(0.67, 0.155, 0.002); // #D87203 deep ripe-mango base
        vec3 mMid   = vec3(0.91, 0.305, 0.004); // #F69804 saturated mango-orange
        vec3 mUpper = vec3(0.98, 0.445, 0.011); // #FFB614 warm luminous upper mango
        vec3 mCol = mix(mDeep, mMid, smoothstep(0.0, 0.32, hMDyn));
        mCol = mix(mCol, mUpper, smoothstep(0.62, 0.96, hMDyn));

        // 2) Silky dense puree pocket mottling + ultra-fine mango fiber micro-grain (±6% organic variance)
        vec3 mPocketDark = vec3(0.76, 0.215, 0.002);
        vec3 mPocketLit  = vec3(0.99, 0.505, 0.018);
        mCol = mix(mCol, mPocketDark, smoothstep(0.46, 0.14, mMap.r) * 0.34);
        mCol = mix(mCol, mPocketLit, smoothstep(0.54, 0.88, mMap.r) * 0.30);

        // 3) Sparse tiny wall pinprick bubbles (no frothy striations)
        mCol = mix(mCol, vec3(0.62, 0.14, 0.001), smoothstep(0.22, 0.85, mMap.b) * 0.35);

        // 4) Razor-thin golden-amber micro-bubble meniscus ring (never milky white)
        vec3 mRimGold = vec3(1.0, 0.69, 0.14); // #FFD966 golden specular bubble rim
        mCol = mix(mCol, mRimGold, smoothstep(0.20, 0.88, mMap.g) * 0.52);

        // 5) Clean, plain glossy mango puree surface (no swirl ridges) + subtle golden meniscus rim
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float topPuree = texture2D(uManggaTex, zjP.xz * 2.2 + vec2(0.5)).r;
          float microP   = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);

          mCol = mix(mMid, mUpper, 0.42 + smoothstep(0.25, 0.85, topPuree) * 0.22);
          mCol = mix(mCol, mPocketDark, smoothstep(0.42, 0.14, topPuree) * 0.16);

          // Subtle golden micro-bubble meniscus ring hugging inner cup rim
          float rimRing = smoothstep(0.86, 0.98, rNorm);
          mCol = mix(mCol, vec3(1.0, 0.78, 0.26), rimRing * (0.35 + 0.45 * smoothstep(0.45, 0.9, microP)) * 0.55);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, mCol, uMangga);
      }
      if (uNaga > 0.001) {
        float h = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
        float angRad = atan(zjP.z, zjP.x);
        float uWrap = fract(angRad / 6.2831853 + 0.5);

        // Very high viscosity sorbet-puree dynamics (thick, damped, static seed suspension)
        float nSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.88), -0.9, 0.9);
        float nBreath = sin(uTime * 0.52 + angRad * 2.0) * 0.002;
        float uNDyn = fract(uWrap + nSlosh * 0.034 * smoothstep(0.06, 0.96, h));
        float hNDyn = clamp(h + nSlosh * 0.028 * cos(angRad) * smoothstep(0.06, 0.97, h) + nBreath * smoothstep(0.15, 0.96, h), 0.0, 1.0);
        vec4 nMap = texture2D(uNagaTex, vec2(uNDyn, hNDyn));

        // 1) Vivid electric magenta-fuchsia body (JBS-19 canonical palette; NOT neon purple)
        vec3 nBase  = vec3(0.28, 0.001, 0.052);  // #8F0442 base contact shadow
        vec3 nLower = vec3(0.58, 0.002, 0.102);  // #C8065A lower crimson-magenta
        vec3 nMid   = vec3(0.78, 0.004, 0.152);  // #E40C6C vivid core magenta
        vec3 nUpper = vec3(0.89, 0.012, 0.205);  // #F2187A lit upper magenta
        vec3 nCol = mix(nBase, nLower, smoothstep(0.0, 0.08, hNDyn));
        nCol = mix(nCol, nMid, smoothstep(0.08, 0.42, hNDyn));
        nCol = mix(nCol, nUpper, smoothstep(0.65, 0.96, hNDyn));

        // 2) Finely granulated velvety dragonfruit pulp / micro-slush grain
        vec3 nCrim  = vec3(0.46, 0.002, 0.082);  // #B60650 deeper crimson micro-pocket
        vec3 nFleck = vec3(0.93, 0.048, 0.300);  // #F63E94 lighter magenta fleck
        nCol = mix(nCol, nCrim, smoothstep(0.45, 0.12, nMap.r) * 0.38);
        nCol = mix(nCol, nFleck, smoothstep(0.56, 0.90, nMap.r) * 0.30);

        // 3) Subtle subsurface depth-faded ghost seeds only (sparse soft berry-maroon, zero harsh black seeds)
        vec3 nGhost = vec3(0.18, 0.001, 0.042);  // #7A053B soft subsurface seed
        nCol = mix(nCol, nGhost, smoothstep(0.16, 0.88, nMap.a) * 0.36);

        // 4) Thin beaded pink meniscus collar (~2%–3% height, pink-tinted, never pure white)
        vec3 nFoamPink = vec3(0.95, 0.22, 0.50); // #F97DB8 frothy pink crest
        nCol = mix(nCol, nFoamPink, smoothstep(0.18, 0.88, nMap.g) * 0.72);

        // 5) Sculpted glossy magenta crown (swirl ridges + narrow pink bubble ring + 2 faint subsurface seeds)
        if (zjP.y > uYT - 0.003) {
          float rNorm = length(zjP.xz) / uR;
          float topA = atan(zjP.z, zjP.x);
          float topGrain = texture2D(uNagaTex, zjP.xz * 2.2 + vec2(0.5)).r;
          float microP   = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);

          float ridge = 0.5 + 0.5 * sin(rNorm * 17.5 - topA + 0.45 * sin(zjP.x * 10.0 + zjP.z * 8.0));
          vec3 tVal  = vec3(0.48, 0.002, 0.082); // #B80550 glossy crimson valley
          vec3 tMid  = vec3(0.79, 0.005, 0.155); // #E40C6C vibrant magenta slope
          vec3 tPeak = vec3(0.92, 0.025, 0.245); // #F22280 raised mound face
          nCol = mix(tVal, tMid, smoothstep(0.14, 0.55, ridge));
          nCol = mix(nCol, tPeak, smoothstep(0.52, 0.92, ridge) * 0.82);
          nCol = mix(nCol, tVal, smoothstep(0.42, 0.12, topGrain) * 0.24);

          // Narrow pink micro-bubble perimeter ring (~4%–6% width) + 3 small valley bubble clusters
          float rimRing = smoothstep(0.85, 0.97, rNorm);
          float c1 = 1.0 - smoothstep(0.05, 0.18, length(zjP.xz - vec2(0.19, 0.14)) / uR);
          float c2 = 1.0 - smoothstep(0.04, 0.16, length(zjP.xz - vec2(-0.21, -0.09)) / uR);
          float c3 = 1.0 - smoothstep(0.04, 0.15, length(zjP.xz - vec2(0.05, -0.22)) / uR);
          float topFoam = clamp(rimRing * 0.88 + max(c1, max(c2, c3)) * 0.65, 0.0, 0.92);
          vec3 tFoamCol = mix(vec3(0.92, 0.16, 0.44), vec3(0.98, 0.46, 0.68), smoothstep(0.35, 0.88, microP));
          nCol = mix(nCol, tFoamCol, topFoam * (0.48 + 0.52 * smoothstep(0.35, 0.88, microP)));

          // 2 faint soft-edged subsurface seeds beneath the glossy magenta surface
          float ts = 0.0;
          vec2 q1 = zjP.xz - vec2(0.11, 0.075);
          ts = max(ts, 1.0 - smoothstep(0.002, 0.013, length(vec2(q1.x * 0.82 + q1.y * 0.57, (-q1.x * 0.57 + q1.y * 0.82) * 1.6))));
          vec2 q2 = zjP.xz - vec2(-0.135, -0.065);
          ts = max(ts, 1.0 - smoothstep(0.002, 0.0125, length(vec2(q2.x * 0.42 - q2.y * 0.91, (q2.x * 0.91 + q2.y * 0.42) * 1.55))));
          nCol = mix(nCol, nGhost, smoothstep(0.15, 0.85, ts) * 0.34);
        }

        diffuseColor.rgb = mix(diffuseColor.rgb, nCol, uNaga);
      }`
			)
			.replace(
				'#include <emissivemap_fragment>',
				`#include <emissivemap_fragment>
      float zjCustom = clamp(uMilo + uWhip + uJeruk + uSemangka + uStroberi + uAlpukat + uMangga + uNaga, 0.0, 1.0);
      if (zjCustom > 0.001) {
        float emK = mix(0.115, 0.16, clamp(uJeruk + uSemangka, 0.0, 1.0));
        emK = mix(emK, 0.14, clamp(uAlpukat + uMangga * 0.7 + uNaga * 0.85, 0.0, 1.0));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, diffuseColor.rgb * emK, zjCustom);
      }`
			);
	};
	const redMat = new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		color: 0xd8141e,
		roughness: 0.3,
		clearcoat: 0.6,
		clearcoatRoughness: 0.12,
		envMapIntensity: 1.2
	});
	const logoTex = new THREE.TextureLoader().load('/home/img/lockup-print.webp', (t) => {
		t.flipY = false;
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = renderer.capabilities.getMaxAnisotropy();
		t.needsUpdate = true;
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

	/* a real photo studio (Poly Haven “studio_small_09”, CC0) lights the drink, the plug and the print.
   The clear plastic keeps the dark studio above: that is how clear plastic is shot, crisp strips on black */
	const photoStudio = assets.makeEnvironment(renderer, studioPixels);
	{
		const rot = new THREE.Euler(0, THREE.MathUtils.degToRad(ENV_YAW), 0);
		for (const [m, k] of [
			[juiceMat, 0.55],
			[redMat, 0.9],
			[logoMat, 0.5],
			[babyWhipMat, 0.55],
			[babyCheeseMat, 0.5],
			[mangoCubeMat, 1.35]
		]) {
			m.envMap = photoStudio.texture;
			m.envMapIntensity = k;
			if (m.envMapRotation) m.envMapRotation.copy(rot);
			m.needsUpdate = true;
		}
	}
	/* rig: pivot (screen position, tilt in the page, scale) > tilt (we look slightly down on the lid) > spin > model */
	const pivot = new THREE.Group(),
		tilt = new THREE.Group(),
		spin = new THREE.Group(),
		model = new THREE.Group();
	pivot.add(tilt);
	tilt.add(spin);
	spin.add(model);
	scene.add(pivot);
	tilt.rotation.x = THREE.MathUtils.degToRad(15);
	/* the sun of this little studio rides with the cup (so its shadows scale with it) but does not turn with it:
   the plug, its strap and the lid boss cast real soft shadows on the drink, and the cup casts one on the floor */
	const sun = new THREE.DirectionalLight(0xfffaf2, 1.0);
	sun.position.set(-0.7, 3.2, 1.1);
	sun.target.position.set(0, 0.7, 0);
	sun.castShadow = true;
	sun.shadow.mapSize.set(512, 512);
	sun.shadow.radius = 4;
	sun.shadow.bias = -0.0004;
	sun.shadow.blurSamples = 5;
	renderer.shadowMap.autoUpdate = false; // the shadow is redrawn only when the cup really moves (see tick)
	tilt.add(sun);
	tilt.add(sun.target);
	const floor = new THREE.Mesh(
		new THREE.PlaneGeometry(3, 3),
		new THREE.ShadowMaterial({ opacity: 0.14, color: 0x241a20 })
	);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	floor.renderOrder = -2;

	/* soft contact shadow under the cup */
	const sh = document.createElement('canvas');
	sh.width = sh.height = 128;
	{
		const g = sh.getContext('2d'),
			gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
		gr.addColorStop(0, 'rgba(36,26,32,.55)');
		gr.addColorStop(0.55, 'rgba(36,26,32,.18)');
		gr.addColorStop(1, 'rgba(36,26,32,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 128, 128);
	}
	const shadow = new THREE.Mesh(
		new THREE.PlaneGeometry(1.25, 1.25),
		new THREE.MeshBasicMaterial({
			map: new THREE.CanvasTexture(sh),
			transparent: true,
			depthWrite: false
		})
	);
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.y = 0.002;
	shadow.renderOrder = -1;

	let ready = false,
		fit = { h: 1, cy: 0 };
	new GLTFLoader().parse(
		MODEL_BUF,
		'',
		(g) => {
			if (shim.dead) return;
			const parts = [];
			g.scene.traverse((o) => {
				if (o.isMesh) parts.push(o);
			});
			for (const o of parts) {
				const n = o.name,
					col = o.geometry.attributes.color;
				if (col) {
					// baked AO: normalise per part, keep it gentle (contact darkening, not a dirty look)
					let mx = 1e-3;
					for (let i = 0; i < col.count; i++) mx = Math.max(mx, col.getX(i));
					const k = n === 'Juice' ? 0.15 : n === 'Plug' || n === 'Strap' || n === 'Boss' ? 0.5 : 0;
					for (let i = 0; i < col.count; i++) {
						const a = 1 - k + k * Math.min(1, col.getX(i) / mx);
						col.setXYZ(i, a, a, a);
					}
					col.needsUpdate = true;
				} else if (n !== 'Logo') {
					const w = new Float32Array(o.geometry.attributes.position.count * 3).fill(1);
					o.geometry.setAttribute('color', new THREE.BufferAttribute(w, 3));
				}
				if (n === 'Juice') {
					o.visible = false;
				} // replaced by the live liquid below
				else if (n === 'Logo') {
					o.material = logoMat;
					o.renderOrder = 2;
				} else if (n === 'Plug' || n === 'Strap') {
					o.material = redMat;
					o.renderOrder = 1;
				} else {
					const isLid = n !== 'Cup';
					o.material = plasticGloss(isLid ? 0.16 : 0.11, isLid ? 0.5 : 0.55);
					o.renderOrder = 4;
					const film = new THREE.Mesh(
						o.geometry,
						plasticFilm(
							isLid ? 0.24 : 0.04,
							n === 'Lid',
							n === 'Lid' || n === 'Cup' ? o.scale.y : 0,
							n === 'Lid' || n === 'Cup' ? o.position.y : 0
						)
					);
					film.position.copy(o.position);
					film.quaternion.copy(o.quaternion);
					film.scale.copy(o.scale);
					film.renderOrder = 3;
					o.parent.add(film);
				}
			}
			const lg = liquidGeometry();
			{
				const P = lg.attributes.position,
					C = lg.attributes.color;
				for (let i = 0; i < P.count; i++) {
					const t = Math.min(1, Math.max(0, (P.getY(i) - LQ.Y0) / (LQ.YT - LQ.Y0)));
					const k = 0.8 + 0.2 * t * t * (3 - 2 * t);
					C.setXYZ(i, k, k, k);
				}
				C.needsUpdate = true;
			}
			const liquid = new THREE.Mesh(lg, juiceMat);
			liquid.renderOrder = 0;
			g.scene.add(liquid);
			g.scene.add(toppings);
			g.scene.rotation.y = 0.09; // printed lockup faces the viewer at rest
			model.add(g.scene);
			model.add(shadow);
			g.scene.traverse((o) => {
				if (!o.isMesh) return;
				if (/^(Plug|Strap|Boss|Ring)/.test(o.name) && !o.material.transparent) o.castShadow = true;
				if (o.material === juiceMat) {
					o.castShadow = true;
					o.receiveShadow = true;
				}
			});
			// centre on the visual box (as seen through the tilt) so the page's slot centre = cup centre
			const box = new THREE.Box3().setFromObject(g.scene);
			model.position.y = -(box.min.y + box.max.y) / 2;
			tilt.updateMatrixWorld(true);
			const vb = new THREE.Box3().setFromObject(tilt);
			fit.h = vb.max.y - vb.min.y;
			fit.cy = (vb.max.y + vb.min.y) / 2;
			model.add(floor); // after measuring, so the floor does not change the fit
			// Pre-compile all PBR/shadow shaders asynchronously before revealing #cup3d
			// so ANGLE/D3D11 never stalls the main thread for seconds on the first render frame.
			void renderer
				.compileAsync(scene, cam)
				.catch(() => {})
				.then(() => {
					if (shim.dead) return;
					ready = true;
					ZJ.cup3d.ready = true;
					ZJ.wakeCup?.();
					ZJ.cup3d.flavor(ZJ.flavor || 'alpukat', true);
				});
		},
		(e) => {
			console.warn('cup3d', e);
			canvas.remove();
		}
	);

	/* placement from the page (CSS px): centre, box height the cup should fill, page tilt (deg), opacity */
	let want = { x: innerWidth * 0.7, y: innerHeight * 0.6, h: 0, r: 0, o: 0 };
	const target = new THREE.Color(FLAV.alpukat);
	ZJ.cup3d = {
		ready: false,
		place(x, y, h, r, o) {
			want.x = x;
			want.y = y;
			want.h = h;
			want.r = r;
			want.o = o;
			wake();
		},
		sync(now) {
			if (!ready || document.hidden) return;
			if (frameRequest) {
				window.cancelAnimationFrame(frameRequest);
				frameRequest = 0;
			}
			tick(now);
		},
		flavor(k, now, soft) {
			if (!FLAV[k]) return;
			target.set(FLAV[k]);
			setTopping(k);
			if (now) {
				juiceMat.color.copy(target);
				juiceU.uMilo.value = topWant.milo;
				juiceU.uWhip.value = topWant.whip;
				juiceU.uJeruk.value = topWant.jeruk;
				juiceU.uSemangka.value = topWant.semangka;
				juiceU.uStroberi.value = topWant.stroberi;
				juiceU.uAlpukat.value = topWant.alpukat;
				juiceU.uMangga.value = topWant.mangga;
				juiceU.uNaga.value = topWant.naga;
				kocokTop.visible = topWant.milo > 0.01;
				kocokTop.scale.y = Math.max(0.001, topWant.milo);
				kocokTop.position.y = LQ.YT * (1 - kocokTop.scale.y);
				babyTop.visible = topWant.whip > 0.01;
				babyTop.scale.y = Math.max(0.001, topWant.whip);
				babyTop.position.y = LQ.YT * (1 - babyTop.scale.y);
			} else if (!reduce && !soft) ang -= Math.PI * 2;
			wake();
		}
	};

	/* turning: one full turn on load, then scroll and drag (with a little inertia), and a slow sway at rest */
	let drag = 0,
		dragV = 0,
		down = null,
		ang = reduce ? 0 : -Math.PI * 2;
	const hero = document.querySelector('.hero');
	if (hero) {
		hero.addEventListener('pointerdown', (e) => {
			if (e.target.closest('a,button')) return;
			down = { x: e.clientX, d: drag };
			dragV = 0;
		});
		addEventListener(
			'pointermove',
			(e) => {
				if (!down) return;
				const nd = down.d + (e.clientX - down.x) * 0.012;
				dragV = nd - drag;
				drag = nd;
			},
			{ passive: true }
		);
		addEventListener('pointerup', () => {
			down = null;
		});
		addEventListener('pointercancel', () => {
			down = null;
		});
	}

	let heroHeight = innerHeight;
	const heroLayout = new ResizeObserver(() => {
		heroHeight = hero?.offsetHeight || innerHeight;
	});
	if (hero) heroLayout.observe(hero);
	shim.onDestroy(() => heroLayout.disconnect());

	let prevScissor = null;
	function resize() {
		heroHeight = hero?.offsetHeight || innerHeight;
		renderer.setSize(innerWidth, innerHeight, false);
		renderer.setScissorTest(false);
		renderer.clear();
		prevScissor = null;
		const D = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
		cam.aspect = innerWidth / innerHeight;
		cam.near = D * 0.2;
		cam.far = D * 4;
		cam.position.set(innerWidth / 2, -innerHeight / 2, D);
		cam.lookAt(innerWidth / 2, -innerHeight / 2, 0);
		cam.updateProjectionMatrix();
	}
	resize();
	addEventListener('resize', () => {
		resize();
		wake();
	});

	const t0 = performance.now();
	let last = null,
		prevAng = null,
		slosh = 0,
		sloshV = 0,
		heavySlosh = 0,
		heavySloshV = 0,
		avoSlosh = 0,
		avoSloshV = 0,
		paintedOpacity = -1,
		canvasVisible = true,
		frameRequest = 0,
		frame = 0;
	const seen = { x: 0, y: 0, h: 0, o: 0, s: 0, ang: NaN, slosh: NaN, pitch: NaN };
	function wake() {
		if (ready && !frameRequest && !document.hidden) frameRequest = requestAnimationFrame(tick);
	}
	docAdd('visibilitychange', () => {
		last = null;
		wake();
	});
	function tick(now) {
		frameRequest = 0;
		if (document.hidden) return;
		const showCanvas = want.o >= 0.01;
		if (showCanvas !== canvasVisible) {
			canvas.style.visibility = showCanvas ? 'visible' : 'hidden';
			canvasVisible = showCanvas;
			if (!showCanvas) prevScissor = null;
		}
		if (want.o !== paintedOpacity) {
			canvas.style.opacity = String(want.o);
			paintedOpacity = want.o;
		}
		if (!showCanvas) {
			last = prevAng = null;
			slosh = sloshV = heavySlosh = heavySloshV = avoSlosh = avoSloshV = 0;
			return;
		}
		wake();
		const dt = last === null ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!down) {
			drag += dragV * (dt * 60);
			dragV *= Math.pow(0.93, dt * 60);
			if (Math.abs(dragV) < 1e-4) dragV = 0;
			// let go: it finds its way back to the logo facing you
			if (!dragV) {
				const home = Math.round(drag / (Math.PI * 2)) * Math.PI * 2;
				drag += (home - drag) * (1 - Math.exp(-dt * 1.6));
			}
		}
		const sway = reduce ? 0 : Math.sin(((now - t0) / 1000) * 0.7) * 0.07;
		// one full turn while the hero scrolls away, so it faces front again in the next sections
		const goal = Math.PI * 2 * Math.min(1, Math.max(0, scrollY / heroHeight)) + drag + sway;
		ang += (goal - ang) * (1 - Math.exp(-dt * (reduce ? 60 : 3.2)));
		spin.rotation.y = ang;
		// liquid: a damped spring driven by how fast the cup turns, plus a slow flow of the cream streaks
		const vel = prevAng === null ? 0 : (ang - prevAng) / Math.max(dt, 1e-3);
		prevAng = ang;
		if (!reduce) {
			const drive = Math.max(-6, Math.min(6, vel));
			sloshV += ((drive * 0.22 - slosh) * 22 - sloshV * 3.2) * dt;
			slosh += sloshV * dt;
			// Heavy viscous springs for thick milk/slush and denser mashed avocado (slow, weighty, overdamped)
			heavySloshV += ((drive * 0.26 - heavySlosh) * 7.2 - heavySloshV * 4.1) * dt;
			heavySlosh += heavySloshV * dt;
			avoSloshV += ((drive * 0.22 - avoSlosh) * 4.2 - avoSloshV * 4.8) * dt;
			avoSlosh += avoSloshV * dt;
		}
		const clampSlosh = Math.max(-0.9, Math.min(0.9, slosh));
		const clampHeavy = Math.max(-0.9, Math.min(0.9, heavySlosh));
		const clampAvo = Math.max(-0.9, Math.min(0.9, avoSlosh));
		juiceU.uSlosh.value = clampSlosh;
		juiceU.uHeavySlosh.value = clampHeavy;
		juiceU.uAvoSlosh.value = clampAvo;
		juiceU.uTime.value = reduce ? 0 : (now - t0) / 1000;

		juiceMat.color.lerp(target, Math.min(1, dt * 6));
		{
			const f = Math.min(1, dt * 4);
			juiceU.uMilo.value += (topWant.milo - juiceU.uMilo.value) * f;
			const mv = juiceU.uMilo.value;
			kocokTop.visible = mv > 0.01;
			if (kocokTop.visible) {
				const topBob = reduce ? 0 : Math.sin(juiceU.uTime.value * 0.48) * 0.002 * mv;
				const topTilt = clampHeavy * 0.056 * mv;
				kocokTop.scale.y = mv;
				kocokTop.rotation.z = topTilt;
				// Pivot tilt cleanly around liquid surface centre (0, LQ.YT, 0) so rim never drifts laterally
				kocokTop.position.x = Math.sin(topTilt) * LQ.YT * mv;
				kocokTop.position.y = LQ.YT * (1 - Math.cos(topTilt) * mv) + topBob;
			}
			juiceU.uWhip.value += (topWant.whip - juiceU.uWhip.value) * f;
			juiceU.uJeruk.value += (topWant.jeruk - juiceU.uJeruk.value) * f;
			juiceU.uSemangka.value += (topWant.semangka - juiceU.uSemangka.value) * f;
			juiceU.uStroberi.value += (topWant.stroberi - juiceU.uStroberi.value) * f;
			juiceU.uAlpukat.value += (topWant.alpukat - juiceU.uAlpukat.value) * f;
			juiceU.uMangga.value += (topWant.mangga - juiceU.uMangga.value) * f;
			juiceU.uNaga.value += (topWant.naga - juiceU.uNaga.value) * f;
			const wv = juiceU.uWhip.value;
			babyTop.visible = wv > 0.01;
			if (babyTop.visible) {
				const bBob = reduce ? 0 : Math.sin(juiceU.uTime.value * 0.45) * 0.002 * wv;
				const bTilt = clampHeavy * 0.052 * wv;
				babyTop.scale.y = wv;
				babyTop.rotation.z = bTilt;
				babyTop.position.x = Math.sin(bTilt) * LQ.YT * wv;
				babyTop.position.y = LQ.YT * (1 - Math.cos(bTilt) * wv) + bBob;
			}
		}
		juiceMat.emissive.copy(juiceMat.color);

		const s = want.h > 0 ? (want.h * 0.97) / fit.h : 0.0001;
		pivot.position.set(want.x, -want.y - fit.cy * s, 0);
		pivot.scale.setScalar(s);
		{
			const c = sun.shadow.camera,
				e = 1.3 * s;
			if (Math.abs(c.right - e) > 1e-3) {
				c.left = -e;
				c.right = e;
				c.top = e;
				c.bottom = -e;
				c.near = 0.05 * s;
				c.far = 6 * s;
				c.updateProjectionMatrix();
				sun.shadow.normalBias = 0.01 * s;
			}
		}
		pivot.rotation.z = -THREE.MathUtils.degToRad(want.r);
		// draw only what changes: full rate while the cup turns, moves or changes colour; half rate while it only breathes
		frame++;
		const moved =
			Math.abs(want.x - seen.x) + Math.abs(want.y - seen.y) + Math.abs(want.h - seen.h) > 0.8 ||
			Math.abs(want.o - seen.o) > 0.004;
		const tint =
			Math.abs(juiceMat.color.r - target.r) +
				Math.abs(juiceMat.color.g - target.g) +
				Math.abs(juiceMat.color.b - target.b) >
			0.004;
		const busy =
			moved ||
			tint ||
			Math.abs(vel) > 0.12 ||
			Math.abs(sloshV) > 0.02 ||
			Math.abs(heavySloshV) > 0.015 ||
			Math.abs(avoSloshV) > 0.015 ||
			down ||
			frame < 2;
		if (!busy && frame & 1) return;
		// Sun is attached to tilt (local to pivot), so only spin, scale, pitch, or liquid slosh change the shadow.
		const shadowDirty =
			frame === 1 ||
			Math.abs(ang - seen.ang) > 0.035 ||
			Math.abs(tilt.rotation.x - seen.pitch) > 0.02 ||
			Math.abs(s - seen.s) > 0.005 ||
			Math.abs(slosh - seen.slosh) > 0.05;
		if (shadowDirty) {
			renderer.shadowMap.needsUpdate = true;
			seen.ang = ang;
			seen.pitch = tilt.rotation.x;
			seen.s = s;
			seen.slosh = slosh;
		}
		seen.x = want.x;
		seen.y = want.y;
		seen.h = want.h;
		seen.o = want.o;

		// Scissor rendering: shade only the cup + floor shadow region (unioned with previous bounds for clean clear).
		const halfW = Math.max(want.h * 0.56, 160);
		const topPad = Math.max(want.h * 0.56, 160);
		const botPad = Math.max(want.h * 0.6, 170);
		const x0 = Math.max(0, Math.floor(want.x - halfW));
		const x1 = Math.min(innerWidth, Math.ceil(want.x + halfW));
		const yTop = Math.max(0, Math.floor(want.y - topPad));
		const yBot = Math.min(innerHeight, Math.ceil(want.y + botPad));
		const y0 = Math.max(0, innerHeight - yBot);
		const y1 = Math.min(innerHeight, innerHeight - yTop);
		const ux0 = prevScissor ? Math.min(x0, prevScissor.x0) : 0;
		const uy0 = prevScissor ? Math.min(y0, prevScissor.y0) : 0;
		const ux1 = prevScissor ? Math.max(x1, prevScissor.x1) : innerWidth;
		const uy1 = prevScissor ? Math.max(y1, prevScissor.y1) : innerHeight;
		if (ux1 > ux0 && uy1 > uy0) {
			renderer.setScissorTest(true);
			renderer.setScissor(ux0, uy0, ux1 - ux0, uy1 - uy0);
			renderer.render(scene, cam);
		}
		prevScissor = { x0, y0, x1, y1 };
		if (frame === 1) shim.root.classList.add('gl3d');
	}
	shim.onDestroy(() => {
		try {
			delete ZJ.cup3d;
			pulpNoiseTex.dispose();
			kocokTex.dispose();
			babyTex.dispose();
			jerukTex.dispose();
			semangkaTex.dispose();
			stroberiTex.dispose();
			alpukatTex.dispose();
			manggaTex.dispose();
			nagaTex.dispose();
			miloBumpTex.dispose();
			darkStudio.dispose();
			photoStudio.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			shim.root.classList.remove('gl3d');
		} catch (e) {}
	});
}
