import * as THREE from 'three';
import { SK, STATION } from './shops.js';
import { GROUND } from './garden.js';
// 門の鉄格子の扉、広場の敷石の模様、駅舎の扉と半円窓。模型では崩れて見えた所をコードで作る
const { sin, cos, PI } = Math, o = { outline: false }, IRON = 0x262a33, GOLD = 0xd9ab50;
const tube = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 6);
// 巻いた飾り。中心から外へほどける渦
const scroll = (x, y, R, dir, a0, r, turns = 1.4) => tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = a0 + dir * t * turns * 2 * PI, q = R * (0.18 + 0.82 * t); return [x + cos(a) * q, y + sin(a) * q, 0]; }), r, 40);

export function rosette(b, z0) { // 放射状に並ぶ敷石。目地の色の円の上に、色を少しずつ変えた石を置く
  const y = SK + 0.03, C = new THREE.Color(), h = (n) => { const q = sin(n * 127.1) * 43758.5; return q - Math.floor(q); };
  b.add(new THREE.CircleGeometry(3.62, 96).rotateX(-PI / 2), 0x8f877c, { p: [0, SK + 0.02, z0], ...o });
  const stone = (r0, r1, a0, a1, c) => { const g = 0.016, S = new THREE.Shape(), n = 6, e = (r) => g / Math.max(r, 0.2); for (let i = 0; i <= n; i++) { const a = a0 + e(r1) + (a1 - a0 - 2 * e(r1)) * i / n; S[i ? 'lineTo' : 'moveTo'](cos(a) * (r1 - g), sin(a) * (r1 - g)); } for (let i = n; i >= 0; i--) { const a = a0 + e(r0) + (a1 - a0 - 2 * e(r0)) * i / n; S.lineTo(cos(a) * (r0 + g), sin(a) * (r0 + g)); } b.add(new THREE.ShapeGeometry(S, 1).rotateX(-PI / 2), c, { p: [0, y, z0], ...o }); };
  const row = (r0, r1, n, cols, k) => { for (let i = 0; i < n; i++) { C.setHex(cols[i % cols.length]).multiplyScalar(0.92 + 0.14 * h(i * 3.7 + k)); stone(r0, r1, (i + (k % 2) / 2) / n * 2 * PI, (i + 1 + (k % 2) / 2) / n * 2 * PI, C.getHex()); } };
  row(0.34, 0.72, 10, [0xcfc6b6], 1); row(1.5, 1.98, 24, [0xc9bfae], 2); row(1.98, 2.46, 28, [0xb0a797, 0xbdb3a2], 3); row(2.46, 2.94, 34, [0xcfc6b6], 4); row(2.94, 3.24, 44, [0x7f8794, 0x8a92a0], 5); row(3.24, 3.6, 48, [0xd9d1c2], 6);
  b.add(new THREE.CircleGeometry(0.32, 40).rotateX(-PI / 2), 0x7f8794, { p: [0, y, z0], ...o });
  row(0.72, 1.5, 16, [0xb8ae9d, 0xc6bcab], 7);
  for (let i = 0; i < 8; i++) for (const q of [-1, 1]) { const R = i % 2 ? 1.1 : 1.46, a = i * PI / 4, S = new THREE.Shape(); S.moveTo(cos(a) * 0.36, sin(a) * 0.36); S.lineTo(cos(a) * R, sin(a) * R); S.lineTo(cos(a + q * PI / 8) * 0.52, sin(a + q * PI / 8) * 0.52); S.closePath(); const g = new THREE.ShapeGeometry(q < 0 ? new THREE.Shape(S.getPoints().reverse()) : S).rotateX(-PI / 2); b.add(g, q > 0 ? 0x6f7888 : 0x98a0ad, { p: [0, y + (i % 2 ? 0.004 : 0.008), z0], ...o }); } // 八つの角の星
}

