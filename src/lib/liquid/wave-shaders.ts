// Shader GLSL ES 3.00 untuk lembaran cairan ter-rasterisasi dan impostor splash.
import { FIELD_BOTTOM, FIELD_TOP } from './surface-waves';
import { CREST_BASE, LINE_CELLS } from './wave-line';

const PROJECT = `
uniform vec2 uRes, uPrincipal;
uniform vec3 uCam, uRight, uUp, uFwd;
uniform float uFocal;
vec4 project(vec3 p) {
	vec3 delta = p - uCam;
	float depth = dot(delta, uFwd);
	vec2 center = 2.0 * uPrincipal / uRes - 1.0;
	vec2 projected = 2.0 * uFocal * vec2(dot(delta, uRight) * uRes.y / uRes.x, dot(delta, uUp));
	return vec4(center * depth + projected, 1.002503 * depth - 0.20025, depth);
}`;

export const WAVE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aUv;
uniform highp sampler2D uRippleField, uLine;
uniform float uTime, uH, uLag, uLevel, uSpan;
out vec3 vWorld, vNormal;
out float vDepth, vShade;
${PROJECT}

float rippleAt(vec2 position) {
	vec2 uv = vec2(position.x / (2.0 * uSpan) + 0.5, (position.y - ${FIELD_BOTTOM.toFixed(1)}) / ${(FIELD_TOP - FIELD_BOTTOM).toFixed(1)});
	if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
	ivec2 size = textureSize(uRippleField, 0), edge = size - 1;
	vec2 coord = uv * vec2(size - 1);
	ivec2 cell = ivec2(floor(coord));
	vec2 f = fract(coord);
	float a = texelFetch(uRippleField, clamp(cell, ivec2(0), edge), 0).r;
	float b = texelFetch(uRippleField, clamp(cell + ivec2(1, 0), ivec2(0), edge), 0).r;
	float c = texelFetch(uRippleField, clamp(cell + ivec2(0, 1), ivec2(0), edge), 0).r;
	float d = texelFetch(uRippleField, clamp(cell + ivec2(1, 1), ivec2(0), edge), 0).r;
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec2 lineCell(int i) {
	return texelFetch(uLine, ivec2(clamp(i, 0, ${LINE_CELLS - 1}), 0), 0).rg;
}

vec2 lineAt(float x) {
	float c = clamp((x / (2.0 * uSpan) + 0.5) * ${(LINE_CELLS - 1).toFixed(1)}, 0.0, ${(LINE_CELLS - 1).toFixed(1)});
	int i = int(floor(c));
	float t = c - float(i);
	vec2 p0 = lineCell(i - 1), p1 = lineCell(i), p2 = lineCell(i + 1), p3 = lineCell(i + 2);
	return p1 + 0.5 * t * (p2 - p0 + t * (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3 + t * (3.0 * (p1 - p2) + p3 - p0)));
}

float shapeCrest(float e) {
	return e + 0.8 * max(e, 0.0) * max(e, 0.0) + 0.3 * min(e, 0.0) * min(e, 0.0);
}

float crest(float x) {
	float chop = (1.0 + uH) * (0.008 * sin(x * 3.1 - uTime * 2.2) + 0.005 * sin(x * 5.2 + uTime * 2.9 + 1.7));
	return ${CREST_BASE.toFixed(3)} + shapeCrest(lineAt(x).x) + chop;
}

float faceWaves(vec2 p) {
	p += 0.25 * sin(p.yx * vec2(0.9, 1.3) + uTime * vec2(0.5, 0.4));
	float s = 0.0;
	s += sin(dot(p, vec2(1.3, -2.1)) + uTime * 2.6);
	s += 0.8 * sin(dot(p, vec2(-1.8, -1.5)) + uTime * 2.3 + 1.7);
	s += 0.6 * sin(dot(p, vec2(2.6, -0.7)) + uTime * 3.1 + 0.4);
	s += 0.45 * sin(dot(p, vec2(-0.9, -3.2)) + uTime * 3.4 + 2.9);
	s += 0.3 * sin(dot(p, vec2(3.7, 1.4)) - uTime * 3.9 + 4.1);
	return s / 3.15;
}

vec4 surface(vec2 uv) {
	float x = uv.x * uSpan;
	float top = crest(x);
	float t = uv.y;
	float curve = 1.0 - pow(1.0 - t, 1.4);
	float body = ${CREST_BASE.toFixed(3)} + shapeCrest(lineAt(x).y);
	float lipDepth = (top + 10.0) * (1.0 - curve);
	float guide = mix(body, top, exp(-lipDepth / 0.3));
	float y = mix(-10.0, guide, curve);
	float depth = top - y;
	float bodyDepth = guide - y;
	float z = 1.05 * (1.0 - exp(-bodyDepth * bodyDepth * 1.1)) - 0.08 * bodyDepth;
	float fold = exp(-pow((bodyDepth - 0.75) / 1.15, 2.0)) * smoothstep(0.0, 0.4, bodyDepth);
	float shoulder = body + 0.2 + 0.18 * sin(x * 0.8 - 0.4 + uTime * 0.22);
	z += 0.22 * exp(-pow((y - shoulder + 0.45) / 0.65, 2.0)) * smoothstep(0.0, 0.4, depth);
	z += fold * 0.075 * sin(x * 0.9 + bodyDepth * 1.1 - uTime * 1.3);
	z += (0.022 + 0.05 * min(uH, 1.0)) * faceWaves(vec2(x, y)) * smoothstep(0.0, 0.35, depth);
	z += uLag * 0.25 * fold;
	z += rippleAt(vec2(x, y));
	return vec4(x, y + uLevel, z, depth);
}

float occlusion(float x, float depth) {
	float own = crest(x);
	float shadow = 0.0;
	for (int k = 1; k <= 5; k++) {
		float d = 0.22 * float(k);
		shadow = max(shadow, smoothstep(0.0, 0.3, crest(x - d) - own - 1.1 * d) * (1.0 - 0.12 * float(k)));
	}
	float body = ${CREST_BASE.toFixed(3)} + shapeCrest(lineAt(x).y);
	float trough = smoothstep(0.02, 0.35, body - own);
	return clamp(max(shadow, 0.75 * trough) * exp(-max(depth, 0.0) * 0.35), 0.0, 1.0);
}

void main() {
	if (uLevel > 6.6) {
		gl_Position = vec4(aUv.x, aUv.y * 2.0 - 1.0, 0.0, 1.0);
		vWorld = vec3(0.0); vNormal = vec3(0.0, 0.0, 1.0); vDepth = 1.0; vShade = 0.0;
		return;
	}
	vec4 point = surface(aUv);
	vec3 p = point.xyz;
	vec3 dx = surface(aUv + vec2(0.0005, 0.0)).xyz - surface(aUv - vec2(0.0005, 0.0)).xyz;
	vec3 dy = surface(aUv + vec2(0.0, 0.0005)).xyz - surface(aUv - vec2(0.0, 0.0005)).xyz;
	vec3 n = normalize(cross(dx, dy));
	vWorld = p; vNormal = n; vDepth = point.w;
	vShade = occlusion(p.x, point.w);
	gl_Position = project(p);
}`;

const SHADE = `
uniform vec3 uCam;
uniform float uLevel, uTime;
uniform vec3 uDye, uFadeColor;
uniform float uFadePx;
const vec3 PINK = vec3(1.0, 0.0627451, 0.5058824);

float panel(vec3 ray, vec3 direction, vec2 extent) {
	float facing = dot(ray, direction);
	if (facing <= 0.0) return 0.0;
	vec3 right = normalize(cross(direction, vec3(0.0, 1.0, 0.0)));
	vec3 up = cross(right, direction);
	vec2 uv = vec2(dot(ray, right), dot(ray, up)) / facing;
	vec2 scaled = uv / extent;
	return exp(-pow(dot(scaled, scaled), 1.6) * 2.5);
}

vec3 sky(vec3 ray) {
	return mix(vec3(0.1, 0.02, 0.06), vec3(0.34, 0.26, 0.24), smoothstep(-0.15, 0.6, ray.y));
}

vec3 studio(vec3 ray) {
	vec3 light = sky(ray);
	light += 14.0 * panel(ray, normalize(vec3(-0.45, 0.7, 0.55)), vec2(0.26, 0.2));
	light += 9.0 * panel(ray, normalize(vec3(0.1, 0.45, 0.9)), vec2(0.14, 0.12));
	light += 6.0 * panel(ray, normalize(vec3(0.8, 0.25, 0.55)), vec2(0.11, 0.1));
	light += 2.0 * panel(ray, normalize(vec3(-0.2, -0.35, 0.9)), vec2(0.3, 0.04));
	return light;
}

vec3 tonemap(vec3 color) {
	return clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
}

vec3 shade(vec3 world, vec3 n, float bodyDepth, float occluded) {
	vec2 flowPosition = vec2(world.x, world.y - uLevel);
	flowPosition += 0.18 * sin(flowPosition.yx * vec2(2.3, 1.7) + uTime * vec2(0.9, 0.7));
	float w1 = sin(dot(flowPosition, vec2(7.0, 11.0)) + uTime * 4.6);
	float w2 = sin(dot(flowPosition, vec2(-10.0, 8.0)) + uTime * 3.7);
	n = normalize(n + vec3(0.024 * w1 - 0.016 * w2, 0.018 * w2 + 0.014 * w1, 0.0));
	vec3 view = normalize(uCam - world);
	vec3 light = normalize(vec3(-0.45, 0.7, 0.55));
	float facing = max(dot(n, view), 0.0);
	float fresnel = 0.0204 + 0.9796 * pow(1.0 - facing, 5.0);
	vec3 reflection = reflect(-view, n);
	vec3 dye = pow(uDye, vec3(2.2));
	float deep = smoothstep(0.6, 3.2, bodyDepth);
	float dim = max(occluded, 0.35 * deep);
	float diffuse = max(dot(n, light), 0.0) * (1.0 - 0.8 * occluded);
	float thin = 1.0 - smoothstep(0.0, 0.9, bodyDepth);
	float rim = pow(1.0 - facing, 2.0);
	vec3 body = dye * ((0.3 - 0.12 * dim) + 0.8 * diffuse + 0.2 * rim + 0.06 * thin);
	vec3 lit = body * (1.0 - fresnel) + studio(reflection) * fresnel * (1.0 - 0.55 * occluded);
	lit += (vec3(0.75, 0.68, 0.58) - sky(reflection)) * fresnel * smoothstep(0.8, 0.98, 1.0 - facing);
	vec3 color = pow(tonemap(lit * 1.4), vec3(1.0 / 2.2));
	vec3 floorScale = uDye / vec3(1.0, 0.035, 0.4);
	color = max(color, mix(vec3(0.74, 0.015, 0.33), vec3(0.5, 0.0, 0.2), dim) * floorScale);
	color = mix(color, PINK, smoothstep(5.1, 6.6, uLevel));
	if (uFadePx > 0.0) color = mix(color, uFadeColor, 1.0 - smoothstep(0.0, uFadePx, gl_FragCoord.y));
	return color;
}`;

export const WAVE_FS = `#version 300 es
precision highp float;
in vec3 vWorld, vNormal;
in float vDepth, vShade;
out vec4 outColor;
${SHADE}
void main() {
	if (uLevel > 6.6) { outColor = vec4(PINK, 1.0); return; }
	vec3 n = normalize(vNormal);
	if (!gl_FrontFacing) n = -n;
	outColor = vec4(shade(vWorld, n, vDepth, vShade), 1.0);
}`;

export const DROP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aDrop;
layout(location = 2) in vec3 aVel;
out vec2 vLocal;
${PROJECT}
void main() {
	vec3 v = aVel - dot(aVel, uFwd) * uFwd;
	float speed = length(v);
	vec3 axis = speed > 0.001 ? v / speed : uUp;
	vec3 side = normalize(cross(uFwd, axis));
	float stretch = 1.0 + min(speed * 0.22, 2.2);
	vLocal = aCorner;
	vec3 offset = (axis * aCorner.y * stretch + side * aCorner.x) * aDrop.w * 2.0;
	gl_Position = project(aDrop.xyz + offset);
}`;

export const DROP_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
out vec4 outColor;
void main() {
	float r2 = dot(vLocal, vLocal);
	if (r2 > 1.0) discard;
	float density = exp(-r2 * 4.0) - 0.0183;
	outColor = vec4(density, 0.0, 0.0, 0.0);
}`;

export const COMP_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	vUv = p;
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSplash;
uniform vec2 uRes, uPrincipal;
uniform vec3 uRight, uUp, uFwd;
uniform float uFocal;
out vec4 outColor;
${SHADE}
void main() {
	vec2 texel = 1.0 / vec2(textureSize(uSplash, 0));
	float d = texture(uSplash, vUv).r;
	float alpha = smoothstep(0.32, 0.46, d);
	if (alpha <= 0.0) discard;
	float gx = texture(uSplash, vUv + vec2(texel.x, 0.0)).r - texture(uSplash, vUv - vec2(texel.x, 0.0)).r;
	float gy = texture(uSplash, vUv + vec2(0.0, texel.y)).r - texture(uSplash, vUv - vec2(0.0, texel.y)).r;
	vec3 n = normalize(-uRight * gx * 4.0 - uUp * gy * 4.0 - uFwd);
	vec2 pixel = gl_FragCoord.xy;
	vec2 uv = (pixel - uPrincipal) / uRes.y;
	vec3 ray = uFwd * uFocal + uRight * uv.x + uUp * uv.y;
	vec3 world = uCam + ray * ((0.3 - uCam.z) / min(ray.z, -0.01));
	float thickness = clamp((d - 0.4) * 1.2, 0.0, 1.0);
	vec3 color = shade(world, n, thickness, 0.0);
	outColor = vec4(color * alpha, alpha);
}`;
