import * as THREE from 'three';
import { softRamp } from './toon.js';
import { keepIndoor } from './indoor.js';

// 西洋の絨毯。模様は中心からの位置(m)だけで描くので、画像はいらない。starを1にすると地の小花が星になる
export const RUG = `
      float sm(float d, float px) { return smoothstep(px, -px, d); }
      float bloom(vec2 p, float r, float n) { return length(p) - r * (0.72 + 0.28 * abs(cos(atan(p.y, p.x) * n * 0.5))); } // 花の輪郭
      vec3 rug(vec2 p, vec2 H, vec3 c, float star) { // 西洋の絨毯。外から、濃い縁・花の帯・地・四隅の飾り・中央の大きな花
        vec2 a = abs(p), e2 = H - a; float e = min(e2.x, e2.y), px = max(fwidth(p.x), fwidth(p.y)) * 0.8 + 0.001, g = dot(c, vec3(0.3, 0.59, 0.11));
        vec3 base = mix(vec3(g), c, 0.78) * 0.9, dark = base * 0.34, cream = mix(vec3(0.62, 0.52, 0.36), c, 0.12), gold = vec3(0.42, 0.27, 0.09), o = base;
        bool sideX = e2.x < e2.y; float t = sideX ? p.y : p.x, L = sideX ? H.y : H.x, n = floor(L * 2.0 / 0.38 + 0.5), st = L * 2.0 / n, k = (fract((t + L) / st) - 0.5) * st;
        vec2 b = vec2(k, e - 0.27); float vine = abs(b.y - 0.045 * sin((t + L) / st * 6.28318)) - 0.006;
        vec3 band = dark; band = mix(band, base * 1.25, sm(vine, px)); band = mix(band, cream, sm(bloom(b, 0.085, 8.0), px)); band = mix(band, base * 1.1, sm(bloom(b, 0.05, 5.0), px)); band = mix(band, gold, sm(length(b) - 0.018, px));
        vec2 kk = vec2(abs(k) - st * 0.5, b.y); band = mix(band, gold * 1.3, sm(abs(kk.x) + abs(kk.y) * 0.8 - 0.04, px));
        vec2 q = p / 0.3; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = (fract(q) - 0.5) * 0.3; o = mix(o, base * 1.28, sm(bloom(f, 0.034, 4.0), px) * (1.0 - star)); o = mix(o, gold * 2.2, sm(length(f) - 0.06 * (0.42 + 0.58 * pow(abs(cos(atan(f.y, f.x) * 2.5)), 2.0)), px) * star); // 地の小花
        vec2 cr = a - (H - 0.46); float sp = length(cr) - 0.62 - 0.05 * cos(atan(cr.y, cr.x) * 16.0); o = mix(o, cream, sm(sp - 0.028, px)); o = mix(o, dark * 1.5, sm(sp, px)); o = mix(o, base * 1.2, sm(bloom(cr + 0.24, 0.15, 6.0), px)); o = mix(o, cream, sm(bloom(cr + 0.24, 0.08, 6.0), px));
        float r = length(p), th = atan(p.y, p.x), m = r - 0.78 - 0.05 * cos(th * 16.0); o = mix(o, gold * 1.4, sm(m - 0.05, px)); o = mix(o, dark, sm(m - 0.02, px)); o = mix(o, base * 1.25, sm(abs(r - 0.66) - 0.008, px));
        float s8 = 6.28318 / 16.0, ta = (fract(th / s8 + 0.5) - 0.5) * s8; o = mix(o, cream, sm(bloom(vec2(r * cos(ta) - 0.57, r * sin(ta)), 0.05, 5.0), px));
        o = mix(o, cream, sm(r - 0.44 * (0.74 + 0.26 * abs(cos(th * 4.0))), px)); o = mix(o, base, sm(r - 0.39 * (0.72 + 0.28 * abs(cos(th * 4.0))), px)); o = mix(o, dark * 1.3, sm(r - 0.23 * (0.7 + 0.3 * abs(sin(th * 4.0))), px)); o = mix(o, gold * 1.5, sm(r - 0.12 * (0.75 + 0.25 * abs(cos(th * 4.0))), px)); o = mix(o, cream, sm(r - 0.045, px));
        o = mix(o, band, sm(e - 0.45, px)); o = mix(o, cream, sm(abs(e - 0.45) - 0.012, px)); o = mix(o, cream, sm(abs(e - 0.1) - 0.012, px)); o = mix(o, dark * 0.8, sm(e - 0.085, px));
        return o; }
`;
export function rugMesh(w, d, color, star = 0) { // wはx方向、dはz方向の長さ
  const m = new THREE.MeshToonMaterial({ color, gradientMap: softRamp }), k = Math.min(w, d) / 3.6; m.defines = { ...m.defines, NO_GLOSS: 1 };
  m.onBeforeCompile = (s) => { s.uniforms.uHalf = { value: new THREE.Vector2(w / 2 / k, d / 2 / k) }; s.uniforms.uStar = { value: star };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRug; uniform vec2 uHalf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRug = (uv * 2.0 - 1.0) * uHalf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRug; uniform vec2 uHalf; uniform float uStar;' + RUG).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = rug(vRug, uHalf, diffuseColor.rgb, uStar);'); };
  m.customProgramCacheKey = () => 'rug'; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), keepIndoor(m)); o.receiveShadow = true; return o;
}
