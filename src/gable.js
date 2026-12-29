import * as THREE from 'three';

// 屋根の飾り破風と屋根窓。模型では溶けたように丸かった渦や縁を、曲線に沿って断面を押し出して作る
const V = (x, y) => new THREE.Vector2(x, y), F = { outline: false };
const smooth = (pts, n = 60) => new THREE.SplineCurve(pts.map((q) => V(...q))).getSpacedPoints(n).map((q) => [q.x, q.y]);
const spiral = (cx, cy, r0, r1, a0, turns, n = 90) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turns * Math.PI * 2 * t, r = r0 * Math.pow(r1 / r0, t); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// 断面。[幅の位置, 高さ]。両端が細い縁、中央が丸いふくらみ
const PROF = [[-0.5, 0], [-0.5, 0.62], [-0.37, 0.62], [-0.33, 0.45], [-0.24, 0.72], [-0.1, 0.95], [0, 1], [0.1, 0.95], [0.24, 0.72], [0.33, 0.45], [0.37, 0.62], [0.5, 0.62], [0.5, 0]];
export function mould(pts, w0, h0, w1 = w0, h1 = h0, closed = false, prof = PROF) {
  const pos = [], ix = [], n = pts.length, P = prof.length;
  for (let i = 0; i < n; i++) { const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, t = i / (n - 1), w = w0 + (w1 - w0) * t, h = h0 + (h1 - h0) * t;
    for (const [u, z] of prof) pos.push(pts[i][0] + nx * u * w, pts[i][1] + ny * u * w, z * h); }
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = ((i + 1) % n) * P + j; ix.push(a, b + 1, b, a, a + 1, b + 1); }
  if (!closed) for (const e of [0, n - 1]) for (let j = 1; j < P - 1; j++) ix.push(...(e ? [e * P, e * P + j, e * P + j + 1] : [e * P, e * P + j + 1, e * P + j]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const q = g.toNonIndexed(); q.computeVertexNormals();
  let s = 0; const N = q.attributes.normal; for (let i = 0; i < N.count; i++) s += N.getZ(i); return s < 0 ? flip(g) : crease(g); }
const crease = (g) => { const q = g.toNonIndexed(); g.computeVertexNormals(); q.computeVertexNormals(); const a = q.attributes.normal, b = g.attributes.normal, ix = g.index; // 縁は角を立て、丸い所だけなめらかに
  for (let i = 0; i < a.count; i++) { const k = ix.getX(i), d = a.getX(i) * b.getX(k) + a.getY(i) * b.getY(k) + a.getZ(i) * b.getZ(k); if (d > 0.86) a.setXYZ(i, b.getX(k), b.getY(k), b.getZ(k)); } return q; };
const flip = (g) => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return crease(g); };
const plate = (pts, holes, depth) => { const s = new THREE.Shape(pts.map((q) => V(...q))); for (const h of holes) s.holes.push(new THREE.Path(h.map((q) => V(...q)))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); };
const ell = (a, b, cy, n = 72) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [Math.cos(t) * a, cy + Math.sin(t) * b]; });
const disc = (r, h, seg = 40) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.rotateX(Math.PI / 2); return g; };
const mirror = (pts, s) => pts.map(([x, y]) => [x * s, y]);

// 石板の瓦。屋根の向きに合わせて、段ごとに半分ずらして並べる。位置pと面の向きnから色を返す
export const SLATES = `vec3 slates(vec3 p, vec3 n) { float u = abs(n.x) > abs(n.z) ? p.z : p.x, H = 0.2, L = 0.3, v = p.y * (n.y > 0.7 ? 1.75 : 1.12) / H, row = floor(v), a = u / L + mod(row, 2.0) * 0.5 + sin(row * 7.7) * 0.06, col = floor(a);
  vec2 f = vec2(fract(a) * L, fract(v) * H); float h = fract(sin(dot(vec2(row, col), vec2(12.9898, 78.233))) * 43758.5453), pu = fwidth(u) + 1e-4, pv = fwidth(p.y) * 1.2 + 1e-4, far = 1.0 / (1.0 + max(pu, pv) * 16.0);
  float gap = smoothstep(0.007 + pu, 0.007 - pu * 0.3, min(f.x, L - f.x)), low = smoothstep(0.02 + pv, 0.0, f.y), edge = smoothstep(0.045 + pv, 0.022, f.y) * (1.0 - low), top = smoothstep(H * 0.55, H, f.y);
  vec3 c = mix(vec3(0.058, 0.083, 0.15), vec3(0.092, 0.122, 0.2), h) * (1.0 + 0.05 * sin(u * 90.0 + h * 40.0) * far);
  return c * (1.0 - 0.5 * gap * far) * (1.0 - 0.55 * low * far) * (1.0 + 0.45 * edge * far) * (1.0 - 0.18 * top * far); }`;

