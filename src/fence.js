import * as THREE from 'three';
import { Builder, raise, toon } from './toon.js';
import { ask, early, job } from './crew.js';
import { GROUND, nature, cardMat } from './garden.js';
import { masonry } from './estate.js';

// 敷地を囲む塀と門柱。切石の低い塀に、金の穂先の鉄柵と玉飾りの石柱を並べる。壁の目地は屋敷と同じ計算(masonry)で描く
const { sin, cos, PI, abs } = Math, n = { outline: false }, WALL = 0xdccdb0, ST = 0xe4d8c0, ST2 = 0xd3c5a8, DARK = 0xb09d80, IRON = 0x262a33, GOLD = 0xd9ab50;
const lathe = (pts, seg, flute = 0) => { // fluteは縦溝の深さ。[半径, 高さ, 溝の強さ]
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); if (!flute) return g;
  const p = g.attributes.position, m = pts.length; for (let i = 0; i < p.count; i++) { const k = pts[i % m][2] || 0, a = Math.floor(i / m) / seg * 2 * PI, q = 1 - flute * k * (1 - abs(cos(a * 9))); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); return g;
};
const slab = (b, w, h, y, c, x = 0, z = 0, d = w) => b.box(w, h, d, c, x, y + h / 2, z, n);
const cap = (b, w0, w1, h, y, c, x = 0, z = 0) => { const g = new THREE.CylinderGeometry(w1 * 0.70711, w0 * 0.70711, h, 4, 1).rotateY(PI / 4).toNonIndexed(); g.computeVertexNormals(); b.add(g, c, { p: [x, y + h / 2, z], ...n }); }; // 四角錐台

