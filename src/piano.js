import * as THREE from 'three';
import { Builder, raise, toon, softRamp } from './toon.js';
import { ask, early, job } from './crew.js';
import { keepIndoor, tagIndoor } from './indoor.js';
import { stain } from './contact.js';
import { surf } from './stall.js';
import { HALL as H } from './hall.js';

// 白いグランドピアノ。原点は床の上、+zが弾く人の側、+xが客席(ホール)の側。ふたは客席へ向けて開く
const { sin, cos, PI, abs, min, max } = Math, n = { outline: false }, V3 = (...a) => new THREE.Vector3(...a);
const IV = 0xf1e8d6, IV2 = 0xe4d8c0, GOLD = 0xd2a045, IRON = 0xc9963e, SPRUCE = 0xc08a50, BLACK = 0x1f1a1d, RED = 0x8e2436;
const Y0 = 0.6, Y1 = 0.98; // 胴の下と上
const PUT = { at: [4.42, H.floor, -66.98], yaw: -2.36 };
const pianoShape = job('piano', 230, () => {
  const b = new Builder(), box = (x0, x1, y0, y1, z0, z1, c, o) => b.box(x1 - x0, y1 - y0, z1 - z0, c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { ...n, ...o }), tube = (p, r, c, k = 24, s = 6) => b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => (q.isVector3 ? q : V3(...q)))), k, r, s), c, n);
  // 胴の輪郭(上から見た線)。左はまっすぐ、右は途中からくびれて尾へ回る
  const path = new THREE.CurvePath(), P2 = (x, z) => new THREE.Vector2(x, z);
  path.add(new THREE.LineCurve(P2(-0.74, 0.74), P2(-0.74, -0.62))); path.add(new THREE.CubicBezierCurve(P2(-0.74, -0.62), P2(-0.74, -0.86), P2(-0.6, -0.95), P2(-0.4, -0.95)));
  path.add(new THREE.CubicBezierCurve(P2(-0.4, -0.95), P2(-0.12, -0.95), P2(-0.06, -0.8), P2(0.06, -0.58))); path.add(new THREE.CubicBezierCurve(P2(0.06, -0.58), P2(0.24, -0.25), P2(0.74, -0.32), P2(0.74, 0.14))); path.add(new THREE.LineCurve(P2(0.74, 0.14), P2(0.74, 0.74)));
  const C = (u) => path.getPointAt(min(1, max(0, u))), N = (u) => { const a = C(u - 0.002), c = C(u + 0.002), t = c.sub(a).normalize(); return P2(t.y, -t.x); }, sg = N(0).x < 0 ? 1 : -1, at = (u, off) => { const p = C(u), q = N(u); return P2(p.x + q.x * off * sg, p.y + q.y * off * sg); }; // off: 外向きの距離
  const len = path.getLength(), uz = (z, right) => { let best = 0, d = 9; for (let i = 0; i <= 600; i++) { const u = i / 600, p = C(u); if ((p.x > 0) === right && abs(p.y - z) < d) { d = abs(p.y - z); best = u; } } return best; }, ua = uz(0.3, false), ub = uz(0.3, true), U = (t) => ua + (ub - ua) * t;
  const band = (o0, o1, y0, y1, c, f = U, k = 90) => { for (const g of [surf((u, v) => { const p = at(f(u), o1); return [p.x, y0 + (y1 - y0) * v, p.y]; }, k, 1), surf((u, v) => { const p = at(f(u), o0); return [p.x, y1 + (y0 - y1) * v, p.y]; }, k, 1), surf((u, v) => { const p = at(f(u), o1 + (o0 - o1) * v); return [p.x, y1, p.y]; }, k, 1), surf((u, v) => { const p = at(f(u), o0 + (o1 - o0) * v); return [p.x, y0, p.y]; }, k, 1)]) b.add(g, c, n); };
  const all = (t) => t; band(-0.045, 0, Y0, Y1, IV, U); band(-0.05, 0.012, Y0 - 0.03, Y0 + 0.012, IV2, all, 120); band(-0.05, 0.014, Y1 - 0.004, Y1 + 0.012, IV2, U);
  for (const [y, r, f] of [[Y0 + 0.028, 0.008, all], [Y1 - 0.03, 0.006, (t) => U(-0.012 + t * 1.024)]]) b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => { const p = at(f(i / 79), 0.004); return V3(p.x, y, p.y); })), 160, r, 5), GOLD, n);
  // くびれた側に下がる花づなと、結び目の丸い飾り
  for (const [u0, u1, k] of [[uz(0.24, true), uz(-0.62, true), 3], [uz(0.22, false), uz(-0.62, false), 4]]) { const S = (t) => { const p = at(u0 + (u1 - u0) * t, 0.012); return [p.x, p.y]; };
    for (let i = 0; i < k; i++) { for (const [d, r] of [[0.075, 0.0085], [0.045, 0.005]]) tube(Array.from({ length: 9 }, (_, j) => { const t = j / 8, [x, z] = S((i + t) / k); return [x, 0.87 - d * 4 * t * (1 - t), z]; }), r, GOLD, 22, 6);
      for (let j = 1; j < 8; j++) { const t = j / 8, [x, z] = S((i + t) / k); b.ball(0.013 + 0.006 * sin(PI * t), GOLD, x, 0.868 - 0.075 * 4 * t * (1 - t), z, { s: [1, 0.8, 1], ...n }); } }
    for (let i = 0; i <= k; i++) { const [x, z] = S(i / k); b.ball(0.02, GOLD, x, 0.875, z, n); for (let j = 0; j < 6; j++) b.ball(0.011, GOLD, x, 0.875 + sin(j / 6 * 2 * PI) * 0.024, z + cos(j / 6 * 2 * PI) * 0.024, n); tube([[x, 0.86, z], [x, 0.82, z + 0.006], [x, 0.775, z - 0.004]], 0.007, GOLD, 8, 5); } }
  // 底板、響板、鉄の枠、弦
  const plan = (off, y, c, up, holes = [], z1 = 0.3) => { const s = new THREE.Shape(Array.from({ length: 90 }, (_, i) => { const p = at(U(i / 89), off); return P2(p.x, -min(p.y, z1)); })); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => P2(x, -z)))); const g = new THREE.ShapeGeometry(s, 24); g.rotateX(-PI / 2); if (!up) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.computeVertexNormals(); } b.add(g, c, { p: [0, y, 0], ...n }); };
  plan(-0.02, Y0, IV2, false); plan(-0.04, 0.85, SPRUCE, true);
  const slot = (x0, x1, za, zb0, zb1) => [[x0, za], [x1, za], [x1, zb1], [x0, zb0]]; plan(-0.045, 0.885, IRON, true, [slot(-0.655, -0.47, 0.06, -0.72, -0.8), slot(-0.44, -0.24, 0.06, -0.82, -0.8), slot(-0.21, -0.02, 0.06, -0.74, -0.5), slot(0.01, 0.2, 0.06, -0.42, -0.2), slot(0.23, 0.42, 0.06, -0.17, -0.14), slot(0.45, 0.65, 0.06, -0.1, 0.0)]);
  const tail = (x) => { let z = 0; for (let i = 0; i <= 200; i++) { const p = at(U(i / 200), -0.09); if (abs(p.x - x) < 0.012 && p.y < z) z = p.y; } return z; };
  for (let i = 0; i < 46; i++) { const x = -0.66 + i * 1.32 / 45, z = min(-0.02, tail(x) + 0.03); b.box(0.0028, 0.0028, 0.24 - z, i < 12 ? 0xb87a44 : 0xd9d2c4, x, 0.905, (0.24 + z) / 2, n); b.cyl(0.0045, 0.0045, 0.028, 0xb9b2a6, x + (i % 2) * 0.008, 0.9, 0.23 + (i % 3) * 0.018, 6, n); if (i % 1 === 0) box(x - 0.0085, x + 0.0085, 0.91, 0.945, 0.06, 0.115, BLACK); }
  box(-0.695, 0.695, 0.885, 0.9, 0.17, 0.29, IRON); box(-0.695, 0.695, 0.86, 0.915, 0.285, 0.3, IV2); box(-0.68, 0.68, 0.912, 0.917, 0.135, 0.15, RED);
  // 鍵盤まわり
  box(-0.74, 0.74, Y0 - 0.03, 0.69, 0.29, 0.745, IV); box(-0.7, 0.7, 0.69, 0.71, 0.3, 0.72, IV2);
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-0.29, 0.66); sh.lineTo(-0.29, Y1 + 0.012); sh.lineTo(-0.36, Y1 + 0.012); sh.bezierCurveTo(-0.45, Y1 + 0.012, -0.44, 0.86, -0.53, 0.845); sh.lineTo(-0.66, 0.84); sh.bezierCurveTo(-0.735, 0.838, -0.755, 0.8, -0.75, 0.74); sh.lineTo(-0.745, 0.66); // 腕木。前へ渦を巻いて下がる
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 14 }); g.rotateY(PI / 2); b.add(g, IV, { p: [s * 0.7175 - 0.0225, 0, 0], ...n });
    tube([[s * 0.747, 0.955, 0.34], [s * 0.747, 0.945, 0.4], [s * 0.747, 0.85, 0.5], [s * 0.747, 0.815, 0.6], [s * 0.747, 0.8, 0.69], [s * 0.747, 0.74, 0.725], [s * 0.747, 0.715, 0.69], [s * 0.747, 0.74, 0.665], [s * 0.747, 0.757, 0.68]], 0.007, GOLD, 40, 5); box(min(s * 0.62, s * 0.694), max(s * 0.62, s * 0.694), 0.69, 0.752, 0.42, 0.715, IV); }
  b.box(1.39, 0.2, 0.022, IV, 0, 0.845, 0.392, { r: [-0.2, 0, 0], ...n }); b.box(1.39, 0.03, 0.05, IV, 0, 0.95, 0.35, n); box(-0.695, 0.695, 0.945, 0.965, 0.28, 0.37, IV); box(-0.62, 0.62, 0.738, 0.746, 0.408, 0.424, RED); // 鍵盤のふた
  for (const y of [0.79, 0.905]) b.box(1.2, 0.004, 0.004, GOLD, 0, y, 0.404 - (y - 0.845) * 0.2 + 0.0055, n); { const F = (x, y) => [x, y, 0.4055 - (y - 0.845) * 0.2]; for (const s of [-1, 1]) { tube([F(s * 0.02, 0.848), F(s * 0.06, 0.868), F(s * 0.1, 0.85), F(s * 0.085, 0.832), F(s * 0.07, 0.846)], 0.0028, GOLD, 20, 5); tube([F(s * 0.09, 0.85), F(s * 0.14, 0.856), F(s * 0.19, 0.846)], 0.002, GOLD, 12, 5); } b.ball(0.012, GOLD, ...F(0, 0.848), { s: [1, 1.2, 0.5], ...n }); }
  const W = 1.232 / 52; for (let i = 0; i < 52; i++) { const x = -0.616 + W * (i + 0.5); box(x - W / 2 + 0.0013, x + W / 2 - 0.0013, 0.712, 0.736, 0.43, 0.692, 0xfbf6ea); if (i < 51 && [0, 1, 3, 4, 5].includes((i + 5) % 7)) { box(x + W / 2 - 0.0058, x + W / 2 + 0.0058, 0.73, 0.747, 0.43, 0.6, BLACK); box(x + W / 2 - 0.0046, x + W / 2 + 0.0046, 0.747, 0.7485, 0.43, 0.594, 0x4a4348); } }
  box(-0.695, 0.695, 0.68, 0.727, 0.7, 0.735, IV); box(-0.69, 0.69, 0.7, 0.705, 0.735, 0.739, GOLD); box(-0.616, 0.616, 0.706, 0.712, 0.43, 0.69, 0x3a2e2a); box(-0.616, 0.616, 0.712, 0.731, 0.43, 0.688, 0x6a5a50);
  // 開いたふた。左の縁を軸に持ち上げる。手前の折り返しは上に重ねる
  const A = 0.66, lid = (off, za, zb, th, y, c) => { const pts = Array.from({ length: 100 }, (_, i) => at(U(i / 99), off)).map((p) => P2(p.x + 0.74, -min(zb, max(za, p.y)))), sh = new THREE.Shape(pts), g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-PI / 2); g.translate(0, y, 0); const q = g.toNonIndexed ? g : g; q.rotateZ(A); b.add(q, c, { p: [-0.74, Y1 + 0.014, 0], ...n }); };
  lid(0.014, -2, 0.3, 0.02, 0, IV); lid(-0.012, -2, 0.285, 0.004, -0.004, IV2); { const f = new THREE.BoxGeometry(1.42, 0.018, 0.36).translate(0.76, 0.03, 0.11); f.rotateZ(A); b.add(f, IV, { p: [-0.74, Y1 + 0.014, 0], ...n }); }
  const onLid = (d, h, z) => V3(-0.74 + d * cos(A) - h * sin(A), Y1 + 0.014 + d * sin(A) + h * cos(A), z);
  { const pts = Array.from({ length: 70 }, (_, i) => { const p = at(U(0.015 + i / 69 * 0.97), -0.06); return onLid(p.x + 0.74, -0.006, p.y); }); b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.0045, 5), GOLD, n); tube([onLid(0.06, -0.006, 0.24), onLid(0.7, -0.006, 0.24), onLid(1.42, -0.006, 0.24)], 0.0045, GOLD, 8, 5); }
  for (const z of [0.12, -0.25, -0.58]) b.cyl(0.011, 0.011, 0.09, GOLD, -0.748, Y1 + 0.02, z, 10, { r: [PI / 2, 0, 0], ...n });
  { const p = V3(0.675, Y1, 0.16), q = onLid(1.13, -0.004, 0.16), d = q.clone().sub(p), g = new THREE.CylinderGeometry(0.0105, 0.013, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())); const m = p.clone().add(q).multiplyScalar(0.5); b.add(g, IV, { p: m.toArray(), ...n }); for (const t of [0.03, 0.5, 0.97]) b.ball(0.018, GOLD, ...p.clone().lerp(q, t).toArray(), n); }
  // 譜面台と楽譜
  { const T = (g, c) => { g.rotateX(-0.36); g.translate(0, 0.985, 0.2); b.add(g, c, n); }, sh = new THREE.Shape(); sh.moveTo(-0.38, 0); sh.lineTo(0.38, 0); sh.bezierCurveTo(0.42, 0.1, 0.36, 0.2, 0.3, 0.215); sh.bezierCurveTo(0.2, 0.2, 0.12, 0.29, 0, 0.3); sh.bezierCurveTo(-0.12, 0.29, -0.2, 0.2, -0.3, 0.215); sh.bezierCurveTo(-0.36, 0.2, -0.42, 0.1, -0.38, 0);
    for (const s of [-1, 1]) { const h = new THREE.Path(); h.moveTo(s * 0.26, 0.04); h.bezierCurveTo(s * 0.36, 0.06, s * 0.34, 0.16, s * 0.27, 0.17); h.bezierCurveTo(s * 0.23, 0.14, s * 0.23, 0.08, s * 0.26, 0.04); sh.holes.push(h); }
    T(new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 14 }), IV); T(new THREE.BoxGeometry(0.72, 0.014, 0.05).translate(0, 0.0, 0.03), IV); T(new THREE.BoxGeometry(0.72, 0.012, 0.006).translate(0, 0.012, 0.054), GOLD);
    for (const s of [-1, 1]) { const w = 0.205, X = (u) => s * w * u, Zp = (u) => 0.026 + 0.018 * sin(PI * min(1, u * 1.25)) * (1 - u * 0.5); T(surf((u, v) => [X(u), 0.01 + 0.262 * v, Zp(u)], 12, 1), 0xfcf8ec); T(surf((u, v) => [X(u * 1.02), 0.008 + 0.262 * v, Zp(u) - 0.006], 12, 1), 0xe2d8c2);
      for (let r = 0; r < 5; r++) { const y = 0.236 - r * 0.047; for (let l = 0; l < 5; l++) T(surf((u, v) => [X(0.1 + 0.82 * u), y - l * 0.0042 + v * 0.0009, Zp(0.1 + 0.82 * u) + 0.0009], 10, 1), 0x8a8078); for (let k = 0; k < 13; k++) { const u = 0.15 + k * 0.06, h = ((k * 7 + r * 5 + (s > 0 ? 3 : 0)) % 6) * 0.0029; T(new THREE.BoxGeometry(0.0052, 0.0036, 0.001).translate(X(u), y - 0.017 + h, Zp(u) + 0.0014), 0x2a2426); T(new THREE.BoxGeometry(0.0009, 0.015, 0.001).translate(X(u) + 0.0024, y - 0.01 + h, Zp(u) + 0.0014), 0x2a2426); } } } }
  // 脚。溝を彫った先細りの柱に、金の輪と車
  const leg = (x, z, h, s = 1) => { box(x - 0.062 * s, x + 0.062 * s, h - 0.06, h, z - 0.062 * s, z + 0.062 * s, IV); box(x - 0.066 * s, x + 0.066 * s, h - 0.07, h - 0.062, z - 0.066 * s, z + 0.066 * s, GOLD);
    b.lathe([[0.03, h - 0.062], [0.058, h - 0.075], [0.066, h - 0.1], [0.05, h - 0.13], [0.04, h - 0.14], [0.052, h - 0.15]].map(([r, y]) => [r * s, y]), IV, x, 0, z, 24, n); for (const [y, r] of [[h - 0.14, 0.046], [0.1, 0.034]]) b.add(new THREE.TorusGeometry(r * s, 0.0065, 6, 22).rotateX(PI / 2), GOLD, { p: [x, y, z], ...n });
    b.add(surf((u, v) => { const a = u * 2 * PI, r = (0.052 - 0.024 * v) * s * (1 - 0.13 * abs(sin(a * 5))); return [x + sin(a) * r, h - 0.148 + (0.1 - h + 0.148) * v, z + cos(a) * r]; }, 60, 6), IV, n);
    b.lathe([[0.03, 0.1], [0.036, 0.085], [0.026, 0.065], [0.02, 0.05]].map(([r, y]) => [r * s, y]), IV, x, 0, z, 18, n); b.cyl(0.024 * s, 0.024 * s, 0.018, GOLD, x, 0.024 * s, z, 16, { r: [0, 0, PI / 2], ...n }); box(x - 0.014 * s, x + 0.014 * s, 0.024, 0.055, z - 0.008, z + 0.008, GOLD); };
  leg(-0.62, 0.5, Y0 - 0.03); leg(0.62, 0.5, Y0 - 0.03); leg(-0.36, -0.66, Y0 - 0.03);
  // 竪琴の形のペダル柱
  for (const s of [-1, 1]) tube([[s * 0.05, 0.57, 0.36], [s * 0.13, 0.52, 0.36], [s * 0.12, 0.4, 0.36], [s * 0.06, 0.28, 0.36], [s * 0.075, 0.18, 0.36], [s * 0.1, 0.14, 0.36]], 0.014, IV, 30, 8); for (const x of [-0.03, 0, 0.03]) b.cyl(0.0035, 0.0035, 0.44, GOLD, x, 0.36, 0.36, 6, n);
  box(-0.13, 0.13, 0.1, 0.15, 0.31, 0.41, IV); box(-0.134, 0.134, 0.146, 0.152, 0.306, 0.414, GOLD); for (const x of [-0.07, 0, 0.07]) b.add(surf((u, v) => { const a = u * 2 * PI, w = 0.008 + 0.012 * v; return [x + cos(a) * w, 0.112 - 0.05 * v * v + sin(a) * 0.006, 0.4 + 0.12 * v + (v > 0.95 ? 0.004 : 0)]; }, 12, 8), GOLD, n);
  // 椅子。鋲で留めた赤い布の座
  { const z = 1.16, wx = 0.4, wz = 0.19; box(-wx, wx, 0.4, 0.45, z - wz, z + wz, IV); box(-wx - 0.004, wx + 0.004, 0.412, 0.418, z - wz - 0.004, z + wz + 0.004, GOLD); const pin = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) pin.push([-0.31 + i * 0.124, -0.115 + j * 0.115]); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) pin.push([-0.248 + i * 0.124, -0.0575 + j * 0.115]);
    b.add(surf((u, v) => { const x = (u * 2 - 1), y = (v * 2 - 1), e = (1 - x ** 8) * (1 - y ** 6); let d = 0; for (const [px, pz] of pin) d = max(d, Math.exp(-((x * wx - px) ** 2 + (y * wz - pz) ** 2) / 0.0007)); return [x * wx, 0.452 + 0.07 * max(0, e) ** 0.35 - 0.022 * d, z + y * wz]; }, 72, 36), RED, n); for (const [x, q] of pin) b.ball(0.0075, 0xb23a4c, x, 0.5025, z + q, { s: [1, 0.6, 1], ...n });
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) b.ball(0.006, GOLD, -wx + 0.015 + i * (2 * wx - 0.03) / 25, 0.456, z + s * wz, n); for (const x of [-0.34, 0.34]) for (const s of [-1, 1]) leg(x, z + s * 0.13, 0.4, 0.62); }
  stain(b.parts.map((q) => [q.g, new THREE.Matrix4()]), [PUT]); return b.shape();
});
early(pianoShape);
export function buildPiano(scene, block) {
  const put = PUT; ask(pianoShape).use((s) => {
  const g = raise(s, { outline: 0, material: keepIndoor(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp })) }); g.name = 'grand'; g.position.set(...put.at); g.rotation.y = put.yaw; tagIndoor(g); scene.add(g); });
  const w = (z) => [put.at[0] + sin(put.yaw) * z, put.at[2] + cos(put.yaw) * z]; for (const [z, r] of [[-0.55, 0.4], [0.25, 0.68], [1.16, 0.28]]) block(...w(z), r, r, H.floor, 1);
}
