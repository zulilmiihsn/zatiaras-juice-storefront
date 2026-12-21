import * as THREE from 'three';

export interface TexKit {
	rnd(): number;
	noise(u: number, v: number, fx: number, fy: number): number;
	fbm(u: number, v: number, fx: number, fy: number): number;
	ss(e0: number, e1: number, x: number): number;
	wrapDu(u1: number, u2: number): number;
}

export function makeDataTex(data: Uint8Array, w: number, h: number): THREE.DataTexture {
	const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.needsUpdate = true;
	return tex;
}

export function makeTexKit(seed: number): TexKit {
	let s = seed >>> 0;
	const rnd = () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
	const N = 64;
	const MASK = 63;
	const grid = new Float32Array(N * N);
	for (let i = 0; i < N * N; i++) grid[i] = rnd();
	const noise = (u: number, v: number, fx: number, fy: number) => {
		const gx = u * fx;
		const gy = v * fy;
		const ix = gx | 0;
		const iy = gy | 0;
		const tx = gx - ix;
		const ty = gy - iy;
		const x0 = ix & MASK;
		const y0 = iy & MASK;
		const x1 = (x0 + 1) & MASK;
		const y1 = (y0 + 1) & MASK;
		const sx = tx * tx * (3 - 2 * tx);
		const sy = ty * ty * (3 - 2 * ty);
		const r0 = y0 << 6;
		const r1 = y1 << 6;
		const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * sx;
		const b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * sx;
		return a + (b - a) * sy;
	};
	const fbm = (u: number, v: number, fx: number, fy: number) =>
		noise(u, v, fx, fy) * 0.52 +
		noise(u, v, fx * 2, fy * 2) * 0.3 +
		noise(u, v, fx * 4, fy * 4) * 0.18;
	const ss = (e0: number, e1: number, x: number) => {
		const t = (x - e0) / (e1 - e0);
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		return t * t * (3 - 2 * t);
	};
	const wrapDu = (u1: number, u2: number) => {
		let d = u1 - u2;
		if (d > 0.5) d -= 1;
		if (d < -0.5) d += 1;
		return d;
	};
	return { rnd, noise, fbm, ss, wrapDu };
}

const KOCOK_DRIPS = [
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

export function makeKocokTex(): THREE.DataTexture {
	const W = 256;
	const H = 256;
	const data = new Uint8Array(W * H * 4);
	const { rnd, noise, ss } = makeTexKit(202609);
	const fbm = (u: number, v: number, fx: number, fy: number) =>
		noise(u, v, fx, fy) * 0.54 +
		noise(u, v, fx * 2, fy * 2) * 0.3 +
		noise(u, v, fx * 4, fy * 4) * 0.16;
	const rowU = new Float32Array(KOCOK_DRIPS.length);
	const rowW = new Float32Array(KOCOK_DRIPS.length);
	const rowGain = new Float32Array(KOCOK_DRIPS.length);
	for (let y = 0; y < H; y++) {
		const v = y / (H - 1);
		let activeCount = 0;
		for (let d = 0; d < KOCOK_DRIPS.length; d++) {
			const D = KOCOK_DRIPS[d];
			const botY = 0.99 - D.len;
			if (v < botY - 0.05) continue;
			const t = Math.max(0, Math.min(1, (0.99 - v) / D.len));
			rowU[activeCount] = D.u + Math.sin(v * D.wf + d * 1.9) * D.wb;
			rowW[activeCount] = D.w * (1.45 * Math.pow(1 - t, 0.55) + 0.24);
			rowGain[activeCount] = ss(botY - 0.025, botY + 0.045, v) * D.str;
			activeCount++;
		}
		const washV = ss(0.62, 0.98, v);
		for (let x = 0; x < W; x++) {
			const u = x / W;
			const nCoarse = fbm(u, v, 10, 10);
			const nMed = fbm(u, v, 22, 22);
			const nFine = noise(u, v, 56, 56);
			const nMicro = noise(u, v, 112, 112) * 0.6 + rnd() * 0.4;
			const nStreak = fbm(u, v, 42, 7);
			const rimLine = 0.915 + (nCoarse - 0.5) * 0.1 + (nStreak - 0.5) * 0.06;
			let drip = ss(rimLine - 0.04, rimLine + 0.025, v) * (0.45 + 0.55 * nStreak);
			if (activeCount > 0) {
				const uMedOff = (nMed - 0.5) * 0.014;
				const wMul = 0.65 + 0.7 * nStreak;
				const striation = 0.45 + 0.55 * nStreak;
				for (let k = 0; k < activeCount; k++) {
					const halfW = rowW[k] * wMul;
					let du = Math.abs(u - (rowU[k] + uMedOff));
					if (du > 0.5) du = 1 - du;
					if (du >= halfW * 1.25) continue;
					const val = (1 - ss(halfW * 0.18, halfW * 1.25, du)) * rowGain[k] * striation;
					if (val > drip) drip = val;
				}
			}
			drip = Math.min(1, Math.max(drip, washV * Math.max(0, nStreak - 0.56) * 0.85 * nMed));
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
	return makeDataTex(data, W, H);
}

export function makeBabyTex(): THREE.DataTexture {
	const W = 256;
	const H = 256;
	const data = new Uint8Array(W * H * 4);
	const { rnd, noise, ss } = makeTexKit(884422);
	const fbm = (u: number, v: number, fx: number, fy: number) =>
		noise(u, v, fx, fy) * 0.54 +
		noise(u, v, fx * 2, fy * 2) * 0.3 +
		noise(u, v, fx * 4, fy * 4) * 0.16;
	for (let y = 0; y < H; y++) {
		const v = y / (H - 1);
		for (let x = 0; x < W; x++) {
			const u = x / W;
			const nCoarse = fbm(u, v, 6, 6);
			const nMed = fbm(u, v, 16, 16);
			const nFine = noise(u, v, 52, 52);
			const nMicro = noise(u, v, 112, 112) * 0.65 + rnd() * 0.35;
			const warpU = u + (nCoarse - 0.5) * 0.14 + (nMed - 0.5) * 0.05;
			const warpV = v + (nCoarse - 0.5) * 0.16 + (nMed - 0.5) * 0.06;
			const r1 = Math.pow(0.5 + 0.5 * Math.sin(warpU * Math.PI * 6 + warpV * Math.PI * 2.9), 1.65);
			const r2 =
				Math.pow(0.5 + 0.5 * Math.sin(warpU * Math.PI * 4 - warpV * Math.PI * 2.2 + 1.8), 2.2) *
				0.55;
			const rawSwirl = Math.max(r1, r2) * (0.62 + 0.48 * nMed);
			const bodyMask = ss(0.05, 0.14, v) * (1 - ss(0.79, 0.86, v));
			const swirl = Math.max(0, Math.min(1, ss(0.36, 0.84, rawSwirl) * bodyMask));
			const scallop = 0.832 + 0.016 * Math.sin(u * Math.PI * 18) + (nMed - 0.5) * 0.018;
			const collarMask = ss(scallop - 0.016, scallop + 0.012, v);
			const tiers =
				0.5 +
				0.5 * Math.sin(((v - 0.83) / 0.17) * Math.PI * 5.0 + Math.sin(u * Math.PI * 24) * 0.45);
			const collar = collarMask * (0.76 + 0.24 * tiers);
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
	return makeDataTex(data, W, H);
}
