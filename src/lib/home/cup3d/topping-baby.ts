import * as THREE from 'three';
import type { EnvTarget } from '../types.ts';
import { createBabyMangoCubes } from './topping-baby-cubes.ts';

function buildWhip(babyR: number, yTop: number, mat: THREE.Material): THREE.Mesh {
	const RS = 72;
	const RR = 20;
	const pos: number[] = [];
	const idx: number[] = [];
	const pushV = (x: number, z: number, rn: number, a: number) => {
		const outerDrop = Math.pow(Math.max(0, 1 - Math.pow(rn, 7.5)), 0.72);
		const tiers = 0.01 * Math.sin(rn * Math.PI * 3.2) * (1 - rn * 0.3);
		const flutes = 0.0045 * Math.sin(a * 14 + rn * 5.0) * Math.sin(rn * Math.PI);
		pos.push(x, yTop - 0.004 + (0.042 + tiers + flutes) * outerDrop, z);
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
	const m = new THREE.Mesh(g, mat);
	m.castShadow = true;
	m.receiveShadow = true;
	m.renderOrder = 0;
	return m;
}

function buildCheese(babyR: number, yTop: number, mat: THREE.Material): THREE.Group {
	const grp = new THREE.Group();
	const bedYAt = (x: number, z: number) => {
		const rn = Math.min(1, Math.hypot(x, z) / (babyR * 0.94));
		const rim = Math.pow(Math.max(0, 1 - Math.pow(rn, 5.2)), 0.78);
		const dome = 0.036 * Math.pow(Math.max(0, 1 - rn * rn * 0.72), 1.15);
		const wave =
			0.008 * Math.sin(x * 26 + z * 19) * Math.cos(z * 23 - x * 17) +
			0.004 * Math.sin(x * 58 - z * 51);
		return yTop + 0.028 + (0.02 + dome + wave) * rim;
	};
	{
		const RS = 64;
		const RR = 18;
		const pos: number[] = [];
		const col: number[] = [];
		const idx: number[] = [];
		const cLo = new THREE.Color(0xe6d7ae);
		const cHi = new THREE.Color(0xf6ebc9);
		const tmp = new THREE.Color();
		const pushV = (x: number, z: number, rn: number) => {
			const y = bedYAt(x, z);
			pos.push(x, y, z);
			const t = Math.min(1, Math.max(0, (y - (yTop + 0.03)) / 0.055 - rn * 0.25));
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
		const bm = new THREE.Mesh(bg, mat);
		bm.castShadow = true;
		bm.receiveShadow = true;
		bm.renderOrder = 0;
		grp.add(bm);
	}
	const N = 780;
	const SEGS = 5;
	const pos = new Float32Array(N * SEGS * 6 * 3);
	const col = new Float32Array(N * SEGS * 6 * 3);
	const cDeep = new THREE.Color(0xe3d2a4);
	const cMid = new THREE.Color(0xf3e6c0);
	const cTop = new THREE.Color(0xfcf4d9);
	const tmp = new THREE.Color();
	let s = 314159;
	const rnd = () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
	const pA = new THREE.Vector3();
	const pB = new THREE.Vector3();
	const pC = new THREE.Vector3();
	const pD = new THREE.Vector3();
	let cursor = 0;
	const pushTri = (
		a: THREE.Vector3,
		b: THREE.Vector3,
		c: THREE.Vector3,
		cr: number,
		cg: number,
		cb: number
	) => {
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
		const layer = i % 3;
		const rn = Math.pow((i + 0.5) / N, 0.54) * 0.91;
		const ang = i * 2.3999632 + (rnd() - 0.5) * 0.45;
		const r = babyR * rn;
		const cx = Math.cos(ang) * r;
		const cz = Math.sin(ang) * r;
		const len = 0.082 + rnd() * 0.078;
		const halfW = 0.011 + rnd() * 0.0055;
		const yaw = rnd() * Math.PI * 2;
		const cosY = Math.cos(yaw);
		const sinY = Math.sin(yaw);
		const curlAmp = (0.014 + rnd() * 0.018) * (rnd() > 0.5 ? 1 : -1);
		const drapeLift = 0.004 + layer * 0.0075 + rnd() * 0.006;
		const gentleArch = 0.004 + rnd() * 0.008;
		const roll = (rnd() - 0.5) * 0.45;
		const shade = layer * 0.38 + rnd() * 0.24;
		if (shade < 0.5) tmp.lerpColors(cDeep, cMid, shade * 2);
		else tmp.lerpColors(cMid, cTop, (shade - 0.5) * 2);

		const evalPt = (t: number, side: number) => {
			const lx = (t - 0.5) * len;
			const lz = Math.sin((t - 0.5) * Math.PI * 1.45) * curlAmp;
			const wx = cx + lx * cosY - lz * sinY;
			const wz = cz + lx * sinY + lz * cosY;
			const dist = Math.hypot(wx, wz);
			const maxR = babyR * 0.955;
			const sc = dist > maxR ? maxR / dist : 1;
			const fx = wx * sc;
			const fz = wz * sc;
			const rollAng = roll + (t - 0.5) * 0.55;
			const w = halfW * (0.9 + 0.1 * Math.sin(t * Math.PI));
			const wy =
				bedYAt(fx, fz) +
				drapeLift +
				Math.sin(t * Math.PI) * gentleArch +
				side * w * Math.sin(rollAng);
			return new THREE.Vector3(
				fx - sinY * side * w * Math.cos(rollAng),
				wy,
				fz + cosY * side * w * Math.cos(rollAng)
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
	const m = new THREE.Mesh(g, mat);
	m.castShadow = true;
	m.receiveShadow = true;
	m.renderOrder = 0;
	grp.add(m);
	return grp;
}

export function populateBabyTop(babyTop: THREE.Group, babyR: number, yTop: number): EnvTarget[] {
	const babyWhipMat = new THREE.MeshStandardMaterial({
		color: 0xf7f2e7,
		roughness: 0.62,
		metalness: 0,
		envMapIntensity: 0.35
	});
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
	babyTop.add(
		buildWhip(babyR, yTop, babyWhipMat),
		buildCheese(babyR, yTop, babyCheeseMat),
		createBabyMangoCubes(yTop, mangoCubeMat)
	);
	return [
		[babyWhipMat, 0.55],
		[babyCheeseMat, 0.5],
		[mangoCubeMat, 1.35]
	];
}
