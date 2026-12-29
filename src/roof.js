import * as THREE from 'three';

// 屋根の上の作り込み。平らな屋上の台と手すり、金の飾り、塔の頂きの小屋、れんがの煙突、両翼の屋上の縁
const LEAD = 0x4f5c78, LEAD2 = 0x5d6b88, GOLD = 0xc9a04a, BRICK = 0x8a5644, POT = 0xa87c62, F = { outline: false };
const POST = [[0.05, 0], [0.05, 0.05], [0.03, 0.07], [0.034, 0.1], [0.062, 0.17], [0.06, 0.22], [0.032, 0.31], [0.028, 0.34], [0.046, 0.355], [0.046, 0.4]];

// れんがの目地。位置pと面の向きnから色を返す
export const BRICKS = `vec3 bricks(vec3 p, vec3 n, vec3 k) { if (abs(n.y) > 0.5) return k * 0.9; float u = abs(n.x) > abs(n.z) ? p.z : p.x, H = 0.09, L = 0.26, row = floor(p.y / H), a = u / L + mod(row, 2.0) * 0.5, h = fract(sin(dot(vec2(row, floor(a)), vec2(12.9898, 78.233))) * 43758.5453);
  vec2 f = vec2(fract(a) * L, fract(p.y / H) * H); float w = max(fwidth(u), fwidth(p.y)) + 1e-4, far = 1.0 / (1.0 + w * 30.0), g = max(smoothstep(0.008 + w, 0.008 - w * 0.3, min(f.x, L - f.x)), smoothstep(0.008 + w, 0.008 - w * 0.3, min(f.y, H - f.y)));
  return mix(k * (0.82 + 0.36 * h), vec3(0.5, 0.42, 0.34), g * 0.55 * far); }`;