export function ironGate(b) {
  const y0 = GROUND + 0.06, W = 1.33, top = (u) => 2.25 + 0.5 * sin(u / W * PI / 2);
  for (const s of [-1, 1]) { // 内へ開いた扉。蝶番は柱の内側の角
    const th = 86 * PI / 180, m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-s * cos(th), 0, -sin(th)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(sin(th), 0, -s * cos(th)).multiplyScalar(s)).setPosition(s * 1.36, y0, 24.5);
    const put = (g, c, x = 0, y = 0, z = 0) => { const q = g.index ? g.toNonIndexed() : g; q.translate(x, y, z).applyMatrix4(m); b.add(q, c, o); }, bar = (u, a, c, r = 0.013) => put(new THREE.CylinderGeometry(r, r, c - a, 8), IRON, u, (a + c) / 2);
    for (const u of [0.03, W - 0.03]) { put(new THREE.BoxGeometry(0.055, top(u) + 0.02, 0.05), IRON, u, (top(u) + 0.02) / 2); put(new THREE.SphereGeometry(0.045, 14, 10), GOLD, u, top(u) + 0.06); }
    for (const [y, h] of [[0.06, 0.06], [0.3, 0.035], [0.86, 0.045], [1.0, 0.035]]) put(new THREE.BoxGeometry(W, h, 0.045), IRON, W / 2, y);
    for (const d of [0, -0.2]) put(tube(Array.from({ length: 12 }, (_, i) => { const u = 0.03 + (W - 0.06) * i / 11; return [u, top(u) + d, 0]; }), 0.022), IRON);
    const n = 9; for (let i = 1; i < n; i++) { const u = W * i / n; bar(u, 0.3, 0.86); bar(u, 1.0, top(u) + 0.1); put(new THREE.ConeGeometry(0.028, 0.13, 8), GOLD, u, top(u) + 0.16); put(new THREE.SphereGeometry(0.02, 10, 8), GOLD, u, top(u) + 0.095); }
    for (let i = 0; i < n; i++) { const u = W * (i + 0.5) / n; put(new THREE.TorusGeometry(0.052, 0.009, 6, 20), i % 2 ? GOLD : IRON, u, 0.93); put(new THREE.TorusGeometry(0.066, 0.01, 6, 20), IRON, u, 0.18); if (i) put(new THREE.TorusGeometry(0.062, 0.009, 6, 20), GOLD, u, top(u) - 0.1); bar(u, 0.3, 0.74, 0.009); put(new THREE.ConeGeometry(0.02, 0.08, 8), IRON, u, 0.78); }
    for (const [q, r] of [[-1, 1], [1, -1]]) for (const k of [-1, 1]) put(scroll(W / 2 + q * 0.2, 1.62 + k * 0.17, 0.15, r * k, q > 0 ? PI : 0, 0.014), GOLD, 0, 0, 0.02);
    put(new THREE.SphereGeometry(0.06, 16, 12).scale(1, 1, 0.5), GOLD, W / 2, 1.62, 0.02); put(new THREE.TorusGeometry(0.4, 0.014, 8, 48), IRON, W / 2, 1.62);
    for (const y of [0.45, 1.9]) put(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), IRON, 0, y);
  }
  // 柱から柱へ渡した飾りの弓
  const arc = (k, r, c) => b.add(tube(Array.from({ length: 17 }, (_, i) => { const x = -1.42 + 2.84 * i / 16; return [x, k + 0.62 * cos(x / 1.42 * PI / 2), 25]; }), r, 48), c, o), Y = GROUND + 2.72, yy = (x, k = 0) => Y + k + 0.62 * cos(x / 1.42 * PI / 2);
  arc(Y, 0.03, IRON); arc(Y + 0.32, 0.024, IRON);
  for (let i = -6; i <= 6; i++) { const x = i * 0.205; if (!i) continue; b.add(new THREE.TorusGeometry(0.1, 0.012, 8, 28), i % 2 ? GOLD : IRON, { p: [x, yy(x, 0.16), 25], ...o }); }
  b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 36).rotateX(PI / 2), IRON, { p: [0, yy(0, 0.18), 25], ...o }); b.add(new THREE.TorusGeometry(0.2, 0.022, 10, 40), GOLD, { p: [0, yy(0, 0.18), 25], ...o });
  { const S = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i * PI / 8 + PI / 2, q = i % 2 ? 0.062 : i % 4 ? 0.11 : 0.165; S[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } S.closePath(); b.add(new THREE.ExtrudeGeometry(S, { depth: 0.08, bevelEnabled: false }), GOLD, { p: [0, yy(0, 0.18), 24.96], ...o }); }
  for (const q of [-1, 1]) { b.add(scroll(q * 0.42, yy(0.42, 0.5), 0.17, q, q > 0 ? PI : 0, 0.016), GOLD, { p: [0, 0, 25], ...o }); b.add(scroll(q * 0.85, yy(0.85, 0.44), 0.12, q, q > 0 ? PI : 0, 0.014), GOLD, { p: [0, 0, 25], ...o }); }
  b.lathe([[0, 0], [0.05, 0.01], [0.03, 0.06], [0.065, 0.13], [0.05, 0.2], [0.018, 0.27], [0, 0.4]], GOLD, 0, yy(0, 0.38), 25, 20, o);
}

function stationDoor(b) { // 4枚の扉、欄間、半円窓。模型のくぼみの前に重ねる
  const z = STATION.z - 3.63, y = SK, cx = 0.44, F = 0x3f5a50, D = 0x2f463e, G = 0x41586a, SH = 0x6b8596, box = (x0, x1, y0, y1, d, c) => b.box(x1 - x0, y1 - y0, d, c, (x0 + x1) / 2, y + (y0 + y1) / 2, z - d / 2 + 0.03, o);
  box(-1.28, 2.16, 0.02, 4.24, 0.05, D);
  for (let i = 0; i < 4; i++) { const a = -1.17 + i * 0.805, c = a + 0.8, l = a + 0.1, r = c - 0.1; // 1枚ごとに、框、鏡板、3段のガラス
    box(a, l, 0.08, 3.24, 0.09, F); box(r, c, 0.08, 3.24, 0.09, F); for (const [p, q] of [[0.08, 0.32], [1.1, 1.26], [3.08, 3.24]]) box(l, r, p, q, 0.09, F); box(l, r, 0.32, 1.1, 0.06, F); box(l + 0.08, r - 0.08, 0.42, 1.0, 0.075, F);
    box(l, r, 1.26, 3.08, 0.055, G); for (const q of [1.867, 2.473]) box(l, r, q - 0.02, q + 0.02, 0.08, F);
    for (const [q0, w] of [[0.1, 0.16], [0.34, 0.06]]) { const S = new THREE.Shape(), k = 0.5, X = (u) => Math.min(r, Math.max(l, u)), P = [[l + q0 + k, 3.08], [l + q0 + w + k, 3.08], [l + q0 + w - k, 1.26], [l + q0 - k, 1.26]]; // ガラスに映る光の筋。枠からはみ出す所は切る
      const cut = (u0, y0, u1, y1) => { const N = 14; return Array.from({ length: N + 1 }, (_, m) => [X(u0 + (u1 - u0) * m / N), y0 + (y1 - y0) * m / N]); }; for (const [n, v] of [...cut(...P[1], ...P[2]), ...cut(...P[3], ...P[0])].entries()) S[n ? 'lineTo' : 'moveTo'](-v[0], v[1]);
      b.add(new THREE.ShapeGeometry(S).rotateY(PI), SH, { p: [0, y, z - 0.027], ...o }); } }
  for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), GOLD, { p: [cx + s * 0.075, y + 1.35, z - 0.12], ...o }); for (const h of [1.16, 1.54]) b.box(0.03, 0.03, 0.07, GOLD, cx + s * 0.075, y + h, z - 0.09, o); }
  box(-1.28, 2.16, 0.08, 0.3, 0.095, 0xb58c46); box(-1.28, 2.16, 3.24, 3.36, 0.12, F); for (let i = 0; i < 4; i++) box(-1.09 + i * 0.805, -1.17 + (i + 1) * 0.805 - 0.08, 3.44, 4.06, 0.055, G); box(-1.28, 2.16, 4.1, 4.34, 0.14, 0xe4d6b4);
  // 半円窓: ガラス、放射状の桟、二重の縁
  const R = 1.62, Y = y + 4.62, half = (r, d, c, zz) => { const S = new THREE.Shape(); S.absarc(0, 0, r, 0, PI); S.closePath(); b.add(new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: false, curveSegments: 40 }), c, { p: [cx, Y, zz], ...o }); };
  half(R, 0.04, G, z - 0.03); b.box(2 * R, 0.3, 0.04, G, cx, Y - 0.14, z - 0.01, o);
  for (const [r, w] of [[R, 0.055], [0.62, 0.028]]) b.add(new THREE.TorusGeometry(r, w, 8, 56, PI), F, { p: [cx, Y, z - 0.03], ...o });
  for (let i = 0; i <= 6; i++) { const a = i * PI / 6, r0 = i % 3 ? 0.62 : 0.05, l = R - r0; b.add(new THREE.BoxGeometry(l, 0.05, 0.05).translate(r0 + l / 2, 0, 0).rotateZ(a), F, { p: [cx, Y, z - 0.045], ...o }); }
}

