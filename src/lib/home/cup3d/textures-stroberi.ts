import type { DataTexture } from 'three';
import { makeDataTex, makeTexKit } from './textures-kit.ts';

interface SeedSpec {
	u: number;
	v: number;
	rx: number;
	ry: number;
	ca: number;
	sa: number;
}

export function makeStroberiTex(): DataTexture {
	const W = 256;
	const H = 256;
	const ASPECT = 1.85;
	const data = new Uint8Array(W * H * 4);
	const { rnd, noise, fbm, ss, wrapDu } = makeTexKit(772319);

	const pores = Array.from({ length: 620 }, () => ({
		u: rnd(),
		v: 0.02 + rnd() * 0.96,
		r: 0.0014 + rnd() * 0.0024,
		depth: 0.45 + rnd() * 0.55
	}));
	const foamBubs = Array.from({ length: 185 }, (_, i) => {
		const topBand = i < 140;
		const isBig = topBand ? rnd() > 0.72 : rnd() > 0.85;
		return {
			u: rnd(),
			v: topBand ? 0.905 + Math.pow(rnd(), 0.75) * 0.092 : 0.14 + rnd() * 0.77,
			r: isBig ? 0.0044 + rnd() * 0.0048 : 0.0019 + rnd() * 0.0026,
			bright: topBand ? 0.72 + rnd() * 0.28 : 0.35 + rnd() * 0.35
		};
	});
	const seeds: SeedSpec[] = [];
	for (let tries = 0; tries < 240 && seeds.length < 16; tries++) {
		const su = rnd();
		const sv = 0.09 + rnd() * 0.81;
		if (seeds.some((s) => Math.hypot(wrapDu(su, s.u) * ASPECT, sv - s.v) < 0.13)) continue;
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
	const flecks = Array.from({ length: 52 }, () => ({
		u: rnd(),
		v: 0.05 + rnd() * 0.87,
		r: 0.0045 + rnd() * 0.0065,
		w: 0.45 + rnd() * 0.55
	}));

	const creamBuf = new Float32Array(W * H);
	const collarBuf = new Float32Array(W * H);
	const seedBuf = new Float32Array(W * H);
	const fleckBuf = new Float32Array(W * H);

	for (const P of pores) {
		const xSpan = Math.ceil(((P.r * 1.4) / ASPECT) * W);
		const y0 = Math.max(0, Math.floor((P.v - P.r * 1.4) * (H - 1)));
		const y1 = Math.min(H - 1, Math.ceil((P.v + P.r * 1.4) * (H - 1)));
		const cx = Math.floor(P.u * W);
		for (let y = y0; y <= y1; y++) {
			const dv = y / (H - 1) - P.v;
			for (let dx = -xSpan; dx <= xSpan; dx++) {
				const x = (((cx + dx) % W) + W) % W;
				const d = Math.hypot(wrapDu(x / W, P.u) * ASPECT, dv) / P.r;
				if (d < 1.35) {
					const pit = (1 - ss(0.0, 0.88, d)) * P.depth;
					const halo = (1 - ss(0.75, 1.35, d)) * ss(0.45, 0.95, d) * 0.22 * P.depth;
					creamBuf[y * W + x] += halo - pit * 0.34;
				}
			}
		}
	}
	for (const B of foamBubs) {
		const xSpan = Math.ceil(((B.r * 1.25) / ASPECT) * W);
		const y0 = Math.max(0, Math.floor((B.v - B.r * 1.25) * (H - 1)));
		const y1 = Math.min(H - 1, Math.ceil((B.v + B.r * 1.25) * (H - 1)));
		const cx = Math.floor(B.u * W);
		for (let y = y0; y <= y1; y++) {
			const dv = y / (H - 1) - B.v;
			for (let dx = -xSpan; dx <= xSpan; dx++) {
				const x = (((cx + dx) % W) + W) % W;
				const d = Math.hypot(wrapDu(x / W, B.u) * ASPECT, dv) / B.r;
				if (d < 1.15) {
					const ring = (1 - ss(0.55, 1.12, d)) * (0.38 + 0.62 * ss(0.28, 0.78, d));
					const idx = y * W + x;
					const cVal = (ring * 0.85 + 0.22) * B.bright;
					if (cVal > collarBuf[idx]) collarBuf[idx] = cVal;
					creamBuf[idx] -= (1 - ss(0.0, 0.65, d)) * 0.26 * B.bright;
				}
			}
		}
	}
	for (const S of seeds) {
		const xSpan = Math.ceil(((S.rx * 1.45) / ASPECT) * W);
		const y0 = Math.max(0, Math.floor((S.v - S.rx * 1.45) * (H - 1)));
		const y1 = Math.min(H - 1, Math.ceil((S.v + S.rx * 1.45) * (H - 1)));
		const cx = Math.floor(S.u * W);
		for (let y = y0; y <= y1; y++) {
			const dv = y / (H - 1) - S.v;
			for (let dx = -xSpan; dx <= xSpan; dx++) {
				const x = (((cx + dx) % W) + W) % W;
				const du = wrapDu(x / W, S.u) * ASPECT;
				const d = Math.hypot((du * S.ca + dv * S.sa) / S.rx, (-du * S.sa + dv * S.ca) / S.ry);
				if (d < 1.25) {
					const sv = 1 - ss(0.18, 1.22, d);
					const idx = y * W + x;
					if (sv > seedBuf[idx]) seedBuf[idx] = sv;
				}
			}
		}
	}
	for (const F of flecks) {
		const xSpan = Math.ceil(((F.r * 1.4) / ASPECT) * W);
		const y0 = Math.max(0, Math.floor((F.v - F.r * 1.4) * (H - 1)));
		const y1 = Math.min(H - 1, Math.ceil((F.v + F.r * 1.4) * (H - 1)));
		const cx = Math.floor(F.u * W);
		for (let y = y0; y <= y1; y++) {
			const v = y / (H - 1);
			const dv = v - F.v;
			for (let dx = -xSpan; dx <= xSpan; dx++) {
				const x = (((cx + dx) % W) + W) % W;
				const u = x / W;
				const d =
					Math.hypot(wrapDu(u, F.u) * ASPECT, dv) / (F.r * (0.72 + 0.55 * noise(u, v, 68, 68)));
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
			const cream =
				0.46 + (nSoft - 0.5) * 0.14 + (nFine - 0.5) * 0.16 + (nMicro - 0.5) * 0.16 + creamBuf[pIdx];
			const collarLine = 0.93 + 0.011 * Math.sin(u * Math.PI * 8 + 0.9) + (nSoft - 0.5) * 0.022;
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
	return makeDataTex(data, W, H);
}
