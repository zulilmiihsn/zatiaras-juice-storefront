// Geometri camera product-shot dan utilitas smoothstep untuk LiquidSplash.
import { liquidBackingSize } from './wave';

export type V3 = [number, number, number];

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0]
];
export const norm = (a: V3): V3 => {
	const l = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
export const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

// Camera product-shot: sedikit di atas rim, lensa panjang.
export const CAM: V3 = [0, 2.2, 7.8];
export const FWD = norm(sub([0, 1.25, 0], CAM));
export const RIGHT = norm(cross(FWD, [0, 1, 0]));
export const UP = cross(RIGHT, FWD);
/** Setengah lebar crown (jangkauan lengan) dalam unit world. */
export const REACH = 1.85;

export function computeSplashFraming(
	rect: DOMRect,
	dpr: number,
	scale: number,
	coarse: boolean,
	size: number,
	anchorX: number,
	anchorY: number
) {
	const backing = liquidBackingSize(rect.width, rect.height, dpr, scale, coarse);
	const aspect = rect.width / Math.max(1, rect.height);
	const portrait = aspect < 0.9;
	const focal = portrait ? 0.84 : (size / 0.62) * 1.25;
	const cx = aspect / 2 + (portrait ? 0 : (anchorX - 0.75) * aspect);
	const lip = sub([0, 0, REACH], CAM);
	const lipV = (dot(lip, UP) / dot(lip, FWD)) * focal;
	const cy = (portrait ? 0.81 : anchorY - 0.05) + lipV;
	return { backing, focal, cx, cy };
}