// 駅舎の外壁。模型の絵は近くで崩れるので、正面と左右の壁に切石・アーチ窓・軒・破風・時計を測った寸法で重ねる。uは壁に沿った横、yは高さ、dは模型の壁の面から外へ
const Z0 = STATION.z, CX = 0.465, WALL = 0.25;
export const FACES = { front: { o: [CX, Z0 - 2.81], t: [-1, 0], n: [0, -1] }, mid: { o: [CX, Z0 - 3.97], t: [-1, 0], n: [0, -1] }, right: { o: [7.75, Z0 + 1], t: [0, -1], n: [1, 0] }, left: { o: [-6.82, Z0 + 1], t: [0, 1], n: [-1, 0] } };
export const TURN = { x: CX, z: Z0 + 1.06 }; // 裏は、正面をこの点のまわりに半回転させた形
const TW = { x: 0.445, z: Z0 + 0.475, r: 1.3 }; for (const [i, t, n] of [[0, [-1, 0], [0, -1]], [1, [0, -1], [1, 0]], [2, [1, 0], [0, 1]], [3, [0, 1], [-1, 0]]]) FACES['tower' + i] = { o: [TW.x + n[0] * TW.r, TW.z + n[1] * TW.r], t, n };
export const WINDOWS = [{ f: 'front', u: -5.02, r: 0.66, y0: 1.62, y1: 5.08 }, { f: 'front', u: 5.02, r: 0.66, y0: 1.62, y1: 5.08 }, { f: 'right', u: 0, r: 0.94, y0: 1.62, y1: 4.78 }, { f: 'left', u: 0, r: 0.94, y0: 1.62, y1: 4.78 }];
export const facePoint = (f, u, y, d) => { const { o: O, t, n } = FACES[f]; return [O[0] + t[0] * u + n[0] * d, y, O[1] + t[1] * u + n[1] * d]; };
export function stationHouse(b) {
  const p0 = b.parts.length; stationDoor(b); stationWalls(b, true); const m = new THREE.Matrix4().makeRotationY(PI).setPosition(2 * TURN.x, 0, 2 * TURN.z);
  for (const { g, outline } of b.parts.slice(p0)) b.parts.push({ g: g.clone().applyMatrix4(m), outline }); // 裏の壁
  stationWalls(b, false); stationRoof(b);
}
function stationWalls(b, front) {
  const STONE = [0xe8d29c, 0xe2c98f, 0xecd9a8, 0xdfc588, 0xe6cd94], JOINT = 0xa39579, TRIM = 0xf0e4c8, TRIM2 = 0xe2d2ae, SLATE = 0x39435c, FR = 0x3f5a50, GL = 0x41586a, SH = 0x6b8596;
  const h = (n) => { const q = sin(n * 127.1 + 3.3) * 43758.5; return q - Math.floor(q); }, C = new THREE.Color(); let id = 0;
  const tone = () => { id++; return C.setHex(STONE[(h(id) * 5) | 0]).multiplyScalar(0.96 + 0.07 * h(id + 0.5)).getHex(); };
  const mk = (f) => { const { o: O, t, n } = FACES[f], m = new THREE.Matrix4().makeBasis(new THREE.Vector3(t[0], 0, t[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1])).setPosition(O[0], 0, O[1]);
    const put = (g, c) => { const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(m); b.add(q, c, o); };
    const box = (u0, u1, y0, y1, d0, d1, c) => put(new THREE.BoxGeometry(u1 - u0, y1 - y0, d1 - d0).translate((u0 + u1) / 2, (y0 + y1) / 2, (d0 + d1) / 2), c);
    const poly = (P, d0, d1, c) => { const S = new THREE.Shape(); P.forEach(([x, y], i) => S[i ? 'lineTo' : 'moveTo'](x, y)); S.closePath(); put(new THREE.ExtrudeGeometry(S, { depth: d1 - d0, bevelEnabled: false }).translate(0, 0, d0), c); };
    return { put, box, poly }; };
  // 開口の幅。アーチの所は円に沿って狭まる
  const half = (w, y) => y <= w.y0 || y >= w.y1 + w.r ? 0 : y <= w.y1 ? w.r : Math.sqrt(Math.max(0, w.r * w.r - (y - w.y1) ** 2));
  const masonry = (F, u0, u1, y0, y1, D, wins, ch = 0.4) => { // 切石を互い違いに積む。開口にかかる石は形に合わせて切る
    const n = Math.round((y1 - y0) / ch), H = (y1 - y0) / n, g = 0.011;
    const big = wins.map((w) => ({ ...w, r: w.r + 0.06, y0: w.y0 - 0.06 }));
    for (let j = 0; j < n; j++) { const a = y0 + j * H, c = a + H, hit = big.filter((w) => half(w, a + 0.01) || half(w, c - 0.01) || half(w, (a + c) / 2)).sort((p, q) => p.u - q.u); let from = u0, L = null;
      for (const w of [...hit, null]) { const to = w ? w.u : u1, len = to - from, k = Math.max(1, Math.round(len / 0.86)); let cuts = [from]; for (let i = 1; i < k + 1; i++) { const x = from + (i - (j % 2 ? 0.5 : 0)) * len / k; if (x > from + 0.2 && x < to - 0.2) cuts.push(x); } cuts.push(to);
        for (let i = 0; i < cuts.length - 1; i++) { const p = cuts[i], q = cuts[i + 1], N = 6, ys = Array.from({ length: N + 1 }, (_, m) => a + g + (H - 2 * g) * m / N), lo = ys.map((y) => Math.max(p + g, L ? L.u + half(L, y) : -99)), hi = ys.map((y) => Math.min(q - g, w ? w.u - half(w, y) : 99));
          if (lo.every((v, m) => v >= hi[m] - 0.02)) continue; const col = tone();
          if (lo.every((v) => v === lo[0]) && hi.every((v) => v === hi[0])) { F.box(lo[0], hi[0], ys[0], ys[N], D - 0.05, D, col); continue; }
          const ok = ys.map((_, m) => m).filter((m) => hi[m] > lo[m] + 0.004); if (ok.length > 1) F.poly([...ok.map((m) => [lo[m], ys[m]]), ...ok.reverse().map((m) => [hi[m], ys[m]])], D - 0.05, D, col); }
        from = to; L = w; } } };
  const back = (F, u0, u1, y0, y1, d0, d1, wins) => { const S = new THREE.Shape(); S.moveTo(u0, y0); S.lineTo(u1, y0); S.lineTo(u1, y1); S.lineTo(u0, y1); S.closePath(); for (const w of wins) { const P = new THREE.Path(), r = w.r + 0.05; P.moveTo(w.u - r, w.y0); P.lineTo(w.u + r, w.y0); P.lineTo(w.u + r, w.y1); P.absarc(w.u, w.y1, r, 0, PI, false); P.closePath(); S.holes.push(P); } F.put(new THREE.ExtrudeGeometry(S, { depth: d1 - d0, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, d0), JOINT); };
  const ring = (F, w, r0, r1, d0, d1, c, legs = true) => { const S = new THREE.Shape(); S.absarc(w.u, w.y1, r1, 0, PI, false); if (legs) { S.lineTo(w.u - r1, w.y0); S.lineTo(w.u - r0, w.y0); } S.lineTo(w.u - r0, w.y1); S.absarc(w.u, w.y1, r0, PI, 0, true); if (legs) { S.lineTo(w.u + r0, w.y0); S.lineTo(w.u + r1, w.y0); } S.closePath(); F.put(new THREE.ExtrudeGeometry(S, { depth: d1 - d0, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, d0), c); };
  const key = (F, u, y0, y1, w0, w1, d0, d1) => { F.poly([[u - w0, y0], [u + w0, y0], [u + w1, y1], [u - w1, y1]], d0, d1, TRIM); F.box(u - w1 - 0.04, u + w1 + 0.04, y1, y1 + 0.08, d0, d1 + 0.05, TRIM); F.poly([[u - w0 * 0.5, y0 + 0.12], [u + w0 * 0.5, y0 + 0.12], [u + w1 * 0.6, y1 - 0.1], [u - w1 * 0.6, y1 - 0.1]], d1, d1 + 0.03, TRIM2); };
  const window = (F, w) => { const { u, r, y0, y1 } = w, G0 = 0.09 - 0.18, e = 0.05; // ガラス、桟、縁取り、窓台、要石
    { const S = new THREE.Shape(); S.moveTo(u - r, y0); S.lineTo(u + r, y0); S.lineTo(u + r, y1); S.absarc(u, y1, r, 0, PI, false); S.closePath(); F.put(new THREE.ExtrudeGeometry(S, { depth: 0.04, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, G0 - 0.04), GL); }
    ring(F, w, r, r + 0.12, -0.12, WALL + 0.02, TRIM2); ring(F, w, r + 0.03, r + 0.24, WALL - 0.03, WALL + 0.08, TRIM); ring(F, w, r + 0.17, r + 0.27, WALL - 0.03, WALL + 0.12, TRIM); ring(F, w, r - 0.07, r + 0.01, G0 - 0.01, G0 + 0.09, FR);
    const nx = r > 0.8 ? 3 : 2, ny = 4, X = (i) => u - r + 0.05 + (2 * r - 0.1) * i / nx, Y = (j) => y0 + (y1 - y0) * j / ny;
    for (let i = 1; i < nx; i++) F.box(X(i) - 0.025, X(i) + 0.025, y0, y1, G0 - 0.01, G0 + 0.06, FR); for (let j = 0; j <= ny; j++) { const k = j === ny ? 0.045 : j ? 0.022 : 0.06; F.box(u - r, u + r, Y(j) - k, Y(j) + k, G0 - 0.01, G0 + (j === ny ? 0.09 : 0.06), FR); }
    const r0 = r * 0.36; for (let i = 1; i < 6; i++) { if (nx === 2 && i % 2 === 0 && i !== 3 && r < 0.5) continue; const a = i * PI / 6, l = r - r0 - e; F.put(new THREE.BoxGeometry(l, 0.036, 0.06).translate(r0 + l / 2, 0, 0).rotateZ(a).translate(u, y1, G0 + 0.02), FR); } F.put(new THREE.TorusGeometry(r0, 0.02, 6, 28, PI).translate(u, y1, G0 + 0.03), FR);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = X(i) + 0.05, c = X(i + 1) - 0.05, p = Y(j) + 0.07, q = Y(j + 1) - 0.07, W = c - a, k = 0.1 + 0.2 * h(i * 7 + j * 3.1 + u); F.poly([[a + W * k, p], [a + W * (k + 0.2), p], [a + W * (k + 0.62), q], [a + W * (k + 0.42), q]], G0, G0 + 0.004, SH); } // ガラスに映る光の筋
    F.box(u - r - 0.36, u + r + 0.36, y0 - 0.2, y0 + 0.0, -0.12, WALL + 0.24, TRIM); F.box(u - r - 0.3, u + r + 0.3, y0 - 0.3, y0 - 0.2, 0, WALL + 0.14, TRIM2); for (const s of [-1, 1]) F.box(u + s * (r + 0.14) - 0.09, u + s * (r + 0.14) + 0.09, y0 - 0.52, y0 - 0.3, 0, WALL + 0.12, TRIM);
    key(F, u, y1 + r - 0.02, y1 + r + 0.62, 0.12, 0.19, 0, WALL + 0.38); };
  const eave = (F, u0, u1) => { const e = (y0, y1, d, c) => F.box(u0 - d, u1 + d, y0, y1, 0, WALL + d, c); e(6.66, 6.8, 0.07, TRIM2); e(6.8, 6.92, 0.13, TRIM); e(6.92, 7.28, 0.03, STONE[2]); e(7.28, 7.42, 0.18, TRIM2); e(7.42, 7.62, 0.34, TRIM); e(7.62, 7.86, 0.5, TRIM); e(7.86, 8.11, 0.58, SLATE);
    const n = Math.round((u1 - u0) / 0.32); for (let i = 0; i <= n; i++) { const u = u0 + 0.06 + (u1 - u0 - 0.12) * i / n; F.box(u - 0.065, u + 0.065, 7.24, 7.42, 0, WALL + 0.27, TRIM); } }; // 歯の形の飾り
  const plinth = (F, u0, u1, d) => { F.box(u0 - 0.12, u1 + 0.12, -0.5, 0.86, 0, d + 0.1, JOINT); const n = Math.round((u1 - u0) / 1.1); for (let j = 0; j < 3; j++) { const y = -0.48 + j * 0.445, m = n + (j % 2); for (let i = 0; i < m; i++) { const w = (u1 - u0 + 0.28) / m, a = u0 - 0.14 + i * w; F.box(a + 0.012, a + w - 0.012, y + 0.012, y + 0.433, d, d + 0.14, C.setHex(0xcdb684).multiplyScalar(0.95 + 0.1 * h(++id)).getHex()); } } F.box(u0 - 0.18, u1 + 0.18, 0.86, 1.0, 0, d + 0.2, TRIM); };
  for (const [f, u0, u1] of [['front', -7.4, 7.4], ['right', -4.18, 4.06], ['left', -4.06, 4.18]].filter((q) => (q[0] === 'front') === front)) { const F = mk(f), W = WINDOWS.filter((w) => w.f === f);
    const parts = f === 'front' ? [[u0, -2.9], [2.94, u1]] : [[u0, u1]];
    for (const [a, c] of parts) { const w = W.filter((q) => q.u > a && q.u < c); back(F, a, c, 0.9, 6.9, 0.02, WALL - 0.04, w); masonry(F, a, c, 1.0, 6.66, WALL, w); plinth(F, a, c, WALL); eave(F, a, c); w.forEach((q) => window(F, q)); } }
  if (!front) { // 塔: 切石の胴、よろい戸のアーチ窓、軒
    for (let i = 0; i < 4; i++) { const F = mk('tower' + i), r = TW.r, w = { u: 0, r: 0.42, y0: 11.95, y1: 12.42 };
      F.box(-r - 0.2, r + 0.2, 9.4, 11.62, -0.2, 0.2, TRIM2); F.box(-r - 0.26, r + 0.26, 11.62, 11.74, -0.2, 0.26, TRIM); back(F, -r - 0.06, r + 0.06, 11.7, 13.15, -0.2, 0.02, [w]); masonry(F, -r - 0.05, r + 0.05, 11.74, 13.14, 0.06, [w], 0.28);
      for (const s of [-1, 1]) F.box(s > 0 ? r - 0.16 : -r - 0.12, s > 0 ? r + 0.12 : -r + 0.16, 11.74, 13.14, 0, 0.12, TRIM);
      ring(F, w, 0.42, 0.56, -0.12, 0.13, TRIM); F.box(-0.62, 0.62, 11.84, 11.95, 0, 0.2, TRIM); F.box(-0.5, 0.5, 11.9, 12.9, -0.16, -0.12, 0x2f463e);
      for (let j = 0; j < 9; j++) { const y = 12.0 + j * 0.095, h = half(w, y + 0.03) - 0.01; if (h > 0.05) F.put(new THREE.BoxGeometry(2 * h, 0.02, 0.13).rotateX(0.7).translate(0, y, -0.04), FR); }
      F.poly([[-0.07, 12.8], [0.07, 12.8], [0.11, 13.08], [-0.11, 13.08]], 0, 0.19, TRIM);
      for (const [y0, y1, d, c] of [[13.12, 13.22, 0.12, TRIM2], [13.22, 13.34, 0.24, TRIM], [13.34, 13.42, 0.32, SLATE]]) F.box(-r - d, r + d, y0, y1, -0.4, d, c); }
    return; }
  // 角石。二つの面にまたがる一つの石
  const corner = (x, z, sx, y0, y1, dz) => { const n = Math.round((y1 - y0) / 0.47), H = (y1 - y0) / n; for (let j = 0; j < n; j++) { const a = j % 2 ? 0.62 : 0.4, c = Math.min(dz, j % 2 ? 0.4 : 0.62), k = 0.055; b.box(a + k, H - 0.03, c + k, j % 2 ? TRIM : TRIM2, x + sx * (k - a) / 2, y0 + (j + 0.5) * H, z + (c - k) / 2, o); } };
  for (const s of [-1, 1]) { corner(CX + s * 7.535, Z0 - 2.81 - WALL, s, 1.0, 6.66, 0.7); corner(CX + s * 2.94, Z0 - 3.97 - 0.2, s, 1.0, 6.5, 0.7); }
  for (const s of [-1, 1]) { const x = CX + s * 3.3, z = Z0 - 2.81 - WALL - 0.12, I = 0x2c3444; b.add(new THREE.CylinderGeometry(0.07, 0.07, 7.1, 14), I, { p: [x, 3.1, z - 0.06], ...o }); b.add(new THREE.CylinderGeometry(0.2, 0.09, 0.34, 4).rotateY(PI / 4), I, { p: [x, 6.62, z - 0.08], ...o }); for (const y of [0.4, 2.2, 4.0, 5.8]) b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 14), I, { p: [x, y, z - 0.06], ...o }); } // 雨どい
  // 中央: 大きなアーチと破風
  { const F = mk('mid'), D = 0.2, w = { u: 0.025, r: 1.7, y0: -0.5, y1: SK + 4.62 }, U = 2.94;
    back(F, -U, U, -0.5, 7.0, -1.1, D - 0.04, [w]); masonry(F, -U, U, 1.0, 6.5, D, [{ ...w, y0: -1, r: 2.02 }]);
    for (const s of [-1, 1]) { const a = s > 0 ? 1.96 : -U, c = s > 0 ? U : -1.92; plinth(F, a, c, D); }
    ring(F, w, 1.7, 1.86, -0.34, D + 0.04, TRIM2); const n = 15; for (let i = 0; i < n; i++) { const a0 = i * PI / n + 0.006, a1 = (i + 1) * PI / n - 0.006, P = []; for (let k = 0; k <= 4; k++) { const a = a0 + (a1 - a0) * k / 4; P.push([w.u + cos(a) * 1.8, w.y1 + sin(a) * 1.8]); } for (let k = 4; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 4; P.push([w.u + cos(a) * 2.2, w.y1 + sin(a) * 2.2]); } F.poly(P, 0, D + (i % 2 ? 0.08 : 0.11), i % 2 ? TRIM2 : TRIM); }
    for (let j = 0; j < 7; j++) for (const s of [-1, 1]) { const y = 1.0 + j * (w.y1 - 1.0) / 7, H = (w.y1 - 1.0) / 7; F.box(w.u + (s > 0 ? 1.8 : -2.2), w.u + (s > 0 ? 2.2 : -1.8), y + 0.012, y + H - 0.012, 0, D + (j % 2 ? 0.08 : 0.11), j % 2 ? TRIM2 : TRIM); }
    for (const s of [-1, 1]) for (let j = 0; j < 14; j++) { const H = 5.5 / 14, q = 0.32 + 0.3 * (j % 2), t = (p, r) => F.box(s > 0 ? U - 0.1 : -U - 0.03, s > 0 ? U + 0.03 : -U + 0.1, 1 + j * H + 0.011, 1 + (j + 1) * H - 0.011, p, r, tone()); t(-1.0, -q - 0.011); t(-q + 0.011, D); } // 出っ張りの側面
    key(F, w.u, w.y1 + 1.68, 6.92, 0.24, 0.36, 0, D + 0.72);
    const band = (y0, y1, d, c) => F.box(-U - d, U + d, y0, y1, -1.1, D + d, c); band(6.5, 6.62, 0.08, TRIM2); band(6.62, 6.8, 0.17, TRIM); band(6.8, 7.2, 0.02, STONE[2]); band(7.2, 7.34, 0.12, TRIM2); band(7.34, 7.56, 0.3, TRIM); band(7.56, 7.8, 0.44, TRIM);
    for (let i = 0; i <= 18; i++) { const u = -U + 0.08 + (2 * U - 0.16) * i / 18; F.box(u - 0.07, u + 0.07, 7.16, 7.34, 0, D + 0.22, TRIM); }
    const k = 0.9, top = 11.26, rake = (t0, t1, d, c) => { const e = (t) => (top - t - 7.8) / k; F.poly([[-e(t0), 7.8], [0, top - t0], [e(t0), 7.8], [e(t1), 7.8], [0, top - t1], [-e(t1), 7.8]], -0.1, D + d, c); };
    F.poly([[-3.0, 7.8], [3.0, 7.8], [0, 10.3]], -0.05, D - 0.02, JOINT); for (let j = 0; j < 6; j++) { const y = 7.82 + j * 0.4, e = Math.min(3, (top - 1.0 - y) / k), m = Math.max(1, Math.round(2 * e / 0.86) - (j % 2 ? 0 : 1)); if (e < 0.1) break; for (let i = 0; i < m; i++) F.box(-e + 2 * e * i / m + 0.011, -e + 2 * e * (i + 1) / m - 0.011, y + 0.011, y + 0.389, D - 0.04, D + 0.02, tone()); }
    rake(0, 0.2, 0.62, SLATE); rake(0.2, 0.5, 0.52, TRIM); rake(0.5, 0.78, 0.36, TRIM2); rake(0.78, 1.12, 0.2, TRIM);
    // 時計
    const cy = 8.84, disc = (r, d0, d1, c) => F.put(new THREE.CylinderGeometry(r, r, d1 - d0, 56).rotateX(PI / 2).translate(0, cy, (d0 + d1) / 2), c); disc(0.9, 0, D + 0.07, TRIM2); disc(0.7, 0, D + 0.1, 0xf8f2e2); F.put(new THREE.TorusGeometry(0.79, 0.09, 12, 64).translate(0, cy, D + 0.08), TRIM); F.put(new THREE.TorusGeometry(0.69, 0.025, 8, 64).translate(0, cy, D + 0.12), GOLD); F.put(new THREE.TorusGeometry(0.44, 0.007, 6, 56).translate(0, cy, D + 0.105), 0x2c3140);
    const mark = (a, r0, r1, wd, d, c) => F.put(new THREE.BoxGeometry(wd, r1 - r0, 0.02).translate(0, (r0 + r1) / 2, 0).rotateZ(-a).translate(0, cy, D + d), c); for (let i = 0; i < 60; i++) mark(i * PI / 30, i % 5 ? 0.61 : 0.48, 0.64, i % 5 ? 0.008 : i % 15 ? 0.032 : 0.055, 0.1, 0x2c3140);
    mark((10 + 9 / 60) * PI / 6, -0.1, 0.36, 0.05, 0.13, 0x232836); mark(9 * PI / 30, -0.14, 0.57, 0.032, 0.15, 0x232836); disc(0.05, D, D + 0.18, GOLD); }
}

