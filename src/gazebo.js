import * as THREE from 'three';
import { Builder, raise, toon } from './toon.js';
import { ask, early, job } from './crew.js';
import { GROUND, GAZEBOS, nature } from './garden.js';
import { masonry } from './estate.js';
import { capital } from './column.js';

// 庭のあずまや。3段の石段、手すりつきの円い床、8本の溝のある柱、軒の輪、鉛葺きの円い屋根を形から組む。正面(+z)が入口
const { sin, cos, PI, abs } = Math, n = { outline: false }, ST = 0xeae1cf, ST2 = 0xdccfb6, ST3 = 0xc9bb9d, DARK = 0x9c8c72, LEAD = 0x5a6a80, LEAD2 = 0x4d5c72, GOLD = 0xd9ab50;
export const FLOOR = 0.48, YAWS = [-2.2, 0];
const RC = 1.62, STEP = PI / 4, V2 = (q) => new THREE.Vector2(...q), N = 8;
// 輪の一部。角度は正面(+z)から測る
const arc = (b, pts, c, a0, a1, seg, o = n) => b.add(new THREE.LatheGeometry(pts.map(V2), seg, a0, a1 - a0), c, { p: [0, 0, 0], ...o });
const tones = [0xeae1cf, 0xe4dac5, 0xefe7d7, 0xe7dcc8];
function column(b, a) {
  const x = sin(a) * RC, z = cos(a) * RC, r = [0, a, 0], at = (g, c, y) => b.add(g, c, { p: [x, y, z], r, ...n }), box = (w, h, y, c) => at(new THREE.BoxGeometry(w, h, w), c, y + h / 2);
  box(0.4, 0.09, FLOOR, ST2); box(0.36, 0.03, FLOOR + 0.09, ST); box(0.32, 0.42, FLOOR + 0.12, ST); for (let i = 0; i < 4; i++) { const q = a + i * PI / 2; b.add(new THREE.BoxGeometry(0.2, 0.3, 0.014), ST3, { p: [x + sin(q) * 0.158, FLOOR + 0.33, z + cos(q) * 0.158], r: [0, q, 0], ...n }); b.add(new THREE.BoxGeometry(0.165, 0.265, 0.014), ST, { p: [x + sin(q) * 0.164, FLOOR + 0.33, z + cos(q) * 0.164], r: [0, q, 0], ...n }); }
  box(0.36, 0.03, FLOOR + 0.54, ST2); box(0.4, 0.06, FLOOR + 0.57, ST);
  const y = FLOOR + 0.63, top = 3.42; at(new THREE.LatheGeometry([[0.185, 0], [0.19, 0.02], [0.185, 0.045], [0.16, 0.055], [0.15, 0.075], [0.165, 0.09], [0.168, 0.11], [0.155, 0.125], [0.138, 0.135], [0.132, 0.16]].map(V2), 32), ST2, y);
  const h = top - 0.32 - (y + 0.15), R = 0.13, S = 72, g = new THREE.CylinderGeometry(1, 1, h, S, 7, true), P = g.attributes.position; // 溝18本。上へ少し細く
  for (let i = 0; i < P.count; i++) { const t = P.getY(i) / h + 0.5, q = Math.atan2(P.getX(i), P.getZ(i)), e = Math.min(1, Math.min(t, 1 - t) / 0.06), k = R * (1 - 0.13 * t * t) * (1 - 0.075 * e * abs(cos(q * 9))); P.setXYZ(i, sin(q) * k, P.getY(i), cos(q) * k); } g.computeVertexNormals(); at(g, ST, y + 0.15 + h / 2);
  const cb = new Builder(); capital(cb, 0, 0, top - 0.32, top, 0.112, 0.15, 0.15, [ST3, ST2, ST]); for (const q of cb.parts) b.add(q.g, 0xffffff, { p: [x, 0, z], r, ...n }), b.parts[b.parts.length - 1].g.setAttribute('color', q.g.attributes.color);
}
function shape() {
  const b = new Builder();
  // 石段。1段ごとに割り石を輪に並べる
  [[2.53, 0, 14, 0], [2.24, 0.16, 12, 0.13], [1.95, 0.32, 10, 0.05]].forEach(([r, y, k, off], s) => { const e = 2 * PI / k; for (let i = 0; i < k; i++) arc(b, [[r - 0.45, y - 0.06], [r - 0.02, y - 0.06], [r - 0.02, y + 0.09], [r, y + 0.105], [r, y + 0.145], [r - 0.012, y + 0.16], [r - 0.5, y + 0.16]], tones[(i * 3 + s) % 4], off + i * e + 0.0035 / r, off + (i + 1) * e - 0.0035 / r, 6); b.cyl(r - 0.03, r - 0.03, 0.14, DARK, 0, y + 0.075, 0, 48, n); });
  // 床。輪に敷いた石と、まん中の星形の象嵌
  const ring = (r0, r1, k, c0, c1, off = 0) => { for (let i = 0; i < k; i++) b.add(new THREE.RingGeometry(r0 + 0.004, r1 - 0.004, 5, 1, off + i * 2 * PI / k + 0.004, 2 * PI / k - 0.008).rotateX(-PI / 2), i % 2 ? c0 : c1, { p: [0, FLOOR + 0.004, 0], ...n }); };
  b.cyl(1.95, 1.95, 0.02, DARK, 0, FLOOR - 0.008, 0, 48, n); ring(1.2, 1.95, 24, 0xe2d7c2, 0xeadfcb); ring(1.1, 1.2, 48, 0x8fa0ad, 0xe9dfcc); ring(0.55, 1.1, 16, 0xd9ccb4, 0xe8dcc6, 0.2); ring(0.47, 0.55, 32, 0x8fa0ad, 0xe9dfcc); b.cyl(0.47, 0.47, 0.012, 0xd3c5ab, 0, FLOOR, 0, 32, n);
  for (let i = 0; i < 8; i++) { const a = i * STEP, L = i % 2 ? 0.3 : 0.45, S = new THREE.Shape(); S.moveTo(0, 0); S.lineTo(0.075, 0.13); S.lineTo(0, L); S.lineTo(-0.075, 0.13); b.add(new THREE.ShapeGeometry(S).rotateX(PI / 2), i % 2 ? 0xb98f55 : 0x7f92a3, { p: [0, FLOOR + 0.0085 + (i % 2) * 0.001, 0], r: [0, a, 0], ...n }); }
  for (let i = 0; i < N; i++) { const a = (i + 0.5) * STEP; column(b, a); if (i === N - 1) continue; // 正面の1か所だけ手すりなし
    const g = 0.125, a0 = a + g, a1 = a + STEP - g, y = FLOOR; arc(b, [[RC - 0.09, y], [RC + 0.09, y], [RC + 0.09, y + 0.07], [RC + 0.07, y + 0.085], [RC - 0.07, y + 0.085], [RC - 0.09, y + 0.07], [RC - 0.09, y]], ST2, a0, a1, 8);
    arc(b, [[RC - 0.055, y + 0.45], [RC - 0.085, y + 0.475], [RC - 0.1, y + 0.49], [RC - 0.1, y + 0.54], [RC - 0.08, y + 0.565], [RC + 0.08, y + 0.565], [RC + 0.1, y + 0.54], [RC + 0.1, y + 0.49], [RC + 0.085, y + 0.475], [RC + 0.055, y + 0.45], [RC - 0.055, y + 0.45]], ST, a0, a1, 8);
    for (let k = 0; k < 5; k++) { const q = a0 + (a1 - a0) * (k + 0.5) / 5; b.add(new THREE.LatheGeometry([[0.05, 0], [0.05, 0.025], [0.032, 0.035], [0.03, 0.05], [0.052, 0.095], [0.058, 0.13], [0.048, 0.18], [0.027, 0.25], [0.024, 0.29], [0.036, 0.305], [0.036, 0.32], [0.026, 0.33], [0.046, 0.35], [0.046, 0.37]].map(V2), 12), k % 2 ? ST : 0xefe7d7, { p: [sin(q) * RC, y + 0.082, cos(q) * RC], ...n }); } }
  { // 奥の円い腰掛け
    const a0 = STEP * 2.05, a1 = STEP * 5.95, y = FLOOR; for (let i = 0; i < 6; i++) { const e = (a1 - a0) / 6; arc(b, [[1.12, y + 0.36], [1.09, y + 0.375], [1.09, y + 0.42], [1.105, y + 0.435], [1.46, y + 0.435], [1.46, y + 0.36], [1.12, y + 0.36]], tones[i % 4], a0 + i * e + 0.003, a0 + (i + 1) * e - 0.003, 6); }
    for (let i = 0; i <= 6; i++) { const a = a0 + 0.06 + (a1 - a0 - 0.12) * i / 6, S = new THREE.Shape(); [[-0.15, 0], [0.12, 0], [0.12, 0.05], [0.07, 0.1], [0.06, 0.2], [0.09, 0.27], [0.15, 0.31], [0.15, 0.36], [-0.15, 0.36]].forEach((q, k) => S[k ? 'lineTo' : 'moveTo'](...q)); b.add(new THREE.ExtrudeGeometry(S, { depth: 0.11, bevelEnabled: false }).translate(0, 0, -0.055).rotateY(PI / 2), ST2, { p: [sin(a) * 1.28, y, cos(a) * 1.28], r: [0, a, 0], ...n }); }
  }
  // 軒の輪。下から梁、飾り帯、歯形、軒
  const full = (pts, c, seg = 72) => arc(b, pts, c, 0, 2 * PI, seg);
  full([[RC - 0.17, 3.42], [RC + 0.17, 3.42], [RC + 0.17, 3.5], [RC + 0.185, 3.51], [RC + 0.185, 3.58], [RC + 0.215, 3.6], [RC + 0.215, 3.625]], ST); full([[RC + 0.16, 3.62], [RC + 0.16, 3.8]], 0xd3c6ac);
  full([[RC + 0.16, 3.8], [RC + 0.2, 3.815], [RC + 0.2, 3.87], [RC + 0.32, 3.89], [RC + 0.34, 3.905], [RC + 0.34, 3.955], [RC + 0.37, 3.97], [RC + 0.4, 4.01], [RC + 0.4, 4.035], [RC + 0.3, 4.06], [RC + 0.1, 4.09]], ST);
  for (let i = 0; i < 72; i++) { const a = (i + 0.5) / 72 * 2 * PI; b.add(new THREE.BoxGeometry(0.085, 0.055, 0.08), ST, { p: [sin(a) * (RC + 0.235), 3.86, cos(a) * (RC + 0.235)], r: [0, a, 0], ...n }); }
  for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * 2 * PI, q = [sin(a) * (RC + 0.16), 3.71, cos(a) * (RC + 0.16)]; if (i % 3 === 1) { b.add(new THREE.CylinderGeometry(0.066, 0.07, 0.03, 20).rotateX(PI / 2), ST, { p: q, r: [0, a, 0], ...n }); for (let k = 0; k < 6; k++) b.add(new THREE.SphereGeometry(0.02, 8, 6), ST2, { p: [q[0] + cos(a) * cos(k * PI / 3) * 0.036 + sin(a) * 0.02, q[1] + sin(k * PI / 3) * 0.036, q[2] - sin(a) * cos(k * PI / 3) * 0.036 + cos(a) * 0.02], ...n }); b.add(new THREE.SphereGeometry(0.02, 8, 6), GOLD, { p: [q[0] + sin(a) * 0.024, q[1], q[2] + cos(a) * 0.024], ...n }); } // 花の浮き彫り
    else { const T = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map((t) => { const e = a + t * 0.115; return new THREE.Vector3(sin(e) * (RC + 0.172), 3.755 - 0.075 * (1 - t * t), cos(e) * (RC + 0.172)); })), 10, 0.017, 6); b.add(T, ST, n); } } // 花綱
  // 屋根。鉛の板を継いだ円い屋根と、金の頂き飾り
  const D = (t) => [0.17 + (RC + 0.0) * cos(t * PI / 2) ** 0.92, 4.2 + 1.02 * sin(t * PI / 2)], G = 24; full([[RC + 0.12, 4.08], [RC + 0.12, 4.17], [RC + 0.17, 4.2]], ST);
  for (let i = 0; i < G; i++) arc(b, Array.from({ length: 13 }, (_, k) => D(k / 12)), i % 2 ? LEAD : 0x617289, i * 2 * PI / G, (i + 1) * 2 * PI / G, 3);
  for (let i = 0; i < G; i++) { const a = i * 2 * PI / G, c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const [r, y] = D(k / 8); return new THREE.Vector3(sin(a) * (r + 0.004), y + 0.004, cos(a) * (r + 0.004)); })); b.add(new THREE.TubeGeometry(c, 14, i % 3 ? 0.017 : 0.028, 6), i % 3 ? LEAD2 : 0x6d7e95, n); }
  for (const t of [0.34, 0.66]) { const [r, y] = D(t); b.add(new THREE.TorusGeometry(r + 0.004, 0.012, 6, 72).rotateX(PI / 2), LEAD2, { p: [0, y, 0], ...n }); }
  b.lathe([[0.3, 0], [0.3, 0.03], [0.22, 0.06], [0.2, 0.12], [0.23, 0.14], [0.23, 0.16], [0.13, 0.2]], LEAD2, 0, 5.16, 0, 24, n); b.lathe([[0.1, 0], [0.12, 0.03], [0.07, 0.06], [0.055, 0.09], [0.12, 0.15], [0.135, 0.2], [0.11, 0.26], [0.045, 0.31], [0.03, 0.36], [0.05, 0.38], [0.03, 0.42], [0, 0.5]], GOLD, 0, 5.34, 0, 20, n);
  // 天井。淡い空色の丸天井に、石の骨と金の留め飾り
  const E = (t) => [(RC - 0.17) * cos(t * PI / 2), 3.5 + 0.86 * sin(t * PI / 2)]; full([[RC - 0.17, 3.42], [RC - 0.17, 3.5]], ST2); full(Array.from({ length: 11 }, (_, k) => { const [r, y] = E(k / 10); return [r + 0.01, y + 0.01]; }), 0xb9d3e2, 48);
  for (let i = 0; i < 16; i++) { const a = i * PI / 8; b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => { const [r, y] = E(k / 6 * 0.86); return new THREE.Vector3(sin(a) * r, y, cos(a) * r); })), 10, i % 2 ? 0.016 : 0.028, 6), i % 2 ? GOLD : ST, n); }
  for (const [t, w, c] of [[0.03, 0.035, ST], [0.45, 0.022, ST], [0.86, 0.035, ST]]) { const [r, y] = E(t); b.add(new THREE.TorusGeometry(r, w, 8, 56).rotateX(PI / 2), c, { p: [0, y, 0], ...n }); }
  // 吊り灯籠
  b.cyl(0.008, 0.008, 0.72, GOLD, 0, 3.98, 0, 6, n); b.lathe([[0.02, 0.62], [0.05, 0.58], [0.15, 0.5], [0.16, 0.48], [0.13, 0.47]], 0x3a3d44, 0, 3.05, 0, 6, n); for (let i = 0; i < 6; i++) { const a = i * PI / 3; b.add(new THREE.CylinderGeometry(0.009, 0.007, 0.36, 5), 0x3a3d44, { p: [sin(a) * 0.12, 3.35, cos(a) * 0.12], ...n }); }
  b.lathe([[0.02, 0], [0.05, 0.03], [0.12, 0.08], [0.12, 0.11], [0, 0.11]], 0x3a3d44, 0, 3.07, 0, 6, n); b.cyl(0.03, 0.03, 0.14, 0xf6efdc, 0, 3.25, 0, 10, n);
  return b;
}
// 夜、吊り灯りのまわりだけを暖かく照らす。atは灯りの位置(模型の座標)、Rは届く距離
export const lampOn = { value: 0 };
export function lampLit(m, at, R, k = 1) { const base = m.onBeforeCompile, key = m.customProgramCacheKey(), f = (v) => v.toFixed(3); m.customProgramCacheKey = () => key + `lamp${at}${R}${k}`;
  m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uLampOn = lampOn; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampP;').replace('#include <project_vertex>', `{ vec4 q = vec4(${at.map(f)}, 1.0);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vLampP = (modelMatrix * q).xyz; }\n#include <project_vertex>`).replace(/^(\s*)vec4 mvPosition = vec4\(transformed, 1\.0\);/m, `$1{ vec4 q = vec4(${at.map(f)}, 1.0);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vLampP = (modelMatrix * q).xyz; }\n vec4 mvPosition = vec4(transformed, 1.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLampOn; varying vec3 vLampP;').replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  if (uLampOn > 0.01) { vec3 d = vLampP - vSP; float l = length(d); irradiance += PI * vec3(1.0, 0.72, 0.42) * uLampOn * ${f(k)} * smoothstep(${f(R)}, 0.0, l) * (0.3 + 0.7 * max(dot(normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0), d / max(l, 0.01)), 0.0)); }`); }; return m; }
const gazeboShape = job('gazebo', 130, () => shape().shape().g); early(gazeboShape);
export function vines(fol, rand) { // 柱に絡むつるの形。葉と花はfolへ足す
  const M = new THREE.Matrix4(), vine = new Builder();
  GAZEBOS.forEach(([x, z], i) => {
    M.makeRotationY(YAWS[i]).setPosition(x, GROUND, z); const v = new THREE.Vector3(), P = (r, a, y) => v.set(sin(a) * r, y, cos(a) * r).applyMatrix4(M).clone();
    for (const [k, top, turn] of [[0, 3.9, 2.4], [7, 3.0, -2.0], [2, 2.5, 1.8]]) { // 柱を巻いて軒へ上がるつるバラ
      const a = (k + 0.5) * STEP, c = P(RC, a, 0), pts = []; for (let j = 0; j <= 26; j++) { const t = j / 26, y = FLOOR + t * (top - FLOOR), r = y < FLOOR + 0.63 ? 0.29 : y > 3.1 ? 0.3 : 0.17, q = turn * t * 2 * PI + 1; pts.push(new THREE.Vector3(c.x + cos(q) * r, GROUND + y, c.z + sin(q) * r)); }
      vine.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.017, 6), 0x5b4a34, n); for (let j = 1; j < pts.length; j++) { const q = pts[j]; fol.ball(q.x, q.y, q.z, 0.11 + rand() * 0.05, j % 2 ? 0x5a9a48 : 0x6cad56, { roses: j % 2 ? 2 : 1, rand, density: 1.2, core: false, leaf: 0.62, bloom: 0.6 }); }
      if (top > 3.5) for (let j = 0; j < 12; j++) { const q = P(RC + 0.36, a - 0.1 + j * 0.09, 3.98 - 0.12 * abs(sin(j * 1.3))); fol.ball(q.x, q.y, q.z, 0.14 + rand() * 0.05, j % 2 ? 0x5a9a48 : 0x6cad56, { roses: 3, rand, density: 1.3, core: false, leaf: 0.62, bloom: 0.62 }); }
    } });
  return vine.shape();
}
export function buildGazebos(scene, garden) { // garden: 庭の仕事(garden.js)の返事。つるの形が入っている
  ask(gazeboShape).use((g) => { const mat = lampLit(masonry(nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), { tinted: false, roof: true })), [0, 3.25, 0], 4.2, 1.1); GAZEBOS.forEach(([x, z], i) => { const m = new THREE.Mesh(g, mat); m.position.set(x, GROUND, z); m.rotation.y = YAWS[i]; m.castShadow = m.receiveShadow = true; m.name = 'gazebo'; scene.add(m); }); });
  garden.use(({ vine }) => scene.add(raise(vine, { outline: 0, material: nature(toon(0xffffff, { vertexColors: true }), { tinted: false }) })));
}
