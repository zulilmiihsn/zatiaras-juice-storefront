import * as THREE from 'three';

const MANGO_CUBE_SPECS = [
	{ x: 0.0, y: 0.09, z: 0.0, w: 0.162, h: 0.114, d: 0.158, rx: 0.06, ry: 0.35, rz: -0.07, s: 1.1 },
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

export function createBabyMangoCubes(
	yTop: number,
	mangoCubeMat: THREE.MeshPhysicalMaterial
): THREE.Group {
	const grp = new THREE.Group();
	const makeCube = (w: number, h: number, d: number, seed: number) => {
		const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i);
			const y = p.getY(i);
			const z = p.getZ(i);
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
	for (const c of MANGO_CUBE_SPECS) {
		const cube = makeCube(c.w, c.h, c.d, c.s);
		cube.position.set(c.x, yTop + c.y, c.z);
		cube.rotation.set(c.rx, c.ry, c.rz);
		grp.add(cube);
	}
	return grp;
}
