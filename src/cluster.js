// 庭と街じゅうに散らばる物を、近い物どうしの組に分ける。組ごとに画面の外かどうかを見られるので、見えない分を描かずに済む。
// 元の物は入れ物として残す(季節や部屋での表示の切り替えは、入れ物の visible がそのまま効く)
import * as THREE from 'three';
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// つぶれた三角形からは、長さが0の向き(法線)ができる。そのまま描くと計算が数でない値になり、光のにじみがそれを広げて、画面全体が1コマ黒くなる。上向きに直しておく
export function mendOne(n) { let fixed = 0; if (n.itemSize === 3 && !n.isInterleavedBufferAttribute && n.array instanceof Float32Array) { const a = n.array; for (let i = 0; i < a.length; i += 3) if (!(a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] > 1e-6)) { a[i] = a[i + 2] = 0; a[i + 1] = 1; fixed++; } } else for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (!(x * x + y * y + z * z > 1e-6)) { n.setXYZ(i, 0, 1, 0); fixed++; } } if (fixed) n.needsUpdate = true; return fixed; }
export function mend(scene) {
  const seen = new Set(); let fixed = 0;
  scene.traverse((o) => { const n = o.geometry?.attributes?.normal; if (!n || seen.has(n) || o.geometry.userData.done) return; seen.add(n); fixed += mendOne(n); }); // done は、裏(crew.js)で済ませた形
  return fixed;
}
// 同じ材質の小さな物(部屋の壁の1枚ずつ、縁石や石畳の1区画ずつ)を、1つの形にまとめる。描く回数が減る。動く物と、透ける物は触らない
export function bundle(scene) {
  scene.updateMatrixWorld(true); const by = new Map(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), made = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.children.length || !o.visible || o.renderOrder || Array.isArray(o.material) || o.material.transparent || o.geometry.isInstancedBufferGeometry || !o.geometry.attributes.position || o.geometry.morphAttributes.position || o.userData.split || Object.hasOwn(o, 'onBeforeRender')) return;
    if (o.parent !== scene && (o.parent.parent !== scene || o.parent.userData.tick || o.parent.userData.maid) || tris(o.geometry) > 4000) return;
    const k = [o.parent.uuid, o.material.uuid, o.layers.mask, o.castShadow, o.receiveShadow, o.customDepthMaterial?.uuid, ...Object.entries(o.geometry.attributes).map(([q, a]) => q + a.itemSize)].join(); (by.get(k) || by.set(k, []).get(k)).push(o);
  });
  for (const list of by.values()) {
    if (list.length < 2) continue; const a = list[0], g = new THREE.BufferGeometry(), count = list.reduce((s, o) => s + o.geometry.attributes.position.count, 0), I = [];
    for (const [q, at] of Object.entries(a.geometry.attributes)) {
      const w = at.itemSize, A = new Float32Array(count * w); let i = 0;
      for (const o of list) { o.updateMatrix(); n3.getNormalMatrix(o.matrix); const s = o.geometry.attributes[q]; for (let j = 0; j < s.count; j++, i++) { if (q === 'position' || q === 'normal') { v.fromBufferAttribute(s, j); if (q === 'normal') v.applyMatrix3(n3).normalize(); else v.applyMatrix4(o.matrix); v.toArray(A, i * 3); } else for (let c = 0; c < w; c++) A[i * w + c] = s.getComponent(j, c); } }
      g.setAttribute(q, new THREE.BufferAttribute(A, w));
    }
    let base = 0; for (const o of list) { const q = o.geometry, n = q.attributes.position.count, flip = o.matrix.determinant() < 0; for (let t = 0, m = tris(q); t < m; t++) for (const c of flip ? [0, 2, 1] : [0, 1, 2]) I.push(base + (q.index ? q.index.getX(t * 3 + c) : t * 3 + c)); base += n; }
    g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, a.material); m.name = a.name; m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.customDepthMaterial = a.customDepthMaterial; m.layers.mask = a.layers.mask; m.userData = a.userData; m.raycast = () => {}; m.matrixAutoUpdate = false;
    a.parent.add(m); m.updateMatrixWorld(true); for (const o of list) o.removeFromParent(); made.push(m);
  }
  return made;
}
// 物の番号 ids を、広がりが r より小さくなるか、面の数が few を下回るまで半分に分ける。X と Z は中心の位置。番号と一緒に並べ替えて、いつも隣どうしを読めるようにする
function split(X, Z, ids, weight, r, few, out) {
  const n = ids.length; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < n; q++) { const x = X[q], z = Z[q]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  if (n < 2 || Math.hypot(x1 - x0, z1 - z0) / 2 < r || n * weight < few) { out.push(ids); return; }
  const m = n >> 1; if (x1 - x0 > z1 - z0) halve(X, Z, ids, m); else halve(Z, X, ids, m);
  split(X.subarray(0, m), Z.subarray(0, m), ids.subarray(0, m), weight, r, few, out); split(X.subarray(m), Z.subarray(m), ids.subarray(m), weight, r, few, out);
}
// K の小さいほうから m 個を前半へ寄せる。全部を並べ替えるより速い
function halve(K, L, ids, m) {
  for (let lo = 0, hi = ids.length - 1; lo < hi;) {
    const a = K[lo], b = K[(lo + hi) >> 1], c = K[hi], mid = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)); let i = lo, j = hi;
    while (i <= j) { while (K[i] < mid) i++; while (K[j] > mid) j--; if (i <= j) { const t = ids[i], k = K[i], l = L[i]; ids[i] = ids[j]; K[i] = K[j]; L[i++] = L[j]; ids[j] = t; K[j] = k; L[j--] = l; } }
    if (m <= j) hi = j; else if (m >= i) lo = i; else return;
  }
}
const count = (n) => { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; return a; };
const plain = (a) => { if (!a.isInterleavedBufferAttribute && !a.normalized && a.itemSize === 3) return a.array; const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } return o; };
// 並べた物ぜんぶを囲む球。three.js の InstancedMesh.computeBoundingSphere と同じ計算を、1つずつ取り出さずに進める
function around(M, s) {
  let X = 0, Y = 0, Z = 0, R = -1; const { x: a, y: b, z: c } = s.center, grow = (x, y, z) => { const i = x - X, j = y - Y, k = z - Z, q = i * i + j * j + k * k; if (q > R * R) { const l = Math.sqrt(q), d = (l - R) * 0.5, u = d / l; X += i * u; Y += j * u; Z += k * u; R += d; } };
  for (let k = 0; k < M.length; k += 16) {
    const w = 1 / (M[k + 3] * a + M[k + 7] * b + M[k + 11] * c + M[k + 15]), x = (M[k] * a + M[k + 4] * b + M[k + 8] * c + M[k + 12]) * w, y = (M[k + 1] * a + M[k + 5] * b + M[k + 9] * c + M[k + 13]) * w, z = (M[k + 2] * a + M[k + 6] * b + M[k + 10] * c + M[k + 14]) * w;
    const r = s.radius * Math.sqrt(Math.max(M[k] * M[k] + M[k + 1] * M[k + 1] + M[k + 2] * M[k + 2], M[k + 4] * M[k + 4] + M[k + 5] * M[k + 5] + M[k + 6] * M[k + 6], M[k + 8] * M[k + 8] + M[k + 9] * M[k + 9] + M[k + 10] * M[k + 10])); if (r < 0) continue;
    if (R < 0) { X = x; Y = y; Z = z; R = r; continue; } if (X === x && Y === y && Z === z) { R = Math.max(R, r); continue; }
    let i = x - X, j = y - Y, l = z - Z; const u = 1 / (Math.sqrt(i * i + j * j + l * l) || 1); i = i * u * r; j = j * u * r; l = l * u * r; grow(x + i, y + j, z + l); grow(x - i, y - j, z - l);
  }
  return new THREE.Sphere(new THREE.Vector3(X, Y, Z), R);
}
export function cluster(scene, { r: wide = 22, few: many = 80000, least = 50000 } = {}) { // 22mは4Kで測って決めた値。細かくしすぎると描く回数が増えて、CPUのほうが重くなる
  const list = []; scene.updateMatrixWorld(true); let made = 0;
  scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.children.length && !o.material.transparent && !o.geometry.isInstancedBufferGeometry && o.geometry.attributes.position && tris(o.geometry) * (o.isInstancedMesh ? o.count : 1) > (o.userData.split ? 3000 : least)) list.push(o); });
  for (const o of list) {
    const g = o.geometry, n = tris(g), out = [], parts = [], inside = (o.layers.mask & 2) !== 0, fine = o.userData.split, card = o.isInstancedMesh && n < 12, r = fine || (inside ? 9 : card ? 12 : wide), few = fine ? 1500 : inside || card ? 12000 : many; // 館内は部屋ごとくらいに細かく分け、壁の向こうの部屋を省けるようにする。葉が1枚ずつ並ぶ生け垣も細かく分ける
    if (o.isInstancedMesh) {
      if (o.count < 2) continue; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, { x: X, y: Y, z: Z } = s.center, A = o.instanceMatrix.array, U = new Float32Array(o.count), V = new Float32Array(o.count), e = o.matrixWorld.elements;
      for (let i = 0, k = 0; i < o.count; i++, k += 16) { const w = 1 / (A[k + 3] * X + A[k + 7] * Y + A[k + 11] * Z + A[k + 15]), x = (A[k] * X + A[k + 4] * Y + A[k + 8] * Z + A[k + 12]) * w, y = (A[k + 1] * X + A[k + 5] * Y + A[k + 9] * Z + A[k + 13]) * w, z = (A[k + 2] * X + A[k + 6] * Y + A[k + 10] * Z + A[k + 14]) * w, u = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); U[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * u; V[i] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * u; }
      split(U, V, count(o.count), n, r, few, out); if (out.length < 2) continue; const pick = (from, w, ids) => { const to = new Float32Array(ids.length * w); for (let j = 0, t = 0; j < ids.length; j++) for (let q = ids[j] * w, end = q + w; q < end; q++) to[t++] = from[q]; return new THREE.InstancedBufferAttribute(to, w); };
      for (const ids of out) { const im = new THREE.InstancedMesh(g, o.material, 0); im.count = ids.length; im.instanceMatrix = pick(A, 16, ids); if (o.instanceColor) im.instanceColor = pick(o.instanceColor.array, o.instanceColor.itemSize, ids); im.boundingSphere = around(im.instanceMatrix.array, s); im.boundingSphere.radius += 1; parts.push(im); }
    } else {
      if (g.groups.length > 1) continue; const P = plain(g.attributes.position), at = g.index ? g.index.array : count(n * 3), U = new Float32Array(n), V = new Float32Array(n), [e0, , e2, , e4, , e6, , e8, , e10, , e12, , e14] = o.matrixWorld.elements;
      for (let t = 0; t < n; t++) { const i = at[t * 3] * 3, x = P[i], y = P[i + 1], z = P[i + 2]; U[t] = e0 * x + e4 * y + e8 * z + e12; V[t] = e2 * x + e6 * y + e10 * z + e14; }
      split(U, V, count(n), 1, r, few, out); if (out.length < 2) continue;
      // 面を元の順番のまま1回だけなぞり、行き先の組へ振り分ける。組の広がりも一緒に測る
      const who = new Uint16Array(n), I = out.map((ids) => new Uint32Array(ids.length * 3)), end = new Uint32Array(out.length), B = new Float64Array(out.length * 6), met = new Uint16Array(P.length / 3);
      out.forEach((ids, p) => { for (let q = 0; q < ids.length; q++) who[ids[q]] = p; for (let q = 0; q < 6; q++) B[p * 6 + q] = q < 3 ? 1e9 : -1e9; });
      for (let t = 0, j = 0; t < n; t++) { const p = who[t], J = I[p], b = p * 6; let f = end[p]; for (const stop = j + 3; j < stop; j++) { const i = J[f++] = at[j]; if (met[i] === p + 1) continue; met[i] = p + 1; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x < B[b]) B[b] = x; if (y < B[b + 1]) B[b + 1] = y; if (z < B[b + 2]) B[b + 2] = z; if (x > B[b + 3]) B[b + 3] = x; if (y > B[b + 4]) B[b + 4] = y; if (z > B[b + 5]) B[b + 5] = z; } end[p] = f; }
      I.forEach((J, p) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(J, 1)); q.boundingBox = new THREE.Box3(new THREE.Vector3().fromArray(B, p * 6), new THREE.Vector3().fromArray(B, p * 6 + 3)); q.boundingSphere = q.boundingBox.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += 1; parts.push(new THREE.Mesh(q, o.material)); });
    }
    for (const p of parts) { p.castShadow = o.castShadow; p.receiveShadow = o.receiveShadow; p.customDepthMaterial = o.customDepthMaterial; p.renderOrder = o.renderOrder; p.layers.mask = o.layers.mask; p.userData = o.userData; p.raycast = () => {}; p.matrixAutoUpdate = false; o.add(p); made++; }
    o.userData.whole = o.layers.mask; o.layers.mask = 0; for (const p of parts) p.updateMatrixWorld(true);
  }
  return made;
}
