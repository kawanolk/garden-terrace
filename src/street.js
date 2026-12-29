import { buildWafu } from './wafu.js';
import * as THREE from 'three';
import { toon, softRamp, Builder, raise, rng } from './toon.js';
import { nature, bench, Foliage, raiseFoliage } from './garden.js';
import { ask, early, job } from './crew.js';
import { keepIndoor, tagIndoor, pendants } from './indoor.js';
import { rosette, ironGate, stationHouse, stationCanopy, TURN, WINDOWS, FACES, facePoint } from './civic.js';
import { SK, SF, FRONT, PLAZA, AVENUE, SHOPS, STATION, STALLS, STALLS2, inShop } from './shops.js';
import { buildMarket } from './stall.js';
import { buildGableWalls } from './gablewall.js';
import { buildIvy } from './ivy.js';
import { block } from './walk.js';
import { rugMesh } from './rug.js';

// 門の外の市場の広場と、駅へ続く店の通り。店の建物はC++、屋台と家具はモデル(props.js)。ここでは石畳・看板・旗と、店内の細かい造作を作る
const HP = Math.PI / 2;
// 市場の屋台と木箱の位置 [x, z, 向き]。門から通りへ抜ける中央は空けておく
export const CRATES = [[-5.9, 36.6, 0.4], [-10.2, 44.2, 2.2], [5.9, 44.0, 3.6], [10.4, 37.0, 5.2], [-18.6, 44.6, 1.3], [18.6, 37.2, 4.1], [-14.2, 47.4, 0.2], [14.6, 51.0, 2.9]];
for (const [x, z] of [...STALLS, ...STALLS2]) block(x, z, 1.25, 1.75, SK);
for (const [x, z] of CRATES) block(x, z, 0.75, 0.75, SK, 1);

