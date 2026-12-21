import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { LQ, createLiquidGeometry, plasticFilm, plasticGloss } from './materials.ts';
import type { LoadCupModelCtx } from './types.ts';

export function loadCupModel(ctx: LoadCupModelCtx): void {
	const {
		MODEL_BUF,
		shim,
		ZJ,
		renderer,
		scene,
		cam,
		tilt,
		model,
		floor,
		shadow,
		toppings,
		juiceMat,
		redMat,
		logoMat,
		logoLoaded,
		fit,
		onReady,
		canvas
	} = ctx;

	new GLTFLoader().parse(
		MODEL_BUF,
		'',
		(g) => {
			if (shim.dead) return;
			const parts: THREE.Mesh[] = [];
			g.scene.traverse((o) => {
				if (o.isMesh) parts.push(o as THREE.Mesh);
			});
			for (const o of parts) {
				const n = o.name;
				const col = o.geometry.attributes.color;
				if (col) {
					let mx = 1e-3;
					for (let i = 0; i < col.count; i++) mx = Math.max(mx, col.getX(i));
					const k = n === 'Juice' ? 0.15 : n === 'Plug' || n === 'Strap' || n === 'Boss' ? 0.5 : 0;
					for (let i = 0; i < col.count; i++) {
						const a = 1 - k + k * Math.min(1, col.getX(i) / mx);
						col.setXYZ(i, a, a, a);
					}
					col.needsUpdate = true;
				} else if (n !== 'Logo') {
					const fill = new Float32Array(o.geometry.attributes.position.count * 3).fill(1);
					o.geometry.setAttribute('color', new THREE.BufferAttribute(fill, 3));
				}
				if (n === 'Juice') {
					o.visible = false;
				} else if (n === 'Logo') {
					o.material = logoMat;
					o.renderOrder = 2;
				} else if (n === 'Plug' || n === 'Strap') {
					o.material = redMat;
					o.renderOrder = 1;
				} else {
					const isLid = n !== 'Cup';
					o.material = plasticGloss(isLid ? 0.16 : 0.11, isLid ? 0.5 : 0.55);
					o.renderOrder = 4;
					const ys = n === 'Lid' || n === 'Cup' ? o.scale.y : 0;
					const yt = n === 'Lid' || n === 'Cup' ? o.position.y : 0;
					const film = new THREE.Mesh(
						o.geometry,
						plasticFilm(isLid ? 0.24 : 0.04, n === 'Lid', ys, yt)
					);
					film.position.copy(o.position);
					film.quaternion.copy(o.quaternion);
					film.scale.copy(o.scale);
					film.renderOrder = 3;
					o.parent?.add(film);
				}
			}
			const lg = createLiquidGeometry();
			const P = lg.attributes.position;
			const C = lg.attributes.color;
			for (let i = 0; i < P.count; i++) {
				const t = Math.min(1, Math.max(0, (P.getY(i) - LQ.Y0) / (LQ.YT - LQ.Y0)));
				const k = 0.8 + 0.2 * t * t * (3 - 2 * t);
				C.setXYZ(i, k, k, k);
			}
			C.needsUpdate = true;
			const liquid = new THREE.Mesh(lg, juiceMat);
			liquid.renderOrder = 0;
			g.scene.add(liquid, toppings);
			g.scene.rotation.y = 0.09;
			model.add(g.scene, shadow);
			g.scene.traverse((o) => {
				if (!o.isMesh) return;
				const mesh = o as THREE.Mesh;
				if (/^(Plug|Strap|Boss|Ring)/.test(mesh.name) && !mesh.material.transparent) {
					mesh.castShadow = true;
				}
				if (mesh.material === juiceMat) {
					mesh.castShadow = true;
					mesh.receiveShadow = true;
				}
			});
			const box = new THREE.Box3().setFromObject(g.scene);
			model.position.y = -(box.min.y + box.max.y) / 2;
			tilt.updateMatrixWorld(true);
			const vb = new THREE.Box3().setFromObject(tilt);
			fit.h = vb.max.y - vb.min.y;
			fit.cy = (vb.max.y + vb.min.y) / 2;
			model.add(floor);
			const waitScrollQuiet = () =>
				new Promise<void>((resolve) => {
					const check = () => {
						if (shim.dead || !ZJ.lenis?.isSmooth) resolve();
						else shim.setTimeout(check, 200);
					};
					check();
				});
			void logoLoaded
				.then(waitScrollQuiet)
				.then(() => {
					if (shim.dead) return;
					renderer.shadowMap.needsUpdate = true;
					return renderer.compileAsync(scene, cam);
				})
				.catch(() => {})
				.then(() => {
					if (!shim.dead) onReady();
				});
		},
		(e) => {
			console.warn('cup3d', e);
			if ('remove' in canvas) canvas.remove();
		}
	);
}
