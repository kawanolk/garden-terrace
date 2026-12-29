import * as THREE from 'three';

// 古典の柱。玄関とホールで使う
// 柱頭。葉を2段に巻き、四隅に渦を置く。wとdは上の板の半分の幅、rは柱の太さ
export const leaf = (w, h, out) => { const N = 9, M = 6, v = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const t = j / N, u = i / M * 2 - 1, lobe = 0.82 + 0.18 * Math.abs(Math.cos(t * Math.PI * 3.2)), W2 = w * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2))) * lobe;
    v.push(u * W2, h * (t < 0.86 ? t : 0.86 - (t - 0.86) * 0.9), out * Math.pow(t, 2.4) + 0.028 * (1 - Math.abs(u)) + 0.012 * Math.cos(u * 9)); }
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
export function capital(b, x, z, y0, y1, r, w, d, [STONE, STONE2, CREAM] = [0xcdbf9f, 0xd9ccae, 0xe9dfc6]) {
  const f = { outline: false }, h = y1 - y0, sx = w / Math.min(w, d), sz = d / Math.min(w, d), k = Math.min(w, d);
  const at = (g, c, o = {}) => { const t = g.index ? g.toNonIndexed() : g; t.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(1, 1, 1))); t.scale(sx, 1, sz); t.translate(x, y0, z); t.computeVertexNormals(); b.add(t, c, f); };
  at(new THREE.LatheGeometry([[r * 0.98, -0.12], [r * 1.14, -0.09], [r * 1.18, -0.05], [r * 1.14, -0.01], [r, 0.02], [r, h * 0.45], [r * 1.12, h * 0.68], [k * 0.94, h * 0.84]].map((q) => new THREE.Vector2(...q)), 32), STONE);
  for (const [n, y, lh, lw, out, off] of [[8, 0.02, h * 0.42, 0.42, 0.15, 0], [8, h * 0.2, h * 0.52, 0.4, 0.2, 0.5]]) for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; at(leaf(r * lw, lh, k * out * 1.3), i % 2 ? STONE2 : CREAM, { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: [0, a, 0] }); }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, q = k * 1.13; for (const [R2, t, c] of [[0.155, 0.16, STONE2], [0.105, 0.2, STONE], [0.05, 0.24, CREAM]]) { const g = new THREE.CylinderGeometry(R2 * k * 1.9, R2 * k * 1.9, t, 24); g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 2); at(g, c, { p: [Math.sin(a) * q, h * 0.72, Math.cos(a) * q], r: [0, a, 0] }); } }
  b.box(w * 2 + 0.06, h * 0.09, d * 2 + 0.06, STONE, x, y1 - h * 0.13, z, f); b.box(w * 2 + 0.14, h * 0.11, d * 2 + 0.14, STONE2, x, y1 - h * 0.03, z, f);
}
// 丸い座と、溝のある胴。y0から上端y1まで
export function shaft(b, x, z, y, y1, r, color = 0xd9ccae, seg = 160) {
  const flat = { outline: false }, torus = (y, R3, h) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * Math.PI; return [R3 - h / 2 + Math.cos(a) * h / 2, y + h / 2 + Math.sin(a) * h / 2]; });
  b.lathe([...torus(0, r * 1.38, 0.13), [r * 1.2, 0.145], [r * 1.12, 0.19], [r * 1.18, 0.23], ...torus(0.235, r * 1.22, 0.08), [r * 1.06, 0.33], [r * 1.0, 0.37]], color, x, y, z, 40, flat);
  const y0 = y + 0.35, h = y1 - y0, g = new THREE.CylinderGeometry(1, 1, h, seg, 10, true), P = g.attributes.position; // 溝は20本。上へ少し細く
  for (let i = 0; i < P.count; i++) { const t = P.getY(i) / h + 0.5, a = Math.atan2(P.getX(i), P.getZ(i)), e = Math.min(1, Math.min(t, 1 - t) / 0.05), R3 = r * (1 - 0.1 * t * t) * (1 - 0.055 * e * Math.pow(Math.abs(Math.cos(a * 10)), 0.6)); P.setXYZ(i, Math.sin(a) * R3, P.getY(i), Math.cos(a) * R3); }
  g.computeVertexNormals(); b.add(g, color, { p: [x, y0 + h / 2, z], ...flat });
}
