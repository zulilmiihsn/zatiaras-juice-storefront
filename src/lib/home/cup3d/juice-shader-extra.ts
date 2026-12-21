export const EXTRA_GLOW =
	'outgoingLight += vec3(0.075, 0.052, 0.004) * pow(1.0 - zjF, 2.2) * zjWall * uJeruk;\n' +
	'outgoingLight += vec3(0.115, 0.018, 0.024) * pow(1.0 - zjF, 2.0) * zjWall * uSemangka;\n' +
	'outgoingLight += vec3(0.145, 0.008, 0.052) * pow(1.0 - zjF, 2.0) * zjWall * uNaga;\n';

export const EXTRA_FLAVORS_BEFORE = `
      if (uWhip > 0.001) {
        float bSlosh = clamp(uHeavySlosh, -0.9, 0.9);
        float bBreath = sin(uTime * 0.4 + zjAng * 2.0) * 0.005;
        float uBabyDyn = fract(zjUWrap + bSlosh * 0.045 * smoothstep(0.12, 0.92, zjH));
        float hBabyDyn = clamp(zjH + bSlosh * 0.038 * zjCosAng * smoothstep(0.1, 0.92, zjH) + bBreath * smoothstep(0.15, 0.85, zjH), 0.0, 1.0);
        vec3 bMap = texture2D(uBabyTex, vec2(uBabyDyn, hBabyDyn)).rgb;
        float mangoDepth = smoothstep(0.0, 0.78, hBabyDyn);
        vec3 slushCol = mix(vec3(0.76, 0.34, 0.012), vec3(0.96, 0.58, 0.055), 0.4 + 0.6 * mangoDepth);
        slushCol = mix(slushCol, vec3(1.0, 0.76, 0.19), smoothstep(0.35, 0.86, bMap.b) * 0.48);
        vec3 babyCol = mix(slushCol, vec3(0.95, 0.89, 0.73), bMap.r * 0.68);
        float collarMask = smoothstep(0.08, 0.65, bMap.g);
        vec3 whipLit = vec3(0.94, 0.91, 0.85);
        vec3 collarCol = mix(vec3(0.78, 0.72, 0.64), whipLit, clamp((bMap.g - 0.72) / 0.28, 0.0, 1.0));
        babyCol = mix(babyCol, collarCol, collarMask);
        if (zjIsTop) babyCol = whipLit;
        diffuseColor.rgb = mix(diffuseColor.rgb, babyCol, uWhip);
      }
      if (uJeruk > 0.001) {
        float jSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.55), -0.9, 0.9);
        float jBreath = sin(uTime * 0.65 + zjAng * 2.0) * 0.0045;
        float uJDyn = fract(zjUWrap + jSlosh * 0.055 * smoothstep(0.08, 0.95, zjH));
        float hJDyn = clamp(zjH + jSlosh * 0.044 * zjCosAng * smoothstep(0.08, 0.96, zjH) + jBreath * smoothstep(0.15, 0.95, zjH), 0.0, 1.0);
        vec2 jUv = zjIsTop ? (zjP.xz * 2.4 + vec2(0.5)) : vec2(uJDyn, hJDyn);
        vec3 jMap = texture2D(uJerukTex, jUv).rgb;
        vec3 jCol;
        if (!zjIsTop) {
          jCol = mix(vec3(0.76, 0.30, 0.004), vec3(0.93, 0.47, 0.012), smoothstep(0.0, 0.36, hJDyn));
          jCol = mix(jCol, vec3(1.00, 0.63, 0.045), smoothstep(0.72, 0.96, hJDyn));
          jCol = mix(jCol, vec3(1.00, 0.78, 0.19), smoothstep(0.38, 0.88, jMap.r) * 0.32);
          vec3 collarCol = mix(vec3(0.98, 0.72, 0.16), vec3(0.99, 0.89, 0.54), smoothstep(0.45, 0.95, jMap.g));
          jCol = mix(jCol, collarCol, smoothstep(0.12, 0.75, jMap.g) * 0.86);
        } else {
          float swirlA = zjAng + zjRNorm * 5.2 - uTime * 0.12;
          float swirlWave = 0.5 + 0.5 * sin(swirlA * 3.0 + sin(zjRNorm * 14.0) * 0.8);
          float frothNoise = jMap.b;
          float fineBub = fract(sin(dot(floor(zjP.xz * 220.0), vec2(12.9898, 78.233))) * 43758.5453);
          float frothMask = smoothstep(0.28, 0.82, swirlWave * 0.55 + frothNoise * 0.45);
          jCol = mix(vec3(0.95, 0.52, 0.015), vec3(0.99, 0.76, 0.24), frothMask * 0.82);
          float rimLace = smoothstep(0.72, 0.98, zjRNorm) * (0.55 + 0.45 * smoothstep(0.42, 0.88, fineBub));
          float centerLace = smoothstep(0.76, 0.96, frothNoise * swirlWave) * 0.45;
          jCol = mix(jCol, vec3(0.99, 0.91, 0.60), clamp(rimLace * 0.85 + centerLace, 0.0, 0.9));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, jCol, uJeruk);
      }
      if (uSemangka > 0.001) {
        float sSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.28), -0.9, 0.9);
        float sBreath = sin(uTime * 0.8 + zjAng * 2.0) * 0.005;
        float uSDyn = fract(zjUWrap + sSlosh * 0.062 * smoothstep(0.06, 0.96, zjH));
        float hSDyn = clamp(zjH + sSlosh * 0.052 * zjCosAng * smoothstep(0.06, 0.97, zjH) + sBreath * smoothstep(0.15, 0.96, zjH), 0.0, 1.0);
        vec2 sUv = zjIsTop ? (zjP.xz * 2.1 + vec2(0.5)) : vec2(uSDyn, hSDyn);
        vec3 sMap = texture2D(uSemangkaTex, sUv).rgb;
        vec3 sCol;
        if (!zjIsTop) {
          sCol = mix(vec3(0.68, 0.024, 0.036), vec3(0.84, 0.048, 0.068), smoothstep(0.0, 0.42, hSDyn));
          sCol = mix(sCol, vec3(0.92, 0.115, 0.145), smoothstep(0.64, 0.92, hSDyn));
          sCol = mix(sCol, vec3(0.98, 0.26, 0.30), smoothstep(0.40, 0.90, sMap.r) * 0.34);
          vec3 foamCol = mix(vec3(0.94, 0.36, 0.40), vec3(0.99, 0.72, 0.75), smoothstep(0.25, 0.85, sMap.b));
          sCol = mix(sCol, foamCol, smoothstep(0.08, 0.78, sMap.g) * 0.88);
          sCol = mix(sCol, vec3(1.0, 0.86, 0.88), smoothstep(0.55, 0.96, sMap.b) * 0.55);
        } else {
          float microB = fract(sin(dot(floor(zjP.xz * 210.0), vec2(12.9898, 78.233))) * 43758.5453);
          sCol = mix(vec3(0.84, 0.055, 0.075), vec3(0.95, 0.19, 0.23), smoothstep(0.25, 0.82, sMap.r));
          float ringWob = 0.76 + 0.06 * sin(zjAng * 4.0 + 1.1) + 0.04 * cos(zjAng * 7.0 - 0.5);
          float rimRing = smoothstep(ringWob, 0.96, zjRNorm) * (0.68 + 0.32 * smoothstep(0.35, 0.85, microB));
          float dP1 = length(zjP.xz - vec2(0.11, 0.08)) / uR;
          float dP2 = length(zjP.xz - vec2(-0.14, 0.05)) / uR;
          float dP3 = length(zjP.xz - vec2(0.02, -0.15)) / uR;
          float pockets = max(1.0 - smoothstep(0.08, 0.28, dP1), max(1.0 - smoothstep(0.06, 0.24, dP2), 1.0 - smoothstep(0.06, 0.22, dP3))) * (0.45 + 0.55 * smoothstep(0.32, 0.85, microB + sMap.g * 0.3));
          float topFoam = clamp(rimRing * 0.92 + pockets * 0.82, 0.0, 0.95);
          vec3 topFoamCol = mix(vec3(0.96, 0.44, 0.48), vec3(1.0, 0.82, 0.85), smoothstep(0.4, 0.9, microB));
          sCol = mix(sCol, topFoamCol, topFoam);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, sCol, uSemangka);
      }`;

