// 裏でだけ、three.js の重い計算を、同じ答えになる速い書き方に差し替える。three.js は1頂点ごとに部品の関数を何度も呼ぶが、並びをまとめて回すと数倍速い。
// 足し算と掛け算の順は three.js と同じにしてあるので、値は最後の桁まで変わらない。画面の側では差し替えない
import * as THREE from 'three';
const A = THREE.BufferAttribute.prototype, G = THREE.BufferGeometry.prototype, plain = (a) => a.array instanceof Float32Array && a.itemSize === 3 && !a.isInterleavedBufferAttribute;
const { applyMatrix4: move, applyNormalMatrix: turn } = A, { computeVertexNormals: face, toNonIndexed: open } = G;
A.applyMatrix4 = function (m) {
  if (!plain(this)) return move.call(this, m); const T = this.array, e = m.elements;
  for (let i = 0; i < T.length; i += 3) { const x = T[i], y = T[i + 1], z = T[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); T[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; T[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; T[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; } return this;
};
A.applyNormalMatrix = function (m) {
  if (!plain(this)) return turn.call(this, m); const T = this.array, n = m.elements;
  for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2], x = n[0] * a + n[3] * b + n[6] * c, y = n[1] * a + n[4] * b + n[7] * c, z = n[2] * a + n[5] * b + n[8] * c, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); T[i] = x * l; T[i + 1] = y * l; T[i + 2] = z * l; } return this;
};
G.toNonIndexed = function () {
  if (!this.index || !Object.values(this.attributes).every((a) => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) || Object.keys(this.morphAttributes).length) return open.call(this); const g = new THREE.BufferGeometry(), I = this.index.array;
  for (const k in this.attributes) { const { array: T, itemSize: w, normalized } = this.attributes[k], O = new Float32Array(I.length * w); if (w === 3) for (let i = 0, o = 0; i < I.length; i++) { const q = I[i] * 3; O[o++] = T[q]; O[o++] = T[q + 1]; O[o++] = T[q + 2]; } else for (let i = 0, o = 0; i < I.length; i++) for (let c = 0, q = I[i] * w; c < w; c++) O[o++] = T[q + c]; g.setAttribute(k, new THREE.BufferAttribute(O, w, normalized)); }
  for (const q of this.groups) g.addGroup(q.start, q.count, q.materialIndex); return g;
};
G.computeVertexNormals = function () {
  const p = this.attributes.position, q = this.attributes.normal; if (!p || !plain(p) || (q && q.count === p.count && !plain(q))) return face.call(this); const P = p.array, I = this.index?.array, L = I ? I.length : p.count; let n = q;
  if (!n || n.count !== p.count) this.setAttribute('normal', n = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); const N = n.array; if (I) N.fill(0);
  for (let i = 0; i < L; i += 3) {
    const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3, bx = P[b], by = P[b + 1], bz = P[b + 2], ux = P[c] - bx, uy = P[c + 1] - by, uz = P[c + 2] - bz, vx = P[a] - bx, vy = P[a + 1] - by, vz = P[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (!I) { N[a] = N[b] = N[c] = x; N[a + 1] = N[b + 1] = N[c + 1] = y; N[a + 2] = N[b + 2] = N[c + 2] = z; continue; } const ax = N[a] + x, ay = N[a + 1] + y, az = N[a + 2] + z, sx = N[b] + x, sy = N[b + 1] + y, sz = N[b + 2] + z, tx = N[c] + x, ty = N[c + 1] + y, tz = N[c + 2] + z; N[a] = ax; N[a + 1] = ay; N[a + 2] = az; N[b] = sx; N[b + 1] = sy; N[b + 2] = sz; N[c] = tx; N[c + 1] = ty; N[c + 2] = tz;
  }
  for (let i = 0; i < N.length; i += 3) { const x = N[i], y = N[i + 1], z = N[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l; } n.needsUpdate = true;
};
