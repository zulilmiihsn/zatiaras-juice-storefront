import type { DataTexture, MeshPhysicalMaterial } from 'three';
import type { JuiceUniforms } from '../types.ts';
import { LQ, rIn } from './materials.ts';
import { buildSurfGlsl } from './juice-shader-surf.ts';
import { EXTRA_GLOW, EXTRA_FLAVORS_BEFORE, EXTRA_FLAVOR_NAGA } from './juice-shader-extra.ts';

export function createJuiceUniforms(
	pulpNoiseTex: DataTexture,
	dummyTex: DataTexture
): JuiceUniforms {
	return {
		uTime: { value: 0 },
		uSlosh: { value: 0 },
		uHeavySlosh: { value: 0 },
		uAvoSlosh: { value: 0 },
		uYT: { value: LQ.YT },
		uY0: { value: LQ.Y0 },
		uR: { value: rIn(LQ.YT) },
		uMilo: { value: 0 },
		uWhip: { value: 0 },
		uJeruk: { value: 0 },
		uSemangka: { value: 0 },
		uStroberi: { value: 0 },
		uAlpukat: { value: 0 },
		uMangga: { value: 0 },
		uNaga: { value: 0 },
		uPulp: { value: pulpNoiseTex },
		uKocokTex: { value: dummyTex },
		uBabyTex: { value: dummyTex },
		uJerukTex: { value: dummyTex },
		uSemangkaTex: { value: dummyTex },
		uStroberiTex: { value: dummyTex },
		uAlpukatTex: { value: dummyTex },
		uManggaTex: { value: dummyTex },
		uNagaTex: { value: dummyTex }
	};
}