export const EXTRA_FLAVOR_NAGA = `
      if (uNaga > 0.001) {
        float nSlosh = clamp(mix(uSlosh, uHeavySlosh, 0.88), -0.9, 0.9);
        float nBreath = sin(uTime * 0.52 + zjAng * 2.0) * 0.002;
        float uNDyn = fract(zjUWrap + nSlosh * 0.034 * smoothstep(0.06, 0.96, zjH));
        float hNDyn = clamp(zjH + nSlosh * 0.028 * zjCosAng * smoothstep(0.06, 0.97, zjH) + nBreath * smoothstep(0.15, 0.96, zjH), 0.0, 1.0);
        vec2 nUv = zjIsTop ? (zjP.xz * 2.2 + vec2(0.5)) : vec2(uNDyn, hNDyn);
        vec4 nMap = texture2D(uNagaTex, nUv);
        vec3 nGhost = vec3(0.18, 0.001, 0.042);
        vec3 nCol;
        if (!zjIsTop) {
          nCol = mix(vec3(0.28, 0.001, 0.052), vec3(0.58, 0.002, 0.102), smoothstep(0.0, 0.08, hNDyn));
          nCol = mix(nCol, vec3(0.78, 0.004, 0.152), smoothstep(0.08, 0.42, hNDyn));
          nCol = mix(nCol, vec3(0.89, 0.012, 0.205), smoothstep(0.65, 0.96, hNDyn));
          nCol = mix(nCol, vec3(0.46, 0.002, 0.082), smoothstep(0.45, 0.12, nMap.r) * 0.38);
          nCol = mix(nCol, vec3(0.93, 0.048, 0.300), smoothstep(0.56, 0.90, nMap.r) * 0.30);
          nCol = mix(nCol, nGhost, smoothstep(0.16, 0.88, nMap.a) * 0.36);
          nCol = mix(nCol, vec3(0.95, 0.22, 0.50), smoothstep(0.18, 0.88, nMap.g) * 0.72);
        } else {
          float microP = fract(sin(dot(floor(zjP.xz * 230.0), vec2(12.9898, 78.233))) * 43758.5453);
          float ridge = 0.5 + 0.5 * sin(zjRNorm * 17.5 - zjAng + 0.45 * sin(zjP.x * 10.0 + zjP.z * 8.0));
          vec3 tVal = vec3(0.48, 0.002, 0.082);
          nCol = mix(tVal, vec3(0.79, 0.005, 0.155), smoothstep(0.14, 0.55, ridge));
          nCol = mix(nCol, vec3(0.92, 0.025, 0.245), smoothstep(0.52, 0.92, ridge) * 0.82);
          nCol = mix(nCol, tVal, smoothstep(0.42, 0.12, nMap.r) * 0.24);
          float rimRing = smoothstep(0.85, 0.97, zjRNorm);
          float c1 = 1.0 - smoothstep(0.05, 0.18, length(zjP.xz - vec2(0.19, 0.14)) / uR);
          float c2 = 1.0 - smoothstep(0.04, 0.16, length(zjP.xz - vec2(-0.21, -0.09)) / uR);
          float c3 = 1.0 - smoothstep(0.04, 0.15, length(zjP.xz - vec2(0.05, -0.22)) / uR);
          float topFoam = clamp(rimRing * 0.88 + max(c1, max(c2, c3)) * 0.65, 0.0, 0.92);
          vec3 tFoamCol = mix(vec3(0.92, 0.16, 0.44), vec3(0.98, 0.46, 0.68), smoothstep(0.35, 0.88, microP));
          nCol = mix(nCol, tFoamCol, topFoam * (0.48 + 0.52 * smoothstep(0.35, 0.88, microP)));
          float ts = 0.0;
          vec2 q1 = zjP.xz - vec2(0.11, 0.075);
          ts = max(ts, 1.0 - smoothstep(0.002, 0.013, length(vec2(q1.x * 0.82 + q1.y * 0.57, (-q1.x * 0.57 + q1.y * 0.82) * 1.6))));
          vec2 q2 = zjP.xz - vec2(-0.135, -0.065);
          ts = max(ts, 1.0 - smoothstep(0.002, 0.0125, length(vec2(q2.x * 0.42 - q2.y * 0.91, (q2.x * 0.91 + q2.y * 0.42) * 1.55))));
          nCol = mix(nCol, nGhost, smoothstep(0.15, 0.85, ts) * 0.34);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, nCol, uNaga);
      }`;