function sett() { // 石畳: 目地をずらして並べた小さな石
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(31); x.fillStyle = '#8f8a82'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const w = 64, h = 32, ox = i * w + (j % 2) * 32, v = 186 + r() * 44; x.fillStyle = `rgb(${v | 0},${v - 6 | 0},${v - 16 | 0})`; x.beginPath(); x.roundRect(ox + 2, j * h + 2, w - 4, h - 4, 5); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function sign(text, w, color) { // 看板の文字
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * 0.44 / w); const x = c.getContext('2d'), jp = /[^\x00-\xff]/.test(text);
  x.fillStyle = '#f4ead2'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = color; x.lineWidth = 3; x.strokeRect(10, 8, c.width - 20, c.height - 16);
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${jp ? 600 : 700} ${Math.round(c.height * (jp ? 0.6 : 0.5))}px ${jp ? '"Yu Mincho", "Hiragino Mincho ProN", serif' : 'Georgia, "Times New Roman", serif'}`;
  if (!jp) x.letterSpacing = '8px'; x.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const streetShape = job('street', 480, () => { // 通りの造り(out)と鉢植え(pots)、店の中の造作(fit)、電球の位置(bulbs)。乱数の順を守るため、ひと続きに作る
  const rand = rng(57), b = new Builder(), o = { outline: false }, n = new Builder();
  for (const s of [-1, 1]) { b.box(0.3, 0.36, PLAZA.z1 - PLAZA.z0, 0xe9e4da, s * PLAZA.x, SK - 0.12, (PLAZA.z0 + PLAZA.z1) / 2, o); b.box(PLAZA.x - FRONT, 0.36, 0.3, 0xe9e4da, s * (PLAZA.x + FRONT) / 2, SK - 0.12, PLAZA.z1, o); }
  // 広場のまんなかの敷石の輪と、屋台のあいだのベンチ
  rosette(b, 41); ironGate(b); stationHouse(b); stationCanopy(b); // 広場の敷石、門の扉、駅舎の扉
  for (const [x, z, yaw] of [[-3.9, 36.5, HP], [3.9, 45.5, -HP], [-12.3, 51.6, Math.PI], [12.3, 30.4, 0]]) { bench(b, x, SK, z, yaw); block(x, z, 0.6, 0.6, SK, 1); }
  // 通りの鉢植え。店の扉の両わき
  const fol = new Foliage();
  for (const a of SHOPS) for (const q of [-1, 1]) { const x = a.s * (FRONT - 0.55), z = a.z + a.w / 2 + q * 1.15; b.lathe([[0.17, 0], [0.19, 0.03], [0.245, 0.36], [0.28, 0.37], [0.285, 0.44], [0.24, 0.44], [0.23, 0.39], [0, 0.39]], 0xb06a50, x, SK, z, 20); b.cyl(0.02, 0.025, 0.3, 0x6b4a34, x, SK + 0.5, z, 6, o); fol.ball(x, SK + 0.86, z, 0.29, 0x5c9a4c, { rand, density: 2.6, leaf: 0.5, roses: a.z % 2 ? 7 : 0 }); block(x, z, 0.12, 0.12, SK, 1); }
  // ---- 店の中の造作 ----
  { const r = inShop('inn'), a = r.shop; // 畳の縁、座卓、座布団、床の間の花
    for (let v = 0.2; v < a.d; v += 1.8) { const p = r(a.w / 2, v).at; n.box(0.05, 0.006, a.w - 0.4, 0x4f5a3a, p[0], SF + 0.004, p[2], o); }
    for (let u = 0.2; u < a.w; u += 0.9) for (let k = 0; k < 4; k++) { if ((Math.round(u / 0.9) + k) % 2) continue; const p = r(u, 0.2 + k * 1.8 + 0.9).at; n.box(1.8, 0.006, 0.05, 0x4f5a3a, p[0], SF + 0.004, p[2], o); }
    const t = r(2.2, 2.3).at; n.box(0.9, 0.05, 1.5, 0x5a3a26, t[0], SF + 0.34, t[2]); for (const [dx, dz] of [[-0.38, -0.66], [0.38, -0.66], [-0.38, 0.66], [0.38, 0.66]]) n.box(0.07, 0.32, 0.07, 0x4a2f20, t[0] + dx, SF + 0.16, t[2] + dz, o);
    n.cyl(0.09, 0.07, 0.12, 0xf2efe6, t[0] + 0.1, SF + 0.43, t[2] - 0.2, 12, o); for (const [dx, dz] of [[-0.18, 0.25], [0.2, 0.4], [-0.05, -0.45]]) n.cyl(0.04, 0.035, 0.06, 0x7f9a8a, t[0] + dx, SF + 0.4, t[2] + dz, 10, o);
    for (const [dx, dz, c] of [[-0.95, -0.4, 0x8a3a44], [-0.95, 0.4, 0x3f5f8f], [0.95, -0.4, 0x3f5f8f], [0.95, 0.4, 0x8a3a44]]) n.box(0.56, 0.07, 0.56, c, t[0] + dx, SF + 0.04, t[2] + dz);
    block(t[0], t[2], 0.45, 0.75, SF); }
  { const r = inShop('onsen'), a = r.shop; // すのこ、行灯、脱衣かごの棚
    for (let i = 0; i < 11; i++) { const p = r(1.0 + i * 0.16, 2.0).at; n.box(2.2, 0.05, 0.13, 0xc49a62, p[0], SF + 0.06, p[2], o); }
    for (const [u, v] of [[0.7, a.d - 0.7], [a.w - 0.7, a.d - 0.7]]) { const p = r(u, v).at; n.box(0.34, 0.06, 0.34, 0x3a2a20, p[0], SF + 0.03, p[2], o); n.box(0.3, 0.62, 0.3, 0xffe9b8, p[0], SF + 0.37, p[2], o); n.box(0.36, 0.05, 0.36, 0x3a2a20, p[0], SF + 0.7, p[2], o); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) n.box(0.035, 0.66, 0.035, 0x3a2a20, p[0] + dx * 0.155, SF + 0.37, p[2] + dz * 0.155, o); block(p[0], p[2], 0.2, 0.2, SF); } }
  { const r = inShop('salon'), p = r(4.5, 3.8).at; n.lathe([[1.08, 0], [1.08, 0.04], [1.03, 0.055], [1.03, 0.115], [1.06, 0.125], [1.06, 0.15], [1.04, 0.165], [0.96, 0.165]], 0x6a3a26, p[0], SF, p[2], 72, o); n.cyl(1.036, 1.036, 0.012, 0xd9ab50, p[0], SF + 0.085, p[2], 72, o); n.cyl(0.97, 0.97, 0.17, 0xd8c2ae, p[0], SF + 0.087, p[2], 72, o); block(p[0], p[2], 0.9, 0.9, SF, 1); } // 試着の円い台
  // ---- 店内の造作: 天井の梁、吊り照明、壁の棚と品物、店ごとの飾り ----
  const bulbs = [], WOODS = 0x5a3a26;
  const kit = (id) => { const r = inShop(id), a = r.shop, P = (u, v) => r(u, v).at, end = a.split || a.d;
    const bx = (u, v, y, du, dv, h, col, op = o) => { const p = P(u, v); n.box(dv, h, du, col, p[0], SF + y + h / 2, p[2], op); }; // u・vは中心、yは下端
    const cy = (u, v, y, r0, r1, h, col, seg = 12) => { const p = P(u, v); n.cyl(r1, r0, h, col, p[0], SF + y + h / 2, p[2], seg, o); }; // r0: 下の半径、r1: 上の半径
    const beams = (v0, v1, col = 0x4a3426, k = 3) => { for (let i = 0; i < k; i++) bx(a.w / 2, v0 + (v1 - v0) * (i + 0.5) / k, 3.3, a.w - 0.2, 0.18, 0.2, col); };
    const lamp = (u, v, col = 0x2f4a3a, paper = false) => { bx(u, v, 2.62, 0.02, 0.02, 0.88, 0x2a2a2e); // 吊り照明。paperは紙の提灯
      if (paper) { const p = P(u, v), q = []; for (let i = 0; i <= 36; i++) { const t = i / 36, y = t * 0.42, e = Math.min(1, Math.sin(Math.PI * (0.13 + t * 0.74)) * 1.12); q.push([0.2 * e * (1 - 0.045 * Math.abs(Math.cos(i * Math.PI / 4))), y]); } n.lathe(q, 0xfff0cf, p[0], SF + 2.2, p[2], 28, o); pendants.push([p[0], SF + 2.4, p[2], 1]); for (const [y, h] of [[2.17, 0.045], [2.605, 0.045]]) cy(u, v, y, 0.105, 0.105, h, 0x2a2a2e, 24); } // 骨の入った紙の提灯
      else { cy(u, v, 2.42, 0.24, 0.07, 0.2, col, 16); bulbs.push([...P(u, v), SF + 2.4]); pendants.push([P(u, v)[0], SF + 2.36, P(u, v)[2], 0]); } };
    // 壁に付けた棚板と品物。sideは 'n'(北の壁) 's'(南の壁) 'b'(奥の壁)、a0〜a1は壁に沿った範囲
    const shelf = (side, a0, a1, y, pal, kind = 'mix') => { const along = side === 'b', off = side === 'n' ? 0.24 : side === 's' ? a.w - 0.24 : end - 0.24, m = (a0 + a1) / 2, len = a1 - a0;
      const put = (t, y0, du, dv, h, col, op) => along ? bx(t, off, y0, du, dv, h, col, op) : bx(off, t, y0, dv, du, h, col, op), rnd = (t, y0, r0, r1, h, col) => along ? cy(t, off, y0, r0, r1, h, col, 10) : cy(off, t, y0, r0, r1, h, col, 10);
      put(m, y, len, 0.27, 0.04, WOODS); for (const t of [a0 + 0.12, a1 - 0.12]) put(t, y - 0.16, 0.04, 0.2, 0.16, 0x3a2a20);
      for (let t = a0 + 0.14; t < a1 - 0.1;) { const q = rand(), col = pal[(rand() * pal.length) | 0];
        if (kind === 'hat') { rnd(t + 0.12, y + 0.04, 0.2, 0.2, 0.025, col); rnd(t + 0.12, y + 0.06, 0.11, 0.1, 0.11, col); t += 0.56; }
        else if (kind === 'bottle' || (kind === 'mix' && q < 0.45)) { const h = 0.1 + rand() * 0.1; rnd(t, y + 0.04, 0.045, 0.045, h, col); rnd(t, y + 0.04 + h, 0.018, 0.018, 0.04, 0x2a2a2e); t += 0.13 + rand() * 0.05; }
        else if (kind === 'tin' || (kind === 'mix' && q < 0.75)) { const h = 0.14 + rand() * 0.08; rnd(t + 0.02, y + 0.04, 0.07, 0.07, h, col); rnd(t + 0.02, y + 0.04 + h, 0.072, 0.072, 0.02, 0xd9c9a0); t += 0.2 + rand() * 0.06; }
        else { const k = 2 + ((rand() * 4) | 0); for (let i = 0; i < k; i++) put(t + 0.08, y + 0.04 + i * 0.035, 0.18 + rand() * 0.04, 0.2, 0.033, pal[(rand() * pal.length) | 0]); t += 0.28; } } };
    const pile = (u, v, k, pal) => { for (let i = 0; i < k; i++) { const p = P(u, v); n.box(0.2 + rand() * 0.04, 0.045, 0.28 + rand() * 0.05, pal[(rand() * pal.length) | 0], p[0], SF + 0.023 + i * 0.045, p[2], { r: [0, rand() * 0.5, 0], ...o }); } };
    return { r, a, P, bx, cy, beams, lamp, shelf, pile, end }; };
  const CUPS = [0xf4efe4, 0xe9dcc8, 0x9fb7c9, 0xc98a6a, 0x6f8f6a], BOOKS = [0x8a2a3a, 0x27406a, 0x3d7a58, 0xd9b45a, 0x5a3a26, 0xe9dcc8], INKS = [0x27406a, 0x2e5a44, 0x8a2a3a, 0x3a2a4a, 0x1f1f28], OILS = [0xb9782e, 0x8a6aa8, 0xd9a45a, 0x6a3f66, 0xe6d5e2], TEAS = [0x3d6a4a, 0x8a2a3a, 0x1f3a5a, 0xd9b45a, 0x6a5238], HATS = [0xf0e6d8, 0x5a1f2a, 0x27406a, 0xd9b45a, 0xcfa8b8];
  { const k = kit('cafe'); k.beams(0.4, 7.2); k.beams(7.9, 12.3, 0x4a3426, 2); for (const [u, v] of [[6.0, 3.5], [6.0, 5.3], [1.9, 2.0], [1.9, 5.0]]) k.lamp(u, v, 0x6f4a8c); for (const u of [1.7, 4.5, 7.3]) k.lamp(u, 10.4, 0x2f4a3a);
    k.shelf('s', 3.0, 6.2, 1.55, CUPS); k.shelf('s', 3.0, 6.2, 2.0, CUPS, 'tin'); k.pile(1.7, 11.6, 0, BOOKS);
    k.bx(0.14, 5.7, 1.15, 0.06, 1.5, 1.0, 0x3a2a20); k.bx(0.18, 5.7, 1.21, 0.02, 1.38, 0.88, 0x2e3a34); for (let i = 0; i < 5; i++) k.bx(0.2, 5.25 + (i % 2) * 0.15 + 0.3, 1.92 - i * 0.14, 0.01, 0.5 + (i % 3) * 0.2, 0.03, 0xe9e4da); // 黒板のメニュー
    k.bx(3.2, 0.2, 1.55, 0.5, 0.03, 0.3, 0xf4ead2); k.bx(3.2, 0.22, 1.63, 0.36, 0.01, 0.14, 0x8a2a3a); } // 閉店の看板
  { const k = kit('books'); k.beams(0.4, 7.2); k.lamp(4.5, 2.2); k.lamp(4.5, 5.6); k.lamp(1.9, 3.9); k.lamp(7.1, 3.9); k.pile(2.3, 0.9, 5, BOOKS); k.pile(2.75, 1.05, 3, BOOKS); k.pile(7.5, 6.6, 6, BOOKS); k.pile(1.4, 6.7, 4, BOOKS); }
  { const k = kit('pens'); k.beams(0.4, 7.2); k.lamp(4.5, 2.6, 0x2e5a44); k.lamp(4.5, 5.4, 0x2e5a44); k.lamp(1.9, 4.2, 0x2e5a44); k.lamp(7.1, 4.2, 0x2e5a44); k.shelf('n', 6.05, 7.3, 1.5, INKS, 'bottle'); k.shelf('n', 6.05, 7.3, 1.95, BOOKS, 'stack'); k.shelf('s', 5.3, 7.1, 1.5, BOOKS, 'stack'); k.shelf('s', 5.3, 7.1, 1.95, INKS, 'bottle');
    for (let i = 0; i < 6; i++) { k.cy(1.3 + i * 0.22, 0.26, 0.62, 0.012, 0.012, 0.16, INKS[i % 5], 6); k.cy(6.3 + i * 0.22, 0.26, 0.62, 0.012, 0.012, 0.16, INKS[(i + 2) % 5], 6); } } // 窓際の万年筆
  { const k = kit('aroma'); k.beams(0.4, 7.2, 0xcbb3c6); k.shelf('s', 3.05, 4.45, 1.95, OILS, 'bottle'); k.shelf('s', 3.05, 4.45, 2.35, OILS, 'bottle'); k.shelf('n', 1.0, 3.0, 1.7, OILS, 'bottle'); k.lamp(1.9, 2.2, 0x9a78b8); k.lamp(7.0, 5.4, 0x9a78b8);
    for (const v of [1.65, 4.05, 6.45]) for (let u = 1.2; u < 8; u += 0.75) { if (rand() < 0.3) continue; const c = [0x8f7fb8, 0xc9a3b0, 0xc4b68a, 0x9a8fb0][(rand() * 4) | 0], du = (rand() - 0.5) * 0.3; for (const [a, b] of [[0, 0], [0.05, 0.03], [-0.04, 0.04]]) { k.cy(u + du + a, v + b, 3.0, 0.035, 0.012, 0.16, c, 6); k.cy(u + du + a, v + b, 3.16, 0.008, 0.008, 0.14, 0x8a7a5a, 4); } } } // 梁から吊るしたドライフラワー
  { const k = kit('salon'); k.beams(0.4, 7.2, 0x4a2a2a); k.shelf('n', 6.05, 7.3, 1.9, HATS, 'hat'); k.shelf('s', 2.6, 4.0, 1.9, HATS, 'hat'); k.shelf('s', 5.7, 7.1, 1.6, HATS, 'stack'); k.lamp(1.8, 1.8, 0x8a2a3a); k.lamp(7.2, 5.8, 0x8a2a3a); }
  { const k = kit('wagashi'); k.beams(0.4, 7.2); k.lamp(2.4, 2.2, 0, true); k.lamp(6.6, 2.2, 0, true); k.lamp(4.5, 5.6, 0, true); k.shelf('s', 3.0, 4.5, 1.55, TEAS, 'tin'); k.shelf('s', 3.0, 4.5, 2.0, TEAS, 'tin'); } // のれんと品書きは wafu.js
  { const k = kit('onsen'), a = k.a; k.beams(0.4, 7.2, 0x5a4630); k.lamp(2.2, 2.4, 0, true); k.lamp(2.2, 5.2, 0, true); // 奥の竹垣は wafu.js
    for (const [u, v] of [[3.3, 2.2], [3.3, 3.0]]) { k.bx(u, v, 0, 0.34, 0.3, 0.05, 0xc49a62); k.bx(u, v, 0.2, 0.36, 0.32, 0.04, 0xc49a62); for (const q of [-1, 1]) k.bx(u + q * 0.15, v, 0.05, 0.03, 0.3, 0.15, 0xb08850); k.cy(u + 0.5, v + 0.1, 0, 0.13, 0.16, 0.17, 0xc49a62, 12); k.cy(u + 0.5, v + 0.1, 0.06, 0.165, 0.165, 0.02, 0x8a6a3a, 12); } } // 洗い場の腰掛けと手桶
  { const k = kit('inn'), a = k.a; k.beams(0.4, 7.2, 0x4a3a2a); k.lamp(4.5, 2.6, 0, true); k.lamp(4.5, 5.4, 0, true); } // 床の間は wafu.js
  return { out: b.shape(0.007), pots: fol.shape(), fit: n.shape(0.004), bulbs };
});
early(streetShape);
export function buildStreet(scene, glow) {
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  // ---- 石畳 ----
  const slab = (w, d, x, z) => { const t = sett(); t.repeat.set(w / 2.4, d / 2.4); const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), nature(new THREE.MeshToonMaterial({ map: t, gradientMap: softRamp }))); m.position.set(x, SK - 0.14, z); m.receiveShadow = true; scene.add(m); };
  slab(PLAZA.x * 2, PLAZA.z1 - PLAZA.z0, 0, (PLAZA.z0 + PLAZA.z1) / 2); slab(FRONT * 2, AVENUE.z1 - AVENUE.z0, 0, (AVENUE.z0 + AVENUE.z1) / 2); slab(20, 8, 0, AVENUE.z1 + 4); // 駅前
  buildMarket(scene, CRATES); const made = ask(streetShape);
  made.use(({ out, pots }) => { const m = nature(toon(0xffffff, { vertexColors: true })); m.shadowSide = THREE.FrontSide; scene.add(raise(out, { outline: 0.007, material: m }), raiseFoliage(pots)); }); // 影は表の面で描く。裏の面だと、軒のすぐ下に縞が出る
  buildGableWalls(scene); buildIvy(scene);
  // 突き出し看板の両面に、店の頭文字と飾り枠
  for (const a of SHOPS) { const c = document.createElement('canvas'); c.width = 208; c.height = 176; const x = c.getContext('2d'), k = hex(a.front); x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 208, 176); x.strokeStyle = k; x.lineWidth = 5; x.strokeRect(10, 10, 188, 156); x.lineWidth = 2; x.strokeRect(18, 18, 172, 140); x.fillStyle = k; x.font = '600 104px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a.sign.trim()[0], 104, 88); x.fillRect(44, 142, 120, 3);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const mt = nature(new THREE.MeshToonMaterial({ map: t, gradientMap: softRamp, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); // 板とのすき間が数mmなので、遠くで板とちらつかないよう手前に寄せる
    for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.44), mt); m.position.set(a.s * (FRONT - 0.64), SF + 4.16, a.z + (q > 0 ? 0.593 : 0.467)); if (q < 0) m.rotation.y = Math.PI; scene.add(m); } }
  // ---- 看板 ----
  for (const a of SHOPS) { const w = a.w - 0.9, m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.44), nature(new THREE.MeshToonMaterial({ map: sign(a.sign, w, hex(a.front)), gradientMap: softRamp, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }))); m.position.set(a.s * (FRONT - 0.276), SF + 3.18, a.z + a.w / 2); m.rotation.y = -a.s * HP; scene.add(m); }
  // ---- 通りに渡した三角旗 ----
  { const P = [], C = [], col = new THREE.Color(), tints = [0xe8798f, 0xf2d36b, 0x7fb6d9, 0xf4f0ea, 0x8fc27a, 0xb08fd0], ropes = [];
    for (const [z0, z1] of [[64.5, 68], [73, 77.5], [90, 95], [99.5, 103]]) { const N = 15, pt = (t) => new THREE.Vector3((t * 2 - 1) * (FRONT - 0.3), SF + 5.35 - Math.sin(t * Math.PI) * 0.85, z0 + (z1 - z0) * t), line = [];
      for (let i = 0; i <= N * 2; i++) line.push(pt(i / (N * 2))); ropes.push(line);
      for (let i = 0; i < N; i++) { const a = pt((i + 0.18) / N), c = pt((i + 0.82) / N), m = a.clone().add(c).multiplyScalar(0.5); col.setHex(tints[(i + (z0 | 0)) % tints.length]); P.push(a.x, a.y, a.z, c.x, c.y, c.z, m.x, m.y - 0.5, m.z); for (let k = 0; k < 3; k++) C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const flags = new THREE.Mesh(g, nature(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false })); flags.castShadow = true; scene.add(flags);
    for (const l of ropes) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(l), new THREE.LineBasicMaterial({ color: 0x4a3a30 }))); }
  // ---- 店の中の敷物 ----
  const rug = (r, u, v, w, d, col, star) => { const p = r(u, v).at, m = rugMesh(d, w, col, star); m.position.set(p[0], SF + 0.012, p[2]); tagIndoor(m); scene.add(m); };
  { const r = inShop('books'); rug(r, 4.5, 3.9, 3.2, 2.2, 0x2f4f86, 1); } // 星柄の青いラグ
  rug(inShop('aroma'), 4.5, 3.6, 3.4, 2.4, 0xcdb6dc); rug(inShop('salon'), 4.5, 3.8, 4.2, 3.0, 0x8a2a3a); rug(inShop('cafe'), 4.5, 10.0, 6.4, 1.6, 0x6f8f6a); rug(inShop('pens'), 4.5, 4.4, 3.0, 1.8, 0x3d7a58);
  made.use(({ fit, bulbs }) => {
  if (bulbs.length) { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), bulbs.length), M4 = new THREE.Matrix4(); bulbs.forEach(([x, , z, y], i) => im.setMatrixAt(i, M4.makeTranslation(x, y, z))); im.frustumCulled = false; tagIndoor(im); scene.add(im); }
  const g = raise(fit, { outline: 0.004, material: keepIndoor(toon(0xffffff, { vertexColors: true })) }); tagIndoor(g); scene.add(g);
  });
  buildWafu(scene); made.use(() => { shopLights(scene, glow); pendants.push([-9.1, 2.6, 75.5, 0.8], [9.3, 2.5, 92.5, 0.8]); }); /* アロマ工房と試着サロンのシャンデリア(props.js)の光 */
}

// 夜の店の明かり: 窓の中の暖かい光と、石畳にこぼれる光。強さは屋敷の窓と同じ値(env.js)で昼は消える
function shopLights(scene, glow) {
  const P = [], C = [], U = [], S = [], rand = rng(83), TOP = SF + 3.6, WARM = [[1, 0.74, 0.44], [1, 0.82, 0.56], [1, 0.66, 0.36], [0.92, 0.86, 0.7]];
  const quad = (v, col, str, uv, want) => { const e = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], f = [v[3][0] - v[0][0], v[3][1] - v[0][1], v[3][2] - v[0][2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const i of n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); C.push(...col); S.push(str); U.push(...uv[i]); } };
  const FLAT = [[0.5, 0], [0.5, 0], [0.5, 0], [0.5, 0]], POOL = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const q of SHOPS) {
    const at = (u, v) => [q.s * (FRONT + v), q.z + u], c = q.w / 2, mid = at(c, q.d / 2), col = WARM[SHOPS.indexOf(q) % 3];
    // 窓の内側に立てる光の面。a→bは壁に沿った2点、inは壁から内側への寄せ
    const pane = (a, b, y0, y1, str, k = col) => quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], k, str, FLAT, [(a[0] + b[0]) / 2 - mid[0], 0, (a[1] + b[1]) / 2 - mid[1]]); // 外から見たときだけ光る
    const pool = (u0, u1, len, str) => { const a = at(u0, -0.3), b = at(u1, -0.3), e = at(u1 + 0.5, -len), f = at(u0 - 0.5, -len); quad([[a[0], SK + 0.03, a[1]], [b[0], SK + 0.03, b[1]], [e[0], SK + 0.03, e[1]], [f[0], SK + 0.03, f[1]]], col, str, POOL, [0, 1, 0]); };
    for (const [u0, u1] of [[0.8, c - 1.3], [c + 1.3, q.w - 0.8]]) { pane(at(u0, 0.11), at(u1, 0.11), SF + 0.62, SF + 2.6, 0.28); pool(u0 - 0.3, u1 + 0.3, 4.2, 0.5); } // 飾り窓
    pane(at(c - 0.7, 0.03), at(c + 0.7, 0.03), SF + 2.52, SF + 2.84, 0.6); pool(c - 0.9, c + 0.9, 3.4, 0.42); // 扉の上の欄間と、戸口からの光
    const up = (a, b) => { if (rand() < 0.68) pane(a, b, TOP + 0.8, TOP + 2.3, 0.55 + rand() * 0.4, WARM[(rand() * 4) | 0]); }; // 2階は灯っている窓とそうでない窓
    for (let i = 0; i < 3; i++) { const u = q.w * (i + 0.5) / 3; up(at(u - 0.6, 0.2), at(u + 0.6, 0.2)); }
    for (const [ex, u, inn] of [[q.e0, 0, 1], [q.e1, q.w, -1]]) if (ex <= 0) for (const t of [0.3, 0.7]) { let v = q.d * t; if (q.split > 0 && Math.abs(v - q.split) < 1.2) v = q.split + 1.6; // 角に出ている側の窓
      pane(at(u + inn * 0.12, v - 0.7), at(u + inn * 0.12, v + 0.7), SF + 1.0, SF + 2.8, 0.34); up(at(u + inn * 0.2, v - 0.6), at(u + inn * 0.2, v + 0.6)); }
    for (const t of [0.27, 0.73]) pane(at(q.w * t - 0.7, q.d - 0.12), at(q.w * t + 0.7, q.d - 0.12), SF + 1.0, SF + 2.8, 0.3); // 裏の窓
  }
  for (const [x, z, yaw] of [...STALLS, ...STALLS2]) { // 屋台: まわりの石畳にこぼれる灯り
    const k = WARM[(rand() * 3) | 0], y = SK + 0.03; void yaw;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) quad([[x - dz * 0.9, y, z - dx * 0.9], [x + dz * 0.9, y, z + dx * 0.9], [x + dx * 3.4 + dz * 2.4, y, z + dz * 3.4 + dx * 2.4], [x + dx * 3.4 - dz * 2.4, y, z + dz * 3.4 - dx * 2.4]], k, 0.34, POOL, [0, 1, 0]);
  }
  { // 駅舎: 入口前の石畳にこぼれる光(窓の明かりはモデルの絵柄から灯す)
    const z = STATION.z, k = WARM[1], v = (x0, x1, y0, y1, zz, str) => quad([[x0, SK + y0, zz], [x1, SK + y0, zz], [x1, SK + y1, zz], [x0, SK + y1, zz]], k, str, FLAT, [0, 0, -1]);
    void v; const both = (q, c, s, u, n) => { quad(q, c, s, u, n); quad(q.map(([x, y, zz]) => [2 * TURN.x - x, y, 2 * TURN.z - zz]), c, s, u, [-n[0], n[1], -n[2]]); }; // 正面と、半回転させた裏
    // 駅舎の窓: 模型の窓のくぼみに合わせて、桟で区切った小さな光の面を並べる(位置は模型を測った値)
    const cells = (x0, x1, y0, y1, zz, nx, ny, str, arch) => { const w = (x1 - x0) / nx, h = (y1 - y0) / ny, gp = 0.05;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const top = arch && j === ny - 1, a = x0 + i * w + gp + (top && i === 0 ? w * 0.3 : 0), b = x0 + (i + 1) * w - gp - (top && i === nx - 1 ? w * 0.3 : 0), c = y0 + j * h + gp, d = y0 + (j + 1) * h - gp - (top ? h * 0.25 : 0);
        both([[a, c, zz], [b, c, zz], [b, d, zz], [a, d, zz]], WARM[(i + j) % 2], str * (0.8 + 0.2 * ((i * 3 + j * 5) % 3)), FLAT, [0, 0, -1]); } };
    for (const w of WINDOWS) { const n = FACES[w.f].n, nx = w.r > 0.8 ? 3 : 2, D = -0.075, W = (2 * w.r - 0.1) / nx, H = (w.y1 - w.y0) / 4, put = (q, i, str) => (w.f === 'front' ? both : quad)(q.map(([u, y]) => facePoint(w.f, u, y, D)), WARM[i % 2], str, FLAT, [n[0], 0, n[1]]);
      for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) { const a = w.u - w.r + 0.05 + i * W + 0.035, c = a + W - 0.07, e = w.y0 + j * H + 0.035, f = e + H - 0.07; put([[a, e], [c, e], [c, f], [a, f]], i + j, 0.32 + 0.08 * ((i * 3 + j * 5) % 3)); }
      const r0 = w.r * 0.36 + 0.03, r1 = w.r - 0.08; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const e = (r, k) => { const g = 0.028 / r, t = i * Math.PI / 6 + g + (Math.PI / 6 - 2 * g) * k / 3; return [w.u + Math.cos(t) * r, w.y1 + Math.sin(t) * r + 0.02]; }; put([e(r0, j), e(r1, j), e(r1, j + 1), e(r0, j + 1)], i, 0.4); } } // アーチ窓は桟の間ごとに灯す
    for (const [a, b] of [[1.36, 1.94], [0.54, 1.12], [-0.24, 0.34], [-1.06, -0.48]]) cells(a, b, SK + 1.26, SK + 3.08, STATION.z - 3.72, 1, 3, 0.3, false); /* 扉はガラスの所だけ光らせる */ cells(-1.13, 2.01, SK + 3.44, SK + 4.06, STATION.z - 3.72, 4, 1, 0.3, false);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const e = (r, a) => [0.44 + Math.cos(a) * r, SK + 4.62 + Math.sin(a) * r, STATION.z - 3.72], g = 0.035, w = Math.PI / 6, A = (r, k) => i * w + g / r + (w - 2 * g / r) * k / 4; // 半円窓は桟の間の扇形ごとに灯す
      both([e(0.67, A(0.67, j)), e(1.55, A(1.55, j)), e(1.55, A(1.55, j + 1)), e(0.67, A(0.67, j + 1))], WARM[i % 2], 0.45, FLAT, [0, 0, -1]); } // 扉のガラスと、その上の半円窓
    quad([[-1.6, SK + 0.03, z - 7.6], [1.6, SK + 0.03, z - 7.6], [3.4, SK + 0.03, z - 13], [-3.4, SK + 0.03, z - 13]], k, 0.5, POOL, [0, 1, 0]);
  }
  // 棟の廊下と裏の回廊の吊り灯の球(器具の位置はcpp/estate.cppと同じ)。床と壁を照らす光はestate.jsのlampAt()
  const globes = [];
  for (const [sx, L] of [[1, 36], [-1, 24]]) for (let st = 0; st < 2; st++) for (let b = 0; b < L / 6; b++) {
    const x = sx * 20.8, z = -70.6 - (b + 0.5) * 6, yf = 0.46 + st * 5.04, yl = yf + 3.86; globes.push([x, yl, z]);
  }
  for (const [x, st] of [[-6.2, 0], [0, 0], [6.2, 0], [12.4, 0], [-12.4, 1], [-6.2, 1], [0, 1], [6.2, 1], [12.4, 1]]) { // 裏の回廊の吊り灯
    const z = -71.8, yf = 0.46 + st * 5.04, yl = yf + (st ? 3.86 : 4.0); globes.push([x, yl, z]);
  }
  for (const [sx, L] of [[1, 36], [-1, 24]]) for (let st = 0; st < 2; st++) for (let b = 0; b < L / 6; b++) globes.push([sx * 25, 0.46 + st * 5.04 + 3.72, -70.6 - (b + 0.5) * 6, 1.35]); // 部屋の吊り灯の球
  { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), globes.length), M4 = new THREE.Matrix4(); globes.forEach(([x, y, z, k = 1], i) => im.setMatrixAt(i, M4.makeScale(k, k, k).setPosition(x, y, z))); im.frustumCulled = false; scene.add(im);
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute([...globes, ...pendants].flatMap(([x, y, z]) => [x, y, z]), 3)); // 灯った球のまわりのにじみ
    const hm = new THREE.ShaderMaterial({ uniforms: { uGlow: glow, uH: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uH; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); p.z += 0.25; gl_Position = projectionMatrix * p; gl_PointSize = min(1.15 * projectionMatrix[1][1] * uH * 0.5 / max(gl_Position.w, 0.1), 900.0); }',
      fragmentShader: 'uniform float uGlow; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = (0.34 * pow(1.0 - r, 2.2) + 0.7 * smoothstep(0.34, 0.12, r)) * min(uGlow, 1.5) / 1.5; gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a, 1.0); }' }), H = new THREE.Points(hg, hm), v2 = new THREE.Vector2(); H.onBeforeRender = (r) => { const t = r.getRenderTarget(); hm.uniforms.uH.value = t ? t.height : r.getDrawingBufferSize(v2).y; hm.uniformsNeedUpdate = true; }; H.frustumCulled = false; H.renderOrder = 2; scene.add(H); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('str', new THREE.Float32BufferAttribute(S, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uGlow: glow }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float str; attribute vec3 color; varying vec3 vC; varying vec2 vU; varying float vS; void main(){ vC = color; vU = uv; vS = str; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGlow; varying vec3 vC; varying vec2 vU; varying float vS; void main(){ float a = vS * pow(max(1.0 - vU.y, 0.0), 2.0) * sin(3.14159 * vU.x) * min(uGlow, 1.6); if (a < 0.002) discard; gl_FragColor = vec4(vC * a, 1.0); }' }));
  m.renderOrder = 1; scene.add(m); return m;
}