export function stationCanopy(b) { // 入口の上の、鉄の骨にガラスを張った庇
  const X = 0.44, Z = Z0, IR = 0x2b3a3c, GA = 0xa9c6cc, GB = 0xbcd5d8, N = 14, M = 6;
  const edge = [[-2.95, -4.2], [-2.95, -6.35], [-2.4, -7.05], [2.4, -7.05], [2.95, -6.35], [2.95, -4.2]], seg = edge.slice(1).map((p, i) => Math.hypot(p[0] - edge[i][0], p[1] - edge[i][1])), all = seg.reduce((a, c) => a + c);
  const foot = (t) => { let d = t * all; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] + 1e-6) { const k = d / seg[i]; return [edge[i][0] + (edge[i + 1][0] - edge[i][0]) * k, edge[i][1] + (edge[i + 1][1] - edge[i][1]) * k]; } d -= seg[i]; } return edge.at(-1); };
  const P = (t, v) => { const [x, z] = foot(t), x0 = (t - 0.5) * 3.7, w = Math.pow(v, 0.92); return new THREE.Vector3(X + x0 + (x - x0) * w, 4.42 - 0.95 * v ** 1.25, Z - 4.12 + (z + 4.12) * w); };
  for (let i = 0; i < N; i++) { const V = []; for (let j = 0; j < M; j++) { const a = P(i / N, j / M), c = P((i + 1) / N, j / M), e = P((i + 1) / N, (j + 1) / M), f = P(i / N, (j + 1) / M); for (const q of [a, c, e, a, e, f, a, e, c, a, f, e]) V.push(q.x, q.y, q.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); b.add(g, i % 2 ? GA : GB, o); }
  const line = (f, r, c, n = 24) => b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => f(i / n)), false, 'catmullrom', 0.1), n * 2, r, 6), c, o);
  for (let i = 0; i <= N; i++) line((v) => P(i / N, v), i % 2 ? 0.022 : 0.034, IR, 8); line((t) => P(t, 0.5), 0.018, IR, 42); line((t) => P(t, 1), 0.05, IR, 60); line((t) => P(t, 1).add(new THREE.Vector3(0, -0.2, 0)), 0.024, IR, 60); line((t) => P(t, 0).add(new THREE.Vector3(0, 0.02, -0.03)), 0.05, IR, 20);
  const K = 44; for (let i = 0; i < K; i++) { const p = P((i + 0.5) / K, 1); b.add(new THREE.TorusGeometry(0.062, 0.011, 6, 18), IR, { p: [p.x, p.y - 0.1, p.z], r: [0, Math.abs(p.x - X) > 2.9 ? PI / 2 : 0, 0], ...o }); b.add(new THREE.ConeGeometry(0.024, 0.1, 8), GOLD, { p: [p.x, p.y - 0.27, p.z], r: [PI, 0, 0], ...o }); } // 縁の輪と、金のしずく
  for (const s of [-1, 1]) { const x = X + s * 2.4, at = (pts, r, c) => b.add(tube(pts.map(([d, y]) => [x, y, Z - 4.2 - d]), r, 30), c, o); // 壁から支える腕木
    at([[0, 1.75], [0.06, 2.2], [0.4, 2.85], [1.1, 3.25], [2.1, 3.36]], 0.045, IR); at([[0, 1.7], [0, 3.6]], 0.04, IR); at([[0, 3.36], [2.6, 3.36]], 0.035, IR); b.add(scroll(0, 0, 0.27, 1, 0, 0.022).rotateY(PI / 2), GOLD, { p: [x, 3.0, Z - 4.55], ...o }); b.add(new THREE.SphereGeometry(0.07, 14, 10), GOLD, { p: [x, 1.66, Z - 4.22], ...o }); }
}

