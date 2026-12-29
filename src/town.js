import * as THREE from 'three';
import { GROUND, GAZEBOS, GREENHOUSE, nature, bench } from './garden.js';
import { LANTERN } from './orangery.js';
import { CAFELAMPS } from './gablewall.js';
import { lampOn } from './gazebo.js';
import { SK, STALLS, STALLS2 } from './shops.js';
import { lawnMat, gravelMat, curbMat, worn, wornSpot, dig, digLine, bakeMask } from './grounds.js';
import { hydrangeas } from './flora.js';
import { LEVEL, probe, pondMat, basin, bankMat, disc, rocks, plants } from './water.js';
import { raise, toon, softRamp, rng, Builder } from './toon.js';
import { ask, job } from './crew.js';
import { buildBlocks } from './blocks.js';
import { STREAM, SPRING, BRIDGE, GINKGO, block as wall } from './walk.js';
import { NEAR } from './townhouse.js';
import { COURT } from './office.js';
import { buildFence, buildCypress, earlyFence } from './fence.js';

// 屋敷の敷地と、そのまわりに広がる現代の街。地面は平らで、道は26mおきの格子に通す
export const ESTATE = { x: 66, z0: -129, z1: 25 };
export const LAKE = { x: 0, z: -104, r: 15 };
const CELL = 26, ROAD = 8, Z = 32, HALF = (CELL - ROAD) / 2; // z方向の道はZ+CELL*k、x方向の道はCELL*k

