import * as THREE from 'three';

export interface SheetUniforms {
	[key: string]: { value: number | number[] | THREE.Vector2 | THREE.Color };
	uFront: { value: number };
	uBack: { value: number };
	uTime: { value: number };
	uDir: { value: THREE.Vector2 };
	uDeep: { value: THREE.Color };
	uFlow: { value: number[] };
	uSpan: { value: number };
}

const SHEET_SHAPE = /* glsl */ `
  uniform float uFront, uBack, uTime; uniform vec2 uDir;
  uniform float uFlow[33]; uniform float uSpan;
  float zsFlow(float x){ x = clamp(x, 0.0, 1.0) * 32.0; int i = int(floor(x)); return mix(uFlow[i], uFlow[min(i + 1, 32)], fract(x)); }
  float zsEdge(float u, float t, float k){
    float x = u / (2.0 * uSpan) + 0.5; if (k > 1.0) x = 1.0 - x;
    return 0.34 * (zsFlow(x) - 0.5) + 0.02 * sin(u * 4.1 - t * 3.2 + k * 2.0) + 0.012 * sin(u * 7.3 + t * 2.1 + k);
  }
  vec3 zsShape(vec2 xy, out float f, out float b){
    vec2 perp = vec2(-uDir.y, uDir.x);
    float s = dot(xy, uDir), u = dot(xy, perp);
    f = uFront + zsEdge(u, uTime, 0.0) - s;
    b = s - (uBack - zsEdge(u, uTime * 0.8, 2.1) * 0.8);
    float inside = smoothstep(0.0, 0.25, min(f, b));
    float lip = 0.20 * exp(-pow((f - 0.075) / 0.075, 2.0)) * smoothstep(-0.01, 0.035, f);
    float tail = 0.12 * exp(-pow((b - 0.06) / 0.07, 2.0)) * smoothstep(-0.01, 0.03, b);
    float swell = 0.022 * sin(s * 3.1 - uTime * 3.0 + sin(u * 1.7)) + 0.014 * sin(u * 2.9 + s * 1.3 + uTime * 1.6);
    float lines = 0.0006 * sin(u * 23.0 + sin(s * 2.0 + u * 3.0) * 2.2 - uTime * 0.6) + 0.0003 * sin(u * 47.0 + s * 4.0);
    vec3 p = vec3(xy, lip + tail + (swell + lines) * inside);
    p.xy += uDir * (0.035 * exp(-pow((f - 0.03) / 0.05, 2.0)));
    return p;
  }`;

export function createSheetMaterial(sheetU: SheetUniforms): THREE.MeshPhysicalMaterial {
	const sheetMat = new THREE.MeshPhysicalMaterial({
		color: 0xffffff,
		roughness: 0.16,
		metalness: 0,
		clearcoat: 1,
		clearcoatRoughness: 0.03,
		specularIntensity: 0.8,
		sheen: 0.25,
		sheenRoughness: 0.5,
		sheenColor: new THREE.Color(0xffffff),
		envMapIntensity: 1.0,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	sheetMat.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, sheetU);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				'#include <common>\nvarying float vF, vB;\n' + SHEET_SHAPE + '\nvec3 zsP;'
			)
			.replace(
				'#include <beginnormal_vertex>',
				`float zf, zb, zf1, zb1;
      zsP = zsShape(position.xy, zf, zb);
      const float ze = 0.003;
      vec3 zx = zsShape(position.xy + vec2(ze, 0.0), zf1, zb1), zy = zsShape(position.xy + vec2(0.0, ze), zf1, zb1);
      vec3 objectNormal = normalize(cross(zx - zsP, zy - zsP));
      vF = zf; vB = zb;`
			)
			.replace('#include <begin_vertex>', 'vec3 transformed = zsP;');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying float vF, vB;\nuniform vec3 uDeep;')
			.replace(
				'#include <color_fragment>',
				`#include <color_fragment>
      float zsThick = exp(-pow((vF - 0.07) / 0.09, 2.0)) * 0.55 + exp(-pow((vB - 0.06) / 0.08, 2.0)) * 0.35;
      diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, zsThick);`
			)
			.replace(
				'#include <opaque_fragment>',
				`float zaa = fwidth(vF) * 1.2 + 0.001, zab = fwidth(vB) * 1.2 + 0.001;
      float za = smoothstep(0.0, zaa, vF) * smoothstep(0.0, zab, vB);
      float zsh = 0.0;
      if (vF < 0.0) zsh = 0.28 * exp(vF / 0.05) * step(0.0, vB);
      if (vB < 0.0) zsh = max(zsh, 0.18 * exp(vB / 0.05) * step(0.0, vF));
      if (za < 0.001 && zsh < 0.003) discard;
      float zal = max(za, zsh);
      outgoingLight = mix(uDeep * 0.12, outgoingLight, za / max(zal, 1e-4));
      diffuseColor.a = zal;
      #include <opaque_fragment>`
			);
	};
	return sheetMat;
}