export function gable(b, { STONE, STONE2, CREAM, leaf, console3 }, panes) {
  const X = -0.025, Z = -49.55, put = (g, c, z = 0, x = 0, y = 0, r = [0, 0, 0]) => b.add(g, c, { p: [X + x, y, Z + z], r, ...F });
  const right = [...smooth([[0, 15.55], [0.42, 15.53], [0.87, 15.45], [1.24, 15.18], [1.42, 14.84], [1.47, 14.55], [1.64, 14.28], [1.92, 14.13], [2.2, 14.15], [2.42, 14.3]], 50), ...smooth([[2.47, 14.26], [2.5, 14.05], [2.46, 13.8], [2.58, 13.66], [2.76, 13.57]], 20), ...smooth([[2.8, 13.5], [2.83, 13.2], [2.7, 12.95], [2.55, 12.75], [2.6, 12.86 - 0.32], [2.84, 12.36], [3.17, 12.02], [3.39, 11.55], [3.45, 10.98]], 46)];
  const cy = 12.33; put(plate([...right, ...mirror(right, -1).reverse()], [ell(0.8, 0.97, cy)], 2.4), STONE, -2.4);
  for (const s of [-1, 1]) { const m = (p) => mirror(p, s);
    put(mould(m([...smooth([[0.3, 15.3], [0.8, 15.24], [1.08, 15.0], [1.22, 14.7], [1.29, 14.42], [1.48, 14.1], [1.8, 13.93]], 50), ...spiral(2.1, 14.09, 0.19, 0.05, -Math.PI / 2 - 0.35, 1.3, 40)]), 0.36, 0.34, 0.1, 0.24), STONE2); // 上の縁
    put(mould(m(smooth([...spiral(2.42, 13.24, 0.32, 0.05, 215 / 180 * Math.PI, -1.55, 60).reverse(), [2.3, 12.93], [2.5, 12.75], [2.74, 12.66], ...spiral(2.34, 11.93, 0.88, 0.12, 48 / 180 * Math.PI, -2.0, 130)].filter((_, i) => i % 4 === 0 || (i > 58 && i < 66)), 260)), 0.13, 0.26, 0.1, 0.24), STONE2); // S字の渦
    put(mould(m(spiral(2.34, 11.93, 0.86, 0.45, 60 / 180 * Math.PI, -1.0, 90)), 0.3, 0.17, 0.16, 0.2), CREAM);
    for (const [x, y, r] of [[2.34, 11.93, 0.15], [2.42, 13.24, 0.075], [2.1, 14.09, 0.065]]) put(new THREE.SphereGeometry(r, 20, 14), CREAM, 0.2, x * s, y);
    for (const [x, y, w, h, a] of [[1.28, 13.62, 0.07, 0.17, -0.5], [1.5, 13.74, 0.055, 0.14, -0.95], [1.12, 13.78, 0.05, 0.13, -0.1], [1.86, 13.2, 0.055, 0.15, -1.5], [1.42, 12.78, 0.06, 0.16, -1.2], [1.5, 12.98, 0.05, 0.13, -0.75]]) { const g = new THREE.SphereGeometry(1, 18, 14); g.scale(w, h, 0.09); put(g, CREAM, 0.03, x * s, y, [0, 0, a * s]); } // つぼみ
    put(mould(m([...smooth([[1.2, 12.3], [1.27, 12.75], [1.32, 13.05], [1.45, 13.3]], 30), ...spiral(1.66, 13.24, 0.21, 0.04, 155 / 180 * Math.PI, -1.5, 60)]), 0.05, 0.08, 0.09, 0.16), STONE2); put(mould(m([...smooth([[1.32, 13.05], [1.16, 13.32], [1.1, 13.52]], 20)]), 0.09, 0.13, 0.03, 0.08), STONE2); // 巻いた枝
    put(mould(m([...smooth([[1.0, 11.12], [1.16, 11.3], [1.24, 11.6], [1.2, 12.3]], 30)]), 0.03, 0.06, 0.05, 0.08), STONE2);
    for (const [y0, y1, f, d] of [[10.28, 10.42, -48.72, 0], [10.42, 10.7, -48.6, 0.08], [10.7, 10.88, -48.66, 0.04], [10.88, 11.03, -48.95, -0.1]]) b.box(2.52 + d * 2, y1 - y0, f + 50.4, y0 === 10.42 ? STONE2 : STONE, X + s * 2.26, (y0 + y1) / 2, (f - 50.4) / 2, F); }
  b.box(2.3, 0.3, 0.7, STONE, X, 10.45, -49.8, F); b.box(2.3, 0.12, 0.8, STONE2, X, 10.66, -49.8, F); b.box(2.3, 0.2, 0.66, STONE, X, 10.82, -49.8, F);
  for (const [a, w, h, c] of [[0.99, 0.24, 0.24, STONE2], [0.83, 0.12, 0.13, CREAM]]) put(mould(ell(a, a + 0.17, cy), w, h, w, h, true), c); // 楕円の窓の縁
  put(console3(0.36, 0.2, 0.5, 0.3), STONE2, 0.1, 0, 13.26); for (const s of [-1, 1]) put(leaf(0.13, 0.42, 0.12), CREAM, 0.12, s * 0.17, 13.38, [0, 0, -s * 1.25]);
  const c = 14.45; put(disc(0.74, 0.3), STONE, 0.12, 0, c); put(mould(ell(0.64, 0.64, c), 0.2, 0.2, 0.2, 0.2, true), STONE2, 0.24); put(disc(0.56, 0.06, 56), 0xf3ead2, 0.28, 0, c); // 時計
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, q = i % 3 ? 0.07 : 0.12; put(new THREE.BoxGeometry(i % 3 ? 0.022 : 0.04, q, 0.02), 0x3a2f26, 0.32, Math.sin(a) * (0.5 - q / 2), c + Math.cos(a) * (0.5 - q / 2), [0, 0, -a]); }
  for (const [a, l, w] of [[-0.94, 0.27, 0.05], [1.05, 0.4, 0.034]]) put(new THREE.BoxGeometry(w, l, 0.02), 0x2c2a33, 0.345, Math.sin(a) * l * 0.42, c + Math.cos(a) * l * 0.42, [0, 0, -a]); put(disc(0.045, 0.04, 20), 0xb98a3c, 0.35, 0, c);
  b.box(0.8, 0.3, 0.9, STONE2, X, 15.56, -49.45, F); b.box(0.9, 0.08, 1.0, CREAM, X, 15.74, -49.45, F); put(console3(0.42, 0.28, 0.34, 0.34), STONE2, 0.18, 0, 15.1);
  const zp = -0.36; put(plate(ell(0.86, 1.03, cy), [ell(0.74, 0.91, cy)], 0.07), CREAM, zp); put(new THREE.BoxGeometry(0.06, 1.9, 0.08), CREAM, zp + 0.04, 0, cy); for (const y of [-0.33, 0.33]) put(new THREE.BoxGeometry(1.6, 0.045, 0.06), CREAM, zp + 0.03, 0, cy + y);
  panes(new THREE.PlaneGeometry(1.7, 2.1), X, cy, Z + zp - 0.005, 0.8);
}

