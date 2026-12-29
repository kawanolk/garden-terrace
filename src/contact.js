import * as THREE from 'three';
import { HALL as H } from './hall.js';
import { SF } from './shops.js';
import { oklch } from './toon.js';
import { book } from './crew.js';

// 館内と店の家具が床に落とす、足もとの陰。模型を下から見て、床からすぐ上にある面ほど濃くする。
// 1台ぶんを1枚の小さな絵にして、全部を1つの画像に並べ、まとめて1回で描く
const N = 64, SIDE = 16, PAD = 0.32, data = new Uint8Array((N * SIDE) ** 2 * 4), list = []; let used = 0;
book('stain', { // 裏で描いた小さな絵と置き場所を持ち帰る(crew.js)
  mark: () => used,
  since: (m) => ({ rows: list.filter((q) => q[0] >= m).map(([k, ...q]) => [k - m, ...q]), tiles: Array.from({ length: used - m }, (_, i) => { const t = new Uint8Array(N * N), ox = (m + i) % SIDE * N, oz = Math.floor((m + i) / SIDE) * N; for (let j = 0; j < N * N; j++) t[j] = data[((oz + (j / N | 0)) * N * SIDE + ox + j % N) * 4 + 3]; return t; }) }),
  add({ rows, tiles }) { const from = used; for (const t of tiles) { if (used >= SIDE * SIDE) break; const ox = used % SIDE * N, oz = Math.floor(used / SIDE) * N; for (let j = 0; j < N * N; j++) data[((oz + (j / N | 0)) * N * SIDE + ox + j % N) * 4 + 3] = t[j]; used++; } for (const [k, ...q] of rows) if (from + k < used) list.push([from + k, ...q]); },
});
const FLOORS = [H.floor, H.floor + H.upper, SF];
function blur(a, rx, rz) { // 横と縦に分けて2回ずつならす
  const b = new Float32Array(N * N); for (let pass = 0; pass < 2; pass++) for (const [r, sx, sy] of [[rx, 1, N], [rz, N, 1]]) { const k = Math.max(1, Math.round(r)); for (let l = 0; l < N; l++) { let s = 0; const o = l * sy; for (let i = 0; i <= k; i++) if (i < N) s += a[o + i * sx]; for (let i = 0; i < N; i++) { b[o + i * sx] = s / (2 * k + 1); s += (i + k + 1 < N ? a[o + (i + k + 1) * sx] : 0) - (i >= k ? a[o + (i - k) * sx] : 0); } } a.set(b); } return a;
}
// parts: [形, 行列]の並び(家具の原点は床の高さ)、puts: 置く場所
export function stain(parts, puts) {
  const on = puts.filter(({ at }) => FLOORS.some((f) => Math.abs(at[1] - f) < 0.03)); if (!on.length || used >= SIDE * SIDE) return;
  const V = []; let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const [g, m] of parts) { const P = g.attributes.position, n = P.count, q = new Float32Array(n * 3), e = m.elements, w = 1 / e[15]; // 家具の置き方は、動かす・回す・伸ばすだけ
    for (let i = 0, o = 0; i < n; i++, o += 3) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), x = (e[0] * a + e[4] * b + e[8] * c + e[12]) * w, y = (e[1] * a + e[5] * b + e[9] * c + e[13]) * w, z = (e[2] * a + e[6] * b + e[10] * c + e[14]) * w; q[o] = x; q[o + 1] = y; q[o + 2] = z; if (y < 1.2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } } V.push([q, g.index?.array]); }
  if (x1 < x0) return; x0 -= PAD; z0 -= PAD; x1 += PAD; z1 += PAD; const cx = (x1 - x0) / N, cz = (z1 - z0) / N, low = new Float32Array(N * N).fill(9);
  for (const [q, I] of V) { const n = I ? I.length : q.length / 3; for (let i = 0; i < n; i += 3) { const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3, ay = q[a + 1], by = q[b + 1], cy = q[c + 1]; if (ay > 1 && by > 1 && cy > 1) continue; const ax = q[a], bx = q[b], dx = q[c], az = q[a + 2], bz = q[b + 2], dz = q[c + 2];
    const e = Math.max(Math.abs(ax - bx) / cx, Math.abs(bx - dx) / cx, Math.abs(dx - ax) / cx, Math.abs(az - bz) / cz, Math.abs(bz - dz) / cz, Math.abs(dz - az) / cz), s = Math.min(80, Math.ceil(e * 1.3) || 1);
    for (let j = 0; j <= s; j++) { const u = j / s; for (let k = 0; k <= s - j; k++) { const w = k / s, t = 1 - u - w, X = ((ax * t + bx * u + dx * w - x0) / cx) | 0, Z = ((az * t + bz * u + dz * w - z0) / cz) | 0; if (X >= 0 && X < N && Z >= 0 && Z < N) { const h = ay * t + by * u + cy * w; if (h < low[Z * N + X]) low[Z * N + X] = h > 0 ? h : 0; } } } } }
  const near = new Float32Array(N * N), wide = new Float32Array(N * N); for (let i = 0; i < N * N; i++) if (low[i] < 1.2) { near[i] = Math.exp(-low[i] / 0.07); wide[i] = Math.exp(-low[i] / 0.45); }
  blur(near, 0.028 / cx, 0.028 / cz); blur(wide, 0.12 / cx, 0.12 / cz);
  const ox = (used % SIDE) * N, oz = Math.floor(used / SIDE) * N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const rim = Math.min(1, Math.min(i, j, N - 1 - i, N - 1 - j) / 3), a = 1 - (1 - 0.72 * Math.min(1, near[j * N + i] * 1.3)) * (1 - 0.8 * Math.min(1, wide[j * N + i] * 1.15)); data[((oz + j) * N * SIDE + ox + i) * 4 + 3] = 255 * Math.min(0.88, a) * rim; }
  for (const { at, yaw = 0, s = 1 } of on) list.push([used, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, at, yaw, Array.isArray(s) ? s : [s, s, s]]); used++;
}
export function buildContacts(scene) {
  const DK = oklch(0.17, 0.045, 292), W = N * SIDE; for (let i = 0; i < W * W; i++) { data[i * 4] = DK.r * 255; data[i * 4 + 1] = DK.g * 255; data[i * 4 + 2] = DK.b * 255; } // 黒ではなく、暗い青紫
  const map = new THREE.DataTexture(data, W, W); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < 4; i++) uv.setXY(i, (0.5 + (p.getX(i) + 0.5) * (N - 1)) / W, (0.5 + (p.getZ(i) + 0.5) * (N - 1)) / W);
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([k]) => [(k % SIDE) / SIDE, Math.floor(k / SIDE) / SIDE])), 2));
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv + aCell;'); }; m.customProgramCacheKey = () => 'contact';
  const im = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach(([, x, z, w, d, at, yaw, s], i) => { M.compose(new THREE.Vector3(at[0], at[1] + 0.017, at[2]), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s[0], 1, s[2])).multiply(L.makeScale(w, 1, d).setPosition(x, 0, z)); im.setMatrixAt(i, M); }); im.frustumCulled = false; im.name = 'contact'; im.renderOrder = -1; scene.add(im);
}