function pier(b, x) { // 塀の石柱。高さ約1.75m
  slab(b, 0.62, 0.16, 0, ST2, x); cap(b, 0.62, 0.54, 0.05, 0.16, ST, x);
  for (let i = 0; i < 4; i++) { slab(b, 0.5, 0.245, 0.215 + i * 0.27, i % 2 ? ST : 0xdfd2b8, x); if (i < 3) slab(b, 0.46, 0.025, 0.46 + i * 0.27, DARK, x); }
  slab(b, 0.47, 0.03, 1.27, DARK, x); cap(b, 0.52, 0.64, 0.06, 1.3, ST2, x); slab(b, 0.68, 0.075, 1.36, ST, x); cap(b, 0.66, 0.3, 0.1, 1.435, ST2, x);
  b.add(lathe([[0.14, 0], [0.14, 0.03], [0.085, 0.05], [0.07, 0.08], [0.09, 0.1]], 16), ST2, { p: [x, 1.52, 0], ...n }); b.add(new THREE.SphereGeometry(0.155, 20, 14), ST, { p: [x, 1.75, 0], ...n });
}
function panel(L) { // 1区画。左端の柱と、右の柱までの塀と柵
  const b = new Builder(), a = -L / 2 + 0.24, c = L / 2 - 0.24, w = c - a, m = (a + c) / 2; pier(b, -L / 2);
  const S = new THREE.Shape(), half = [[0.23, 0], [0.23, 0.13], [0.185, 0.17], [0.185, 0.45], [0.215, 0.48], [0.25, 0.49], [0.25, 0.545], [0.13, 0.6]]; [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])].forEach(([x, y], i) => S[i ? 'lineTo' : 'moveTo'](x, y));
  b.add(new THREE.ExtrudeGeometry(S, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(PI / 2), WALL, { p: [m, 0, 0], ...n });
  for (const [y, h, d] of [[0.7, 0.035, 0.05], [1.2, 0.028, 0.045], [1.36, 0.035, 0.05]]) b.box(w + 0.04, h, d, IRON, m, y, 0, n);
  const k = Math.round(w / 0.142), e = w / k, spear = new THREE.LatheGeometry([[0.012, 0], [0.024, 0.012], [0.014, 0.03], [0.03, 0.06], [0, 0.15]].map((q) => new THREE.Vector2(...q)), 6), ring = new THREE.TorusGeometry(0.056, 0.0085, 4, 14);
  for (let i = 0; i < k; i++) { const x = a + (i + 0.5) * e, tall = i % 2 ? 1.5 : 1.44; b.box(0.02, tall - 0.58, 0.02, IRON, x, (tall + 0.58) / 2, 0, n); b.add(spear, GOLD, { p: [x, tall - 0.01, 0], ...n }); if (i % 2 && i < k - 1) b.add(ring, i % 4 === 1 ? GOLD : IRON, { p: [x + e / 2, 1.28, 0], ...n }); }
  for (const x of [m - w / 4, m + w / 4]) slab(b, 0.05, 0.14, 0.57, IRON, x); // 笠石に差した支え
  return b;
}
export function gatePier(b, x, z) { // 門柱。目地を深く取った切石に、軒と蓋つきの壺
  const y = GROUND - 0.06, S = (w, h, dy, c) => slab(b, w, h, y + dy, c, x, z);
  S(1.2, 0.3, 0, ST2); cap(b, 1.2, 1.08, 0.08, y + 0.3, ST, x, z); S(1.06, 0.06, 0.38, ST2);
  for (let i = 0; i < 6; i++) { const h = 0.425, dy = 0.44 + i * (h + 0.03); S(1.0, h - 0.04, dy + 0.02, i % 2 ? 0xe6dac3 : 0xdfd2b8); cap(b, 0.96, 1.0, 0.02, y + dy, ST2, x, z); cap(b, 1.0, 0.96, 0.02, y + dy + h - 0.02, ST2, x, z); if (i < 5) S(0.93, 0.03, dy + h, DARK); }
  const t = 3.17; S(1.04, 0.07, t, ST); S(0.98, 0.2, t + 0.07, ST2); for (const [q, r] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { b.box(q ? 0.02 : 0.74, 0.12, r ? 0.02 : 0.74, ST, x + q * 0.495, y + t + 0.17, z + r * 0.495, n); b.add(lathe([[0, 0], [0.075, 0], [0.06, 0.02], [0.03, 0.03], [0, 0.045]], 16).rotateX(PI / 2), GOLD, { p: [x + q * 0.5, y + t + 0.17, z + r * 0.5], r: [0, Math.atan2(q, r), 0], ...n }); }
  cap(b, 1.0, 1.2, 0.09, y + t + 0.27, ST2, x, z); for (let i = 0; i < 8; i++) for (const [q, r] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const u = (i - 3.5) * 0.135; b.box(0.07, 0.06, 0.07, ST, x + (q ? q * 0.565 : u), y + t + 0.33, z + (r ? r * 0.565 : u), n); }
  S(1.3, 0.1, t + 0.36, ST); S(1.24, 0.04, t + 0.46, ST2); cap(b, 1.2, 0.66, 0.14, y + t + 0.5, ST, x, z); S(0.6, 0.12, t + 0.64, ST2);
  b.add(lathe([[0.24, 0], [0.25, 0.04], [0.2, 0.07], [0.1, 0.12], [0.085, 0.17], [0.11, 0.2], [0.12, 0.22], [0.2, 0.26, 1], [0.3, 0.36, 1], [0.35, 0.48, 1], [0.355, 0.54, 0.6], [0.33, 0.57], [0.36, 0.59], [0.36, 0.62], [0.3, 0.65], [0.285, 0.72], [0.31, 0.8], [0.4, 0.86], [0.42, 0.885], [0.42, 0.91], [0.38, 0.93], [0.36, 0.95], [0.3, 1.02], [0.2, 1.08], [0.1, 1.12], [0.07, 1.15]], 36, 0.09), ST, { p: [x, y + t + 0.76, z], ...n });
  b.add(lathe([[0.07, 0], [0.09, 0.03], [0.05, 0.06], [0.095, 0.13], [0.1, 0.18], [0.06, 0.26], [0, 0.34]], 16), GOLD, { p: [x, y + t + 1.9, z], ...n });
}
const mesh = (b) => { let s; b.build({ outline: 0 }).traverse((o) => { if (o.isMesh) s ??= o; }); return s.geometry; };
const fenceShape = job('fence', 80, (runs) => { // 1区画の形(長さごと)と、門柱
  const panels = {}; for (const [x0, z0, x1, z1] of runs) { const l = Math.hypot(x1 - x0, z1 - z0), e = l / Math.round(l / 4); panels[e.toFixed(3)] ??= panel(e).shape().g; }
  const g = new Builder(); for (const s of [-1, 1]) gatePier(g, s * 1.93, 25); return { panels, gate: g.shape(0.004) };
});
export const earlyFence = (runs) => early(fenceShape, () => [runs]);
export function buildFence(scene, runs) { ask(fenceShape, runs).use(({ panels, gate }) => { // runs: [x0, z0, x1, z1]
  const mat = masonry(nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }))), M = new THREE.Matrix4();
  const add = (g, list, cast) => { for (let i = 0; i < list.length; i += 8) { const part = list.slice(i, i + 8), im = new THREE.InstancedMesh(g, mat, part.length); part.forEach(([x, z, yaw], j) => im.setMatrixAt(j, M.makeRotationY(yaw).setPosition(x, GROUND - 0.05, z))); im.castShadow = cast; im.receiveShadow = true; im.name = 'fence'; scene.add(im); } };
  for (const [x0, z0, x1, z1] of runs) { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.round(l / 4), yaw = Math.atan2(-(z1 - z0), x1 - x0); // 隅の柱は次の辺の始まりの柱と共用
    add(panels[(l / k).toFixed(3)], Array.from({ length: k }, (_, i) => [x0 + ((x1 - x0) * (i + 0.5)) / k, z0 + ((z1 - z0) * (i + 0.5)) / k, yaw]), z0 === z1 && z0 > 0); }
  scene.add(raise(gate, { outline: 0.004, material: mat }));
}); }