function tile(w, draw) {
  const c = document.createElement('canvas'); c.width = c.height = w; draw(c.getContext('2d'), w); const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// 街の並びを碁盤の目から崩す。敷地のそばはそのまま、離れるほど道がゆるく曲がる
const sst = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function warp(x, z) {
  const ring = Math.min(Math.max(Math.abs(x) - 78, z - Z, -150 - z), Math.max(Math.abs(x) - 26, z - 138)); if (ring <= 6) return [x, z, 0]; // 敷地と、門から駅までの通りは曲げない
  const w = sst(4, 44, ring), a1 = z * 0.021 + 0.7, a2 = z * 0.05 + 2.1, b1 = x * 0.019 + 1.9, b2 = x * 0.043 + 0.4;
  return [x + w * (11 * Math.sin(a1) + 5 * Math.sin(a2)), z + w * (10 * Math.sin(b1) + 5 * Math.sin(b2)), 0.5 * w * (11 * 0.021 * Math.cos(a1) + 5 * 0.05 * Math.cos(a2) - 10 * 0.019 * Math.cos(b1) - 5 * 0.043 * Math.cos(b2))];
}
export const OVAL = { z: -62, rx: 34, rz: 25, t0: 0.733 }; // 屋敷を回る小道
const oval = (t, k = 1) => [Math.sin(t) * OVAL.rx * k, OVAL.z + Math.cos(t) * OVAL.rz * k];

const RUNS = (({ x: X, z0: A, z1: B }) => [[-X, B, -2.45, B], [X, B, 2.45, B], [-X, A, -X, B], [X, A, X, B], [X, A, -X, A]])(ESTATE); earlyFence(RUNS); // 塀。隅の柱が重ならないように、辺の向きをそろえる
const ROUND = { x: -26, z: 11 }; // 前庭の円い池
const courtShape = job('court', 60, (hues) => { // 円い池の切り石の縁と、イチョウの根もとの腰掛けとベンチ
  const b = new Builder(), o = { outline: false }, c = ROUND;
  b.add(new THREE.LatheGeometry([[5.68, -0.25], [5.62, 0.1], [5.6, 0.2], [5.64, 0.25], [6.1, 0.25], [6.16, 0.2], [6.12, 0.13], [6.2, 0.06], [6.24, -0.1]].map((q) => new THREE.Vector2(...q)), 96), 0xe4dac6, { p: [c.x, GROUND, c.z], ...o });
  { // 石を輪に積んだ腰掛け
    const { x, z, r } = GINKGO, T = 0xd9cfbd; let k = 0; b.cyl(r - 0.13, r - 0.13, 0.4, 0x8a806e, x, GROUND + 0.2, z, 64, o); b.cyl(r - 0.3, r - 0.3, 0.03, 0x4a3524, x, GROUND + 0.43, z, 64, o); // 目地の奥と土
    const RB = [[r - 0.38, 0.4], [r - 0.38, 0.47], [r - 0.35, 0.5], [r + 0.04, 0.5], [r + 0.075, 0.475], [r + 0.075, 0.42], [r + 0.03, 0.385], [r - 0.045, 0.37], [r - 0.06, 0.34]].reverse().map((q) => new THREE.Vector2(...q)), RL = [[r - 0.06, 0.345], [r - 0.06, 0.13], [r - 0.03, 0.115], [r + 0.02, 0.1], [r + 0.045, 0.075], [r + 0.045, -0.05]].reverse().map((q) => new THREE.Vector2(...q)); // 下から上へ並べると面が外を向く
    for (const [pts, N, off] of [[RB, 18, 0], [RL, 12, 0.13]]) for (let i = 0; i < N; i++) { const st = 6.28319 / N, j = 0.0022; b.add(new THREE.LatheGeometry(pts, 6, i * st + off + j, st - 2 * j), new THREE.Color(pts === RB ? 0xeae2d2 : T).offsetHSL(0, ...hues[k++]).getHex(), { p: [x, GROUND, z], ...o }); } // 切り石を輪に積む。上は腰掛けになる笠石
    for (const [bx, bz] of [[-6.1, 2.6], [6.1, 2.6], [-6.4, -1.6], [6.4, -1.6]]) { bench(b, x + bx, GROUND, z + bz, Math.atan2(-bx, -bz)); }
  }
  return b.shape(0.007);
});
export function buildTown(scene, garden) {
  let pales = 0; const rand = rng(77), put = {}, add = (id, x, y, z, yaw, s = 1) => { const [wx, wz, wy] = warp(x, z); if (id === 'townd' && Math.abs(wx) < 62 && wz > 20) id = Math.abs(wx) < 40 ? 'townb' : 'townc'; /* 市場から見える所には、絵の粗い白い家を置かない */ const pale = id === 'townd'; if (pale) id = pales++ % 2 ? 'towna' : 'townb'; /* 白い石の家 */ if (/^town[abc]$/.test(id) && NEAR(wx, wz)) id = 'townn' + id[4].replace('b', ''); (put[id] ??= []).push({ pale, at: [wx, y, wz], yaw: yaw + wy, s }); };
  for (const id of ['towna', 'townb', 'townc', 'shop', 'condo', 'loft', 'office', 'tower1', 'tower2', 'tower3', 'officebrick', 'officeglass', 'officestone', 'towerstep', 'towerdeco', 'apartment', 'treelow', 'treeedge', 'cypress', 'bush', 'lamp', 'ginkgo', 'ginkgobare', 'willow', 'maple', 'bridge']) put[id] = [];
  const K = GROUND + 0.12, blocks = [], trees = [], lamps = [], STREET = [0.74, 0.98, 0.74]; // STREET: 歩く人の頭より上で葉が茂る、背の高い街路樹

  // ---- 街区 ----
  const block = (x, z) => ['officebrick', 'office', 'officeglass', 'officestone'][(((Math.round(x / CELL - 0.5) + Math.round((z - Z) / CELL - 0.5) * 2) % 4) + 4) % 4]; // 中くらいのビル。隣どうしが同じ形にならないように順に選ぶ
  const avenue = (x) => Math.abs(x) < CELL; // 門からまっすぐ延びる大通り沿い
  for (let i = -8; i < 8; i++) for (let j = -11; j < 6; j++) {
    const x = (i + 0.5) * CELL, z = Z + (j + 0.5) * CELL, far = Math.hypot(x, (z + 45) * 0.9); if (far > 200) continue;
    if (Math.abs(x) < 78 && z > -150 && z < Z) continue; // 屋敷の敷地と、まわりの並木道
    blocks.push([x, z]);
    if (Math.abs(x) < CELL && z < -140) { add(block(x, z), x, K, z, 0, Math.min(0.006 * Math.hypot(x, z - 21), 0.85 + 0.1 * (((i + j * 3) % 4 + 4) % 4))); trees.push([x - 7.6, z + 7.6, 0.6], [x + 7.6, z + 7.6, 0.6]); continue; } // 屋敷の真後ろ。前庭から屋根の上に突き出ない高さにする
    if (Math.abs(x) < CELL && j < 3) continue; // 門前の市場と店の通り(street.js)
    const plaza = Math.abs(x) < CELL && j === 3; // 通りの先の駅前広場
    if (plaza) { for (const a of [-1, 1]) for (const b of [-1, 1]) trees.push([x + a * 6.5, z + b * 6.5, 0.85]); continue; }
    const toward = z > 25 ? Math.PI : z < -140 ? 0 : x > 0 ? -Math.PI / 2 : Math.PI / 2; // 屋敷のほうを向く
    const face = (px) => (avenue(x) && z > 25 && Math.abs(px) < 13 ? (px > 0 ? -Math.PI / 2 : Math.PI / 2) : toward);
    const ring = Math.max(Math.abs(x) - 78, z - Z, (-150 - z) * 1.9), r = rand();
    const far0 = Math.hypot(x, z - 21), cap = x < 74 && x > -74 && z < -140 ? 0.15 * far0 : 999, tower = (s) => { const k = Math.floor(rand() * 5), h = [68, 88, 55, 62, 84][k], e = Math.min(s, cap / h); if (e < 0.5) add(block(x, z), x, K, z, toward, Math.min(1.15, cap / 25)); else add(['tower1', 'tower2', 'tower3', 'towerstep', 'towerdeco'][k], x, K, z, toward + (rand() - 0.5) * 0.5, e); }; // 屋敷の真後ろは低くして、屋根の輪郭を空に出す
    if (ring > 92) { tower(0.7 + Math.pow(rand(), 1.7) * 0.65); continue; }
    if (ring > 50 && r < 0.6) { if (r < 0.3) tower(0.5 + rand() * 0.15); else add(block(x, z), x, K, z, toward, 1.05); trees.push([x - 7.6, z - 7.6, 0.6], [x + 7.6, z + 7.6, 0.6]); continue; }
    if (ring > 24 && r < 0.42) { add(block(x, z), x, K, z, toward, 0.95 + rand() * 0.15); trees.push([x - 7.6, z - 7.6, 0.6], [x + 7.6, z - 7.6, 0.6]); continue; }
    if (ring > 24 && r > 0.93) { for (let k = 0; k < 7; k++) trees.push([x + (rand() - 0.5) * 14, z + (rand() - 0.5) * 14, 0.8 + rand() * 0.35]); continue; } // 公園
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const q = rand(), px = x + a * 4.5, pz = z + b * 4.5, near = toward === Math.PI ? b < 0 : toward === 0 ? b > 0 : a * Math.sign(x) < 0; // 屋敷に近い側ほど低い建物
      const old = ring <= 24 || (ring <= 50 && (near || q < 0.3)) || (ring <= 76 && near && q < 0.35); // 屋敷に近い街区は洋風の町家。離れるほど現代の建物が増える
      const id = old ? ['towna', 'townb', 'townc', 'townd'][Math.floor(rand() * 4)] : near ? (q < 0.55 ? 'shop' : 'loft') : q < 0.36 ? 'apartment' : q < 0.52 ? 'condo' : q < 0.74 ? 'shop' : 'loft';
      add(id, px, K, pz, face(px), 0.95 + rand() * 0.1);
    }
  }
  // ---- 霞の中へ続く街 ----。自由視点で街の外れまで飛んでも、街並みと地面が途切れない
  { const r2 = rng(4021); for (let i = -24; i < 24; i++) for (let j = -26; j < 22; j++) { const x = (i + 0.5) * CELL, z = Z + (j + 0.5) * CELL, far = Math.hypot(x, (z + 45) * 0.9); if (far <= 200 || far > 575) continue; blocks.push([x, z]); let q = r2(); const yaw = Math.floor(r2() * 4) * Math.PI / 2; if (Math.abs(x) < 120 && z < -140) q *= far < 285 ? 0.33 : 0.49; /* 屋敷の真後ろには高いビルを置かない */
    if (far < 285) { const id = q < 0.34 ? 'office' : q < 0.5 ? 'tower3' : q < 0.62 ? 'tower1' : q < 0.74 ? 'tower2' : null; if (id) add(id, x, K, z, yaw, id === 'office' ? 0.95 + r2() * 0.2 : 0.55 + r2() * 0.5); else for (const a of [-1, 1]) for (const b of [-1, 1]) add(r2() < 0.5 ? 'condo' : r2() < 0.5 ? 'shop' : 'loft', x + a * 4.5, K, z + b * 4.5, yaw, 0.95 + r2() * 0.1); }
    else if (q < 0.5) add('massmid', x, K, z, yaw, 0.85 + r2() * 0.35); else if (q < 0.72) add('masshigh', x, K, z, yaw, 0.7 + r2() * 0.55); else if (q < 0.95) for (const a of [-1, 1]) for (const b of [-1, 1]) add('masslow', x + a * 4.5, K, z + b * 4.5, yaw, 0.9 + r2() * 0.25); } }
  for (const { at: [x, , z], yaw, s } of put.officestone) for (const [i, [a, b]] of COURT.entries()) { const c = Math.cos(yaw - HP), n = Math.sin(yaw - HP); put.treelow.push({ at: [x + (a * c + b * n) * s, K + 0.42 * s, z + (-a * n + b * c) * s], yaw: i * 2.1 + x, s: 0.4 * s }); }
  // ---- 並木と街灯 ----
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) trees.push([s * 70.6, 21 - i * 12.4, 0.85 + 0.1 * (i % 2)]); // 敷地の外の並木
    for (let i = 0; i < 7; i++) trees.push([s * (9 + i * 9.4), -138 - (i % 2) * 3, 1]);
    for (let i = 1; i < 4; i++) trees.push([s * (14 + i * 10), 26.9, STREET]);
    for (let i = 0; i < 7; i++) lamps.push([s * (9 + i * 10), 27.2]);
    for (let i = 0; i < 8; i++) lamps.push([s * 73.2, 15 - i * 22]);
    // 塀の内側は高い木と生け垣で囲み、街の足もとを隠す
    for (let i = 0; i < 22; i++) { add('treeedge', s * (61.5 + Math.sin(i * 2.3) * 1.6), GROUND - 0.2, 20 - i * 7 + Math.sin(i) * 1.5, i * 1.3, 1.25 + 0.3 * Math.sin(i * 1.7)); add('cypress', s * 63.6, GROUND, 23 - i * 7, i * 1.7, 0.95 + 0.12 * Math.sin(i * 3)); }
    for (let i = 0; i < 9; i++) add('treeedge', s * (4 + i * 7.2), GROUND - 0.2, -125.6 + Math.sin(i * 2) * 0.5, i * 2.2, 1.3 + 0.25 * Math.sin(i * 2.1));
    for (let i = 0; i < 7; i++) add('cypress', s * (9 + i * 8.2), GROUND, 22.4, i + s, 0.8 + 0.08 * (i % 2));
    for (let i = 0; i < 6; i++) add('bush', s * 3.6, GROUND - 0.36, 10.2 + i * 2.3, i * 2.4 + s, 0.95 + 0.15 * Math.sin(i * 4));
    for (let i = 0; i < 9; i++) add('bush', s * (8.7 + Math.sin(i * 2.2) * 0.8), GROUND - 0.36, -21.4 - i * 2.35, i * 1.9, 0.9 + 0.22 * Math.sin(i * 5 + s));
    for (let i = 0; i < 5; i++) add('bush', s * 26 + Math.cos(i * 1.257) * 8.2, GROUND - 0.36, 11 + Math.sin(i * 1.257) * 8.2, i, 1.2);
    // 屋敷を回りこんで裏の池へ続く小道と、その灯り、植えこみ
    for (let i = 0; i < 3; i++) lamps.push(oval(s * (1.0 + i * 0.36), 1.07)); for (const z of [-90, -106]) lamps.push([s * 34, z]);
    for (let i = 0; i < 9; i++) { const [x, z] = oval(s * (0.95 + i * 0.118), 0.925); add('bush', x, GROUND - 0.36, z, i * 2.1, 1.1 + 0.2 * Math.sin(i * 3.1)); }
    for (let i = 0; i < 9; i++) { if (s < 0 && i === 3) continue; const a = 0.5 + i * 0.3; add('bush', s * Math.sin(a) * (LAKE.r + 2.4), GROUND - 0.36, LAKE.z - Math.cos(a) * (LAKE.r + 2.4), i * 1.4, 1.15 + 0.2 * Math.sin(i * 2)); }
    lamps.push([s * (LAKE.r + 2.6), LAKE.z]);
  }
  for (const s of [-1, 1]) { lamps.push([s * 20.6, 30.6], [s * 20.6, 51.4], [s * 4.9, 58], [s * 4.9, 84], [s * 4.9, 110]); trees.push([s * 19.5, 41, STREET], [s * 12.4, 52.2, STREET], [s * 16.8, 76, 0.55], [s * 16.8, 93, 0.55], [s * 21, 66, 0.42], [s * 19, 101.5, 0.55]); } // 市場の広場と通りの灯り、店の裏庭の木
  for (const [x, z, s] of trees) add(Math.abs(x) < 45 && z > 18 && z < 115 ? 'treeedge' : 'treelow', x, K - 0.2, z, rand() * 6.28, s);
  // 中庭のイチョウ、川辺の柳、小川の楓と石橋
  add('ginkgo', GINKGO.x, GROUND + 0.3, GINKGO.z, 0); add('ginkgobare', GINKGO.x, GROUND + 0.3, GINKGO.z, 0);
  for (const [x, z, yaw, k] of [[-10.5, -118.6, 0.4, 1], [11, -118.2, 2.6, 1.08], [17.2, -111.5, 4.1, 0.92], [-17.6, -96.4, 5.2, 0.95]]) add('willow', x, GROUND - 0.05, z, yaw, k);
  for (const [x, z, yaw, k] of [[-21.5, -99.2, 0.3, 1], [-26.5, -108.6, 2.2, 1.12], [-37, -100.2, 4.0, 0.9], [-41.5, -110, 1.1, 1.05], [-47.5, -96.6, 5.1, 1.15], [-52.5, -106.4, 3.0, 0.95], [-60, -96, 0.9, 1.1]]) add('maple', x, GROUND - 0.05, z, yaw, k);
  put.bridge.push({ at: [BRIDGE.x, GROUND - 0.45, BRIDGE.z], yaw: Math.PI / 2, s: [1, 0.45, 1] });
  for (const [x, z] of [[-23.5, -105.8], [-28.6, -101.2], [-35.6, -107.6], [-45.6, -105.4], [-49, -98], [-53.4, -98.6], [-59.6, -104.6]]) add('bush', x, GROUND - 0.36, z, x * 1.7, 1.0 + 0.2 * Math.sin(x));
  lamps.push([-6.6, -76.4], [6.6, -76.4], [-29.6, -99.4], [-33.8, -108]);

  hydrangeas(scene, put.bush); delete put.bush;
  buildBlocks(scene, garden, put);

  // ---- 地面 ----
  const gt = tile(512, (gx) => { // 芝目
    gx.fillStyle = '#e6e6e6'; gx.fillRect(0, 0, 512, 512); gx.lineCap = 'round';
    for (let i = 0; i < 2600; i++) { const x = rand() * 512, y = rand() * 512, l = 7 + rand() * 12, v = rand() < 0.5 ? 255 : 196 + rand() * 20; gx.strokeStyle = `rgba(${v},${v},${v},.55)`; gx.lineWidth = 1.5 + rand() * 2; for (const ox of [0, -512, 512]) { gx.beginPath(); gx.moveTo(x + ox, y); gx.quadraticCurveTo(x + ox + 2, y - l * 0.6, x + ox + (rand() - 0.5) * 8, y - l); gx.stroke(); } }
  });
  const sheet = (w, d, x, y, z, map, rep, color = 0xffffff) => { const g = new THREE.PlaneGeometry(w, d); map.repeat.set(w / rep, d / rep); const m = new THREE.Mesh(g, nature(new THREE.MeshToonMaterial({ map, color, gradientMap: softRamp }))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  gt.repeat.set((ESTATE.x * 2) / 2.4, (ESTATE.z1 - ESTATE.z0) / 2.4); { const m = new THREE.Mesh(new THREE.PlaneGeometry(ESTATE.x * 2, ESTATE.z1 - ESTATE.z0), lawnMat(gt)); m.rotation.x = -Math.PI / 2; m.position.set(0, GROUND, (ESTATE.z0 + ESTATE.z1) / 2); m.receiveShadow = true; scene.add(m); }
  const asphalt = tile(256, (c, w) => { c.fillStyle = '#7d858f'; c.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = 105 + rand() * 60; c.fillStyle = `rgba(${v},${v + 5},${v + 12},.35)`; c.fillRect(rand() * w, rand() * w, 2, 2); } });
  { const E = 900, a = -ESTATE.x + 0.5, b = ESTATE.x - 0.5, c = ESTATE.z0 + 0.5, d = ESTATE.z1 - 0.5, y = GROUND - 0.14; sheet(a + E, E * 2, (a - E) / 2, y, 0, asphalt, 5); sheet(E - b, E * 2, (b + E) / 2, y, 0, asphalt.clone(), 5); sheet(b - a, c + E, 0, y, (c - E) / 2, asphalt.clone(), 5); sheet(b - a, E - d, 0, y, (d + E) / 2, asphalt.clone(), 5); } // 池を掘れるよう、敷地の下には敷かない
  const paver = tile(256, (c, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `hsl(210,12%,${86 + rand() * 6}%)`; c.fillRect(i * 64, j * 64, 64, 64); } c.strokeStyle = 'rgba(130,145,160,.5)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 64, -4, 64, w + 8); c.strokeRect(-4, i * 64, w + 8, 64); } });
  const ring = (w, d, x, z) => sheet(w, d, x, K, z, paver.clone(), 2.6, 0xd6c6aa); // 歩道
  ring(148, 3, 0, 26.5); ring(148, 17, 0, -137.5); for (const s of [-1, 1]) ring(8, 154, s * 70, -52);
  const curb = new Builder(); for (const [x, z, w, d] of [[0, 28.06, 148.2, 0.14], [0, -146.06, 148.2, 0.14], [74.06, -59, 0.14, 174], [-74.06, -59, 0.14, 174]]) curb.box(w, 0.34, d, 0xf2f5f8, x, K - 0.15, z, { outline: false });
  scene.add(curb.build({ outline: 0, cast: false, material: nature(toon(0xffffff, { vertexColors: true })) }));
  const M = new THREE.Matrix4(), inst = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { M.makeRotationY(p[3] || 0).setPosition(p[0], p[1], p[2]); im.setMatrixAt(i, M); }); im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const bm = nature(new THREE.MeshToonMaterial({ map: paver, color: 0xe2d8c6, gradientMap: softRamp })); paver.repeat.set(7, 7);
  inst(new THREE.BoxGeometry(CELL - ROAD, 0.3, CELL - ROAD), bm, blocks.map(([x, z]) => { const [a, b, c] = warp(x, z); return [a, K - 0.15, b, c]; }));
  // 車線と横断歩道
  const dash = [], zebra = [], line = new THREE.PlaneGeometry(0.16, 2.6).rotateX(-Math.PI / 2), bar = new THREE.PlaneGeometry(0.5, 2.6).rotateX(-Math.PI / 2), paint = nature(toon(0xf4f7fa)), inEstate = (x, z) => (Math.abs(x) < 74 && z > -146 && z < 28) || (Math.abs(x) < 27 && z < 58) || (Math.abs(x) < 9 && z < 118), y = GROUND - 0.1;
  for (let i = -12; i <= 12; i++) for (let j = -15; j <= 10; j++) {
    const x = i * CELL, z = Z + j * CELL; if (Math.hypot(x, (z + 45) * 0.9) > 290) continue;
    for (const k of [7.5, 13, 18.5]) { if (!inEstate(x, z + k)) dash.push([x, y, z + k]); if (!inEstate(x + k, z)) dash.push([x + k, y, z, HP]); }
    if (!inEstate(x, z)) for (let k = -3; k <= 3; k++) { if (!inEstate(x, z + 5.6)) zebra.push([x + k * 1.05, y, z + 5.6]); if (!inEstate(x + 5.6, z)) zebra.push([x + 5.6, y, z + k * 1.05, HP]); }
  }
  const bent = (l) => l.map(([x, h, z, r = 0]) => { const [a, b, c] = warp(x, z); return [a, h, b, r + c]; }); inst(line, paint, bent(dash)); inst(bar, paint, bent(zebra));

  // ---- 塀と門と糸杉。形は fence.js ----
  const { x: X, z1: B } = ESTATE; buildFence(scene, RUNS); buildCypress(scene, put.cypress); delete put.cypress;
  // 門までの道
  { // 屋敷を回りこむ楕円の小道と、各区画へ延びる曲がった小道
    const gm = gravelMat(), cm = curbMat();
    const strip = (c, w, y, mat) => {
      const P = [], N = [], I = [];
      c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (-(b.z - a.z) / l) * w / 2, nz = ((b.x - a.x) / l) * w / 2; P.push(p.x + nx, GROUND + y, p.z + nz, p.x - nx, GROUND + y, p.z - nz); N.push(0, 1, 0, 0, 1, 0); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
    };
    const ribbon = (pts, w, y = 0.022) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(Math.max(2, pts.length * 8)); strip(c, w + 0.34, 0.012, cm); strip(c, w, y, gm); worn(c.map((p) => [p.x, p.z]), w + 0.6); }; // 縁石は砂利より低く敷き、道の合わさる所では隠れる
    for (const s of [-1, 1]) { const arc = [[s * 18.8, -43.4], [s * 20.6, -43.44]]; for (let i = 0; i <= 14; i++) arc.push(oval(s * (OVAL.t0 + 0.08 + ((1.87 - OVAL.t0) * i) / 14))); // 屋敷の前の横道から、切れ目なく曲がって続く
      arc.push([s * 32, -84], [s * 32, -100], [s * 31, -114], [s * 22, -121.5], [s * 7, -123.2], [s * 2.2, -123.6]); ribbon(arc, 3); }
    { // 中庭: 回廊の石段からイチョウを回り、両棟の石段へ
      const { x, z } = GINKGO, ring = []; for (let i = 0; i <= 16; i++) ring.push([x + Math.sin(i / 16 * 6.2832) * 3.6, z + Math.cos(i / 16 * 6.2832) * 3.6]); ribbon(ring, 2.2, 0.026);
      ribbon([[0, -75.4], [0, -77.2]], 2.6, 0.024); ribbon([[-4.4, -82], [-10.5, -83.5], [-17.5, -83.8]], 1.8, 0.024); ribbon([[4.2, -83], [10, -87], [17.5, -89.8]], 1.8, 0.024);
    }
    for (const s of [-1, 1]) { ribbon([oval(s * 1.0), [s * 33.5, -38], [s * 35, -28], [s * (s < 0 ? 41.6 : 36.6), -20]], 2.4, 0.024); ribbon([oval(s * 1.98), [s * 33.5, -71.6], [s * 36, -72]], 1.8, 0.024); }
  }
  // ---- 水辺。地面を掘り、底と岸を作ってから水を張る ----
  const angle = (c, [px, pz]) => Math.atan2(pz - c.z, px - c.x), gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const lakeR = (a) => 14.35 * (1 + 0.03 * Math.sin(3 * a + 1) + 0.022 * Math.sin(5 * a + 2.2) + 0.008 * Math.sin(11 * a)), springR = (a) => 2.95 * (1 + 0.05 * Math.sin(3 * a) + 0.03 * Math.sin(5 * a + 1)), roundR = () => 5.7;
  const f4 = (v) => v.toFixed(4), P0 = probe(LAKE.x, LEVEL + 0.9, LAKE.z, 26), P1 = probe(-26, LEVEL + 0.9, 11, 19), stones = [], reeds = [], hidden = [], bank = bankMat();
  const add3 = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = order; scene.add(m); if (order) hidden.push(m); return m; };
  const ringPts = (R, c, k, n = 96) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.28319; return [c.x + Math.cos(a) * R(a) * k, c.z + Math.sin(a) * R(a) * k]; });
  const wob = (R) => R === lakeR ? 'float R = 14.35 * (1.0 + 0.03 * sin(3.0 * a + 1.0) + 0.022 * sin(5.0 * a + 2.2) + 0.008 * sin(11.0 * a));' : R === springR ? 'float R = 2.95 * (1.0 + 0.05 * sin(3.0 * a) + 0.03 * sin(5.0 * a + 1.0));' : 'float R = 5.7;';
  const G = GROUND + 0.004, L0 = LEVEL;
  // 小川の流れる線と断面。池の側は、岸を切り開いて少し中まで延ばす
  const flow0 = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(STREAM.length * 3), FX = 4, flowIn = flow0[0].clone().sub(flow0[1]).normalize(), flow = [...Array.from({ length: FX }, (_, i) => flow0[0].clone().addScaledVector(flowIn, (FX - i) * 0.4)), ...flow0], wide = (i) => 1 + 0.16 * Math.sin((i - FX) * 0.21) + 0.08 * Math.sin((i - FX) * 0.53 + 1);
  const PROF = [[-1.5, G - 0.02], [-1.2, G + 0.025], [-1.03, G - 0.02], [-0.9, L0 + 0.03], [-0.6, L0 - 0.2], [0, L0 - 0.27], [0.6, L0 - 0.2], [0.9, L0 + 0.03], [1.03, G - 0.02], [1.2, G + 0.025], [1.5, G - 0.02]], lerpY = (T, u) => { for (let i = 1; i < T.length; i++) if (u <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * Math.max(0, (u - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T.at(-1)[1]; };
  const across = (x, z) => { let d = 9; for (let i = 1; i < 14; i++) { const a = flow[i - 1], q = flow[i], vx = q.x - a.x, vz = q.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(a.x + vx * t - x, a.z + vz * t - z) / wide(i)); } return d; }; // 流れの中心からの隔たり
  const shore = (x, z) => lerpY([[0.8, L0 - 0.72], [0.92, L0 - 0.26], [0.985, L0], [1, L0 + 0.07], [1.015, G - 0.04], [1.02, 9]], Math.hypot(x - LAKE.x, z - LAKE.z) / lakeR(angle(LAKE, [x, z])));
  for (const [c, R, D] of [[LAKE, lakeR, 1.5], [SPRING, springR, 0.7]]) {
    dig(ringPts(R, c, 1.035)); add3(basin(R, c.x, c.z, [[0, L0 - D], [0.3, L0 - D * 0.98], [0.6, L0 - D * 0.8], [0.8, L0 - D * 0.48], [0.92, L0 - D * 0.17], [0.985, L0], [1, L0 + 0.07], [1.015, G - 0.04], [1.02, G + 0.03, 0.12], [1.02, G + 0.02, 0.5], [1.02, G - 0.03, 0.95]], c === LAKE ? 512 : 128, c === LAKE ? (x, z) => { const u = across(x, z); return u < 1.5 ? lerpY(PROF, u) - 0.03 : 9; } : null), bank);
    add3(disc((a) => R(a) * 0.996, c.x, c.z, L0), pondMat(P0, `vec2 q = vW.xz - vec2(${f4(c.x)}, ${f4(c.z)}); float a = atan(q.y, q.x); ${wob(R)} float k = length(q) / R; d = ${f4(D)} * smoothstep(0.985, 0.35, k) * 0.98 + max(0.0, 0.985 - k) * 0.5; s = smoothstep(0.8, 1.0, k);`, c === SPRING ? { clear: 2.6, rough: 1.5, deep: [0.03, 0.1, 0.095], shallow: [0.15, 0.25, 0.19] } : {}), 2);
  }
  { // 前庭の円い池。切り石の縁
    const c = ROUND; dig(ringPts(roundR, c, 1.03)); add3(basin(roundR, c.x, c.z, [[0, L0 - 0.75], [0.985, L0 - 0.7], [1, L0 - 0.6], [1, G + 0.1]]), curbMat());
    add3(disc(() => 5.69, c.x, c.z, L0 + 0.12), pondMat(P1, 'd = 0.8;', { clear: 1.5, rough: 0.8 }), 2);
  }
  const inStream = (x, z, m) => STREAM.some(([a, b]) => Math.hypot(a - x, b - z) < m), mouthL = angle(LAKE, STREAM[2]);
  for (let i = 0; i < 150; i++) { // 岸の石。大小を寄せて、ところどころ空ける
    const a = (i / 150) * 6.283 + rand() * 0.03, cl = 0.5 + 0.5 * Math.sin(a * 7 + 1) * Math.sin(a * 3 + 2); if (rand() > 0.3 + cl * 0.75 || gap(a, mouthL) < 0.07) continue;
    const s = 0.1 + Math.pow(rand(), 2.2) * 0.42 * (0.5 + cl), r = lakeR(a) * (0.985 + rand() * 0.03) + (rand() - 0.3) * 0.15; stones.push([LAKE.x + Math.cos(a) * r, L0 + 0.02 + s * 0.12, LAKE.z + Math.sin(a) * r, s, 0.55 + rand() * 0.25]); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = angle(LAKE, STREAM[0]) + s * (0.085 + i * 0.022), z = 0.42 - i * 0.05; stones.push([LAKE.x + Math.cos(a) * lakeR(a) * (1.0 + (i % 2) * 0.02), L0 + 0.1, LAKE.z + Math.sin(a) * lakeR(a) * (1.0 + (i % 2) * 0.02), z, 0.7]); } // 小川の口を挟む石
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; if (gap(a, angle(SPRING, STREAM[STREAM.length - 2])) < 0.45) continue; const s = 0.2 + rand() * 0.38, r = springR(a) * 1.02 + rand() * 0.2; stones.push([SPRING.x + Math.cos(a) * r, L0 + 0.08 + s * 0.2, SPRING.z + Math.sin(a) * r, s, 0.7 + rand() * 0.4]); }
  { // 泉: 底の小石と、岸の菖蒲や草
    const S = SPRING, out = angle(S, STREAM[STREAM.length - 2]); for (let i = 0; i < 80; i++) { const a = rand() * 6.283, q = Math.sqrt(rand()) * 0.88, z = 0.06 + Math.pow(rand(), 2) * 0.17, D = 0.7 * (q < 0.3 ? 1 : q < 0.6 ? 1 - (q - 0.3) * 0.67 : q < 0.8 ? 0.8 - (q - 0.6) * 1.6 : 0.48 - (q - 0.8) * 2.6); stones.push([S.x + Math.cos(a) * springR(a) * q, L0 - D + z * 0.25, S.z + Math.sin(a) * springR(a) * q, z, 0.55]); }
    for (const [a, n, k] of [[0.9, 5, 1], [1.9, 4, 2], [2.9, 6, 1], [4.0, 4, 2], [4.9, 5, 1], [5.6, 3, 2]]) for (let i = 0; i < n; i++) { const t = a + (rand() - 0.5) * 0.5, r = springR(t) * (0.94 + rand() * 0.17); if (gap(t, out) < 0.4) continue; reeds.push([S.x + Math.cos(t) * r, L0 - 0.04, S.z + Math.sin(t) * r, 0.55 + rand() * 0.35, k]); } }
  { // イチョウの根もとの下草。やぶらんのように低く茂らせる
    const { x, z, r, dx, dz } = GINKGO; for (let i = 0; i < 210; i++) { const a = i * 2.39996, d = Math.sqrt(0.1 + 0.9 * (i + 0.5) / 210) * (r - 0.36); if (Math.hypot(Math.cos(a) * d - dx * 0.2, Math.sin(a) * d - dz * 0.2) < 0.8) continue; reeds.push([x + Math.cos(a) * d + (rand() - 0.5) * 0.1, GROUND + 0.4, z + Math.sin(a) * d + (rand() - 0.5) * 0.1, 0.7 + rand() * 0.45, i % 6 ? 3 : 4]); } }
  for (const [a0, w, k, n] of [[0.35, 0.3, 0, 11], [1.02, 0.16, 1, 7], [2.2, 0.28, 0, 10], [2.72, 0.2, 1, 9], [3.75, 0.22, 2, 8], [4.35, 0.2, 1, 8], [5.05, 0.16, 2, 6], [5.75, 0.25, 0, 9], [3.3, 0.12, 1, 5]]) for (let i = 0; i < n; i++) { const a = a0 + (rand() - 0.5) * 2 * w; if (gap(a, mouthL) < 0.12) continue; const r = lakeR(a) * (0.965 + rand() * 0.045); reeds.push([LAKE.x + Math.cos(a) * r, L0 - 0.06, LAKE.z + Math.sin(a) * r, 0.75 + rand() * 0.45, k]); }
  { // 小川: 泉から池へ。掘った底と、流れる水面、岸の石
    const c = flow, prof = PROF;
    const wd = wide, sweep = (pr, attr) => { const P = [], S = [], F = [], I = [], n = pr.length; let run = 0; c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], q = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(q.x - a.x, q.z - a.z) || 1, tx = (q.x - a.x) / l, tz = (q.z - a.z) / l; run += i ? p.distanceTo(c[i - 1]) : 0; pr.forEach(([u, y], j) => { const k = u * wd(i); const X = p.x - tz * k, Z = p.z + tx * k; P.push(X, attr || i > 12 ? y : Math.min(y, shore(X, Z)), Z); S.push(u, run, k); F.push(-tx, -tz); if (i && j) { const e = i * n + j; I.push(e - n - 1, e - n, e - 1, e - 1, e - n, e); } }); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (attr) { g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2)); } g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); return g; };
    digLine(c.map((p) => [p.x, p.z]), 2.3); add3(sweep(prof), bank);
    const sm = pondMat(P0, `d = (0.27 * smoothstep(0.92, 0.25, abs(vS)) + 0.02) * smoothstep(13.1, 14.2, length(vW.xz - vec2(${f4(LAKE.x)}, ${f4(LAKE.z)}))); s = 1.0;`, { flow: 'vF', clear: 0.75, rough: 1.7, vary: 'varying float vS; varying vec2 vF, vL;', vertex: 'vS = aS.x; vL = vec2(-aS.y, aS.z); vF = aF;' }); sm.vertexShader = 'attribute vec3 aS; attribute vec2 aF;\n' + sm.vertexShader; sm.defines.FOAM = 1; add3(sweep([[-0.95, L0 + 0.004], [-0.4, L0 + 0.004], [0.4, L0 + 0.004], [0.95, L0 + 0.004]], true), sm, 1);
    c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], q = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(q.x - a.x, q.z - a.z) || 1, tx = (q.x - a.x) / l, tz = (q.z - a.z) / l; if (Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < 15 || Math.hypot(p.x - SPRING.x, p.z - SPRING.z) < 3.2) return;
      for (const s of [-1, 1]) { const k = s * wd(i) * (0.93 + rand() * 0.16), z = 0.08 + Math.pow(rand(), 2) * 0.32; if (rand() < 0.42) stones.push([p.x - tz * k, L0 + 0.04 + z * 0.15, p.z + tx * k, z, 0.6 + rand() * 0.2]); if (rand() < 0.07) reeds.push([p.x - tz * s * 1.02 * wd(i), L0, p.z + tx * s * 1.02 * wd(i), 0.5 + rand() * 0.3, rand() < 0.55 ? 1 : 2]); }
      if (rand() < 0.12) { const z = 0.1 + rand() * 0.14, k = (rand() - 0.5) * 1.1; stones.push([p.x - tz * k, L0 - 0.05, p.z + tx * k, z, 0.75]); } }); // 流れの中の石
  }
  { const open = ([x, , z], m) => Math.hypot(x - LAKE.x, z - LAKE.z) > 15.6 || across(x, z) > m; stones.splice(0, stones.length, ...stones.filter((q) => open(q, 0.85))); reeds.splice(0, reeds.length, ...reeds.filter((q) => open(q, 1.0))); } // 小川の口には石も草も置かない
  { const over = (q) => stones.find(([x, , z, s]) => Math.hypot(q[0] - x, q[2] - z) < s * 1.12 + 0.1); for (const q of reeds) for (let i = 0, t; i < 6 && (t = over(q)); i++) { const dx = q[0] - t[0], dz = q[2] - t[2], d = Math.hypot(dx, dz) || 1, k = (t[3] * 1.12 + 0.13) / d; q[0] = t[0] + dx * k; q[2] = t[2] + dz * k; } reeds.splice(0, reeds.length, ...reeds.filter((q) => !over(q))); } // 石に重なる株は、石のわきへずらす
  rocks(scene, stones); plants(scene, { reeds, lilies: [[-7, -112, 34, 2.6], [7.5, -110, 26, 2.2], [9, -98.5, 24, 2.3], [-9.5, -98, 18, 1.8], [2, -93.2, 14, 1.4]] }); plants(scene, { lilies: [[-28.4, 12.8, 16, 1.6], [-23.8, 9.4, 12, 1.3]], level: L0 + 0.12 }); P0.hide = P1.hide = hidden; wornSpot(GINKGO.x, GINKGO.z, GINKGO.r + 0.2); bakeMask();
  // イチョウの石の腰掛けの、石ごとの色むら
  const hues = Array.from({ length: 30 }, () => [(rand() - 0.5) * 0.04, (rand() - 0.5) * 0.045]);
  ask(courtShape, hues).use((s) => scene.add(raise(s, { outline: 0.007, material: nature(toon(0xffffff, { vertexColors: true })) })));

  // ---- 街灯。夜は灯りのにじみと足もとの明るみを重ねる ----
  for (const id of ['treeedge', 'willow', 'maple']) for (const { at: [x, , z], s = 1 } of put[id]) { if (Math.abs(x) > 66 || z > 116) continue; const r = (id === 'treeedge' ? 0.17 : 0.22) * (Array.isArray(s) ? s[0] : s); wall(x, z, r, r, z > B ? K : GROUND, 1); } // 幹は通り抜けられない
  const spots = [[-2.9, 13], [2.9, 13], [-2.9, 20], [2.9, 20], ...lamps].map(([x, z]) => warp(x, z).slice(0, 2)), all = [...garden.lampPos, ...spots].map(([x, z]) => [x, Math.abs(x) < X && z < B ? GROUND : K, z]); all.forEach(([x, h, z], i) => { add('lamp', x, h, z, i); if (Math.abs(x) < 66 && z < 116) wall(x, z, 0.02, 0.02, h, 1); });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([...all.flatMap(([x, h, z]) => [x, h + 2.7, z]), ...GAZEBOS.flatMap(([x, z]) => [x, GROUND + 3.27, z]), GREENHOUSE.x + LANTERN[0], GROUND + LANTERN[1], GREENHOUSE.z + LANTERN[2], ...CAFELAMPS.flat(), ...[...STALLS, ...STALLS2].flatMap(([x, z, yaw]) => [x + Math.sin(yaw) * 0.1, SK + 2.2, z])], 3));
  const halo = tile(64, (dx) => { const gr = dx.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.16, 'rgba(255,226,165,.85)'); gr.addColorStop(0.4, 'rgba(255,190,100,.25)'); gr.addColorStop(1, 'rgba(255,170,70,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 64, 64); });
  const lights = new THREE.Group(), lm = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, map: halo };
  const bulbs = new THREE.Points(lg, new THREE.PointsMaterial({ ...lm, size: 1.9, color: 0xfff0d0 })); bulbs.frustumCulled = false; lights.add(bulbs);
  bulbs.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.45 / length(mvPosition.xyz)), 1.0); // 灯具の枠に隠れないよう少し手前へ'); };
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...lm, color: 0xa87f4c, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }), spots.length);
  spots.forEach(([x, z], i) => pools.setMatrixAt(i, M.identity().setPosition(x, K + 0.06, z))); pools.frustumCulled = false; lights.add(pools); for (const [x, z] of GAZEBOS) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.95, 40).rotateX(-Math.PI / 2), pools.material); m.position.set(x, GROUND + 0.5, z); lights.add(m); } scene.add(lights); // あずまやの吊り灯籠
  lights.set = (v) => { lampOn.value = v; lights.visible = v > 0.02; bulbs.material.opacity = v; pools.material.opacity = v * 0.75; };
  return { put, lights }; // 落ち葉は litter.js
}
const HP = Math.PI / 2;
