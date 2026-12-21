export function buildSurfGlsl(fullFlavors: boolean): string {
	return `
  uniform float uTime, uSlosh, uHeavySlosh, uYT, uR, uMilo, uWhip, uJeruk, uSemangka, uStroberi, uAlpukat, uMangga, uNaga;
  float zjHeavyAmt() { return clamp(uMilo + uWhip + uJeruk * 0.55 + uSemangka * 0.25 + uStroberi * 0.72 + uAlpukat * 0.88 + uMangga * 0.85 + uNaga * 0.88, 0.0, 1.0); }
  float zjActiveSlosh() { return mix(uSlosh, uHeavySlosh, zjHeavyAmt()); }
  float zjAmp() { return (0.7 + 3.0 * abs(zjActiveSlosh())) * mix(1.0, 0.45, clamp(uMilo + uWhip + uJeruk * 0.3 + uSemangka * 0.15 + uStroberi * 0.52 + uAlpukat * 0.72 + uMangga * 0.68 + uNaga * 0.72, 0.0, 1.0)); }
  float zjSlope() { return clamp(zjActiveSlosh(), -0.9, 0.9) * 0.11 * mix(1.0, 0.52, clamp(uMilo + uWhip + uJeruk * 0.3 + uSemangka * 0.15 + uStroberi * 0.48 + uAlpukat * 0.65 + uMangga * 0.62 + uNaga * 0.65, 0.0, 1.0)); }
  vec3 zjPhase(vec2 p) {
    float spd = mix(1.0, 0.42, clamp(uMilo + uWhip + uJeruk * 0.35 + uSemangka * 0.18 + uStroberi * 0.55 + uAlpukat * 0.72 + uMangga * 0.68 + uNaga * 0.72, 0.0, 1.0));
    return vec3(p.x * 9.0 + uTime * 1.25 * spd, p.y * 11.0 - uTime * 1.05 * spd + p.x * 3.0,
                (p.x + p.y) * 17.0 + uTime * 1.7 * spd);
  }
  float zjRadial(vec2 p) {
    float radius = length(p);
    float rim = smoothstep(0.80, 1.0, radius / uR);
    return 0.0035 * zjAmp() * sin(radius * 22.0 - uTime * 2.1) + 0.016 * rim * rim;
  }
  float zjTopDome(vec2 p) {
    float dSum = uStroberi + uAlpukat${fullFlavors ? ' + uNaga' : ''};
    if (dSum <= 0.001) return 0.0;
    float r = clamp(length(p) / uR, 0.0, 1.0);
    float edgeFade = 1.0 - smoothstep(0.66, 0.98, r);
    float outH = 0.0;
    if (uStroberi > 0.001) {
      float dome = (1.0 - r * r) * 0.024;
      float f1 = sin(p.x * 13.5 + p.y * 8.0 + 0.6) * cos(p.y * 11.0 - p.x * 5.0 - 0.4);
      float f2 = sin(p.x * 21.0 - p.y * 17.0 + 1.9) * 0.42;
      outH += (dome + (0.5 + 0.5 * f1 + f2 * 0.35) * 0.014 * edgeFade) * uStroberi;
    }
    if (uAlpukat > 0.001) {
      float ang = atan(p.y, p.x);
      float dome = (1.0 - r * r) * 0.021;
      float spiral = sin(r * 19.0 - ang + 0.4 * sin(ang * 2.0));
      float folds = (0.5 + 0.5 * spiral) * 0.0085 * edgeFade * smoothstep(0.05, 0.28, r);
      outH += (dome + folds) * uAlpukat;
    }${
			fullFlavors
				? `
    if (uNaga > 0.001) {
      float ang = atan(p.y, p.x);
      float dome = (1.0 - r * r) * 0.022;
      float ridge = sin(r * 17.5 - ang * 1.0 + 0.45 * sin(p.x * 10.0 + p.y * 8.0));
      outH += (dome + (0.5 + 0.5 * ridge) * 0.010 * edgeFade) * uNaga;
    }`
				: ''
		}
    return outH;
  }
  float zjSurf(vec2 p) {
    return dot(vec3(0.0055, 0.0045, 0.0025), sin(zjPhase(p))) * zjAmp() + p.x * zjSlope() + zjRadial(p) + zjTopDome(p);
  }
  vec2 zjGradient(vec2 p) {
    const float e = 0.006;
    vec3 c = vec3(0.0055, 0.0045, 0.0025) * cos(zjPhase(p));
    vec2 linear = vec2(dot(c, sin(e * vec3(9.0, 3.0, 17.0))),
                       dot(c, sin(e * vec3(0.0, 11.0, 17.0))));
    vec2 x = vec2(e, 0.0), z = vec2(0.0, e);
    vec2 radial = vec2(zjRadial(p + x) - zjRadial(p - x), zjRadial(p + z) - zjRadial(p - z));
    vec2 domeG = vec2(zjTopDome(p + x) - zjTopDome(p - x), zjTopDome(p + z) - zjTopDome(p - z));
    return linear * (zjAmp() / e) + (radial + domeG) / (2.0 * e) + vec2(zjSlope(), 0.0);
  }`;
}
