// 軽い形を裏で作る。lite.js から1つずつ頼まれる
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
const area = (A, J) => { let s = 0; for (let i = 0; i < J.length; i += 3) { const a = J[i] * 3, b = J[i + 1] * 3, c = J[i + 2] * 3, x = A[b] - A[a], y = A[b + 1] - A[a + 1], z = A[b + 2] - A[a + 2], u = A[c] - A[a], v = A[c + 1] - A[a + 1], w = A[c + 2] - A[a + 2]; s += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u); } return s; };
// 起伏を省く。steps は許すずれ。柵や小枝のような細い物は、省きすぎると消えてしまうので、面の広さが減りすぎる手前で止める
function smooth({ A, F, J, steps, seams }) {
  const all = area(A, J), out = []; let I = J, from = 0;
  const cut = (e) => (seams ? S.simplify(I, A, 3, 0, e - from, ['ErrorAbsolute', 'Prune'])[0] : S.simplifyWithAttributes(I, A, 3, F, 6, Array(6).fill(steps[1] * 0.8), null, 0, e - from, ['ErrorAbsolute', 'Prune', 'Permissive'])[0]); // 絵を貼った形は、絵の継ぎ目をまたがせない。色を塗り分けた形は、向きと色のずれも見る
  let stop = false;
  steps.forEach((e, i) => {
    if (stop) { out.push(null); return; }
    let R = cut(e); const least = all * [0.72, 0.5, 0.36][i]; if (area(A, R) < least) { stop = true; const half = from + (e - from) * 0.45; R = cut(half); if (area(A, R) < least) R = I; }
    if (R.length < I.length * 0.85) { I = R; from = e; out.push(R); } else out.push(null);
  });
  return { out };
}
// 葉や花びらのような、小さな面がたくさん並ぶ形。間引いて、残した面をそのぶん大きくする
function sparse({ A, J, keep }) {
  const n = A.length / 3, up = new Int32Array(n).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < J.length; i += 3) { const a = find(J[i]), b = find(J[i + 1]); up[b] = a; const c = find(J[i + 2]); up[c] = find(a); }
  const id = new Int32Array(n).fill(-1), C = []; for (let i = 0; i < n; i++) { const r = find(i); if (id[r] < 0) { id[r] = C.length; C.push([0, 0, 0, 0]); } const c = C[id[r]]; c[0] += A[i * 3]; c[1] += A[i * 3 + 1]; c[2] += A[i * 3 + 2]; c[3]++; }
  if (C.length < 6) return { parts: keep.map(() => null) }; // 離れた面に分かれていない
  const order = C.map((_, i) => { let h = Math.imul((i >> 2) + 1, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return [0, 0.5, 0.25, 0.75][(i + (h >>> 16)) & 3]; }); // 並んだ4枚ごとに、でたらめに2枚か1枚を選ぶ。花びらは黄金比の角度で並ぶので、黄金比で選ぶと片側だけが消える
  return { parts: keep.map((k) => {
    const s = Math.min(1.9, Math.sqrt(1 / k)), map = new Int32Array(n).fill(-1), back = [], P = [], I = [];
    for (let i = 0; i < J.length; i += 3) { const q = id[find(J[i])]; if (order[q] >= k) continue; const c = C[q]; for (let j = 0; j < 3; j++) { const v = J[i + j]; if (map[v] < 0) { map[v] = back.length; back.push(v); for (let x = 0; x < 3; x++) { const m = c[x] / c[3]; P.push(m + (A[v * 3 + x] - m) * s); } } I.push(map[v]); } }
    return I.length ? { back: Uint32Array.from(back), P: Float32Array.from(P), I: Uint32Array.from(I) } : null;
  }) };
}
// 面のある所を粗いマス目で覚える。最後に、マスの大きさを付ける
function cellsOf(A, J, c) {
  const seen = new Set(), out = [], put = (x, y, z) => { const i = Math.floor(x / c), j = Math.floor(y / c), k = Math.floor(z / c), h = (i + 1024) * 4194304 + (j + 1024) * 2048 + k + 1024; if (!seen.has(h)) { seen.add(h); out.push((i + 0.5) * c, (j + 0.5) * c, (k + 0.5) * c); } };
  for (let t = 0; t < J.length; t += 3) {
    const a = J[t] * 3, b = J[t + 1] * 3, d = J[t + 2] * 3, ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[d] - A[a], vy = A[d + 1] - A[a + 1], vz = A[d + 2] - A[a + 2], n = Math.min(40, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / c / 0.8));
    if (n < 2) { put(A[a] + (ux + vx) / 3, A[a + 1] + (uy + vy) / 3, A[a + 2] + (uz + vz) / 3); continue; }
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { const p = i / n, q = j / n; put(A[a] + ux * p + vx * q, A[a + 1] + uy * p + vy * q, A[a + 2] + uz * p + vz * q); }
  }
  out.push(c); return Float32Array.from(out);
}
onmessage = async ({ data }) => {
  await S.ready; let r; const cells = data.cell ? cellsOf(data.A, data.J, data.cell) : null; try { r = data.keep ? sparse(data) : smooth(data); } catch (e) { r = { out: [], error: String(e) }; }
  postMessage({ ...r, cells }, [cells, ...(r.out || []), ...(r.parts || []).flatMap((p) => (p ? [p.back, p.P, p.I] : []))].filter((a) => a?.buffer).map((a) => a.buffer).filter((b, i, l) => l.indexOf(b) === i));
};