function stationRoof(b) { // 瓦を1枚ずつ段に重ね、棟と隅を鉛の帯でおさえる
  const COL = [0x46587f, 0x4f628b, 0x3f5078, 0x566a92, 0x4a5c80, 0x5a6c8c], LEAD = 0x6d7a90, V = COL.map(() => []); let id = 0;
  const h = (n) => { const q = sin(n * 91.7 + 1.7) * 43758.5; return q - Math.floor(q); }, v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // O: 軒の端、U: 軒に沿う向き、S: 登る向き(どちらも単位ベクトル)、len: 登る長さ、lo/hi: その高さでの左右の端
  const slope = (O, U, S, len, lo, hi, ex, wd, skip) => { const N = U.clone().cross(S); if (N.y < 0) N.negate(); const rows = Math.round(len / ex), e = len / rows, P = (u, s, n) => O.clone().addScaledVector(U, u).addScaledVector(S, s).addScaledVector(N, n);
    { const q = [P(lo(0), 0, -0.006), P(hi(0), 0, -0.006), P(Math.max(hi(len), lo(len)), len, -0.006), P(lo(len), len, -0.006)], f = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).dot(N) > 0, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).flatMap((k) => q[k].toArray()), 3)); g.computeVertexNormals(); b.add(g, 0x2f3b5a, o); } // 瓦のすき間から見える下地
    for (let j = 0; j < rows; j++) { const s0 = j * e, s1 = s0 + e, a0 = lo(s0), a1 = lo(s1), c0 = hi(s0), c1 = hi(s1), off = (j % 2) * 0.5; if (c0 - a0 < 0.02) continue;
      const from = Math.floor(Math.min(a0, a1) / wd) - 1, to = Math.ceil(Math.max(c0, c1) / wd) + 1;
      for (let i = from; i < to; i++) { const g = 0.008, p = (i + off) * wd + g, q = p + wd - 2 * g, A = Math.max(p, a0), C = Math.min(q, c0), B = Math.max(p, a1), D = Math.min(q, c1); id++; if (C - A < 0.01 && D - B < 0.01) continue; if (skip && skip(P((A + C) / 2, s1, 0))) continue;
        const l = 0.034 + 0.014 * h(id), t0 = P(A, s0, l), t1 = P(Math.max(A, C), s0, l), t2 = P(Math.max(B, D), s1, 0.004), t3 = P(B, s1, 0.004), w0 = P(A, s0, -0.03), w1 = P(Math.max(A, C), s0, -0.03), arr = V[(h(id + 0.3) * COL.length) | 0];
        const face = (a, c, d, f, want) => { const n = c.clone().sub(a).cross(d.clone().sub(a)); for (const k of n.dot(want) < 0 ? [a, d, c, a, f, d] : [a, c, d, a, d, f]) arr.push(k.x, k.y, k.z); };
        face(t0, t1, t2, t3, N); face(w0, w1, t1, t0, S.clone().negate()); } } };
  const flush = () => V.forEach((a, i) => { if (!a.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); b.add(g, COL[i], o); a.length = 0; });
  const lead = (p, q, r, c = LEAD) => { const d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize())); const m = p.clone().add(q).multiplyScalar(0.5); b.add(g, c, { p: [m.x, m.y, m.z], ...o }); };
  const X0 = -7.52, X1 = 8.45, zc = TURN.z, E = 4.48, Y0 = 8.1, YR = 11.38, RUN = 3.12, gx = 0.445, GY = 11.35, GK = 0.9, rise = YR - Y0, inGable = (p) => p.y < GY - GK * Math.abs(p.x - gx) - 0.12;
  for (const s of [-1, 1]) { const L = Math.hypot(E, rise), S = v3(0, rise / L, -s * E / L), W = X1 - X0; slope(v3(X0, Y0, zc + s * E), v3(1, 0, 0), S, L, (q) => RUN * q / L, (q) => W - RUN * q / L, 0.3, 0.38, inGable); // 前と後ろ
    const M = Math.hypot(RUN, rise); slope(v3(s < 0 ? X0 : X1, Y0, zc - E), v3(0, 0, 1), v3(-s * RUN / M, rise / M, 0), M, (q) => E * q / M, (q) => 2 * E - E * q / M, 0.3, 0.38); // 左右
    // 切妻: 前後に抜ける屋根。大屋根に埋まる所は置かない
    const D = 3.8, G = Math.hypot(D, D * GK), Z1 = 5.86; slope(v3(gx + s * D, GY - GK * D, zc - Z1), v3(0, 0, 1), v3(-s * D / G, GK * D / G, 0), G, () => 0, () => 2 * Z1, 0.3, 0.38, (p) => p.y < Y0 + rise * (1 - Math.abs(p.z - zc) / E) - 0.12);
    lead(v3(gx, GY + 0.03, zc + s * 5.88), v3(gx, GY + 0.03, zc), 0.085);
    for (const t of [-1, 1]) { lead(v3(t < 0 ? X0 : X1, Y0 + 0.04, zc + s * E), v3(t < 0 ? X0 + RUN : X1 - RUN, YR + 0.04, zc), 0.08); lead(v3(gx + t * 3.5, 8.22, zc + s * 4.36), v3(gx, GY, zc + s * 0.04), 0.05, 0x56637a); } }
  lead(v3(X0 + RUN, YR + 0.04, zc), v3(X1 - RUN, YR + 0.04, zc), 0.085); for (const x of [X0 + RUN, X1 - RUN]) b.lathe([[0, 0], [0.13, 0.02], [0.08, 0.1], [0.12, 0.2], [0.05, 0.3], [0, 0.52]], GOLD, x, YR + 0.06, zc, 18, o);
  // 塔の屋根と、先の飾り
  { const R = 1.66, r = 0.2, H = 1.62, y = 13.42, L = Math.hypot(R - r, H); for (const [n, u] of [[[0, -1], [1, 0]], [[0, 1], [1, 0]], [[1, 0], [0, 1]], [[-1, 0], [0, 1]]]) slope(v3(TW.x + n[0] * R - u[0] * R, y, TW.z + n[1] * R - u[1] * R), v3(u[0], 0, u[1]), v3(-n[0] * (R - r) / L, H / L, -n[1] * (R - r) / L), L, (q) => (R - r) * q / L, (q) => 2 * R - (R - r) * q / L, 0.2, 0.26);
    b.add(new THREE.CylinderGeometry(r * 1.38, R * 1.39, H, 4).rotateY(PI / 4), 0x33415f, { p: [TW.x, y + H / 2 - 0.03, TW.z], ...o });
    for (const a of [-1, 1]) for (const c of [-1, 1]) lead(v3(TW.x + a * R, y + 0.02, TW.z + c * R), v3(TW.x + a * r, y + H + 0.03, TW.z + c * r), 0.05);
    b.lathe([[0, 0], [0.34, 0], [0.34, 0.07], [0.24, 0.12], [0.2, 0.26], [0.27, 0.32], [0.1, 0.42], [0, 0.42]], LEAD, TW.x, y + H, TW.z, 24, o); b.lathe([[0, 0], [0.045, 0], [0.03, 0.2], [0.11, 0.28], [0.13, 0.36], [0.1, 0.45], [0.025, 0.52], [0.018, 1.0], [0, 1.12]], GOLD, TW.x, y + H + 0.4, TW.z, 20, o);
    const vy = y + H + 1.16; b.box(0.7, 0.024, 0.024, GOLD, TW.x, vy, TW.z, o); b.add(new THREE.ConeGeometry(0.07, 0.18, 4).rotateZ(-PI / 2), GOLD, { p: [TW.x + 0.4, vy, TW.z], ...o }); b.box(0.16, 0.16, 0.02, GOLD, TW.x - 0.36, vy, TW.z, o); }
  flush();
}
