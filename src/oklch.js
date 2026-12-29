import * as THREE from 'three';
// 影と光の色づくり。物・水・ガラス・空・霞のすべてが、ここの同じ式を使う。
// OKLCH(見た目の明るさL・鮮やかさC・色相h)で考える。影は黒を混ぜず、Lを下げながら色相を空の青紫へ、日なたは光の色へ寄せる。
// Cは落とさないので、影がにごらない。寄せる先は、その時間帯の空と日ざしの色から決める。色を混ぜるときもOKLCHで混ぜ、途中が灰色に沈まない
export const OK = `
#ifndef OKLCH_FN
#define OKLCH_FN
vec3 toOklab(vec3 c) {
  c = max(c, 0.0);
  vec3 l = pow(vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))), vec3(1.0 / 3.0));
  return vec3(dot(l, vec3(0.2104542553, 0.7936177850, -0.0040720468)), dot(l, vec3(1.9779984951, -2.4285922050, 0.4505937099)), dot(l, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromOklab(vec3 c) {
  vec3 l = vec3(c.x + 0.3963377774 * c.y + 0.2158037573 * c.z, c.x - 0.1055613458 * c.y - 0.0638541728 * c.z, c.x - 0.0894841775 * c.y - 1.2914855480 * c.z); l = l * l * l;
  return max(vec3(dot(l, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(l, vec3(-1.2684380046, 2.6097574011, -0.3413193965)), dot(l, vec3(-0.0041960863, -0.7034186147, 1.7076147010))), 0.0);
}
// 白に近い光の色の、色相の向きだけを安く求める
vec3 lightHue(vec3 c) {
  vec3 l = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))); l = 1.0 + (l / max(l.y, 1e-4) - 1.0) / 3.0;
  return vec3(1.0, dot(l, vec3(1.9779984951, -2.4285922050, 0.4505937099)), dot(l, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
// 色相をhueの向きへ、近いほうの回りで寄せる。sinで弱めるので、真反対の色でも境目が出ない
vec2 leanHue(vec2 ab, vec2 hue, float amt) {
  float c = length(ab); if (c < 1e-4) return ab; vec2 u = ab / c; float t = amt * (u.x * hue.y - u.y * hue.x); return vec2(ab.x * cos(t) - ab.y * sin(t), ab.x * sin(t) + ab.y * cos(t));
}
// litは日なた1・影0。kはOKLabの値
vec3 oklabLight(vec3 k, float lit, vec3 sunC, vec3 skyC, float amt) {
  vec3 s = lightHue(sunC), a = lightHue(skyC); float dark = (1.0 - lit) * amt, sun = lit * amt;
  vec2 cool = normalize(a.yz / max(a.x, 0.01) + vec2(0.075, -0.09)), warm = normalize(s.yz / max(s.x, 0.01) + vec2(0.006, 0.012));
  float body = smoothstep(0.0, 0.35, k.x); // ごく暗い所は色を足さない
  k.yz = leanHue(k.yz, cool, 0.24 * dark); k.yz = leanHue(k.yz, warm, 0.05 * sun);
  k.yz = k.yz * (1.0 + 0.14 * dark + 0.05 * sun) + body * (cool * 0.017 * dark + warm * 0.007 * sun); k.x *= 1.0 - 0.045 * dark + 0.012 * sun;
  return k;
}
vec3 oklchLight(vec3 col, float lit, vec3 sunC, vec3 skyC, float amt) { return fromOklab(oklabLight(toOklab(col), lit, sunC, skyC, amt)); }
// 2色を混ぜる。鮮やかさを保って色相を回す。真反対に近い色どうしは、途中で余計な色が出ないよう素直に混ぜる
vec3 labMix(vec3 a, vec3 b, float t) {
  vec3 m = mix(a, b, t); float ca = length(a.yz), cb = length(b.yz);
  float keep = smoothstep(-0.92, -0.35, dot(a.yz, b.yz) / max(ca * cb, 1e-6)) * smoothstep(0.004, 0.03, min(ca, cb));
  m.yz *= 1.0 + keep * (mix(ca, cb, t) / max(length(m.yz), 1e-4) - 1.0); return m;
}
vec3 okMix(vec3 a, vec3 b, float t) { return fromOklab(labMix(toOklab(a), toOklab(b), t)); }
// 空の色の段。空・霞・水面とガラスの映り込みで同じものを使う
vec3 skyLab(vec3 low, vec3 mid, vec3 top, float y) { return labMix(labMix(low, mid, smoothstep(-0.02, 0.16, y)), top, smoothstep(0.12, 0.62, y)); }
#endif
`;

// 同じ計算のJavaScript版。色はthree.jsの中の値(リニア)
export const toLab = ({ r, g, b }) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
export const fromLab = (L, a, b, out = new THREE.Color()) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return out.setRGB(...[4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((q) => Math.max(0, q))); };
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function lerpOk(c, to, t) { // cをtoへtだけ近づける
  const A = toLab(c), B = toLab(to), ca = Math.hypot(A[1], A[2]), cb = Math.hypot(B[1], B[2]), m = A.map((v, i) => v + (B[i] - v) * t);
  const keep = ease(-0.92, -0.35, (A[1] * B[1] + A[2] * B[2]) / Math.max(ca * cb, 1e-6)) * ease(0.004, 0.03, Math.min(ca, cb)), k = 1 + keep * ((ca + (cb - ca) * t) / Math.max(Math.hypot(m[1], m[2]), 1e-4) - 1);
  return fromLab(m[0], m[1] * k, m[2] * k, c);
}
// 明るさ0〜1、鮮やかさ、色相の角度から色を作る。陰の色など、JSの側で決める色に使う
export const oklch = (L, C, h) => { const c = fromLab(L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); return c; };

// その時間帯の空と光。水とガラスの素材が共有する。uLow・uMid・uTopはOKLabの値
const v3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) }), col = () => ({ value: new THREE.Color(1, 1, 1) });
export const skyU = { uLow: v3(0.94, 0, 0), uMid: v3(0.8, 0, -0.08), uTop: v3(0.6, 0, -0.13), uSun: col(), uAmb: col(), uLight: col(), uDir: v3(0, 1, 0), uLit: { value: 1 } };
export function setSky(c) {
  { const f = toLab(c.fog); skyU.uLow.value.set(...toLab(c.low).map((v, i) => v + (f[i] - v) * 0.65)); } // 地平線の近くは霞が混ざった色で映る
  skyU.uMid.value.set(...toLab(c.mid)); skyU.uTop.value.set(...toLab(c.top)); skyU.uDir.value.copy(c.dir).normalize(); skyU.uLit.value = c.sun;
  skyU.uSun.value.copy(c.sunC).multiplyScalar(c.sunI * c.sun * 0.5); skyU.uAmb.value.copy(c.sky).multiplyScalar(c.hemi * c.amb * 0.42);
  const [L, a, b] = toLab(skyU.uLight.value.copy(skyU.uSun.value).multiplyScalar(0.55).add(skyU.uAmb.value)); fromLab(L, a * 0.55, b * 0.55, skyU.uLight.value); // 水やガラスを照らす光。明るさはそのまま、鮮やかさだけ控える
}
export const SKYU = 'uniform vec3 uLow, uMid, uTop, uSun, uAmb, uLight, uDir; uniform float uLit;';
