import type { Outlet } from './contracts';

// Hanya nama file yang ikut di-bundle. Tim operasional menyediakan dan memverifikasi QR merchant sebelum mengonfigurasinya.
const assets = new Set(Object.keys(import.meta.glob('/static/qris/*.{png,jpg,jpeg,webp}')));

export function staticQrisImage(
	outlet: Pick<Outlet, 'id' | 'qrisImage'> | undefined,
	files: ReadonlySet<string> = assets
) {
	const path = outlet?.qrisImage;
	if (!path || !outlet || path.slice(0, path.lastIndexOf('.')) !== `/qris/${outlet.id}`) {
		return undefined;
	}
	return files.has('/static' + path) ? path : undefined;
}
