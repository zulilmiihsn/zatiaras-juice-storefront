import * as THREE from 'three';
import type { Shim } from '../types.ts';

function makeCanvas(isWorker: boolean, w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
	const c = isWorker ? new OffscreenCanvas(w, h) : document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

/* Studio pantulan: ruang gelap dengan beberapa softbox supaya plastik bening menampilkan strip tajam
   di atas latar magenta maupun cream. */
export function buildDarkStudio(
	renderer: THREE.WebGLRenderer,
	isWorker: boolean
): THREE.WebGLRenderTarget {
	const env = new THREE.Scene();
	env.add(
		new THREE.Mesh(
			new THREE.BoxGeometry(20, 20, 20),
			new THREE.MeshBasicMaterial({ color: 0x060606, side: THREE.BackSide })
		)
	);
	const g = makeCanvas(isWorker, 64, 256);
	const c = g.getContext('2d') as
		CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
	if (c) {
		const gx = c.createLinearGradient(0, 0, 64, 0);
		gx.addColorStop(0, '#000');
		gx.addColorStop(0.3, '#fff');
		gx.addColorStop(0.7, '#fff');
		gx.addColorStop(1, '#000');
		c.fillStyle = gx;
		c.fillRect(0, 0, 64, 256);
		c.globalCompositeOperation = 'multiply';
		const gy = c.createLinearGradient(0, 0, 0, 256);
		gy.addColorStop(0, '#000');
		gy.addColorStop(0.15, '#fff');
		gy.addColorStop(0.85, '#fff');
		gy.addColorStop(1, '#000');
		c.fillStyle = gy;
		c.fillRect(0, 0, 64, 256);
	}
	const soft = new THREE.CanvasTexture(g);
	soft.colorSpace = THREE.SRGBColorSpace;
	const panel = (w: number, h: number, x: number, y: number, z: number, k: number) => {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(w, h),
			new THREE.MeshBasicMaterial({
				color: new THREE.Color(k, k, k),
				map: soft,
				side: THREE.DoubleSide
			})
		);
		m.position.set(x, y, z);
		m.lookAt(0, 0.8, 0);
		env.add(m);
	};
	panel(1.8, 8, -2.2, 1, 4.4, 2.6);
	panel(1.2, 8, 2.6, 1, 4.0, 1.8);
	panel(4, 3, 0, 7, 0.5, 3);
	panel(0.6, 7, -3.4, 1, -2.6, 2.5);
	panel(0.6, 7, 3.4, 1, -2.6, 2.5);
	const pm = new THREE.PMREMGenerator(renderer);
	try {
		return pm.fromScene(env, 0.012);
	} finally {
		pm.dispose();
		env.traverse((obj) => {
			if (!obj.isMesh) return;
			const mesh = obj as THREE.Mesh;
			mesh.geometry.dispose();
			mesh.material.dispose();
		});
		soft.dispose();
	}
}

export function createContactShadow(isWorker: boolean): THREE.Mesh {
	const sh = makeCanvas(isWorker, 128, 128);
	const g = sh.getContext('2d') as
		CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
	if (g) {
		const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
		gr.addColorStop(0, 'rgba(36,26,32,.55)');
		gr.addColorStop(0.55, 'rgba(36,26,32,.18)');
		gr.addColorStop(1, 'rgba(36,26,32,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 128, 128);
	}
	const map = new THREE.CanvasTexture(sh);
	const shadow = new THREE.Mesh(
		new THREE.PlaneGeometry(1.25, 1.25),
		new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
	);
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.y = 0.002;
	shadow.renderOrder = -1;
	return shadow;
}

export function loadLogoTexture(
	shim: Shim,
	maxAniso: number
): { texture: THREE.Texture; loaded: Promise<void> } {
	let texture: THREE.Texture;
	const loaded = new Promise<void>((resolve) => {
		let done = false;
		const finish = () => {
			if (done) return;
			done = true;
			resolve();
		};
		if (shim.state) {
			texture = new THREE.Texture();
			texture.flipY = false;
			texture.colorSpace = THREE.SRGBColorSpace;
			texture.anisotropy = maxAniso;
			new THREE.ImageBitmapLoader()
				.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none' })
				.load(
					'/home/img/lockup-print.webp',
					(image) => {
						texture.image = image;
						texture.needsUpdate = true;
						finish();
					},
					undefined,
					finish
				);
		} else {
			texture = new THREE.TextureLoader().load(
				'/home/img/lockup-print.webp',
				(t) => {
					t.flipY = false;
					t.colorSpace = THREE.SRGBColorSpace;
					t.anisotropy = maxAniso;
					t.needsUpdate = true;
					finish();
				},
				undefined,
				finish
			);
		}
		shim.setTimeout(finish, 1200);
	});
	return { texture: texture!, loaded };
}