export function patchJuiceMaterial(
	juiceMat: MeshPhysicalMaterial,
	juiceU: JuiceUniforms,
	fullFlavors: boolean
): void {
	const surf = buildSurfGlsl(fullFlavors);
	const extraSamplers = fullFlavors ? ', uBabyTex, uJerukTex, uSemangkaTex, uNagaTex' : '';
	const extraGlow = fullFlavors ? EXTRA_GLOW : '';
	const extraBefore = fullFlavors ? EXTRA_FLAVORS_BEFORE : '';
	const extraNaga = fullFlavors ? EXTRA_FLAVOR_NAGA : '';

	juiceMat.customProgramCacheKey = () => (fullFlavors ? 'zj-juice-all' : 'zj-juice-home');
	juiceMat.onBeforeCompile = (sh) => {
		Object.assign(sh.uniforms, juiceU);
		sh.vertexShader = sh.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 zjP;\n' + surf)
			.replace(
				'#include <beginnormal_vertex>',
				`#include <beginnormal_vertex>
      if (position.y > uYT - 1e-4) {
        vec2 gradient = zjGradient(position.xz);
        objectNormal = normalize(vec3(-gradient.x, 1.0, -gradient.y));
      }`
			)
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
      zjP = position;
      if (position.y > uYT - 0.22) {
        transformed.y += smoothstep(uYT - 0.22, uYT, position.y) * zjSurf(position.xz);
      }`
			);

		sh.fragmentShader = sh.fragmentShader
			.replace(
				'#include <opaque_fragment>',
				'float zjF = clamp(dot(normalize(normal), geometryViewDir), 0.0, 1.0);\n' +
					'float zjWall = 1.0 - smoothstep(uYT - 0.06, uYT - 0.02, zjP.y);\n' +
					'outgoingLight = outgoingLight * mix(1.0, mix(0.82, 1.04, smoothstep(0.0, 0.7, zjF)), zjWall);\n' +
					'vec2 zgp = fract(gl_FragCoord.xy * vec2(0.1031, 0.1030)); zgp += dot(zgp, zgp.yx + 33.33);\n' +
					'outgoingLight += (fract((zgp.x + zgp.y) * zgp.x) - 0.5) * 0.03;\n' +
					'float zn = texture2D(uPulp, vec2(atan(zjP.z, zjP.x) * 1.9 + zjP.y * 0.6, zjP.y * 5.5 + length(zjP.xz) * 2.4)).r;\n' +
					'outgoingLight *= 1.0 + (zn - 0.5) * mix(0.07, 0.012, clamp(uMilo + uWhip + uJeruk + uSemangka + uStroberi + uAlpukat + uMangga + uNaga, 0.0, 1.0));\n' +
					extraGlow +
					'outgoingLight += vec3(0.075, 0.028, 0.034) * pow(1.0 - zjF, 2.3) * zjWall * uStroberi;\n' +
					'outgoingLight += vec3(0.052, 0.062, 0.012) * pow(1.0 - zjF, 2.4) * zjWall * uAlpukat;\n' +
					'outgoingLight += vec3(0.110, 0.048, 0.002) * pow(1.0 - zjF, 2.2) * zjWall * uMangga;\n#include <opaque_fragment>'
			)
			.replace(
				'#include <common>',
				'#include <common>\nvarying vec3 zjP;\nuniform float uYT, uY0, uR, uMilo, uWhip, uJeruk, uSemangka, uStroberi, uAlpukat, uMangga, uNaga, uTime, uSlosh, uHeavySlosh, uAvoSlosh;\nuniform sampler2D uPulp, uKocokTex, uStroberiTex, uAlpukatTex, uManggaTex' +
					extraSamplers +
					';'
			)
			.replace(
				'#include <color_fragment>',
				`#include <color_fragment>
      float zjH = clamp((zjP.y - uY0) / (uYT - uY0), 0.0, 1.0);
      float zjAng = atan(zjP.z, zjP.x);
      float zjUWrap = fract(zjAng / 6.2831853 + 0.5);
      float zjCosAng = cos(zjAng);
      float zjRNorm = length(zjP.xz) / uR;
      bool zjIsTop = zjP.y > uYT - 0.003;
      if (uMilo > 0.001) {
        float milkSlosh = clamp(uHeavySlosh, -0.9, 0.9);
        float avoSlosh = clamp(uAvoSlosh, -0.9, 0.9);
        float milkBreath = sin(uTime * 0.42 + zjAng * 2.0) * 0.0055;
        float avoBreath = sin(uTime * 0.28 + zjAng * 2.0 - 0.6) * 0.0045;
        float uMilkDyn = fract(zjUWrap + milkSlosh * 0.048 * smoothstep(0.18, 0.92, zjH));
        float hMilkDyn = clamp(zjH + milkSlosh * 0.042 * zjCosAng * smoothstep(0.14, 0.95, zjH) + milkBreath * smoothstep(0.22, 0.9, zjH), 0.0, 1.0);
        float uAvoDyn = fract(zjUWrap + avoSlosh * 0.032 * smoothstep(0.02, 0.36, zjH));
        float hAvoDyn = clamp(zjH + avoSlosh * 0.034 * zjCosAng * smoothstep(0.03, 0.38, zjH) + avoBreath * smoothstep(0.04, 0.36, zjH), 0.0, 1.0);
        vec3 kMap = texture2D(uKocokTex, vec2(uMilkDyn, hMilkDyn)).rgb;
        float avoTex = texture2D(uKocokTex, vec2(uAvoDyn, hAvoDyn)).g;
        vec3 kocokCol;
        if (!zjIsTop) {
          float wave = 0.020 * sin(uAvoDyn * 18.8495) + 0.012 * cos(uAvoDyn * 31.4159 + 1.1) + (avoTex - 0.5) * 0.024;
          float milkBlend = smoothstep(0.265 + wave, 0.355 + wave, hAvoDyn);
          vec3 avoCol = mix(vec3(0.320, 0.460, 0.052), vec3(0.425, 0.575, 0.078), 0.45 + 0.55 * smoothstep(0.0, 0.30, hAvoDyn));
          avoCol = mix(avoCol, vec3(0.545, 0.665, 0.112), smoothstep(0.34, 0.80, avoTex) * 0.48);
          vec3 milkCol = mix(vec3(0.875, 0.830, 0.765), vec3(0.925, 0.890, 0.835), 0.35 + 0.65 * smoothstep(0.30, 0.88, hMilkDyn));
          milkCol = mix(milkCol, vec3(0.975, 0.955, 0.920), smoothstep(0.38, 0.86, kMap.b) * 0.52);
          kocokCol = mix(avoCol, milkCol, milkBlend);
          float kiss = milkBlend * (1.0 - milkBlend) * 4.0;
          kocokCol = mix(kocokCol, vec3(0.76, 0.81, 0.54), kiss * 0.22);
          float isWall = 1.0 - smoothstep(uYT - 0.008, uYT - 0.001, zjP.y);
          float drip = kMap.r * isWall;
          vec3 dripCol = mix(vec3(0.28, 0.082, 0.018), vec3(0.068, 0.012, 0.002), smoothstep(0.28, 0.78, drip));
          kocokCol = mix(kocokCol, dripCol, smoothstep(0.08, 0.62, drip) * 0.92);
        } else {
          float sp = fract(sin(dot(floor(zjP.xz * 300.0), vec2(12.9898, 78.233))) * 43758.5453);
          float sp2 = fract(sin(dot(floor(zjP.xz * 120.0), vec2(39.346, 11.135))) * 24634.6345);
          float miloSpread = 1.0 - smoothstep(0.93, 0.995, zjRNorm + (sp2 - 0.5) * 0.03);
          kocokCol = mix(vec3(0.925, 0.890, 0.835), vec3(0.397, 0.138, 0.051), miloSpread * (0.85 + 0.15 * sp));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, kocokCol, uMilo);
      }${extraBefore}
      if (uStroberi > 0.001) {
        float stSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.72), -0.9, 0.9);
        float stBreath = sin(uTime * 0.65 + zjAng * 2.0) * 0.003;
        float uStDyn = fract(zjUWrap + stSlosh * 0.042 * smoothstep(0.06, 0.96, zjH));
        float hStDyn = clamp(zjH + stSlosh * 0.036 * zjCosAng * smoothstep(0.06, 0.97, zjH) + stBreath * smoothstep(0.15, 0.96, zjH), 0.0, 1.0);
        vec2 stUv = zjIsTop ? (zjP.xz * 2.2 + vec2(0.5)) : vec2(uStDyn, hStDyn);
        vec4 stMap = texture2D(uStroberiTex, stUv);
        vec3 seedRim = vec3(0.26, 0.08, 0.008);
        vec3 seedCore = vec3(0.69, 0.33, 0.032);
        vec3 stCol;
        if (!zjIsTop) {
          stCol = mix(vec3(0.46, 0.078, 0.098), vec3(0.75, 0.235, 0.268), smoothstep(0.0, 0.055, hStDyn));
          stCol = mix(stCol, vec3(0.84, 0.310, 0.345), smoothstep(0.55, 0.93, hStDyn));
          stCol = mix(stCol, vec3(0.58, 0.145, 0.175), smoothstep(0.46, 0.14, stMap.r) * 0.36);
          stCol = mix(stCol, vec3(0.92, 0.50, 0.53), smoothstep(0.54, 0.88, stMap.r) * 0.28);
          stCol = mix(stCol, vec3(0.58, 0.125, 0.165), smoothstep(0.12, 0.88, stMap.a) * 0.38);
          stCol = mix(stCol, mix(vec3(0.95, 0.56, 0.60), vec3(0.985, 0.76, 0.79), smoothstep(0.42, 0.92, stMap.g)), smoothstep(0.14, 0.84, stMap.g) * 0.68);
          stCol = mix(stCol, seedRim, smoothstep(0.16, 0.46, stMap.b) * 0.78);
          stCol = mix(stCol, seedCore, smoothstep(0.46, 0.84, stMap.b) * 0.92);
        } else {
          float microP = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);
          float f1 = sin(zjP.x * 13.5 + zjP.z * 8.0 + 0.6) * cos(zjP.z * 11.0 - zjP.x * 5.0 - 0.4);
          float f2 = sin(zjP.x * 21.0 - zjP.z * 17.0 + 1.9) * 0.42;
          float mound = clamp(0.5 + 0.44 * f1 + f2 * 0.25, 0.0, 1.0);
          vec3 tCrevice = vec3(0.71, 0.195, 0.235);
          stCol = mix(tCrevice, vec3(0.87, 0.34, 0.38), smoothstep(0.12, 0.58, mound));
          stCol = mix(stCol, vec3(0.97, 0.69, 0.72), smoothstep(0.52, 0.92, mound) * 0.82);
          stCol = mix(stCol, tCrevice, smoothstep(0.45, 0.12, stMap.r) * 0.30);
          stCol = mix(stCol, vec3(0.985, 0.78, 0.81), smoothstep(0.62, 0.95, microP) * 0.32);
          float rimWob = 0.80 + 0.04 * sin(zjAng * 5.0 + 0.8) + 0.025 * cos(zjAng * 9.0 - 0.3);
          float rimRing = smoothstep(rimWob, 0.96, zjRNorm);
          vec3 rimCol = mix(vec3(0.96, 0.60, 0.64), vec3(0.99, 0.82, 0.84), smoothstep(0.35, 0.88, microP + stMap.g * 0.25));
          stCol = mix(stCol, rimCol, rimRing * 0.86);
          stCol = mix(stCol, tCrevice, rimRing * smoothstep(0.74, 0.94, fract(microP * 7.3)) * 0.28);
          float ts = 0.0;
          vec2 p1 = zjP.xz - vec2(0.125, 0.085);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.011, length(vec2(p1.x * 0.78 + p1.y * 0.62, (-p1.x * 0.62 + p1.y * 0.78) * 1.65))));
          vec2 p2 = zjP.xz - vec2(-0.155, 0.045);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.0105, length(vec2(p2.x * 0.45 - p2.y * 0.89, (p2.x * 0.89 + p2.y * 0.45) * 1.6))));
          vec2 p3 = zjP.xz - vec2(0.035, -0.175);
          ts = max(ts, 1.0 - smoothstep(0.004, 0.010, length(vec2(p3.x * 0.92 + p3.y * 0.38, (-p3.x * 0.38 + p3.y * 0.92) * 1.7))));
          vec2 p4 = zjP.xz - vec2(-0.075, -0.115);
          ts = max(ts, 1.0 - smoothstep(0.0038, 0.0098, length(vec2(p4.x * 0.65 - p4.y * 0.76, (p4.x * 0.76 + p4.y * 0.65) * 1.65))));
          stCol = mix(stCol, seedRim, smoothstep(0.14, 0.45, ts) * 0.82);
          stCol = mix(stCol, seedCore, smoothstep(0.45, 0.85, ts) * 0.94);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, stCol, uStroberi);
      }
      if (uAlpukat > 0.001) {
        float aSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.88), -0.9, 0.9);
        float aBreath = sin(uTime * 0.52 + zjAng * 2.0) * 0.002;
        float uADyn = fract(zjUWrap + aSlosh * 0.034 * smoothstep(0.06, 0.96, zjH));
        float hADyn = clamp(zjH + aSlosh * 0.028 * zjCosAng * smoothstep(0.06, 0.97, zjH) + aBreath * smoothstep(0.15, 0.96, zjH), 0.0, 1.0);
        vec2 aUv = zjIsTop ? (zjP.xz * 2.3 + vec2(0.5)) : vec2(uADyn, hADyn);
        vec3 aMap = texture2D(uAlpukatTex, aUv).rgb;
        vec3 aBase = diffuseColor.rgb;
        vec3 aOlive = aBase * vec3(0.84, 0.88, 0.78);
        vec3 aCream = aBase * vec3(1.10, 1.08, 1.24);
        vec3 aRimBub = mix(aBase * 1.18, vec3(0.84, 0.88, 0.56), 0.38);
        vec3 aCol;
        if (!zjIsTop) {
          aCol = mix(aOlive, aBase, smoothstep(0.0, 0.08, hADyn));
          aCol = mix(aCol, aOlive, smoothstep(0.46, 0.14, aMap.r) * 0.34);
          aCol = mix(aCol, aCream, smoothstep(0.54, 0.88, aMap.r) * 0.32);
          aCol = mix(aCol, aBase * 0.74, smoothstep(0.22, 0.85, aMap.b) * 0.38);
          aCol = mix(aCol, aRimBub, smoothstep(0.18, 0.88, aMap.g) * 0.55);
        } else {
          float microP = fract(sin(dot(floor(zjP.xz * 220.0), vec2(12.9898, 78.233))) * 43758.5453);
          float spiral = sin(zjRNorm * 19.0 - zjAng + 0.4 * sin(zjAng * 2.0));
          float ridge = 0.5 + 0.5 * spiral * smoothstep(0.05, 0.25, zjRNorm);
          aCol = mix(aOlive, aBase, smoothstep(0.15, 0.58, ridge));
          aCol = mix(aCol, aCream, smoothstep(0.55, 0.92, ridge) * 0.72);
          aCol = mix(aCol, aOlive, smoothstep(0.42, 0.12, aMap.r) * 0.22);
          aCol = mix(aCol, aCream, smoothstep(0.62, 0.92, aMap.r) * 0.18);
          float ph = 0.0;
          ph = max(ph, 1.0 - smoothstep(0.003, 0.009, length(zjP.xz - vec2(0.13, -0.08))));
          ph = max(ph, 1.0 - smoothstep(0.003, 0.0085, length(zjP.xz - vec2(-0.14, 0.09))));
          ph = max(ph, 1.0 - smoothstep(0.0025, 0.008, length(zjP.xz - vec2(0.04, 0.16))));
          ph = max(ph, 1.0 - smoothstep(0.0025, 0.0075, length(zjP.xz - vec2(-0.07, -0.15))));
          aCol = mix(aCol, aBase * 0.68, ph * 0.52);
          float rimRing = smoothstep(0.84, 0.97, zjRNorm);
          aCol = mix(aCol, aRimBub, rimRing * (0.45 + 0.45 * smoothstep(0.45, 0.92, microP)) * 0.62);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, aCol, uAlpukat);
      }
      if (uMangga > 0.001) {
        float mSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.85), -0.9, 0.9);
        float mBreath = sin(uTime * 0.56 + zjAng * 2.0) * 0.0022;
        float uMDyn = fract(zjUWrap + mSlosh * 0.036 * smoothstep(0.06, 0.96, zjH));
        float hMDyn = clamp(zjH + mSlosh * 0.030 * zjCosAng * smoothstep(0.06, 0.97, zjH) + mBreath * smoothstep(0.15, 0.96, zjH), 0.0, 1.0);
        vec2 mUv = zjIsTop ? (zjP.xz * 2.2 + vec2(0.5)) : vec2(uMDyn, hMDyn);
        vec3 mMap = texture2D(uManggaTex, mUv).rgb;
        vec3 mMid = vec3(0.91, 0.305, 0.004);
        vec3 mUpper = vec3(0.98, 0.445, 0.011);
        vec3 mPocketDark = vec3(0.76, 0.215, 0.002);
        vec3 mCol;
        if (!zjIsTop) {
          mCol = mix(vec3(0.67, 0.155, 0.002), mMid, smoothstep(0.0, 0.32, hMDyn));
          mCol = mix(mCol, mUpper, smoothstep(0.62, 0.96, hMDyn));
          mCol = mix(mCol, mPocketDark, smoothstep(0.46, 0.14, mMap.r) * 0.34);
          mCol = mix(mCol, vec3(0.99, 0.505, 0.018), smoothstep(0.54, 0.88, mMap.r) * 0.30);
          mCol = mix(mCol, vec3(0.62, 0.14, 0.001), smoothstep(0.22, 0.85, mMap.b) * 0.35);
          mCol = mix(mCol, vec3(1.0, 0.69, 0.14), smoothstep(0.20, 0.88, mMap.g) * 0.52);
        } else {
          float microP = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);
          mCol = mix(mMid, mUpper, 0.42 + smoothstep(0.25, 0.85, mMap.r) * 0.22);
          mCol = mix(mCol, mPocketDark, smoothstep(0.42, 0.14, mMap.r) * 0.16);
          float rimRing = smoothstep(0.86, 0.98, zjRNorm);
          mCol = mix(mCol, vec3(1.0, 0.78, 0.26), rimRing * (0.35 + 0.45 * smoothstep(0.45, 0.9, microP)) * 0.55);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, mCol, uMangga);
      }${extraNaga}`
			)
			.replace(
				'#include <emissivemap_fragment>',
				`#include <emissivemap_fragment>
      float zjCustom = clamp(uMilo + uWhip + uJeruk + uSemangka + uStroberi + uAlpukat + uMangga + uNaga, 0.0, 1.0);
      if (zjCustom > 0.001) {
        float emK = mix(0.115, 0.16, clamp(uJeruk + uSemangka, 0.0, 1.0));
        emK = mix(emK, 0.14, clamp(uAlpukat + uMangga * 0.7 + uNaga * 0.85, 0.0, 1.0));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, diffuseColor.rgb * emK, zjCustom);
      }`
			);
	};
}
