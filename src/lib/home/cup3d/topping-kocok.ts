import * as THREE from 'three';

function createMiloBumpTex(): THREE.DataTexture {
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
	const sample = (x: number, y: number, freq: number) => {
		const fx = (((x * freq) % G) + G) % G;
		const fy = (((y * freq) % G) + G) % G;
		const x0 = Math.floor(fx);
		const y0 = Math.floor(fy);
		const x1 = (x0 + 1) % G;
		const y1 = (y0 + 1) % G;
		const tx = fx - x0;
		const ty = fy - y0;
		const sx = tx * tx * (3 - 2 * tx);
		const sy = ty * ty * (3 - 2 * ty);
		const a = grid[y0 * G + x0] * (1 - sx) + grid[y0 * G + x1] * sx;
		const b = grid[y1 * G + x0] * (1 - sx) + grid[y1 * G + x1] * sx;
		return a * (1 - sy) + b * sy;
	};
	for (let y = 0; y < N; y++) {
		for (let x = 0; x < N; x++) {
			const h = sample(x, y, 2.4) * 0.3 + next() * 0.7;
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
}

function createMiloNoise(): (x: number, z: number) => number {
	const G = 48;
	const g = new Float32Array(G * G);
	let s = 77123;
	for (let i = 0; i < G * G; i++) {
		s = (s * 1664525 + 1013904223) >>> 0;
		g[i] = s / 4294967296;
	}
	const n2 = (u: number, v: number) => {
		const gx = ((u % G) + G) % G;
		const gy = ((v % G) + G) % G;
		const x0 = Math.floor(gx);
		const y0 = Math.floor(gy);
		const x1 = (x0 + 1) % G;
		const y1 = (y0 + 1) % G;
		const tx = gx - x0;
		const ty = gy - y0;
		const sx = tx * tx * (3 - 2 * tx);
		const sy = ty * ty * (3 - 2 * ty);
		const a = g[y0 * G + x0] * (1 - sx) + g[y0 * G + x1] * sx;
		const b = g[y1 * G + x0] * (1 - sx) + g[y1 * G + x1] * sx;
		return a * (1 - sy) + b * sy - 0.5;
	};
	return (x, z) => {
		const u = x * 7.5 + 11.3;
		const v = z * 7.5 + 17.9;
		return (
			n2(u, v) * 0.52 +
			n2(u * 2.15 + 4.1, v * 2.15 - 2.7) * 0.28 +
			n2(u * 4.6 - 7.3, v * 4.6 + 5.2) * 0.14 +
			n2(u * 9.5 + 1.9, v * 9.5 - 6.4) * 0.06
		);
	};
}

export function populateKocokTop(
	kocokTop: THREE.Group,
	miloR: number,
	yTop: number
): THREE.DataTexture {
	const MILO_COLOR = 0xa96840;
	const miloBumpTex = createMiloBumpTex();
	const miloNoise = createMiloNoise();
	const miloMat = new THREE.MeshStandardMaterial({
		color: MILO_COLOR,
		roughness: 1.0,
		metalness: 0,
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
	const miloHeightAt = (x: number, z: number) => {
		const a = Math.atan2(z, x);
		const rimWarp = 1 + 0.012 * Math.sin(a * 3 + 0.8) + 0.008 * Math.cos(a * 5 - 1.4);
		const rn = Math.min(1, Math.hypot(x, z) / (miloR * rimWarp));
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
		const shelf = 0.036 * edgeMask + 0.022 * coreMask;
		const crag = miloNoise(x, z) * 0.042 * (0.28 + 0.72 * edgeMask);
		const fine =
			(Math.sin(x * 78 + z * 61) * Math.cos(z * 83 - x * 59) * 0.004 +
				Math.sin(x * 145 - z * 132) * 0.002) *
			edgeMask;
		return yTop - 0.001 + Math.max(0, scoops * coreMask + shelf + crag + fine);
	};

	const miloMound = (() => {
		const RS = 84;
		const RR = 30;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const pushV = (x: number, z: number) => {
			pos.push(x, miloHeightAt(x, z), z);
			uv.push(x / (miloR * 2) + 0.5, z / (miloR * 2) + 0.5);
		};
		pushV(0, 0);
		for (let k = 1; k <= RR; k++) {
			const r = (miloR * k) / RR;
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
		const baseGeo = new THREE.TetrahedronGeometry(1, 0);
		const bp = baseGeo.attributes.position;
		const bCount = bp.count;
		const N = 1200;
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
			const rn = Math.pow((i + 0.5) / N, 0.52) * 0.99;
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

	const iceMat = new THREE.MeshStandardMaterial({
		color: 0xd8ecff,
		roughness: 0.04,
		metalness: 0.08,
		envMapIntensity: 2.6,
		transparent: true,
		opacity: 0.32,
		depthWrite: false
	});
	const miloIce = new THREE.Group();
	const cubeGeo = new THREE.BoxGeometry(0.11, 0.082, 0.095, 2, 2, 2);
	const p = cubeGeo.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i);
		const y = p.getY(i);
		const z = p.getZ(i);
		const k = 1 - 0.18 * ((Math.abs(x) / 0.055) * (Math.abs(y) / 0.041) * (Math.abs(z) / 0.0475));
		p.setXYZ(i, x * k, y * k, z * k);
	}
	cubeGeo.computeVertexNormals();
	for (const c of [
		{ a: 0.65, r: 0.74, rx: 0.25, ry: 0.4, rz: -0.18, s: 1.0 },
		{ a: 2.35, r: 0.76, rx: -0.2, ry: 1.1, rz: 0.25, s: 0.94 },
		{ a: 4.15, r: 0.73, rx: 0.16, ry: 2.2, rz: -0.22, s: 0.9 }
	]) {
		const m = new THREE.Mesh(cubeGeo, iceMat);
		m.position.set(Math.cos(c.a) * miloR * c.r, yTop + 0.02, Math.sin(c.a) * miloR * c.r);
		m.rotation.set(c.rx, c.ry, c.rz);
		m.scale.setScalar(c.s);
		m.renderOrder = 0;
		miloIce.add(m);
	}
	kocokTop.add(miloMound, miloCrumbs, miloIce);
	return miloBumpTex;
}