// 雨押さえ。屋根窓と瓦の境目をおおう金属の帯。屋根の面を測った値に沿わせ、少しだけ浮かせる
const SLOPE_Y = [11.2, 11.4, 11.6, 11.8, 12, 12.6, 13, 14, 15, 15.6], SLOPE = { tower: [-0.35, -0.44, -0.58, -0.77, -0.915, -1.15, -1.33, -1.79, -2.3, -2.61], main: [-0.33, -0.48, -0.62, -0.78, -0.92, -1.34, -1.55, -2.065, -2.585, -2.89] };
function flashing(tower, s, w = 1.42) { // w=横の張り出し。屋根の角に近い側は狭める
  const P = SLOPE[tower ? 'tower' : 'main'], z = (y) => { let i = 0; while (i < SLOPE_Y.length - 2 && y > SLOPE_Y[i + 1]) i++; return P[i] + (P[i + 1] - P[i]) * (y - SLOPE_Y[i]) / (SLOPE_Y[i + 1] - SLOPE_Y[i]); };
  const out = [[0, tower ? 15.5 : 15.1], [w, (tower ? 14.3 : 14.1) + (1.42 - w) * 0.7], [w, 13.92], [1.17, 13.7], [1.17, 11.5]], inn = [[0, 14.4], [0.9, 13.8], [0.9, 13.75], [0.9, 13.7], [0.9, 11.5]], N = [10, 2, 2, 14], A = [], B = [], pos = [];
  N.forEach((n, k) => { for (let i = k ? 1 : 0; i <= n; i++) for (const [R, q] of [[A, out], [B, inn]]) R.push([0, 1].map((j) => q[k][j] + (q[k + 1][j] - q[k][j]) * i / n)); });
  const v = ([x, y], d) => [x * s, y, z(y) + d], tri = (...t) => (s > 0 ? t : [t[0], t[2], t[1]]).forEach((q) => pos.push(...q)), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < A.length - 1; i++) { quad(v(A[i], 0.06), v(B[i], 0.06), v(B[i + 1], 0.06), v(A[i + 1], 0.06)); quad(v(A[i], -0.12), v(A[i], 0.06), v(A[i + 1], 0.06), v(A[i + 1], -0.12)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }

export function dormer(b, { STONE, STONE2, CREAM, SLATE, console3, arch, ring }, panes, x, z, lit, back = -2.27) {
  const put = (g, c, dz = 0, dx = 0, y = 0, r = [0, 0, 0]) => b.add(g, c, { p: [x + dx, y, z + dz], r, ...F }), A = (hw, y0, rise = hw * 0.96) => arch(hw, y0, 13.02, rise).map((q) => [q.x, q.y]);
  put(plate([[-0.98, 11.02], [0.98, 11.02], [0.98, 13.9], [0, 14.57], [-0.98, 13.9]], [A(0.56, 11.58)], 2.5), STONE, -2.5);
  for (const [r0, r1, d, c] of [[0.74, 0.62, 0.09, STONE2], [0.64, 0.5, 0.05, CREAM]]) put(ring(arch(r0, 11.56, 13.02, r0 * 0.96), arch(r1, 11.56, 13.02, r1 * 0.96), d + 0.4), c, -0.4);
  const chev = (w, t, y) => [[-w, y], [0, y + w * 0.7], [w, y], [w, y + t], [0, y + w * 0.7 + t], [-w, y + t]];
  put(plate(chev(1.16, 0.12, 13.72), [], 2.97), STONE, -2.75); put(plate(chev(1.24, 0.1, 13.8), [], 3.11), STONE2, -2.75); put(plate(chev(1.31, 0.06, 13.87), [], 3.21), SLATE, -2.75); // 切妻の縁。いちばん上は屋根の板
  put(disc(0.15, 0.08, 32), STONE2, 0.03, 0, 14.12); put(disc(0.09, 0.06, 24), CREAM, 0.06, 0, 14.12); put(console3(0.24, 0.15, 0.34, 0.2), STONE2, 0.06, 0, 13.55);
  b.box(1.7, 0.09, 0.34, STONE2, x, 11.54, z + 0.05, F); b.box(1.56, 0.06, 0.28, STONE, x, 11.47, z + 0.03, F); b.box(1.2, 0.26, 0.05, STONE2, x, 11.25, z + 0.02, F); b.box(2.1, 0.12, 0.3, STONE, x, 11.08, z + 0.02, F);
  for (const s of [-1, 1]) { b.box(0.2, 1.62, 0.1, STONE2, x + s * 0.86, 12.4, z + 0.04, F); b.box(0.1, 1.4, 0.03, CREAM, x + s * 0.86, 12.4, z + 0.1, F); b.box(0.28, 0.07, 0.2, STONE, x + s * 0.86, 13.25, z + 0.06, F); b.box(0.32, 0.07, 0.24, STONE2, x + s * 0.86, 13.33, z + 0.07, F);
    put(disc(0.13, 0.12, 28), STONE2, 0.05, s * 0.86, 13.53); put(new THREE.SphereGeometry(0.07, 16, 12), CREAM, 0.11, s * 0.86, 13.53);
    const S = mirror([...spiral(1.08, 11.92, 0.13, 0.03, Math.PI * 1.25, -1.4, 40).reverse(), ...spiral(1.1, 11.36, 0.27, 0.05, 1.0, -1.9, 80)], s); put(plate([[0.86 * s, 11.04], [1.38 * s, 11.04], [1.4 * s, 11.4], [1.22 * s, 11.72], [1.24 * s, 12.0], [1.06 * s, 12.12], [0.86 * s, 12.1]], [], 0.4), STONE, -0.36); put(mould(S, 0.09, 0.12, 0.06, 0.12), STONE2, 0.03); put(new THREE.SphereGeometry(0.06, 16, 12), CREAM, 0.08, s * 1.1, 11.36); }
  for (const s of [-1, 1]) put(flashing(back > -2.2, s, Math.abs(x) > 8 && z < -50 && s * x > 0 ? 1.2 : 1.42), 0x545d70); // 屋根の斜面とのつなぎ目をおおう雨押さえ
  const zp = -0.3; put(ring(arch(0.62, 11.5, 13.02, 0.6), arch(0.45, 11.63, 13.02, 0.43), 0.07), CREAM, zp); put(new THREE.BoxGeometry(0.055, 2.0, 0.07), CREAM, zp + 0.03, 0, 12.55); for (const y of [12.05, 12.53, 13.02]) put(new THREE.BoxGeometry(1.0, y > 13 ? 0.055 : 0.035, 0.06), CREAM, zp + 0.03, 0, y);
  panes(new THREE.PlaneGeometry(1.2, 2.1), x, 12.55, z + zp - 0.01, lit);
}
