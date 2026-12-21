// Constants, damping profiles, and texel packing for the 1D damped wave line.
export const LINE_CELLS = 192;
export const MAX_DROPLETS = 384;
/** Floats per droplet: x, y, z, radius, vx, vy, vz. */
export const DROPLET_STRIDE = 7;
export const MAX_LANDINGS = 32;
export const STEP = 1 / 120;
export const GRAVITY = 6.5;
export const LIMIT = 1.6;
export const BREAK = 1.05;

// Swells start just inside each end; the ends themselves absorb outgoing waves,
// so liquid neither piles up nor reflects at the screen edges.
export const SOURCE = Float32Array.from({ length: LINE_CELLS }, (_, i) =>
	Math.exp(-(((i - 16) / 6) ** 2))
);
export const SPONGE = Float32Array.from({ length: LINE_CELLS }, (_, i) => {
	const edge = Math.min(i, LINE_CELLS - 1 - i);
	return Math.exp(-(0.75 + Math.max(0, 10 - edge) * 1.6) * STEP);
});
// Edge-only height relaxation; the interior keeps its momentum untouched.
export const SETTLE = Float32Array.from({ length: LINE_CELLS }, (_, i) =>
	Math.exp(-Math.max(0, 10 - Math.min(i, LINE_CELLS - 1 - i)) * 1.6 * STEP)
);

/** Resting height of the top edge in world units, before any swell. */
export const CREST_BASE = -1.02;

/** Stokes-like shaping: crests sharpen and rise, troughs flatten. Shared with the shader. */
export const shapeCrest = (eta: number) =>
	eta + 0.8 * Math.max(eta, 0) ** 2 + 0.3 * Math.min(eta, 0) ** 2;

/**
 * Interleave the edge with a broad blur of it. The crest detail belongs to the
 * surface only; the body below follows the blurred line, so small crest bumps
 * do not run down the whole face as vertical ridges.
 */
export function packWaveTexels(
	height: Float32Array,
	blur: Float32Array,
	blurNext: Float32Array,
	texels: Float32Array
) {
	const n = LINE_CELLS;
	const r = 12;
	blur.set(height);
	for (let pass = 0; pass < 2; pass++) {
		const src = pass === 0 ? blur : blurNext;
		const dst = pass === 0 ? blurNext : blur;
		for (let i = 0; i < n; i++) {
			let sum = 0;
			for (let j = i - r; j <= i + r; j++) sum += src[Math.max(0, Math.min(n - 1, j))];
			dst[i] = sum / (2 * r + 1);
		}
	}
	// Keep the body under the edge in troughs, else the face folds over the lip,
	// then soften the kinks that the clamp leaves.
	for (let i = 0; i < n; i++) blurNext[i] = Math.min(blur[i], height[i]);
	for (let i = 0; i < n; i++) {
		let sum = 0;
		for (let j = i - 5; j <= i + 5; j++) sum += blurNext[Math.max(0, Math.min(n - 1, j))];
		blur[i] = sum / 11;
	}
	for (let i = 0; i < n; i++) {
		texels[i * 2] = height[i];
		texels[i * 2 + 1] = blur[i];
	}
}
