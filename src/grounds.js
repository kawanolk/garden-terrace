import * as THREE from 'three';
import { GROUND, nature, season, snow, SEASON } from './garden.js';
import { softRamp, shared, rng } from './toon.js';

// 敷地の地面。芝、砂利の園路、石の縁。模様は世界の座標で描くので、繰り返しの継ぎ目が出ない
const AREA = { x0: -66, z0: -129, w: 132, d: 154, k: 12 }; // 敷地の範囲と、1mあたりの画素
const cut = mask(), near = mask();
function mask() { const c = document.createElement('canvas'); c.width = AREA.w * AREA.k; c.height = AREA.d * AREA.k; const x = c.getContext('2d', { willReadFrequently: false }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.setTransform(AREA.k, 0, 0, AREA.k, -AREA.x0 * AREA.k, -AREA.z0 * AREA.k); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; return x; }
const poly = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
export const dig = (pts) => { poly(cut, pts); poly(near, pts); }; // 水を張る所。芝を切り抜く
export const digLine = (pts, w) => { for (const [x, k] of [[cut, w], [near, w]]) { x.lineWidth = k; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); } };
export const worn = (pts, w) => { near.lineWidth = w; near.beginPath(); pts.forEach(([a, b], i) => (i ? near.lineTo(a, b) : near.moveTo(a, b))); near.stroke(); }; // 道ぎわ。芝が短く、土の色がにじむ
export const wornSpot = (x, z, r) => { near.beginPath(); near.arc(x, z, r, 0, 7); near.fill(); };

