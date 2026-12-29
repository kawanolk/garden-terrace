// 描く量を減らす仕組み。
//   1. 同じ形が何本も並ぶ物(木・街灯・家)を1本ずつ見て、画面に入る分だけを描く。見た目は変わらないので、どの機械でも使う
//   2. 遅い機械でだけ、離れた物を軽い形に替える。画面で1〜3画素に収まるくらいのずれを許して、離れた物ほど細かい起伏を省く。軽い形は裏(Worker)で作り、できた物から順に使う
import * as THREE from 'three';
import { lod } from './lod.js';
import { season } from './garden.js';
const STEPS = [0.015, 0.06, 0.25], KEEP = [0.5, 0.25]; // 元の形とのずれ(m)と、葉を残す割合
const ALLOW = [0, 1, 1.6, 2.6], LEAF = [0, 3, 5, 8], LAWN = [1, 0.7, 0.45, 0.3]; // 段ごとに、許すずれ(画素)、葉が何画素より小さくなったら間引くか、芝草を残す割合
const MOVE = 0.8, TURN = 0.12, SLIDE = 2.5, SWAY = 0.6; // 視点や日の向きがこれだけ変わるまでは選び直さない。そのぶん広めに選んでおく(m、ラジアン)。SWAY: 風で揺れる幅
export const lite = { level: 0, list: [], shapes: new Map(), left: 0, made: 0, px: 0.001, turf: [], picks: 0, peek: false }; // peek: 省かずに全部描いて見比べる(確認用)  px: 1m離れた所での1画素の大きさ(m)
const tris = (g) => (g.index ? g.index.count : 0) / 3, key = (m) => m.customProgramCacheKey?.() || '', M = new THREE.Matrix4(), v = new THREE.Vector3(), parts = []; let crew = null, queue = [], sun = null; // crew: 裏で軽い形を作る係。2〜3人で分ける

// 場面が組み上がったあとに1回だけ呼ぶ
export function gather(scene, renderer, camera, light) {
  sun = light; scene.updateMatrixWorld(true); const flats = new Map(lod.list.map((q) => [q.full, q.flat]));
  scene.traverse((o) => {
    if (o.isMesh && /^turf/.test(key([o.material].flat()[0]))) { o.userData.all = o.geometry.instanceCount; lite.turf.push(o); return; }
    if (!o.isMesh || !o.layers.mask || !o.geometry?.index || o.geometry.isInstancedBufferGeometry || Array.isArray(o.material) || o.material.transparent || Object.keys(o.geometry.morphAttributes).length || Object.values(o.geometry.attributes).some((a) => a.isInstancedBufferAttribute)) return;
    const n = o.isInstancedMesh ? o.count : 1, g = o.geometry, leaf = flats.has(g) || /^nature0\.[0-9]*[1-9]/.test(key(o.material)); if (tris(g) * n < 600) return;
    if (tris(g) < 12) { if (leaf && n > 200) lite.list.push({ o, one: true, at: 0, many: n }); return; } // 葉が1枚ずつ並ぶ生け垣
    let s = lite.shapes.get(g); if (!s) lite.shapes.set(g, (s = { g, leaf, flat: flats.get(g) || null, seams: !!g.attributes.uv && !!o.material.map, scale: 0, n: 0, wide: 0, cells: null, lods: null, fine: o.isSkinnedMesh ? 0.25 : 1 })); // fine: 人の形は、もっと細かく見る
    const e = o.matrixWorld.getMaxScaleOnAxis(), q = { o, s, full: g, at: 0, many: o.isInstancedMesh && n > 1 ? n : 0, place: o.matrixWorld }; let k = e; if (o.isInstancedMesh) { k = 0; for (let i = 0; i < n; i++) { o.getMatrixAt(i, M); k = Math.max(k, M.getMaxScaleOnAxis() * e); } } s.scale = Math.max(s.scale, k); s.n += n;
    if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere(); if (o.isInstancedMesh && n === 1) { q.place = new THREE.Matrix4(); o.getMatrixAt(0, q.place); q.place.premultiply(o.matrixWorld); } if (!q.many && !o.isSkinnedMesh) s.wide = Math.max(s.wide, g.boundingBox.getSize(v).length() * k); lite.list.push(q); if (q.many) open(q);
  });
  // 画面・日の影・そのほか(映り込みなど)で、描く本数を切り替える
  const render = renderer.render, draw = renderer.shadowMap.render;
  renderer.render = function (sc, cam) { if (sc !== scene) { render.call(this, sc, cam); return; } const was = mode; use(cam === camera && !lite.peek ? 1 : 0); render.call(this, sc, cam); use(was); };
  renderer.shadowMap.render = (...a) => {
    if (!a[0].some((l) => l.shadow && (l.shadow.autoUpdate || l.shadow.needsUpdate))) { draw.apply(renderer.shadowMap, a); return; }
    const was = mode, swap = []; use(a[0].some((l) => l !== sun && l.shadow && (l.shadow.autoUpdate || l.shadow.needsUpdate)) || lite.peek ? 0 : 2);
    if (lite.level) for (const q of lite.list) if (q.s && !q.s.leaf && q.s.lods?.[0]) for (const p of q.parts || [q]) if (p && p.at < 1) { swap.push(p.o, p.o.geometry); p.o.geometry = q.s.lods[0]; } // 影は細かさ2cmの絵に写すので、手前の物も軽い形で足りる
    draw.apply(renderer.shadowMap, a); for (let i = 0; i < swap.length; i += 2) swap[i].geometry = swap[i + 1]; use(was);
  };
}
let mode = 0; // 0: すべて  1: 画面に入る分  2: 日の影に入る分
function use(m) { if (m === mode) return; mode = m; for (const p of parts) p.o.count = m === 1 ? p.seen : m === 2 ? p.lit : p.all; }
const hit = function (f) { return this.count > 0 && (mode === 1 || f.intersectsObject(this)); };

