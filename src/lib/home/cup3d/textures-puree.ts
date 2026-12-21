import type { DataTexture } from 'three';
import { makeDataTex, makeTexKit, type TexKit } from './textures-kit.ts';

const W = 256;
const H = 256;
const ASPECT = 1.85;

function splatDots(
	buf: Float32Array,
	W2: number,
	H2: number,
	kit: Pick<TexKit, 'rnd' | 'ss' | 'wrapDu'>,
	count: number,
	vMin: number,
	vSpan: number,
	vPow: number,
	rMin: number,
	rSpan: number,
	wMin: number,
	wSpan: number,
	isRing: boolean
): void {
	const { rnd, ss, wrapDu } = kit;
	for (let i = 0; i < count; i++) {
		const u0 = rnd();
		const v0 = vMin + (vPow === 1 ? rnd() : Math.pow(rnd(), vPow)) * vSpan;
		const r0 = rMin + rnd() * rSpan;
		const w0 = wMin + rnd() * wSpan;
		const xSpan = Math.ceil(((r0 * (isRing ? 1.3 : 1.4)) / ASPECT) * W2);
		const y0 = Math.max(0, Math.floor((v0 - r0 * 1.4) * (H2 - 1)));
		const y1 = Math.min(H2 - 1, Math.ceil((v0 + r0 * 1.4) * (H2 - 1)));
		const cx = Math.floor(u0 * W2);
		for (let y = y0; y <= y1; y++) {
			const dv = y / (H2 - 1) - v0;
			for (let dx = -xSpan; dx <= xSpan; dx++) {
				const x = (((cx + dx) % W2) + W2) % W2;
				const d = Math.hypot(wrapDu(x / W2, u0) * ASPECT, dv) / r0;
				if (d < (isRing ? 1.15 : 1.25)) {
					const val = isRing
						? (1 - ss(0.5, 1.1, d)) * (0.42 + 0.58 * ss(0.24, 0.78, d)) * w0
						: (1 - ss(0.0, 1.1, d)) * w0;
					const idx = y * W2 + x;
					if (val > buf[idx]) buf[idx] = val;
				}
			}
		}
	}
}

export function makeAlpukatTex(): DataTexture {
	const data = new Uint8Array(W * H * 4);
	const kit = makeTexKit(248811);
	const { rnd, noise, fbm, ss } = kit;
	const pinBuf = new Float32Array(W * H);
	const rimBuf = new Float32Array(W * H);
	splatDots(pinBuf, W, H, kit, 120, 0.05, 0.89, 1, 0.0012, 0.002, 0.45, 0.55, false);
	splatDots(rimBuf, W, H, kit, 110, 0.952, 0.046, 0.72, 0.0016, 0.0026, 0.55, 0.45, true);
	for (let y = 0; y < H; y++) {
		const v = y / (H - 1);
		for (let x = 0; x < W; x++) {
			const u = x / W;
			const pIdx = y * W + x;
			const nSoft = fbm(u, v, 8, 8);
			const nFine = noise(u, v, 64, 64);
			const nMicro = noise(u, v, 128, 128) * 0.65 + rnd() * 0.35;
			const cream = 0.5 + (nSoft - 0.5) * 0.32 + (nFine - 0.5) * 0.2 + (nMicro - 0.5) * 0.16;
			const rimLine = 0.962 + 0.008 * Math.sin(u * Math.PI * 6 + 0.5) + (nSoft - 0.5) * 0.015;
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
	return makeDataTex(data, W, H);
}

export function makeManggaTex(): DataTexture {
	const data = new Uint8Array(W * H * 4);
	const kit = makeTexKit(169804);
	const { rnd, noise, fbm, ss } = kit;
	const pinBuf = new Float32Array(W * H);
	const rimBuf = new Float32Array(W * H);
	splatDots(pinBuf, W, H, kit, 95, 0.05, 0.9, 1, 0.0012, 0.0019, 0.4, 0.5, false);
	splatDots(rimBuf, W, H, kit, 125, 0.962, 0.036, 0.7, 0.0015, 0.0024, 0.6, 0.4, true);
	for (let y = 0; y < H; y++) {
		const v = y / (H - 1);
		for (let x = 0; x < W; x++) {
			const u = x / W;
			const pIdx = y * W + x;
			const nPocket = fbm(u, v, 11, 11);
			const nFiber = noise(u, v, 58, 72);
			const nMicro = noise(u, v, 124, 124) * 0.65 + rnd() * 0.35;
			const puree = 0.5 + (nPocket - 0.5) * 0.36 + (nFiber - 0.5) * 0.22 + (nMicro - 0.5) * 0.16;
			const rimLine = 0.97 + 0.006 * Math.sin(u * Math.PI * 8 + 1.1) + (nPocket - 0.5) * 0.01;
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
	return makeDataTex(data, W, H);
}

export function makeNagaTex(): DataTexture {
	const data = new Uint8Array(W * H * 4);
	const kit = makeTexKit(190068);
	const { rnd, noise, fbm, ss, wrapDu } = kit;
	const rimBuf = new Float32Array(W * H);
	const ghostSeedBuf = new Float32Array(W * H);
	splatDots(rimBuf, W, H, kit, 120, 0.966, 0.032, 0.72, 0.0016, 0.0024, 0.65, 0.35, true);
	for (let k = 0; k < 16; k++) {
		const gu = rnd();
		const gv = 0.07 + rnd() * 0.84;
		const rx = 0.0064 + rnd() * 0.0032;
		const ry = 0.0038 + rnd() * 0.002;
		const theta = rnd() * Math.PI * 2;
		const ca = Math.cos(theta);
		const sa = Math.sin(theta);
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
				const d = Math.hypot((du * ca + dv * sa) / rx, (-du * sa + dv * ca) / ry);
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
			const rimLine = 0.972 + 0.006 * Math.sin(u * Math.PI * 10 + 0.3) + (nSoft - 0.5) * 0.01;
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
	return makeDataTex(data, W, H);
}