const uMask = { value: null };
export function bakeMask() { // 赤: 切り抜き、緑: 道や水ぎわへの近さ
  const c = document.createElement('canvas'); c.width = cut.canvas.width; c.height = cut.canvas.height; const x = c.getContext('2d');
  x.filter = `blur(${AREA.k * 0.45}px)`; x.drawImage(near.canvas, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'multiply'; x.fillStyle = '#0f0'; x.fillRect(0, 0, c.width, c.height);
  const r = document.createElement('canvas'); r.width = c.width; r.height = c.height; const y = r.getContext('2d'); y.drawImage(cut.canvas, 0, 0); y.globalCompositeOperation = 'multiply'; y.fillStyle = '#f00'; y.fillRect(0, 0, r.width, r.height);
  x.globalCompositeOperation = 'lighter'; x.drawImage(r, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; uMask.value = t;
}
const extend = (m, key, map, head = '') => { const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uMask = uMask; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uMask;`).replace('void main() {', `${head}\nvoid main() {`).replace('#include <color_fragment>', `${map}\n#include <color_fragment>`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + key; return m; };
export const FBM = 'float gF(vec2 p){ return sNoise(p) * 0.5 + sNoise(p * 2.13 + 7.7) * 0.28 + sNoise(p * 4.31 + 3.1) * 0.15 + sNoise(p * 8.9) * 0.07; }';
// 芝の色。地面と、上に生やす草の両方で使う
export const TURF = `vec3 turf(vec2 p, float e){
    float big = gF(p * 0.075), mid = gF(p * 0.42 + 11.0), mow = smoothstep(-0.35, 0.35, sin(p.x * 1.65 + (big - 0.5) * 0.5)) - 0.5; // 芝刈りの縞
    vec3 c = mix(vec3(0.135, 0.225, 0.05), vec3(0.235, 0.325, 0.085), smoothstep(0.25, 0.75, big * 0.6 + mid * 0.4));
    c = mix(c, vec3(0.31, 0.325, 0.12), smoothstep(0.58, 0.82, mid) * 0.35); c *= 1.0 + mow * 0.12; // 乾いた所
    c = mix(c, vec3(0.18, 0.165, 0.075), smoothstep(0.3, 0.9, e) * 0.7); return c * (1.0 - smoothstep(0.0, 0.5, e) * 0.12) * 1.18; }`;
const UV = `vec2((vSP.x - ${AREA.x0.toFixed(1)}) / ${AREA.w.toFixed(1)}, (vSP.z - ${AREA.z0.toFixed(1)}) / ${AREA.d.toFixed(1)})`;

export function lawnMat(map) {
  return extend(nature(new THREE.MeshToonMaterial({ map, gradientMap: softRamp })), 'lawn', `{
    vec4 mk = texture2D(uMask, ${UV}); if (mk.r > 0.5) discard;
    vec2 p = vSP.xz; float far = smoothstep(6.0, 34.0, length(cameraPosition - vSP)), fine = gF(p * 2.6 + 4.0), tex = diffuseColor.r;
    vec3 c = turf(p, mk.g); c *= 1.0 + (fine - 0.5) * 0.3 * (1.0 - far * 0.6); c *= mix(0.66 + tex * tex * 0.42, 1.0, far); float pw = fwidth(p.x) + fwidth(p.y), pn = gF(p * 0.85 + 11.0); c *= mix(1.0, 0.88, smoothstep(0.5, 0.53 + pw * 0.1, pn) * smoothstep(1.2, 0.3, pw)); c *= mix(1.0, 1.09, smoothstep(0.4, 0.37 - pw * 0.1, pn)); // 筆で置いたような濃淡
    diffuseColor.rgb = c; }`, FBM + TURF);
}
// 砂利。粒と、踏み固められたむらと、端に寄った細かい砂
export function gravelMat() {
  const m = extend(nature(new THREE.MeshToonMaterial({ gradientMap: softRamp, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), { tinted: true }), 'gravel', `{
    vec2 p = vSP.xz; float d = length(cameraPosition - vSP), far = smoothstep(5.0, 20.0, d), vfar = smoothstep(16.0, 50.0, d);
    float big = gF(p * 0.32), a = sNoise(p * 27.0), b = sNoise(p * 41.0 + 9.0), g = sNoise(p * 9.0 + 2.0);
    vec3 c = mix(vec3(0.53, 0.44, 0.325), vec3(0.68, 0.595, 0.465), big); c *= mix(0.72 + 0.34 * a + 0.24 * b * b, 1.0, far); c *= mix(0.92 + 0.16 * g, 1.0, vfar);
    c = mix(c, vec3(0.36, 0.33, 0.29), step(0.83, a) * step(0.5, b) * 0.6 * (1.0 - far));
    diffuseColor.rgb = c; }`, FBM);
  m.defines.NO_GLOSS = 1; return m;
}
// 縁石や石段に使う、色むらのある石
export const curbMat = () => { const m = extend(nature(new THREE.MeshToonMaterial({ gradientMap: softRamp, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })), 'curb', '{ vec2 p = vSP.xz; float n = gF(p * 1.7), g = sNoise(p * 14.0); diffuseColor.rgb = mix(vec3(0.5, 0.44, 0.35), vec3(0.72, 0.655, 0.54), n) * (0.9 + 0.18 * g); }', FBM); m.defines.NO_GLOSS = 1; return m; };
// 切り石の床。目地と石ごとの色の違いを座標から描く
export const flagMat = (size = 0.82) => { const m = extend(nature(new THREE.MeshToonMaterial({ gradientMap: softRamp, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })), `flag${size}`, `{
    vec2 p = vSP.xz / ${size.toFixed(2)}; p.x += floor(p.y) * 0.5; vec2 id = floor(p), f = fract(p), q = min(f, 1.0 - f); float w = fwidth(p.x) + fwidth(p.y), j = smoothstep(0.012, 0.03 + w, min(q.x, q.y)), r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5), n = gF(vSP.xz * 2.3);
    vec3 c = mix(vec3(0.58, 0.51, 0.405), vec3(0.75, 0.685, 0.57), r) * (0.88 + 0.24 * n); diffuseColor.rgb = mix(vec3(0.33, 0.28, 0.2), c, mix(j, 0.93, smoothstep(0.15, 0.6, w))); }`, FBM); m.defines.NO_GLOSS = 1; return m; };

// カメラのまわりだけに生やす芝草。動いても同じ場所には同じ草が立つ
// size: 草の大きさ。tuft: 株になってまばらに立つ背の高い草(遠くまで生やす)
export function turfField(scene, count = 42000, box = 17, size = 1, tuft = false) {
  const r = rng(808), P = [], T = []; for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(), d = 0.012 + r() * 0.045, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.0042 + r() * 0.002, b = 0.012 + r() * 0.025, h = 0.034 + r() * 0.026, q = r() * 6.28, c = Math.cos(q) * w, s = Math.sin(q) * w; P.push(x - c, 0, z - s, x + c, 0, z + s, x + Math.cos(a) * b, h, z + Math.sin(a) * b); T.push(0, 0, 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  const S = new Float32Array(count * 4); for (let i = 0; i < S.length; i++) S[i] = r(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = count;
  const m = new THREE.MeshToonMaterial({ gradientMap: softRamp, side: THREE.DoubleSide }); m.defines.NO_GLOSS = 1;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uMask, uTime: shared.time, uWind: shared.wind, uSeason: season, uSnow: snow });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 seed; attribute float aT; uniform sampler2D uMask; uniform float uTime, uWind; varying vec3 vC, vSP; varying float vT;\n${SEASON}\n${FBM}\n${TURF}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec2 gc = (fract((seed.xy * ${box.toFixed(1)} - cameraPosition.xz) / ${box.toFixed(1)}) - 0.5) * ${box.toFixed(1)} + cameraPosition.xz;
        vSP = vec3(gc.x, ${GROUND.toFixed(2)}, gc.y); vec4 gm = textureLod(uMask, ${UV}, 0.0); float gd = length(gc - cameraPosition.xz), an = seed.z * 6.2832, inside = step(abs(gc.x), 65.5) * step(${(AREA.z0 + 0.5).toFixed(1)}, gc.y) * step(gc.y, 24.5) * (1.0 - step(abs(gc.x + 46.0), 4.3) * step(abs(gc.y + 20.0), 13.3)); // 温室の床には生やさない
        float k = ${tuft ? 'smoothstep(0.5, 0.62, gF(gc * 0.42 + 7.0) + smoothstep(0.02, 0.2, gm.g) * 0.16 + (seed.w - 0.5) * 0.16) * ' : ''}inside * step(gm.g, 0.34 + seed.w * 0.2) * smoothstep(${(box * 0.5).toFixed(1)}, ${(box * 0.24).toFixed(1)}, gd) * (0.65 + 0.75 * seed.w) * (1.0 - 0.45 * gm.g);
        vec3 q = position * ${size.toFixed(1)} * vec3(1.0 + 0.4 * seed.w, k, 1.0 + 0.4 * seed.w); q.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * q.xz; q.x += aT * k * uWind * 0.008 * sin(uTime * 2.1 + gc.x * 1.7 + gc.y * 1.1);
        vec3 transformed = k < 0.02 ? vec3(0.0, -50.0, 0.0) : vec3(gc.x + q.x, ${GROUND.toFixed(2)} + q.y, gc.y + q.z); vT = aT; vC = turf(gc, gm.g) * (0.9 + 0.25 * seed.w);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uSnow; varying vec3 vC, vSP; varying float vT;\n${SEASON}`).replace('#include <color_fragment>', `diffuseColor.rgb = seasonal(vC * mix(0.68, 1.5, vT) * mix(vec3(1.0), vec3(1.1, 1.06, 0.82), vT), vSP, 0.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), uSnow * 0.9);`); };
  m.customProgramCacheKey = () => `turf${tuft}${size}${box}`; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