// 使っている頂点だけを抜き出して、裏へ渡す
function pack(s) {
  const g = s.flat || s.g, I = g.index.array, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, map = new Int32Array(P.count).fill(-1), J = new Uint32Array(I.length), back = [];
  for (let i = 0; i < I.length; i++) { let q = map[I[i]]; if (q < 0) { q = map[I[i]] = back.length; back.push(I[i]); } J[i] = q; }
  const n = back.length, A = new Float32Array(n * 3), F = s.leaf || s.seams ? null : new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const b = back[i]; A[i * 3] = P.getX(b); A[i * 3 + 1] = P.getY(b); A[i * 3 + 2] = P.getZ(b); if (F) { if (N) { F[i * 6] = N.getX(b); F[i * 6 + 1] = N.getY(b); F[i * 6 + 2] = N.getZ(b); } if (C) { F[i * 6 + 3] = C.getX(b); F[i * 6 + 4] = C.getY(b); F[i * 6 + 5] = C.getZ(b); } } }
  s.back = back; return { A, F, J, seams: s.seams, cell: s.wide > 5 ? Math.max(0.8, s.wide / 32) / s.scale : 0, ...(s.leaf ? { keep: KEEP } : { steps: STEPS.map((e) => (e * s.fine) / s.scale) }) };
}
const share = (g, index) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(index, 1)); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q; };
function take(s, { out, parts: P, cells, error }) {
  if (error) console.warn('軽い形', error); const big = s.g.attributes.position.count > 65535; s.cells = cells || null;
  if (s.leaf) { const L = [s.flat]; (P || []).forEach((p) => { if (!p) { L.push(null); return; } const q = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(s.g.attributes)) { if (k === 'position') { q.setAttribute(k, new THREE.BufferAttribute(p.P, 3)); continue; } const w = a.itemSize, d = new a.array.constructor(p.back.length * w); for (let i = 0; i < p.back.length; i++) for (let c = 0; c < w; c++) d[i * w + c] = a.array[s.back[p.back[i]] * w + c]; q.setAttribute(k, new THREE.BufferAttribute(d, w, a.normalized)); }
    q.setIndex(new THREE.BufferAttribute(p.back.length > 65535 ? p.I : Uint16Array.from(p.I), 1)); q.boundingBox = s.g.boundingBox; q.boundingSphere = s.g.boundingSphere; L.push(q); }); s.lods = L; }
  else s.lods = STEPS.map((_, i) => { const r = out[i]; if (!r) return null; const I = big ? new Uint32Array(r.length) : new Uint16Array(r.length); for (let j = 0; j < r.length; j++) I[j] = s.back[r[j]]; return share(s.g, I.length ? I : new I.constructor(3)); });
  for (let i = 1; i < s.lods.length; i++) s.lods[i] ??= s.lods[i - 1]; s.back = null; lite.made++; // 省けなかった段は、1つ手前の形を使う
}
function ask(w) {
  if (!w || w.job || !queue.length) return; w.job = queue.shift(); const m = pack(w.job); w.postMessage(m, [m.A.buffer, m.J.buffer, ...(m.F ? [m.F.buffer] : [])]);
}
// 段を変える。0で元どおり
export function setLite(level) {
  if (level === lite.level) return; lite.level = level; lod.off = level > 0; urgent = true;
  if (level && !crew) {
    crew = Array.from({ length: THREE.MathUtils.clamp((navigator.hardwareConcurrency || 4) - 2, 1, 3) }, () => {
      const w = new Worker(new URL('./lite.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const s = w.job; w.job = null; take(s, data); lite.left = queue.length; stale = true; ask(w); if (w.job) return; w.terminate(); if (crew.every((q) => !q.job)) lite.done?.(); };
      w.onerror = (e) => { console.warn('軽い形', e.message); w.terminate(); queue = []; }; return w;
    });
    queue = [...lite.shapes.values()].sort((a, b) => tris(b.g) * b.n - tris(a.g) * a.n); crew.forEach(ask); lite.left = queue.length; // 効き目の大きい物から作る
  }
  for (const m of lite.turf) m.geometry.instanceCount = Math.round(m.userData.all * LAWN[level]);
  if (!level) { for (const q of lite.list) if (q.s && !q.many) { q.o.geometry = q.full; q.at = 0; } for (const q of lod.list) q.far = false; }
}
// 1本ずつの位置と大きさを控える。X: 1本を包む球
function open(q) {
  const { o, s, many: n } = q, b = s.g.boundingSphere; q.M = o.instanceMatrix.array.slice(); q.C = o.instanceColor ? o.instanceColor.array.slice() : null; q.X = new Float32Array(n * 4); q.sig = new Uint8Array(n).fill(255); q.parts = [];
  for (let i = 0; i < n; i++) { M.fromArray(q.M, i * 16).premultiply(o.matrixWorld); v.copy(b.center).applyMatrix4(M).toArray(q.X, i * 4); q.X[i * 4 + 3] = b.radius * M.getMaxScaleOnAxis(); }
  if (!o.boundingSphere) o.computeBoundingSphere(); o.instanceMatrix = new THREE.InstancedBufferAttribute(o.instanceMatrix.array.slice(), 16); if (q.C) o.instanceColor = new THREE.InstancedBufferAttribute(o.instanceColor.array.slice(), o.instanceColor.itemSize); put(q, 0, o);
}
function put(q, i, o) { o.frustumCulled = true; o.intersectsFrustum = hit; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor?.setUsage(THREE.DynamicDrawUsage); const p = (q.parts[i] = { o, at: i, seen: o.count, lit: o.count, all: o.count }); parts.push(p); return p; }
// 段ごとの入れ物。隠れて見えない物を省く仕組みと、冬に影を落とす切り替えは、元の物にならう
function part(q, i) {
  const { o, many: n } = q, m = new THREE.InstancedMesh(q.full, o.material, n); m.count = 0; m.layers = o.layers; m.name = o.name; m.receiveShadow = o.receiveShadow; m.customDepthMaterial = o.customDepthMaterial; m.customDistanceMaterial = o.customDistanceMaterial; m.renderOrder = o.renderOrder; m.userData = o.userData; m.boundingSphere = o.boundingSphere; m.boundingBox = o.boundingBox; m.raycast = () => {}; m.matrixAutoUpdate = false;
  Object.defineProperty(m, 'castShadow', { get: () => o.castShadow, set() {} }); if (q.C) m.instanceColor = new THREE.InstancedBufferAttribute(new q.C.constructor(q.C.length), o.instanceColor.itemSize); o.add(m); m.updateMatrixWorld(true); return put(q, i, m);
}
const thinOut = (d, b) => { const n = 0.08 / (Math.max(d, 0.01) * lite.px); return n < b * 0.4 ? 3 : n < b ? 2 : 0; }; // n: 葉1枚の大きさ(画素)
const want = (s, d, a, b) => { const k = (Math.max(d, 0.01) * lite.px * a) / s.fine; return s.leaf ? thinOut(d, b) || (d > 7 && s.lods[0] ? 1 : 0) : k > STEPS[2] ? 3 : k > STEPS[1] ? 2 : k > STEPS[0] ? 1 : 0; };
// 葉が1枚ずつ並ぶ生け垣は、組ごとに間引いて、残した葉をそのぶん大きくする
function leaves(q, p, b) {
  const { o, many: n } = q; if (!o.boundingBox) o.computeBoundingBox(); const i = b ? thinOut(box.copy(o.boundingBox).applyMatrix4(o.matrixWorld).distanceToPoint(p), b) : 0; if (i === q.at) return; q.at = i; q.M ??= o.instanceMatrix.array.slice(); q.C ??= o.instanceColor?.array.slice() ?? null;
  const T = o.instanceMatrix.array, w = q.C ? o.instanceColor.itemSize : 0, k = i > 2 ? 0.25 : i > 1 ? 0.5 : 1, z = i > 2 ? 1.9 : i > 1 ? 1.4 : 1; let j = 0;
  for (let c = 0; c < n; c++) { if (k < 1 && (Math.imul(c + 1, 0x9e3779b1) >>> 0) / 4294967296 >= k) continue; const a = c * 16, t = j * 16; for (let x = 0; x < 16; x++) T[t + x] = q.M[a + x] * (x < 12 ? z : 1); for (let x = 0; x < w; x++) o.instanceColor.array[j * w + x] = q.C[c * w + x]; j++; }
  o.count = j; o.instanceMatrix.needsUpdate = true; if (w) o.instanceColor.needsUpdate = true;
}
// 大きな1つの物までの近さ。囲む箱ではなく、面のある所だけを粗いマス目で覚えておき、いちばん近いマスで見る
function reach(q, p) {
  const { s, place } = q; if (!s.cells) return box.copy(s.g.boundingBox).applyMatrix4(place).distanceToPoint(p); if (!q.W) { q.W = s.cells.slice(0, -1); for (let i = 0; i < q.W.length; i += 3) v.fromArray(q.W, i).applyMatrix4(place).toArray(q.W, i); }
  let m = 1e12; const W = q.W; for (let i = 0; i < W.length; i += 3) { const x = W[i] - p.x, y = W[i + 1] - p.y, z = W[i + 2] - p.z, d = x * x + y * y + z * z; if (d < m) m = d; } return Math.max(0, Math.sqrt(m) - s.cells[s.cells.length - 1] * s.scale * 0.87);
}

let stale = true, urgent = true, tick = 0, fov = 0, wide = 0, falling = false; const last = new THREE.Vector3(1e9, 0, 0), face = new THREE.Quaternion(), box = new THREE.Box3(), ray = new THREE.Vector3(), spot = new THREE.Vector3(1e9, 0, 0), right = new THREE.Vector3(), up = new THREE.Vector3(), leaf = new THREE.Vector2(), N = new Uint32Array(12), O = new Uint32Array(12), A = new Float64Array(12);
// 毎コマ、描く直前に呼ぶ。視点が大きく動いたときだけ選び直す
export function lighten(camera, height, now) {
  const p = camera.position, S = sun.position, T = sun.target.position, fall = !leaf.equals(season.value); leaf.copy(season.value); if (fall !== falling) { falling = fall; urgent = true; } // 季節が変わるあいだは、落ち葉が遠くまで動くので、葉はすべて描く
  up.subVectors(S, T).normalize(); const slid = up.distanceToSquared(ray) > 2e-4 || spot.distanceToSquared(T) > 2.2;
  if (!now && !urgent && !slid && !(stale && ++tick % 12 === 0) && last.distanceToSquared(p) < MOVE * MOVE && 1 - Math.abs(face.dot(camera.quaternion)) < (TURN * TURN) / 8 && Math.abs(fov - camera.fov) < 1 && wide === camera.aspect) return;
  last.copy(p); face.copy(camera.quaternion); fov = camera.fov; wide = camera.aspect; stale = urgent = false; ray.copy(up); spot.copy(T); lite.picks++;
  lite.px = (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))) / height; const a = ALLOW[lite.level], b = LEAF[lite.level];
  { const e = M.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix).elements; for (let i = 0; i < 4; i++) { const c = i >> 1, k = i & 1 ? 1 : -1, x = e[3] + k * e[c], y = e[7] + k * e[4 + c], z = e[11] + k * e[8 + c], l = Math.hypot(x, y, z); A[i * 3] = x / l; A[i * 3 + 1] = y / l; A[i * 3 + 2] = z / l; } } // 画面の左右と上下の面。どれも視点を通る
  right.set(0, 1, 0).cross(ray).normalize(); up.copy(ray).cross(right); const c = sun.shadow.camera, sx = c.right + SLIDE + SWAY, sy = c.top + SLIDE + SWAY, px = p.x, py = p.y, pz = p.z;
  for (const q of lite.list) {
    const { o, s, many: n } = q; if (q.one) { leaves(q, p, b); continue; } const L = lite.level ? s.lods : null;
    if (!n) { if (!L) continue; const i = want(s, reach(q, p), a, b); if (i !== q.at) { q.at = i; o.geometry = i ? L[i - 1] || q.full : q.full; } continue; }
    const { X, sig, M: from, C } = q, loose = falling && s.leaf; let same = true; N.fill(0);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const x = X[j] - px, y = X[j + 1] - py, z = X[j + 2] - pz, r = X[j + 3], d = Math.sqrt(x * x + y * y + z * z), m = -(r + SWAY + MOVE + d * (TURN + 0.02)); let f = 0;
      if (!loose && (x * A[0] + y * A[1] + z * A[2] < m || x * A[3] + y * A[4] + z * A[5] < m || x * A[6] + y * A[7] + z * A[8] < m || x * A[9] + y * A[10] + z * A[11] < m)) { const h = X[j] - T.x, k = X[j + 1] - T.y, l = X[j + 2] - T.z; f = Math.abs(h * right.x + k * right.y + l * right.z) < sx + r && Math.abs(h * up.x + k * up.y + l * up.z) < sy + r ? 1 : 2; }
      const g = (L ? want(s, d - r, a, b) : 0) * 3 + f; N[g]++; if (sig[i] !== g) { sig[i] = g; same = false; }
    }
    for (let k = 0; k < 4; k++) if (N[k * 3] + N[k * 3 + 1] + N[k * 3 + 2]) { const t = q.parts[k] || part(q, k); if (L) { const g = k ? L[k - 1] || q.full : q.full; if (t.o.geometry !== g) t.o.geometry = g; } }
    if (same) continue; const w = C ? o.instanceColor.itemSize : 0;
    q.parts.forEach((t, k) => { const e = N[k * 3], h = N[k * 3 + 1], l = N[k * 3 + 2]; O[k * 3] = 0; O[k * 3 + 1] = e; O[k * 3 + 2] = e + h; t.seen = e; t.lit = e + h; t.all = e + h + l; if (!t.all) return; for (const B of [t.o.instanceMatrix, t.o.instanceColor]) if (B) { B.clearUpdateRanges(); B.addUpdateRange(0, t.all * B.itemSize); B.needsUpdate = true; } });
    for (let i = 0; i < n; i++) { const g = sig[i], t = q.parts[(g / 3) | 0].o, D = t.instanceMatrix.array, y = i * 16, z = O[g]++, x = z * 16; for (let c = 0; c < 16; c++) D[x + c] = from[y + c]; for (let c = 0; c < w; c++) t.instanceColor.array[z * w + c] = C[i * w + c]; }
  }
  mode = -1; use(0);
}
