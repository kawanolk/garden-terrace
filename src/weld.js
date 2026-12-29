// コードで組んだ形(建物・家具・小物)は、三角形1つごとに頂点を3つずつ別々に持っている。同じ頂点を使い回す形に直すと、見た目はそのままで、GPUのメモリと頂点の計算が3分の1ほどになる
import * as THREE from 'three';
const outlined = (m) => /^outline/.test(m.customProgramCacheKey?.() || '');
// 作業場。大きな配列を形ごとに確保し直すと、それだけで計算と同じくらい時間がかかるので使い回し、終わったら手放す
const STEP = 512, ids = new Int32Array(STEP); let slots = new Int32Array(0), rows = slots, desk = slots; export const tidy = () => { slots = rows = desk = new Int32Array(0); };
const hash = (A, p, e) => { let h = 0; for (let c = p; c < e; c++) h = Math.imul(h + A[c] | 0, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return h ^ (h >>> 13); };
// 512個ずつ机(D)に並べる。1頂点ぶんの値(W個の整数)がひと続きになる。向きは16ビットか8ビットに詰め、-0は0にそろえる
function normals(D, src, p, s, end, W) { for (; p < end; p += W, s += 3) { D[p] = (Math.round(src[s] * 32767) & 65535) | (Math.round(src[s + 1] * 32767) << 16); D[p + 1] = Math.round(src[s + 2] * 32767) & 65535; } }
function rims(D, src, p, s, end, W) { for (; p < end; p += W, s += 3) D[p] = (Math.round(src[s] * 127) & 255) | (Math.round(src[s + 1] * 127) & 255) << 8 | (Math.round(src[s + 2] * 127) & 255) << 16; }
function words(D, bits, p, s, end, W, w) { for (; p < end; p += W) for (let c = 0; c < w; c++) { const b = bits[s++]; D[p + c] = b === -2147483648 ? 0 : b; } }
// 机の上の頂点を表で引き、同じ物があればその番号、なければ新しい番号を付けて控え(U)に書く
function look(D, U, slot, top, end, W, used) {
  for (let i = 0, p = 0; p < end; i++, p += W) {
    const e = p + W; let h = hash(D, p, e) & top, j; while ((j = slot[h]) >= 0) { let a = j * W, b = p; while (b < e && U[a] === D[b]) { a++; b++; } if (b === e) break; h = (h + 1) & top; }
    if (j < 0) { j = slot[h] = used; for (let b = p, u = used * W; b < e; b++) U[u++] = D[b]; used++; } ids[i] = j;
  } return used;
}
// 1つの形を直す。smooth: 輪郭線用の向きを残すか。戻り値は、頂点の数(前, 後)
export function weldOne(g, smooth) {
  if (!smooth) g.deleteAttribute('smoothNormal'); const n = g.attributes.position.count, cols = []; let W = 0; // 値を整数の列にそろえて比べる
  for (const [k, a] of Object.entries(g.attributes)) {
    let src = a.array; if (a.isInterleavedBufferAttribute || a.normalized || !(src instanceof Float32Array)) { src = new Float32Array(n * a.itemSize); for (let i = 0; i < n; i++) for (let c = 0; c < a.itemSize; c++) src[i * a.itemSize + c] = a.getComponent(i, c); }
    const tight = k === 'normal' ? 2 : k === 'smoothNormal' ? 1 : 0, w = tight || a.itemSize; cols.push({ k, src, bits: tight ? null : new Int32Array(src.buffer, src.byteOffset, n * w), tight, size: tight ? 4 : w, w, off: W }); W += w; // tight: 詰めたあとの整数の数
  }
  let size = 1024, used = 0; while (size < n * 0.6) size *= 2; const id = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); if (rows.length < n * W) rows = new Int32Array(n * W); if (desk.length < STEP * W) desk = new Int32Array(STEP * W);
  const lay = () => { if (slots.length < size) slots = new Int32Array(size); slots.fill(-1, 0, size); for (let j = 0, p = 0; j < used; j++, p += W) { let h = hash(rows, p, p + W) & size - 1; while (slots[h] >= 0) h = (h + 1) & size - 1; slots[h] = j; } }; lay();
  for (let at = 0; at < n; at += STEP) {
    const m = Math.min(STEP, n - at), end = m * W; if (used + m > size * 0.7) { size *= 2; lay(); } // 表が混んできたら倍にする
    for (const { src, bits, tight, w, off } of cols) if (tight === 2) normals(desk, src, off, at * 3, end, W); else if (tight) rims(desk, src, off, at * 3, end, W); else words(desk, bits, off, at * w, end, W, w);
    used = look(desk, rows, slots, size - 1, end, W, used); id.set(m < STEP ? ids.subarray(0, m) : ids, at);
  }
  for (const { k, tight, size: s, w, off } of cols) { const out = new Int32Array(used * w), U = rows; for (let i = 0, p = off, o = 0; i < used; i++, p += W) for (let c = 0; c < w; c++) out[o++] = U[p + c]; g.setAttribute(k, new THREE.BufferAttribute(tight === 2 ? new Int16Array(out.buffer) : tight ? new Int8Array(out.buffer) : new Float32Array(out.buffer), s, !!tight)); }
  g.setIndex(new THREE.BufferAttribute(used > 65535 || id instanceof Uint16Array ? id : new Uint16Array(id), 1)); return [n, used];
}
export function weld(scene) {
  const from = performance.now(), all = new Map(); scene.traverse((o) => { if (o.geometry && o.material) { const e = all.get(o.geometry) || all.set(o.geometry, []).get(o.geometry); e.push(...[o.material].flat()); } }); let a = 0, b = 0;
  for (const [g, mats] of all) { const smooth = mats.some(outlined); if (g.index || g.isInstancedBufferGeometry || !g.attributes.normal || !g.attributes.position || Object.keys(g.morphAttributes).length || g.attributes.position.count < 60) { if (!smooth && g.attributes.smoothNormal) g.deleteAttribute('smoothNormal'); continue; } const [p, q] = weldOne(g, smooth); a += p; b += q; }
  tidy(); return { before: a, after: b, ms: Math.round(performance.now() - from) };
}