// ---- 糸杉 ---- 芯のまわりに、上を向いた細かい葉の房を重ねる
let spray; const sprayTexture = () => { if (spray) return spray;
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let q = 91; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); x.lineCap = 'round';
  const twig = (px, py, a, len, w, d) => { const k = 8; let X = px, Y = py, A = a; for (let i = 0; i < k; i++) { const t = i / k, nx = X + sin(A) * (len / k), ny = Y - cos(A) * (len / k), v = 150 + 90 * t + r() * 14; x.strokeStyle = `rgb(${v * 0.9 | 0},${v | 0},${v * 0.8 | 0})`; x.lineWidth = w * (1 - t * 0.72); x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke();
    if (d && i > 0) for (const s of [-1, 1]) twig(X, Y, A + s * (0.62 - t * 0.2 + r() * 0.12), len * (d > 1 ? 0.42 : 0.3) * (1 - t * 0.62), w * 0.72, d - 1); X = nx; Y = ny; A -= A * 0.08; } };
  twig(128, 506, 0, 480, 17, 2);
  const im = x.getImageData(0, 0, W, H), D = im.data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] === 0) { D[i] = 165; D[i + 1] = 186; D[i + 2] = 146; } x.putImageData(im, 0, 0);
  spray = new THREE.CanvasTexture(c); spray.colorSpace = THREE.SRGBColorSpace; spray.anisotropy = 4; return spray; };
const dusted = (m) => { const base = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'dust'; // 房は立っているので、面の向きではなく、房の先に雪をのせる
  m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace(/uSnow \* smoothstep\(0\.25, 0\.6, vWN\.y\) \* topside\(vSP\)/, 'uSnow * smoothstep(0.42, 0.9, vMapUv.y + 0.25 * sin(vSP.x * 9.0 + vSP.y * 5.0) * sin(vSP.z * 8.0)) * 0.85'); }; return m; };
const HT = 5.6, RAD = 0.86, girth = (t) => RAD * (t < 0.24 ? 0.62 + 0.38 * sin((t / 0.24) * PI / 2) : Math.pow(Math.max(0, 1 - (t - 0.24) / 0.77), 0.72));
export function buildCypress(scene, puts) {
  let q = 417; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647), P = [], N = [], C = [], U = [], I = [], lo = new THREE.Color(0x2b5233), hi = new THREE.Color(0x6d9a4e), col = new THREE.Color(), out = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), p = new THREE.Vector3();
  const count = 760; for (let i = 0; i < count; i++) { let t; do t = r() * 0.985; while (r() > 0.18 + 0.82 * girth(t) / RAD); const a = i * 2.39996 + r(), R = girth(t), k = 0.6 + 0.42 * Math.sqrt(r()), len = (0.62 + 0.34 * r()) * (0.62 + 0.45 * R / RAD), w = len * 0.5; out.set(cos(a), 0, sin(a));
    up.set((r() - 0.5) * 0.34, 1, (r() - 0.5) * 0.34).addScaledVector(out, 0.2 + 0.24 * r()).normalize(); side.set(-out.z, 0, out.x).addScaledVector(out, (r() - 0.5) * 1.1).cross(up).cross(up).normalize().multiplyScalar(-1); p.copy(out).multiplyScalar(R * k).setY(0.16 + t * (HT - 0.6)); const b = P.length / 3, lit = 0.35 + 0.65 * (k - 0.6) / 0.42, h = r();
    for (const s of [0, 0.5, 1]) for (const e of [-1, 1]) { P.push(p.x + up.x * len * s + side.x * w * e * 0.5 + out.x * 0.05 * s * s, p.y + up.y * len * s + side.y * w * e * 0.5, p.z + up.z * len * s + side.z * w * e * 0.5 + out.z * 0.05 * s * s); const nx = out.x + side.x * e * 0.25, nz = out.z + side.z * e * 0.25, nl = Math.hypot(nx, 0.45, nz); N.push(nx / nl, 0.45 / nl, nz / nl); col.copy(lo).lerp(hi, (0.15 + 0.6 * s) * lit + 0.22 * h); C.push(col.r, col.g, col.b); U.push((e + 1) / 2, s); }
    I.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 5, b + 2, b + 5, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const b = new Builder(), prof = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [Math.max(0.001, girth(t) * 0.74 * (1 - 0.1 * (i % 2))), 0.2 + t * (HT - 0.75)]; }); b.lathe([[0.02, 0.2], ...prof], 0x20402a, 0, 0, 0, 12, n); b.cyl(0.08, 0.13, 0.5, 0x5a4634, 0, 0.12, 0, 8, n);
  const core = mesh(b), cm = nature(toon(0xffffff, { vertexColors: true }), { tinted: false }), lm = dusted(cardMat(sprayTexture(), { sway: 0.012, tinted: false })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), V = new THREE.Vector3(), cells = {};
  for (const a of puts) { const [x, , z] = a.at; (cells[`${Math.round(x / 30)},${Math.round(z / 32)}`] ??= []).push(a); }
  for (const list of Object.values(cells)) for (const [geo, mat, cast] of [[core, cm, true], [g, lm, false]]) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(({ at, yaw = 0, s = 1 }, i) => im.setMatrixAt(i, M.compose(V.set(at[0], at[1] - 0.05, at[2]), Q.setFromAxisAngle(Y, yaw), S.set(s, s, s)))); im.castShadow = cast; im.receiveShadow = true; im.name = 'cypress'; scene.add(im); }
}
