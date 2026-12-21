import type { DataTexture } from 'three';
import { makeDataTex, makeTexKit } from './textures-kit.ts';

interface BubbleSpec {
	u: number;
	v: number;
	r: number;
	bright?: number;
}

export function makeJerukTex(): DataTexture {
	const W = 256;
	const H = 256;
	const data = new Uint8Array(W * H * 4);
	const { rnd, noise, fbm, ss } = makeTexKit(447711);
	const bubbles: BubbleSpec[] = [];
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
			const pulp = Math.max(0, Math.min(1, nSoft * 0.3 + nFine * 0.38 + nMicro * 0.32));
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
						const rim = (1 - ss(0.55, 1.05, dist)) * (0.45 + 0.55 * ss(0.25, 0.72, dist));
						collar = Math.max(collar, Math.min(1, 0.55 + rim * 0.65));
					}
				}
			}
			const froth = Math.max(0, Math.min(1, nFine * 0.55 + nMicro * 0.45));
			const idx = (y * W + x) * 4;
			data[idx] = Math.round(pulp * 255);
			data[idx + 1] = Math.round(Math.max(0, Math.min(1, collar)) * 255);
			data[idx + 2] = Math.round(froth * 255);
			data[idx + 3] = 255;
		}
	}
	return makeDataTex(data, W, H);
}

export function makeSemangkaTex(): DataTexture {
	const W = 256;
	const H = 256;
	const data = new Uint8Array(W * H * 4);
	const { rnd, noise, fbm, ss } = makeTexKit(553319);
	const bubbles: Array<Required<BubbleSpec>> = [];
	for (let i = 0; i < 320; i++) {
		const inBand = i < 220;
		const v = inBand ? 0.855 + Math.pow(rnd(), 0.72) * 0.142 : 0.45 + Math.pow(rnd(), 0.55) * 0.43;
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
			const pulp = Math.max(0, Math.min(1, nSoft * 0.24 + nFine * 0.42 + nMicro * 0.34));
			const foamWave = 0.892 + 0.018 * Math.sin(u * Math.PI * 10 + 0.7) + (nSoft - 0.5) * 0.032;
			const mainLayer = ss(foamWave - 0.028, foamWave + 0.022, v) * (0.72 + 0.28 * nMed);
			const subSkirt = ss(foamWave - 0.085, foamWave - 0.005, v) * Math.max(0, nMed - 0.35) * 0.52;
			let foam = Math.max(mainLayer, subSkirt);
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
						const ring = (1 - ss(0.6, 1.1, dist)) * (0.35 + 0.65 * ss(0.28, 0.78, dist));
						const fill = (1 - ss(0.0, 1.0, dist)) * 0.48;
						bubRim = Math.max(bubRim, ring * B.bright);
						foam = Math.max(foam, (fill + ring * 0.55) * B.bright);
					}
				}
			}
			bubRim = Math.max(bubRim, mainLayer * (0.3 + 0.55 * nMicro));
			const idx = (y * W + x) * 4;
			data[idx] = Math.round(pulp * 255);
			data[idx + 1] = Math.round(Math.max(0, Math.min(1, foam)) * 255);
			data[idx + 2] = Math.round(Math.max(0, Math.min(1, bubRim)) * 255);
			data[idx + 3] = 255;
		}
	}
	return makeDataTex(data, W, H);
}