export function crown(b, { STONE, STONE2 }) {
  const box = (x0, x1, y0, y1, z0, z1, c) => b.box(x1 - x0, y1 - y0, z1 - z0, c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, F);
  // 屋上の台。左右に長い形と、前後に張り出す中央の形を重ねる
  for (const [y0, y1, d, c] of [[15.85, 16.55, 0, LEAD], [16.55, 16.64, 0.05, LEAD2], [16.64, 16.78, 0.12, LEAD], [16.78, 16.88, 0.18, LEAD2], [16.88, 17.1, 0.25, LEAD2], [17.1, 17.2, 0.2, LEAD], [17.2, 17.42, 0.08, LEAD]]) {
    box(-9.1 - d, 9.1 + d, y0, y1, -60.15 - d, -54.55 + d, c); box(-2.5 - d, 2.5 + d, y0, y1 + 0.001, -61.3 - d, -52.0 + d, c); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (const z of [-54.49, -60.21]) b.box(0.16, 0.3, 0.16, LEAD2, s * (3.1 + i * 0.7), 16.38, z, F); // 軒の下の小さな受け
  for (let i = -3; i <= 3; i++) for (const z of [-51.94, -61.36]) b.box(0.16, 0.3, 0.16, LEAD2, i * 0.7, 16.38, z, F);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) b.box(0.16, 0.3, 0.16, LEAD2, s * 9.16, 16.38, -59.8 + i * 0.7, F);
  // 手すり
  const P = [[-9, -54.65], [-2.4, -54.65], [-2.4, -52.1], [2.4, -52.1], [2.4, -54.65], [9, -54.65], [9, -60.05], [2.4, -60.05], [2.4, -61.2], [-2.4, -61.2], [-2.4, -60.05], [-9, -60.05]];
  const pier = (x, z, w = 0.36) => { b.box(w, 0.7, w, LEAD, x, 17.77, z, F); b.box(w + 0.1, 0.07, w + 0.1, LEAD2, x, 18.15, z, F); b.box(w + 0.08, 0.1, w + 0.08, LEAD2, x, 17.47, z, F); };
  P.forEach(([x, z], i) => { const [x1, z1] = P[(i + 1) % 12], L = Math.abs(x1 - x) + Math.abs(z1 - z), ax = x1 !== x, mx = (x + x1) / 2, mz = (z + z1) / 2, put = (w, y, h, c) => b.box(ax ? L : w, h, ax ? w : L, c, mx, y, mz, F);
    pier(x, z); put(0.24, 17.47, 0.1, LEAD); put(0.2, 18.0, 0.04, LEAD); put(0.27, 18.06, 0.09, LEAD2);
    const m = Math.max(1, Math.round(L / 2.3)), at = (t) => [x + (x1 - x) * t, z + (z1 - z) * t];
    for (let j = 0; j < m; j++) { if (j) pier(...at(j / m), 0.28); const l = L / m - 0.4, n = Math.floor(l / 0.23); for (let q = 0; q < n; q++) { const [px, pz] = at((j + 0.5) / m + ((q + 0.5) / n - 0.5) * l / L); b.lathe(POST.map(([r, t]) => [r * 1.35, t * 1.16]), LEAD2, px, 17.52, pz, 8, F); } } });
  // 角の金の飾り。つぼの上に炎
  const finial = (x, z, y, k) => { const g = (p, c) => b.lathe(p.map(([r, t]) => [r * k, t * k]), c, x, y, z, 20, F);
    g([[0.2, 0], [0.2, 0.05], [0.12, 0.09], [0.07, 0.16], [0.09, 0.2], [0.2, 0.3], [0.24, 0.42], [0.22, 0.5], [0.25, 0.53], [0.25, 0.57], [0.12, 0.6]], LEAD2);
    g([[0.1, 0.59], [0.17, 0.66], [0.2, 0.76], [0.17, 0.88], [0.1, 1.0], [0.06, 1.1], [0.05, 1.16], [0, 1.24]], GOLD); };
  for (const s of [-1, 1]) { finial(s * 2.4, -52.1, 18.18, 1.1); finial(s * 2.4, -61.2, 18.18, 1.1); finial(s * 9, -54.65, 18.18, 0.8); finial(s * 9, -60.05, 18.18, 0.8); }
  b.box(0.9, 0.7, 0.3, LEAD2, 0, 17.8, -52.06, F); b.cyl(0.45, 0.45, 0.3, LEAD2, 0, 18.13, -52.06, 32, { r: [Math.PI / 2, 0, 0], ...F }); b.add(new THREE.TorusGeometry(0.3, 0.045, 10, 36), LEAD, { p: [0, 18.08, -51.9], ...F }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.ball(0.085, LEAD, Math.cos(a) * 0.13, 18.08 + Math.sin(a) * 0.13, -51.9, { s: [1, 1, 0.5], ...F }); } b.ball(0.07, GOLD, 0, 18.08, -51.87, F); // 中央の飾り板
  // 塔の頂きの小屋
  for (const [cx, cz] of [[-14.58, -52.15], [14.58, -52.15]]) {
    const sq = (h, y0, y1, c) => box(cx - h, cx + h, y0, y1, cz - h, cz + h, c);
    for (const [h, y0, y1, c] of [[1.54, 17.45, 17.58, LEAD], [1.46, 17.58, 17.72, LEAD2], [1.3, 17.72, 17.84, LEAD], [1.16, 17.84, 18.32, LEAD], [1.24, 18.32, 18.42, LEAD2], [1.08, 19.36, 19.46, LEAD], [1.18, 19.46, 19.58, LEAD2], [1.32, 19.58, 19.72, LEAD2], [1.24, 19.72, 19.79, LEAD]]) sq(h, y0, y1, c);
    const s = new THREE.Shape([[-1, 0], [1, 0], [1, 0.95], [-1, 0.95]].map((q) => new THREE.Vector2(...q)));
    for (const x of [-0.56, 0, 0.56]) { const h = new THREE.Path(); h.moveTo(x - 0.2, 0.1); h.lineTo(x - 0.2, 0.6); h.absarc(x, 0.6, 0.2, Math.PI, 0, true); h.lineTo(x + 0.2, 0.1); h.closePath(); s.holes.push(h); }
    const N = 14, prof = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [0.2 + 1.02 * Math.pow(Math.cos(t * Math.PI / 2), 0.8), 19.78 + 1.0 * Math.pow(Math.sin(t * Math.PI / 2), 1.15)]; });
    for (let i = 0; i < 4; i++) { const r = [0, i * Math.PI / 2, 0]; b.add(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, 0.86), LEAD2, { p: [cx, 18.42, cz], r, ...F });
      const v = [], ix = []; prof.forEach(([h, y], j) => { v.push(-h, y, h, h, y, h); if (j < N) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); // 四角い丸屋根の1面
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); b.add(g, LEAD, { p: [cx, 0, cz], r, ...F });
      b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof.map(([h, y]) => new THREE.Vector3(h, y, h))), 20, 0.05, 6), LEAD2, { p: [cx, 0, cz], r, ...F }); }
    b.lathe([[0.32, 0], [0.32, 0.06], [0.2, 0.12], [0.15, 0.3], [0.18, 0.36], [0.27, 0.42], [0.27, 0.48], [0.12, 0.54], [0.09, 0.62]], LEAD2, cx, 20.74, cz, 20, F);
    b.lathe([[0.08, 0], [0.2, 0.1], [0.27, 0.24], [0.27, 0.36], [0.19, 0.54], [0.1, 0.72], [0.05, 0.9], [0.03, 1.15], [0, 1.25]], GOLD, cx, 21.34, cz, 24, F);
  }
  // 煙突
  for (const s of [-1, 1]) { const cx = s * 10.955, cz = -53.425, t = (hx, hz, y0, y1, c) => box(cx - hx, cx + hx, y0, y1, cz - hz, cz + hz, c);
    t(0.71, 1.5, 11.2, 13.5, STONE); t(0.76, 1.55, 13.42, 13.52, STONE2); t(0.68, 1.36, 13.52, 13.64, STONE); t(0.62, 1.24, 13.64, 13.76, STONE2);
    t(0.56, 1.17, 13.7, 17.4, BRICK); t(0.61, 1.22, 14.0, 14.09, STONE2); for (const k of [-1, 0, 1]) box(cx - 0.6, cx + 0.6, 14.4, 16.9, cz + k * 0.78 - 0.17, cz + k * 0.78 + 0.17, BRICK); box(cx - 0.3, cx + 0.3, 14.4, 16.9, cz - 1.21, cz + 1.21, BRICK);
    t(0.6, 1.21, 17.18, 17.36, BRICK); t(0.64, 1.25, 17.36, 17.45, STONE2); t(0.6, 1.21, 17.45, 18.1, BRICK); t(0.65, 1.26, 18.1, 18.28, BRICK); t(0.7, 1.31, 18.28, 18.46, BRICK); t(0.78, 1.4, 18.46, 18.6, STONE2); t(0.68, 1.3, 18.6, 18.7, STONE);
    for (const k of [-0.8, 0, 0.8]) b.lathe([[0.27, 0], [0.27, 0.06], [0.2, 0.1], [0.18, 0.5], [0.24, 0.55], [0.24, 0.64], [0.15, 0.64], [0.13, 0.3], [0, 0.3]], POT, cx, 18.69, cz + k, 18, F); }
  // 屋根の換気口。鎧板と小さな瓦屋根
  for (const s of [-1, 1]) for (const z of [-60.84, -51.27]) { const X = (a, q) => [Math.min(s * a, s * q), Math.max(s * a, s * q)];
    box(...X(17.5, 18.55), 11.95, 12.68, z - 0.62, z + 0.62, LEAD); for (const q of [-0.58, 0.58]) box(...X(18.5, 18.64), 11.95, 12.68, z + q - 0.07, z + q + 0.07, LEAD2); box(...X(18.5, 18.66), 11.98, 12.08, z - 0.65, z + 0.65, LEAD2);
    for (let i = 0; i < 4; i++) b.box(0.12, 0.03, 1.04, LEAD2, s * 18.58, 12.17 + i * 0.13, z, { r: [0, 0, -s * 0.6], ...F });
    b.box(1.35, 0.07, 1.5, LEAD, s * 18.15, 12.82, z, { r: [0, 0, -s * 0.24], ...F }); }
  // 大屋根の前の角に通す鉛の丸棟と、煙突の奥の平屋根の縁
  for (const s of [-1, 1]) { const p = new THREE.Vector3(s * 10.2, 12.6, -52.93), q = new THREE.Vector3(s * 8.86, 16.5, -54.95), d = q.clone().sub(p), g = new THREE.CylinderGeometry(0.085, 0.085, d.length(), 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); p.add(q).multiplyScalar(0.5); g.translate(p.x, p.y, p.z); b.add(g, 0x545d70, F);
    for (const z of [-57.88, -59.84]) { b.box(3.5, 0.24, 0.24, STONE, s * 10.55, 15.92, z, F); b.box(3.5, 0.06, 0.32, STONE2, s * 10.55, 16.06, z, F); } }
  b.box(36.8, 0.1, 2.5, LEAD, 0, 10.95, -64.35, F); // 本館と裏の回廊の屋根の間の谷樋
  { const hx = (y) => 20.22 - (y - 10.05) * 1.657 - 0.1, w = new THREE.Shape([[-hx(10.9), 10.9], [hx(10.9), 10.9], [hx(13.08), 13.08], [-hx(13.08), 13.08]].map((p) => new THREE.Vector2(...p))); b.add(new THREE.ExtrudeGeometry(w, { depth: 0.08, bevelEnabled: false }), LEAD, { p: [0, 0, -64.76], ...F }); } // 回廊の屋根の高い側をふさぐ板。寄棟の端の傾きに合わせる
  // 両翼の平らな屋上の縁
  for (const s of [-1, 1]) { b.box(0.56, 0.7, 0.56, STONE, s * 12.36, 16.12, -54.08, F); b.box(0.66, 0.1, 0.66, STONE2, s * 12.36, 16.5, -54.08, F); } // 塔の屋根に突き当たる端の止め石
  for (const s of [-1, 1]) for (const [w, y0, y1, c] of [[0.3, 16.0, 16.12, STONE], [0.4, 16.12, 16.36, STONE2], [0.32, 16.36, 16.43, STONE]]) { const e = w / 2, X = (a, q) => [Math.min(s * a, s * q), Math.max(s * a, s * q)];
    box(...X(16.68 - e, 16.68 + e), y0, y1, -62.4 - e, -54.15, c); box(...X(12.32 - e, 12.32 + e), y0, y1, -62.4 - e, -54.15, c); box(...X(12.32, 16.68), y0, y1, -62.4 - e, -62.4 + e, c); }
}
