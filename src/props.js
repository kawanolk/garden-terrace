import { seat } from './seats.js';
import { SLATES } from './gable.js';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared, softRamp, neonPower, outlineMaterial, addSmoothNormals, rng } from './toon.js';
import { urn } from './urn.js';
import { GROUND, TZ, snow, season, SEASON, winterSwap, nature, leafGeometry, leafMat, GREENHOUSE as GH, ROOFED, TOPSIDE, TOPSIDE_FN, LEAFLAYER, leafTexture } from './garden.js';
import { toon } from './toon.js';
import { PORCH } from './front.js';
import { ROOMS } from './beds.js';
import { buildContacts, stain } from './contact.js';
import { HALL as H, COLUMNS, ROOM_WINDOWS } from './hall.js';
import { keepIndoor, tagIndoor } from './indoor.js';
import { block } from './walk.js';
import { SK, STATION, inShop } from './shops.js';
import { buildPiano } from './piano.js';
import { buildChandeliers } from './chandelier.js';
import { NEXT, ask, fast, job, settled } from './crew.js';
import { bring } from './haul.js';
import { stuff } from './stuff.js';
import { lamp } from './lamp.js';
import { dress, NEWTOWN, TINTS } from './townhouse.js';
import { OFFICES, ROOMS as OFFICE_ROOMS } from './office.js';
const MAKE = { urn, lamp }; // 模型の代わりに形から作る小物。置き方と描き方は模型と同じ
const BUILT = { ...NEWTOWN, ...OFFICES }; // 模型を使わず、形から作る建物

const F = H.floor, U = F + H.upper, HP = Math.PI / 2, tea = [3.7, 0, -1.35 + TZ];
const around = (a, d) => ({ at: [tea[0] + Math.sin(a) * d, 0, tea[2] + Math.cos(a) * d], yaw: a + Math.PI });
const both = (f) => [1, -1].map(f), xw = H.x - 0.14, off = (d) => H.z0 - d;
// 庭木の位置[x, z, 大きさ]。左右対称に植え、向きと大きさを少しずつ変える
export const TREES = [[11.5, -3.2, 1], [17.5, -9, 1.25], [18.5, -17, 1.35], [24, -25, 1.6], [13, 4, 1.2], [27, -13, 1.5], [29, -40, 1.8], [33, -27, 1.8], [15, -30, 1.4], [20, -37, 1.5], [12, 15, 1.3]]
  .flatMap(([x, z, s], i) => [-1, 1].map((d) => ({ at: [d * x, GROUND, z], s: s * (1 + 0.08 * Math.sin(i * 5 + d)), yaw: i * 2.1 + d })));
{ let q = 7; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); let n = 0;
  while (n < 74) { const x = (r() * 2 - 1) * 61, z = -124 + r() * 144, ax = Math.abs(x);
    if ((ax < 31 && z > -120 && z < -38) || (ax < 36 && z > -46) || Math.hypot(x, z + 104) < 21 || Math.hypot(ax - 26, z - 11) < 10 || (z < -40 && Math.abs(Math.hypot(x / 34, (z + 62) / 25) - 1) < 0.14) || (ax > 27 && ax < 39 && z > -52 && z < -16) || Math.hypot(ax - 46, z + 20) < 14 || (ax > 37 && ax < 55 && z > -38 && z < -2) || (x > -62 && x < -12 && z > -114 && z < -92) || Math.hypot(ax - 44, z + 72) < 13) continue;
    let s = 1.3 + r() * 0.7, px = x; if (ax < 38 && z > -114 && z < -63) { px = Math.sign(x) * Math.max(ax, 34); s = Math.min(s, (Math.abs(px) - 28.9) / 4.1); } // 棟のわきの木は、枝葉が壁を抜けて部屋に入らない大きさにする
    const skip = [[-10.5, -118.6], [11, -118.2], [17.2, -111.5], [-17.6, -96.4]].some(([a, b]) => Math.hypot(px - a, z - b) < 5) || (ax < 23 && z < -119.4); // 柳と重なる木、裏の小道に乗る木は植えない
    TREES.push({ at: [px, GROUND, z], s, yaw: r() * 6.28, skip }); n++; } }
// 庭木の種類。前庭は左右で同じ木を植え、奥の林は混ぜる
const KIND = (i) => ['tree', 'lime', 'oak', 'tree', 'birch', 'lime', 'oak', 'tree', 'lime'][i % 9], WOOD = { tree: [], lime: [], oak: [], birch: [] };
TREES.forEach((t, i) => { if (t.skip) return; const kind = KIND(i < 22 ? i >> 1 : i), r = (kind === 'oak' ? 0.36 : 0.17) * t.s; WOOD[kind].push(t); block(t.at[0], t.at[2], r, r, GROUND, 1); }); // 幹は通り抜けられない
// 屋敷は外見だけの模型なので、塔より奥を引き伸ばして館内がおさまる深さにする
const VILLA = { k: 32, y: -3.35, z: -51.74, cut: -53.34, deep: 1.88 };
// 模型。fitは仕上がりの寸法(m)、tallは縦の倍率、正面は+Z、足元の中心が基準。inは館内、passは通り抜けられるもの、litは夜に灯る窓
const E5 = [[-3.75], [-7.05], [-10.35]].map(([d]) => H.z0 + d);
const PROPS = [
  { id: 'mansion', scale: 40, put: [{ at: [0.12, GROUND, -55.3] }], snowy: true, glow: true, leafy: { n: 7200, size: 0.27, per: 2 } },
  { id: 'fountain', tint: 1.28, fit: ['x', 5.2], put: [{ at: [0, GROUND, -13] }], snowy: true, line: 0.004 },
  { id: 'treebare', file: 'treenear', like: 'tree', part: 'stem', hue: [0.78, 0.8, 0.84], scale: 5.61, snowy: true }, { id: 'treetwig', file: 'treenear', like: 'tree', part: 'twigs', winterOnly: true, hue: [0.78, 0.8, 0.84], scale: 5.61, snowy: true }, { id: 'treeedgebare', file: 'treeedge', like: 'treeedge', part: 'stem', hue: [0.78, 0.8, 0.84], scale: 6.1, snowy: true, far: true }, { id: 'treeedgetwig', file: 'treeedge', like: 'treeedge', part: 'twigs', winterOnly: true, hue: [0.78, 0.8, 0.84], scale: 6.1, snowy: true, far: true }, { id: 'treelowbare', file: 'treebare', like: 'treelow', part: 'trunk', hue: [0.78, 0.8, 0.84], scale: 6.1, snowy: true, far: true }, { id: 'treelowtwig', file: 'treebare', like: 'treelow', part: 'boughs', winterOnly: true, hue: [0.78, 0.8, 0.84], scale: 6.1, snowy: true, far: true }, { id: 'willowbare', like: 'willow', part: 'stem', fit: ['y', 6.9], snowy: true }, { id: 'willowtwig', file: 'willowbare', like: 'willow', part: 'twigs', winterOnly: true, fit: ['y', 6.9], snowy: true }, { id: 'maplebare', like: 'maple', part: 'stem', fit: ['y', 4.9], snowy: true }, { id: 'mapletwig', file: 'maplebare', like: 'maple', part: 'twigs', winterOnly: true, fit: ['y', 4.9], snowy: true }, // 柳と楓は幹と枝を一年中使い、葉のある木からは葉だけを使う(boughs)。ほかは 冬だけ見せる裸木。葉のある木は冬に隠す(swap)
  { id: 'limebare', like: 'lime', part: 'stem', fit: ['y', 6.6], snowy: true }, { id: 'limetwig', file: 'limebare', like: 'lime', part: 'twigs', winterOnly: true, fit: ['y', 6.6], snowy: true }, { id: 'oakbare', like: 'oak', winterOnly: true, part: 'out', fit: ['y', 5.76], snowy: true }, { id: 'oaktrunkbare', file: 'oakbare', like: 'oak', part: 'in', fit: ['y', 5.76], snowy: true }, // 葉の内側に収まる幹と枝は一年中、外へ出る枝先は冬だけ見せる,
  // 画像から作ってリトポロジーした庭木: 菩提樹、樫、白樺。冬は同じ場所の裸木に入れ替わる
  { id: 'birchbare', like: 'birch', part: 'stem', fit: ['y', 6.4], snowy: true }, { id: 'birchtwig', file: 'birchbare', like: 'birch', part: 'twigs', winterOnly: true, fit: ['y', 6.4], snowy: true },
  { id: 'lime', crown: true, swap: true, boughs: 0.9, bare: 30, fit: ['y', 6.6], put: WOOD.lime, snowy: true, sway: true, leafy: { n: 2100, size: 0.42, per: 2, on: 'limebare', more: 700 } }, { id: 'oak', crown: true, swap: true, bare: 30, fit: ['y', 5.6], put: WOOD.oak, snowy: true, sway: true, leafy: { n: 2600, size: 0.42, per: 2 } }, { id: 'birch', crown: true, low: 0.36, swap: true, boughs: 2.3, bare: 26, fit: ['y', 6.4], put: WOOD.birch, snowy: true, sway: true, leafy: { n: 1300, size: 0.36, per: 2, on: 'birchbare', more: 1100 } },
  { id: 'tree', crown: true, swap: true, boughs: 0.8, bare: 30, scale: 5.61, put: WOOD.tree, snowy: true, sway: true, leafy: { n: 2300, size: 0.42, per: 2 } },
  // treeedge = 塀ぎわと通りの、近くまで寄れる木(模型は treelow と同じ葉、幹は細かい裸木)
  { id: 'treelow', crown: true, swap: true, boughs: 0.8, bare: 14, soft: true, scale: 6.1, snowy: true, far: true, leafy: { n: 700, size: 0.62, per: 2 } }, { id: 'treeedge', file: 'treelow', crown: true, swap: true, boughs: 0.8, bare: 14, soft: true, scale: 6.1, snowy: true, far: true, leafy: { n: 700, size: 0.62, per: 2 } },
  { id: 'ginkgobare', hue: [1.38, 1.08, 0.8], fit: ['y', 10.8], snowy: true, line: 0.006, put: [] }, { id: 'ginkgo', bare: 46, hollow: true, cut: 0.19, fall: true, scale: 10.81, snowy: true, sway: true, put: [], leafy: { n: 5600, size: 0.58, per: 2, gold: true } }, { id: 'willow', swap: true, boughs: 1.0, bare: 34, fit: ['y', 7.4], snowy: true, sway: true, put: [], leafy: { n: 2100, size: 0.52, per: 1, hang: true } }, { id: 'maple', swap: true, boughs: 1.75, bare: 26, cut: 0.19, fall: true, fit: ['y', 5.4], snowy: true, sway: true, put: [], leafy: { n: 1500, size: 0.42, per: 2 } }, { id: 'bridge', fit: ['x', 6.4], snowy: true, line: 0.006, put: [] }, // 中庭のイチョウ、川辺の柳、小川の楓と石橋(置き場所は town.js)
  { id: 'lemontree', fit: ['y', 2.5], line: 0.004, put: [[-2.75, -11.6, 0.3, 1], [-2.75, -9.2, 2.1, 0.9], [2.75, -10.4, 4, 1.05]].map(([x, z, yaw, s]) => ({ at: [GH.x + x, GROUND + 0.15, GH.z + z], yaw, s })).concat([-2.85, 2.85].map((x, i) => ({ at: [x, F, -71.12], yaw: i * 2, s: 0.92 }))) }, // 温室の鉢
  { id: 'monstera', fit: ['y', 1.7], line: 0.004, put: [[-2.75, -6.3, 0.5, 1], [-2.75, -4.1, 3.4, 0.85], [2.75, -6.2, 1.9, 0.9], [2.75, -4.0, 5, 1.05]].map(([x, z, yaw, s]) => ({ at: [GH.x + x, GROUND + 0.15, GH.z + z], yaw, s })) },
  { id: 'bush', bloom: true, soft: true, fit: ['x', 1.5], snowy: true, tint: 1.1, leafy: { n: 220, size: 0.2, per: 2 } },
  ...Object.keys(BUILT).map((id) => ({ id })),

  { id: 'lamp', fit: ['y', 3.35], snowy: true, lantern: true },
  { id: 'teatable', fit: ['x', 1.5], put: [{ at: tea, yaw: 0.3 }], line: 0.0025 },
  { id: 'chair', fit: ['y', 0.98], put: [around(-1.2, 1.12), around(1.15, 1.12), around(2.9, 1.1)], line: 0.003 },
  { id: 'urn', vine: 'urn', tint: 1.12, fit: ['y', 1.25], line: 0.004, snowy: true, put: [
    { at: [-2.4, 1.1, -3.9 + TZ], s: 0.85 }, { at: [2.4, 1.1, -3.9 + TZ], s: 0.85, yaw: 1 }, { at: [-5.9, 0, -2.8 + TZ], s: 1.2, yaw: 2 }, { at: [5.95, 0, -2.9 + TZ], s: 1.2, yaw: 3 }, { at: [-6, 0, 1.2 + TZ], yaw: 4 }, { at: [6.1, 0, 2.2 + TZ], yaw: 5 }, { at: [-44, GROUND, -72], s: 1.5 }, { at: [44, GROUND, -72], s: 1.5, yaw: 2 }] },
  { id: 'statue', fit: ['y', 2.6], line: 0.005, snowy: true, put: [{ at: [46, GROUND + 0.5, -20], yaw: -HP }] },
  // 館内
  { id: 'urn', in: true, tint: 1.12, fit: ['y', 1.25], line: 0.004, put: both((s) => ({ at: [s * 2.45, F, H.stair.foot + 0.1], yaw: s })) },
  { id: 'chandelier', in: true, pass: true, fit: ['y', 2.6], put: [{ at: [0, F + H.h - 3.5, off(8.2)] }, ...both((s) => ({ at: [s * 10.6, U + H.roomH - 1.32, -62.8], s: 0.5 }))], bright: 0.2 },
  { id: 'sconce', in: true, pass: true, fit: ['y', 0.72], bright: 0.22, put: both((s) => [...(s < 0 ? [5.4, 12] : [2.1, 5.4, 9.7, 12]).map((d) => ({ at: [s * xw, F + 2.35, off(d)], yaw: -s * HP })), ...[3.4, 12].map((d) => ({ at: [s * xw, U + 1.75, off(d)], yaw: -s * HP })), { at: [s * 2, U + 1.75, H.z0 - 0.14], yaw: Math.PI }, { at: [s * (H.roomX - 0.12), U + 1.75, -60.9], yaw: -s * HP }, { at: [s * (H.roomX - 0.12), U + 1.75, -64.3], yaw: -s * HP }]).flat() },
  { id: 'sofa', in: true, fit: ['x', 2.1], line: 0.004, put: [...both((s) => ({ at: [s * 6.2, F, off(3.75)], yaw: -s * HP })), { at: [-10.5, U, -60.2], yaw: 0, s: 0.95 }] },
  { id: 'painting', in: true, pass: true, fit: ['y', 2.2], put: [{ at: [-xw, F + 2.3, off(3.75)], yaw: HP, s: [1, 1, 0.45] }, { at: [xw, U + 1.35, off(5)], yaw: -HP, s: [0.8, 0.8, 0.36] }, { at: [-xw, U + 1.35, off(10.4)], yaw: HP, s: [0.8, 0.8, 0.36] }, { at: [H.x + 0.28, U + 1.4, -65], yaw: HP, s: [0.75, 0.75, 0.34] }] }, // 額の裏が厚いので、壁の向こうへ抜けないよう奥行きをつぶす
  { id: 'painting2', in: true, pass: true, fit: ['y', 2.1], put: [{ at: [-xw, F + 2.3, off(10.35)], yaw: HP }, { at: [xw, F + 2.35, off(3.75)], yaw: -HP }, { at: [xw, U + 1.35, off(10.4)], yaw: -HP, s: 0.8 }, { at: [-xw, U + 1.35, off(5)], yaw: HP, s: 0.8 }, { at: [-H.x - 0.28, U + 1.5, -65], yaw: -HP, s: 0.7 }] },
  { id: 'console', in: true, fit: ['x', 1.7], line: 0.003, put: [{ at: [-6.5, F, off(10.35)], yaw: HP }, { at: [6.5, F, off(10.35)], yaw: -HP }, { at: [-7.55, U, -65], yaw: -HP, s: 0.9 }] },
  { id: 'clock', in: true, fit: ['y', 2.9], line: 0.004, put: [{ at: [-6.5, F, off(13.4)], yaw: HP }] },
  { id: 'statue', in: true, fit: ['y', 2.5], line: 0.005, put: both((s) => ({ at: [s * 4.2, F, H.stair.foot - 1.7], yaw: -s * 0.35 })) },
  { id: 'door', in: true, pass: true, fit: ['y', 1], line: 0.004, put: [...both((s) => ({ at: [s * (H.door + 0.02), F + 0.02, H.z0 - 0.55], yaw: -s * HP, s: [2.2, 3.72, 0.8] })), ...both((s) => [-1, 1].map((q) => ({ at: [s * (H.x + 0.62), U + 0.02, H.roomDoor + q * 0.79], yaw: q > 0 ? Math.PI : 0, s: [1.68, 2.7, 0.6] }))).flat()] },
  { id: 'drapes', in: true, pass: true, fit: ['y', 1], line: 0.004, put: [{ at: [0, F + 3.66, H.z1 + 0.42], s: [6.9, 4.85, 3] }, ...both((s) => ROOM_WINDOWS.map((x) => ({ at: [s * x, U + 0.06, H.room1 + 0.32], s: [3.45, 3.4, 1.9] }))).flat()] },
  { id: 'bookcase', in: true, fit: ['y', 3], line: 0.004, put: [{ at: [H.roomX - 0.5, U, -59.3], yaw: -HP }, { at: [H.roomX - 0.5, U, -66], yaw: -HP }, { at: [9, U, H.room0 - 0.5], yaw: Math.PI }, { at: [11.75, U, H.room0 - 0.5], yaw: Math.PI }, { at: [H.x + 0.62, U, -59.0], yaw: HP, s: [0.72, 1, 0.8] }] },
  { id: 'fireplace', in: true, fit: ['x', 2.2], line: 0.004, fire: true, put: [{ at: [H.roomX - 0.42, U, -62.6], yaw: -HP }, { at: [-10.5, U, H.room0 - 0.42], yaw: Math.PI }] },
  { id: 'desk', in: true, fit: ['x', 2], line: 0.003, put: [{ at: [10.55, U, -65.9], yaw: Math.PI }] },
  { id: 'armchair', in: true, fit: ['y', 1.25], line: 0.004, put: [{ at: [11.3, U, -61.5], yaw: 1.15 }, { at: [11.3, U, -63.7], yaw: 2.0 }, { at: [10.55, U, -67.15], yaw: 0, s: 0.95 }] },
  { id: 'bed', in: true, fit: ['y', 2.9], put: [{ at: [-H.roomX + 1.5, U, -63], yaw: HP }] },
  { id: 'vanity', in: true, mirror: { c: [-0.143, 0.717, 0], n: [1, 0, 0], r: [0.175, 0.205], s: 0 }, fit: ['y', 1.9], line: 0.003, put: [{ at: [-10.55, U, H.room1 + 0.6], yaw: 0 }] },
  // ---- 本館1階: 西のリビング、東のダイニング(手前)とキッチン(奥) ----
  { id: 'shoecab', in: true, fit: ['x', 1.9], line: 0.003, put: [{ at: [-6.35, F, off(1.9)], yaw: HP }] }, // 玄関: 靴箱、鍵の皿、ミント飴、傘立て
  { id: 'lostboard', in: true, pass: true, fit: ['x', 1.25], put: [{ at: [-xw, F + 2.25, off(1.35)], yaw: HP, s: [0.85, 0.85, 0.4] }] }, // 壁の掲示板
  { id: 'livingbits', in: true, fit: ['x', 2.2], line: 0.003, put: [{ at: [-13.2, F, -59.2], yaw: HP }] }, // リビング: 毛布のかご、加湿器、湯のみの戸棚
  { id: 'copperpots', in: true, fit: ['x', 1.9], line: 0.003, put: [{ at: [8.1, F, -66.3], yaw: HP }] }, // キッチン: 作業机、りんごの木箱、クッキー缶、銅鍋
  { id: 'snackshelf', in: true, fit: ['x', 1.9], line: 0.003, put: [{ at: [8.04, F, -58.5], yaw: HP }] }, // おやつ棚のあるお茶コーナー
  { id: 'livingset', in: true, fit: ['x', 3.9], line: 0.004, put: [{ at: [-10.2, F, -64.6], yaw: HP }] },
  { id: 'diningset', in: true, fit: ['x', 3.3], line: 0.004, put: [{ at: [10.9, F, -61.2], yaw: HP }] },
  { id: 'cupboard', in: true, fit: ['x', 2.7], line: 0.004, put: [{ at: [H.roomX - 0.62, F, -60.9], yaw: -HP }] },
  { id: 'kitchen', in: true, fit: ['x', 3.9], line: 0.004, put: [{ at: [H.roomX - 1.0, F, -67.1], yaw: -HP }] },
];
const more = (id, ...put) => PROPS.find((d) => d.id === id && d.in).put.push(...put);
more('fireplace', { at: [-H.roomX + 0.42, F, -64.6], yaw: HP }); more('bookcase', { at: [-9.2, F, H.room0 - 0.5], yaw: Math.PI }, { at: [-11.9, F, H.room0 - 0.5], yaw: Math.PI });
more('armchair', { at: [-12.2, F, -61.6], yaw: 1.2 }); more('console', { at: [-7.6, F, -67.6], yaw: -HP, s: 0.9 });
more('painting', { at: [-H.roomX + 0.12, F + 2.95, -64.6], yaw: HP, s: [0.7, 0.7, 0.32] }, { at: [H.x + 0.3, F + 2.2, -64.2], yaw: HP, s: [0.75, 0.75, 0.34] }); more('painting2', { at: [-H.x - 0.3, F + 2.2, -64.6], yaw: -HP, s: 0.75 });
more('chandelier', ...both((s) => ({ at: [s * 10.5, F + H.upper - 0.4 - 1.32, -64], s: 0.5 }))); more('drapes', ...both((s) => ({ at: [s * H.backWin, F + 0.2, H.back + 0.32], s: [3.0, 3.3, 1.9] })));
more('sconce', ...both((s) => (s > 0 ? [-59.4] : [-59.4, -66.6]).map((z) => ({ at: [s * (H.roomX - 0.14), F + 2.35, z], yaw: -s * HP }))).flat()); more('urn', { at: [12.9, F, -69.5], s: 0.8 }, { at: [-13, F, -69.4], s: 0.8 });
// 東棟・西棟の部屋の家具。s: 東+1/西-1、b: 南から数えた部屋、y: 床の高さ。r(a, n) の a は廊下側の壁からの距離、n は部屋の中心から北への距離
const RACK = { c: [0.0525, 0.529, -0.4269], n: [0.0764, 0.0921, 0.9928], r: [0.101, 0.278], s: 0.177 }; // 衣装掛けの横の姿見
// 個室のひじ掛け椅子の布。緑の布だけを部屋の色に替え、木と金の縁はそのまま
const ARMCHAIR = `{ vec3 k = diffuseColor.rgb; int b = int(floor((-70.6 - vWP.z) / 6.0)) + (vWP.y > 5.0 ? 6 : 0); vec3 q = b == 3 ? vec3(0.92, 0.46, 0.52) : b == 5 ? vec3(0.06, 0.34, 0.32) : b == 7 ? vec3(0.42, 0.06, 0.09) : b == 11 ? vec3(0.34, 0.2, 0.72) : vec3(-1.0);
          float g = smoothstep(0.82, 1.0, k.g / max(k.r, 0.004)); if (vWP.x > 22.0 && vWP.z < -76.6 && q.r >= 0.0) diffuseColor.rgb = mix(k, q * (0.22 + 1.5 * smoothstep(0.0, 0.45, k.g)), g); }`;
// 個室の衣装だんすの塗り。部屋ごとに色を変える。金具はそのまま
const WARDROBE = `{ vec3 k = diffuseColor.rgb; int b = int(floor((-70.6 - vWP.z) / 6.0)) + (vWP.y > 5.0 ? 6 : 0); vec3 q = b == 3 || b == 10 ? vec3(0.86, 0.79, 0.67) : b == 9 ? vec3(0.88, 0.66, 0.22) : b == 5 ? vec3(0.06, 0.24, 0.23) : b == 11 ? vec3(0.4, 0.3, 0.66) : b == 7 ? vec3(0.13, 0.075, 0.05) : vec3(-1.0);
          float l = dot(k, vec3(0.3, 0.59, 0.11)), wood = 1.0 - smoothstep(0.3, 0.42, k.g / max(k.r, 0.01)) * smoothstep(0.12, 0.2, l); if (vWP.x > 22.0 && q.r >= 0.0) diffuseColor.rgb = mix(k, q * (0.5 + 0.55 * smoothstep(0.0, 0.13, l)), wood); }`;
const PINKS = 'w = smoothstep(0.16, 0.3, (k.r - k.g) / hi) * smoothstep(0.95, 1.1, k.b / (k.g + 1e-4));'; // 桃色から赤紫。金や木は入らない
const REHUE = {
  things1: 'w = smoothstep(0.3, 0.5, (k.r - k.b) / hi) * smoothstep(0.24, 0.34, k.g / hi); q = hi * mix(vec3(1.0), vec3(1.0, 0.36, 0.46), min(sat * 1.05, 1.0));',
  things2: 'w = smoothstep(0.12, 0.26, (k.r - k.g) / hi) * smoothstep(0.75, 0.95, k.b / (k.g + 1e-4)); q = mix(vec3(hi), hi * vec3(0.12, 0.24, 1.0), smoothstep(0.2, 0.75, sat));',
  things4: 'w = smoothstep(0.1, 0.24, (k.b - k.g) / hi) * smoothstep(0.2, 0.34, k.r / hi); q = hi * mix(vec3(1.0), vec3(0.62, 0.07, 0.1), min(sat * 1.35, 1.0));',
  things8: PINKS + ' q = hi * mix(vec3(1.0), vec3(0.42, 0.24, 1.0), min(sat, 1.0));',
  things6: 'w = smoothstep(0.2, 0.4, (k.b - k.r) / hi); q = pow(hi, 0.55) * vec3(0.42, 0.76, 0.92);',
  vanity: PINKS + ' int b = int(floor((-70.6 - vHP.z) / 6.0)) + (vHP.y > 5.0 ? 6 : 0); q = hi * mix(vec3(1.0), b == 4 ? vec3(0.12, 0.24, 1.0) : b == 11 ? vec3(0.42, 0.24, 1.0) : k / hi, min(sat * 1.1, 1.0)); w *= b == 4 || b == 11 ? 1.0 : 0.0;',
};
const WING = {}, wput = (id, ...p) => (WING[id] ||= []).push(...p), PI = Math.PI;
const wroom = (s, b, y) => { const r = (a, n, yaw = 0, sc = 1) => ({ at: [s * (22 + a), y, -73.6 - 6 * b - n], yaw, s: sc }); r.in = -s * HP; r.out = s * HP; return r; };
// 絵(painting)は額の裏が厚いので、隣の部屋へ抜けないよう奥行きをつぶす
// 個室。ベッドの枠と枕もとの台は beds.js が部屋ごとに作る。mirの部屋は南北を裏返して並べる
const maidRoom = (s, b, y, extra) => { const w = wroom(s, b, y), R = ROOMS.find((r) => r.b === b && (r.f ? U : F) === y), q = (a, n, yaw = 0, sc = 1) => R.mir ? w(a, -n, PI - yaw, sc) : w(a, n, yaw, sc); q.in = w.in; q.out = w.out;
  if (R.bed === 'wood') { wput('maidbed', q(R.a, 1.8)); wput('console', q(3.0, 2.5, 0, 0.62)); }
  if (!R.canopy) { const t = q(R.a, 2.84); t.at[1] += 2.4; t.s = b % 2 ? [0.6, 0.6, 0.27] : 0.6; wput(b % 2 ? 'painting' : 'painting2', t); } extra(q); };
{
  const E = 1, Wt = -1; let r;
  r = wroom(E, 0, F); wput('fireplace', r(3.2, -2.55, PI)); wput('sofa', r(3.4, 1.5)); wput('armchair', r(5.1, -0.9, r.in - 0.5), r(1.2, -2.1, r.out + 0.5)); wput('console', r(4.5, 2.5)); wput('painting', { ...r(2.3, 2.84), at: [22 + 2.3, F + 2.2, -73.6 + 0 - 2.72], s: 0.58 }); // 談話室と香水の台
  r = wroom(E, 1, F); wput('washstand', r(3.4, 2.35)); wput('wardrobe', r(4.6, -2.45, PI)); wput('urn', r(5.3, 2.3, 0, 0.7)); wput('linenshelf', r(1.3, 2.55)); wput('console', r(1.6, -2.5, PI, 0.9)); wput('urn', r(2.9, -2.4, 0, 0.6)); wput('yukatarack', r(5.3, -0.5, r.in, 0.9)); wput('wallmirror', { at: [22 + 1.6, F + 1.7, -73.6 - 6 + 2.86], yaw: PI, s: [1, 1, 0.35] }); // 洗面所
  r = wroom(E, 2, F); wput('laundry', r(4.4, 1.75)); wput('wardrobe', r(4.6, -2.45, PI)); wput('trunks', r(1.5, -2.2, PI, 0.7)); // 洗濯室
  maidRoom(E, 3, F, (q) => { wput('wardrobe', q(2.4, -2.45, PI)); wput('things1', q(1.05, 2.15, 0)); wput('vanity', q(5.35, -0.9, q.in)); wput('armchair', q(1.1, -1.9, q.out + 0.5)); }); // 個室1
  maidRoom(E, 4, F, (q) => { wput('dressrack', q(3.3, -2.2, PI)); wput('vanity', q(5.35, -0.6, q.in)); wput('things2', q(1.05, -2.2, PI)); }); // 個室2
  maidRoom(E, 5, F, (q) => { wput('wardrobe', q(2.4, -2.45, PI)); wput('things3', q(1.05, -2.3, PI)); wput('desk', q(5.3, -0.9, q.in)); wput('armchair', q(4.3, -0.9, q.out)); }); // 個室3
  r = wroom(E, 0, U); wput('bathtub', r(4.9, 0.6)); wput('washstand', r(2.8, -2.35, PI)); wput('armchair', r(1.3, 2.0, r.out - 0.6)); // 休憩室(浴室)
  maidRoom(E, 1, U, (q) => { wput('wardrobe', q(4.7, -2.45, PI)); wput('things4', q(1.05, 2.2, 0)); wput('bookcase', q(2.4, -2.5, PI, 0.8)); wput('armchair', q(5.0, -0.8, q.in - 0.4)); }); // 個室4
  maidRoom(E, 2, U, (q) => { wput('workbench', q(5.1, 0.6, q.in)); wput('sewtable', q(4.6, -2.3, PI, 0.9)); wput('wardrobe', q(2.9, -2.45, PI)); wput('things5', q(1.05, -2.2, PI)); }); // 個室5
  maidRoom(E, 3, U, (q) => { wput('wardrobe', q(4.7, -2.45, PI)); wput('things6', q(1.05, -2.4, PI)); wput('desk', q(5.3, -0.7, q.in)); wput('bookcase', q(0.5, 2.0, q.out, 0.8)); }); // 個室6
  maidRoom(E, 4, U, (q) => { wput('ornaments', q(4.9, -1.6, q.in - 0.4)); wput('things7', q(1.05, 2.15, 0)); wput('wardrobe', q(2.4, -2.45, PI)); }); // 個室7
  maidRoom(E, 5, U, (q) => { wput('wardrobe', q(2.6, -2.45, PI)); wput('things8', q(1.05, -2.2, PI)); wput('vanity', q(5.35, 0.7, q.in)); wput('armchair', q(4.9, -1.9, q.in - 0.7)); }); // 個室8
  r = wroom(Wt, 0, F); wput('diningset', r(3.8, -0.4, HP, 0.78)); wput('cupboard', r(3.2, 2.45)); wput('armchair', r(5.0, -2.0, r.in + 0.6)); // 茶の間。紅茶とマグカップ
  r = wroom(Wt, 1, F); wput('bed', r(4.3, 1.55)); wput('painting', { at: [-(22 + 2.6), F + 2.2, -73.6 - 6 + 2.84], yaw: PI, s: [0.7, 0.7, 0.3] }); wput('wardrobe', r(2.4, -2.45, PI)); wput('vanity', r(5.35, -0.9, r.in)); wput('armchair', r(1.2, 2.0, r.out + 0.6)); // 客間
  r = wroom(Wt, 2, F); wput('workbench', r(5.0, -0.9, r.in)); wput('bookcase', r(3.4, 2.5, 0, 0.8)); wput('armchair', r(1.3, 1.8, r.out + 0.6)); wput('trunks', r(2.2, -2.3, PI, 0.6)); // 試作室と編み物
  r = wroom(Wt, 3, F); wput('bookcase', r(1.7, 2.5), r(4.2, 2.5), r(1.7, -2.5, PI), r(4.2, -2.5, PI)); wput('desk', r(5.3, 0, r.in)); wput('armchair', r(4.3, 0, r.out), r(1.6, -1.0, r.out - 0.5)); // 図書室
  r = wroom(Wt, 0, U); wput('dressrack', r(3.3, 2.2), r(3.3, -2.2, PI)); wput('wardrobe', r(5.5, 0, r.in)); // 衣装部屋
  r = wroom(Wt, 1, U); wput('ornaments', r(4.7, 1.6)); wput('trunks', r(4.8, -2.1, PI), r(1.6, 2.2, 0.3, 0.7)); wput('atticpile', r(2.5, -1.62, PI)); wput('armchair', r(5.0, -0.3, r.in + 0.4)); // 屋根裏1
  r = wroom(Wt, 2, U); wput('trunks', r(4.9, 2.1), r(2.5, 2.25, 0.25, 0.8), r(4.9, -2.1, PI), r(5.1, 0, r.in, 0.7)); wput('wardrobe', r(2.4, -2.45, PI)); wput('mannequin', r(3.65, -2.3, PI)); wput('stepladder', r(1.0, 2.3)); wput('sewtable', r(3.7, 2.4, 0, 0.9)); // 屋根裏2
  r = wroom(Wt, 3, U); wput('jars', r(2.0, 2.5), r(4.2, 2.5)); wput('trunks', r(4.9, -2.1, PI, 0.8)); wput('console', r(2.2, -2.5, PI)); wput('atticpile', r(4.9, 0.7, r.in, 0.85)); wput('stepladder', r(0.9, 2.3)); // 屋根裏3
  for (const [sx, bays] of [[1, 6], [-1, 4]]) for (const y of [F, U]) for (let b = 1; b < bays; b++) wput((b + (y > F) + (sx < 0)) % 2 ? 'painting' : 'painting2', { at: [sx * 21.9, y + 1.9, -70.6 - b * 6], yaw: -sx * HP, s: [0.42, 0.42, 0.13] }); // 廊下の壁の絵。裏の金具が部屋の仕切りから出ないよう奥行きをつぶす
  // 廊下の家具。絵の下に花台と長椅子を交互に、突き当たりの隅に花の鉢
  for (const [sx, bays] of [[1, 6], [-1, 4]]) for (const y of [F, U]) { for (let b = 1; b < bays; b++) { const z = -70.6 - b * 6; if ((b + (y > F)) % 2) wput('console', { at: [sx * 21.52, y, z], yaw: -sx * HP, s: [0.86, 0.78, 0.72] }); else wput('sofa', { at: [sx * 21.44, y, z], yaw: -sx * HP, s: [0.8, 0.78, 0.74] }); }
    wput('urn', { at: [sx * 21.52, y, -70.6 - bays * 6 + 0.55], yaw: sx + y, s: 0.82 }); }
  for (const x of [-4.2, 4.2]) wput('console', { at: [x, U, -70.97], yaw: PI, s: [0.86, 0.78, 0.72] }); wput('urn', { at: [17.9, U, -71.02], s: 0.8 }); // 裏の回廊の2階
  const NEW = { maidbed: ['x', 1.62], wardrobe: ['y', 2.2], washstand: ['x', 1.9], bathtub: ['y', 1.15], laundry: ['x', 2.2], workbench: ['x', 2.0], trunks: ['x', 1.5], jars: ['x', 1.9], dressrack: ['x', 2.3], ornaments: ['y', 1.9], linenshelf: ['y', 2.05], atticpile: ['x', 2.3], mirror3: ['y', 2.2], yukatarack: ['y', 1.7], mannequin: ['y', 1.75], stepladder: ['y', 1.1], sewtable: ['y', 1.15], things1: ['x', 1.35], things2: ['x', 1.1], things3: ['x', 1.35], things4: ['x', 1.25], things5: ['x', 1.15], things6: ['y', 1.55], things7: ['y', 1.5], things8: ['x', 1.25], wallmirror: ['y', 1.5] };
  for (const [id, put] of Object.entries(WING)) { const base = PROPS.find((d) => d.id === id && d.in); PROPS.push({ ...(base || { id, in: true, fit: NEW[id], line: 0.004, mirror: id === 'dressrack' ? RACK : undefined }), put, wing: true }); }
}
// 門の外: 市場の屋台と木箱、駅舎
{ const at = (l, k = 1) => l.map(([x, z, yaw]) => ({ at: [x, SK, z], yaw, s: k }));
  PROPS.push(
    { id: 'station', fit: ['x', 17], snowy: true, lit: 0.1, far: true, put: [{ at: [0, SK, STATION.z], yaw: Math.PI }] }); }
// 店の家具。r(u, v, 向き, 大きさ, 床からの高さ) の u は間口の北の端から、v は正面の壁からの距離。r.out は通りのほう、r.in は奥を向く
{ const SHOP = {}, sput = (id, ...p) => (SHOP[id] ||= []).push(...p), PI = Math.PI; let r;
  r = inShop('cafe'); sput('cafecounter', r(6.2, 4.4, r.out)); sput('teatable', r(1.9, 2.0, 0.4), r(1.9, 5.0, 1.2)); sput('chair', r(1.0, 2.0, HP), r(2.8, 2.0, -HP), r(1.9, 4.1, 0), r(1.9, 5.9, PI)); sput('cupboard', r(7.0, 6.9, r.out, 0.8)); sput('painting', r(0.14, 3.6, 0, [0.6, 0.6, 0.27], 2.2)); sput('sconce', r(8.78, 2.0, PI, 1, 2.3));
  sput('desk', r(1.7, 11.6, r.out), r(4.5, 11.6, r.out), r(7.3, 11.6, r.out)); sput('armchair', r(1.7, 10.6, r.in, 0.9), r(4.5, 10.6, r.in, 0.9), r(7.3, 10.6, r.in, 0.9)); sput('bookcase', r(0.55, 9.6, 0, 0.8), r(8.45, 9.6, PI, 0.8)); // 奥は読書室: 窓際の長い机
  r = inShop('books'); sput('bookwall', ...[2.3, 5.3].flatMap((v) => [r(0.69, v, 0, [1, 1, 0.75]), r(8.31, v, PI, [1, 1, 0.75])])); /* 隣の店へ抜けない奥行き */ sput('bookcase', r(4.5, 6.95, r.out)); sput('desk', r(4.5, 3.9, 0)); sput('armchair', r(2.5, 5.7, 2.2), r(6.6, 5.6, -2.4)); sput('stepladder', r(7.3, 3.8, PI - 0.5)); sput('register', r(7.0, 1.15, r.in)); // 星の図鑑の台、棚の前の踏み台
  r = inShop('pens'); sput('pentable', r(4.5, 4.4, r.out)); sput('cupboard', r(4.5, 6.95, r.out, 0.85)); sput('noteshelf', r(0.5, 3.4, 0), r(8.5, 3.4, PI)); sput('register', r(7.0, 1.15, r.in)); sput('console', r(8.35, 6.2, PI), r(0.65, 6.2, 0)); sput('painting2', r(0.14, 1.6, 0, 0.5, 2.3));
  r = inShop('aroma'); sput('aromashelf', r(4.5, 6.95, r.out), r(0.6, 4.4, 0)); sput('vanity', r(8.45, 3.2, PI)); sput('sofa', r(1.9, 1.2, r.in)); sput('console', r(8.35, 5.9, PI)); sput('urn', r(8.3, 1.0, 0, 0.6)); sput('chandelier', r(4.5, 3.6, 0, 0.42, 2.38)); sput('aromatable', r(4.5, 3.6, r.out));
  r = inShop('salon'); sput('mirror3', r(4.5, 6.95, r.out, [1, 1, 0.3])); sput('dressrack', r(0.75, 3.4, 0), r(8.25, 4.6, PI)); sput('sofa', r(1.9, 6.4, r.out)); sput('vanity', r(8.45, 1.6, PI)); sput('chandelier', r(4.5, 3.8, 0, 0.5, 2.18)); sput('drapes', r(0.3, 6.2, 0, [1.6, 3.2, 1.6], 0.1)); sput('mannequin', r(2.3, 0.95, r.out), r(6.7, 0.95, r.out), r(2.5, 4.4, r.out + 0.5)); sput('fitbooth', r(7.5, 6.2, r.out)); sput('shoeshelf', r(0.45, 1.5, 0)); sput('sewtable', r(6.9, 2.9, r.out));
  r = inShop('wagashi'); sput('wagashicase', r(4.5, 4.3, r.out)); sput('cupboard', r(4.5, 6.95, r.out, 0.85)); sput('console', r(8.35, 5.4, PI)); sput('urn', r(8.3, 1.0, 0, 0.6)); sput('teabench', r(1.5, 2.1, 0)); sput('register', r(6.7, 4.4, r.out));
  r = inShop('onsen'); sput('stonebath', r(5.9, 4.6, r.out)); sput('wardrobe', r(0.6, 5.6, 0)); sput('console', r(1.3, 6.95, r.out)); sput('laundry', r(8.2, 1.2, PI, 0.7)); sput('yukatarack', r(1.0, 2.0, 0)); sput('shoji', r(2.5, 4.5, 0));
  r = inShop('inn'); sput('futon', r(5.4, 4.9, r.out)); sput('trunks', r(8.2, 1.3, PI, 0.7)); sput('wardrobe', r(0.6, 6.6, 0)); sput('futonstack', r(8.0, 3.3, PI)); sput('umbrellas', r(3.2, 0.55, 0)); sput('yukatarack', r(0.9, 4.0, 0)); sput('tansu', r(8.5, 5.0, PI)); sput('hibachi', r(2.4, 5.0, r.out)); sput('byobu', r(4.4, 6.9, r.out)); sput('zaisu', r(6.3, 1.9, PI));
  const FIT = { cafecounter: ['y', 1.85], teatable: ['x', 1.3], chair: ['y', 0.95], bookwall: ['y', 3.15], pentable: ['x', 1.9], aromashelf: ['y', 2.3], mirror3: ['y', 2.2], wagashicase: ['x', 2.1], stonebath: ['x', 2.9], futon: ['x', 2.3], mannequin: ['y', 1.75], fitbooth: ['y', 2.3], shoeshelf: ['y', 1.05], sewtable: ['y', 1.15], tansu: ['y', 1.25], hibachi: ['y', 0.62], byobu: ['y', 1.6], zaisu: ['y', 0.95], yukatarack: ['y', 1.7], futonstack: ['y', 0.95], shoji: ['y', 1.75], umbrellas: ['y', 0.95], teabench: ['y', 1.5], register: ['x', 1.5], noteshelf: ['y', 2.2], aromatable: ['y', 1.45], stepladder: ['y', 1.1] };
  for (const [id, put] of Object.entries(SHOP)) { const base = PROPS.find((d) => d.id === id && d.in); PROPS.push({ ...(base || { id, in: true, fit: FIT[id], line: id === 'shoji' ? 0 : 0.004 }), put, shop: true, wing: false }); } // 障子は紙の面に輪郭線が傷のように出るので引かない
}
const n2 = (v) => v.toFixed(2), HOLES = [ // 館内にあたる部分の外壁は描かない: [横の半幅, y0, y1, 手前の端, 館の中でだけ]
  [H.x, F - 0.05, F + H.h, H.z0 - 0.02], [H.roomX + 0.1, F - 0.05, U + H.roomH + 0.1, H.room0 + 0.1], [0.8, U - 0.02, U + 3.32, -50.1]];
const CUT = HOLES.map(([x, a, b, e, inside]) => `if (${inside ? 'cameraPosition.z < -51.5 && ' : ''}abs(vWP.x) < ${n2(x)} && vWP.y > ${n2(a)} && vWP.y < ${n2(b)} && vWP.z < ${n2(e)}) discard;`).join('\n        ')
  + `\n        if (vWP.z < -48.6 && vWP.y > ${n2(F - 0.02)} && vWP.y < ${n2(U - 0.6)} && (vWP.y < ${n2(F + H.doorH - H.door)} ? abs(vWP.x) : length(vec2(vWP.x, vWP.y - ${n2(F + H.doorH - H.door)}))) < ${n2(H.door)}) discard; // 玄関のアーチ`;
// 屋敷の平らな壁。模型の絵はにじんでいるので、壁の面だけを拾って石積みを計算で描き直す
const ASHLAR = `{ vec3 p = vWP; float u = 0.0, d = 1.0; vec3 n = vec3(0.0); vec2 c = p.xz - vec2(14.5005, -51.4267); float cr = length(c);
        if (abs(p.x) < 10.4 && abs(p.z + 51.83) < 0.11) { d = 0.0; u = p.x; n = vec3(0.0, 0.0, 1.0); }
        else if (p.x < -10.3 && abs(p.z + 47.71) < 0.11) { d = 0.0; u = p.x; n = vec3(0.0, 0.0, 1.0); }
        else if (p.z < -47.6 && abs(abs(p.x) - 18.53) < 0.11) { d = 0.0; u = p.z; n = vec3(sign(p.x), 0.0, 0.0); }
        else if (p.x > 10.3 && p.z > -51.0 && abs(cr - 4.3) < 0.2) { d = 0.0; u = atan(c.x, c.y) * 4.35; n = vec3(c.x / cr, 0.0, c.y / cr); }
        vec3 k = diffuseColor.rgb; float hi = max(k.r, max(k.g, k.b));
        float w = (1.0 - d) * step(0.5, p.y) * step(p.y, 9.62) * (1.0 - step(4.88, p.y) * step(p.y, 5.46)) * step(0.55, dot(normalize(vWN), n)) * step(k.b, k.r * 0.98) * step(k.g, k.r * 1.04);
        if (w > 0.5) { float H = 0.4, v = (p.y - 0.5) / H, row = floor(v), L = 1.05, a = u / L + mod(row, 2.0) * 0.5 + sin(row * 12.9) * 0.08, col = floor(a);
          vec2 f = vec2(fract(a) * L, fract(v) * H), e = min(f, vec2(L, H) - f); float px = max(fwidth(u), fwidth(p.y)), h = fract(sin(dot(vec2(row, col), vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h * 57.31);
          float j = min(e.x, e.y), line = smoothstep(0.011 + px, 0.011 - px * 0.3, j) / (1.0 + px * 26.0), lit = smoothstep(0.035 + px, 0.012, H - f.y) * (1.0 - line) / (1.0 + px * 40.0);
          float grain = sin(p.y * 31.0 + sin(u * 3.1 + h * 20.0) * 1.7) * sin(u * 7.0 + h2 * 30.0) * 0.012;
          vec3 stone = vec3(0.59, 0.51, 0.365) * (0.9 + 0.19 * h + grain) * mix(vec3(1.0), 2.0 * textureGrad(uAshlar, vec2(floor(h * 4.0), floor(h2 * 4.0)) * 0.25 + clamp(f / vec2(L, H) * 0.25, 0.003, 0.247), vec2(px / 4.2, 0.0), vec2(0.0, px / 1.6)).rgb, 0.6 / (1.0 + px * 26.0)); /* 石ごとに違う切石の絵 */ stone = mix(stone, stone * vec3(1.03, 0.98, 0.9), h2);
          diffuseColor.rgb = stone * (1.0 - 0.42 * line) * (1.0 + 0.09 * lit); gWall = normalize((viewMatrix * vec4(n, 0.0)).xyz); }
        else if (p.y > 10.95 && p.y < (abs(p.x) > 10.4 ? 19.3 : 16.7) && k.b > k.r * 1.15 && k.b > k.g * 1.05 && normalize(vWN).y > (p.y < 16.2 ? -0.4 : 0.14) && normalize(vWN).y < (p.y < 16.2 ? 0.985 : 0.8)) { // 大屋根の瓦。向きは前後左右の4つにそろえ、面のうねりを消す
          vec3 g = normalize(vWN); g = abs(g.x) > abs(g.z) ? vec3(sign(g.x) * 0.9, 0.44, 0.0) : vec3(0.0, 0.44, sign(g.z) * 0.9); diffuseColor.rgb = slates(p, g); gSnowY = 0.46 + 0.04 * sin(p.x * 1.3 + p.y) * sin(p.z * 1.1 + p.y * 0.7); gWall = normalize((viewMatrix * vec4(g, 0.0)).xyz); }
        else { float l = dot(k, vec3(0.3, 0.59, 0.11)), st = step(k.b, k.r * 1.02) * step(k.g, k.r * 1.06) * smoothstep(0.75, 0.6, (hi - k.b) / max(hi, 0.001)) * smoothstep(0.05, 0.12, l); // 彫刻の面は、絵のにじみを薄めて形の陰を見せる
          diffuseColor.rgb = mix(k, vec3(0.6, 0.525, 0.4) * (0.8 + 0.2 * smoothstep(0.1, 0.5, l)), st * 0.72); } }`;
// 風で枝葉がゆっくり揺れる。幹の根元は動かさない
const SWAY = 'transformed.xz += 0.012 * uWind * smoothstep(1.5, 5.0, vWP.y) * vec2(sin(uTime * 1.3 + vWP.x * 0.8 + vWP.y), cos(uTime * 1.1 + vWP.z * 0.8 + vWP.y));';

// 街と屋敷の色を、白・淡い青・金にそろえる。黒い外壁は指定の色まで明るくし、茶色みを抑える
const WASH = (c) => `{ vec3 k = diffuseColor.rgb; float l = dot(k, vec3(0.3, 0.59, 0.11)), w = smoothstep(0.05, -0.02, k.b - k.r); k = mix(k, vec3(l) * vec3(0.95, 1.0, 1.08), w * ${c === '0, 0, 0' ? '0.7' : '0.45'}); k *= ${c === '0, 0, 0' ? '1.0 + 0.16 * w' : '1.12'}; diffuseColor.rgb = mix(vec3(${c}), k, ${c === '0, 0, 0' ? '1.0' : 'smoothstep(0.0, 0.16, l)'}); }`;
// 窓の奥に見える部屋。壁や床を置かずに、視線が部屋の箱のどこに当たるかだけを計算して奥行きを出す
// 模型の座標での柱(x・z)と床(y)の位置。[位置, これより上だけ, 向き, これより下だけ] の形なら、その高さ・その面だけに効く。pre は傾いた柱をまっすぐに直す式
const BAYS = {
  townpane: { x: [0], y: [0.19, 0.346, 0.52, 0.7], z: [-0.0754, 0.0754] }, townpanea: { x: [0], y: [0.24, 0.45, 0.66], z: [-0.1, 0.1] }, townpanec: { x: [0], y: [0.34, 0.6], z: [-0.055] },
};
const bayCode = (b) => ['x', 'y', 'z'].map((a) => b[a].map((e) => [].concat(e)).sort((e, g) => e[0] - g[0]).map(([v, over = 0, side = 0, under = 0]) => { const f = v.toFixed(4), c = [over ? `p.y > ${over.toFixed(4)}` : '', under ? `p.y < ${under.toFixed(4)}` : '', side ? `n.${a === 'z' ? 'x' : 'z'} * ${side.toFixed(1)} > 0.0` : ''].filter(Boolean).join(' && '); return `${c ? `if (${c}) ` : ''}{ if (p.${a} > ${f}) { lo.${a} = ${f}; c.${a} += 1.0; } else hi.${a} = min(hi.${a}, ${f}); }`; }).join(' ')).join('\n    ');
const ROOM = (bays, grid) => `
  vec3 room(vec3 p, vec3 d, vec3 n, float lights, float glow){
    ${bays ? `vec3 lo = vec3(-2.0), hi = vec3(2.0), c = vec3(0.0); // 建物の座標で、窓1つぶんの箱を探す
    ${bays.pre || ''} ${bayCode(bays)}
    bool corner = max(-lo.x, hi.x) > 1.0 && max(-lo.z, hi.z) > 1.0; // 角の部屋は両側の窓で1室
    c += floor(vBO * 0.37) + (corner ? vec3(0.0) : abs(n.x) > abs(n.z) ? vec3(sign(n.x) * 5.0, 0.0, 0.0) : vec3(0.0, 0.0, sign(n.z) * 5.0)); p += d * 0.03; vec3 size = hi - lo, t3 = (mix(lo, hi, step(0.0, d)) - p) / (d + sign(d) * 1e-6 + 1e-7); float fh = fract(sin((c.y + floor(vBO.x * 0.37)) * 91.7) * 4375.5);` : grid ? `vec3 c = floor(p), size = vec3(1.0), t3 = (c + step(0.0, d) - p) / (d + sign(d) * 1e-6 + 1e-7); c += floor(vBO); float fh = fract(sin((c.y + floor(vBO.x)) * 91.7) * 4375.5); // 窓の絵の1マスを1室にする` : `float fh = fract(sin(floor(p.y / 3.1) * 91.7) * 4375.5); vec3 size = vec3(mix(2.7, 5.6, fh), 3.1, mix(2.7, 5.6, fract(fh * 7.1))); p.xz += fh * 9.0; p += d * 0.03; vec3 c = floor(p / size), f = p / size - c, t3 = (step(0.0, d) - f) * size / (d + sign(d) * 1e-4 + 1e-5);`}
    ${bays ? 'if (!corner) { ' : ''}if (abs(n.x) > abs(n.z)) t3.x = 99.0; else t3.z = 99.0;${bays ? ' }' : ''} // 窓と平行な壁は奥の壁として扱う
    float t = min(t3.x, min(t3.y, t3.z)), cap = 4.2, rnd = fract(sin(dot(c, vec3(12.9, 78.2, 37.7))) * 43758.5); vec3 col;
    if (t > cap) { t = cap; vec3 q = p + d * t; col = mix(vec3(0.7, 0.76, 0.84), vec3(0.86, 0.8, 0.72), rnd) * (0.85 + 0.15 * step(0.5, fract(q.y / size.y * 2.0 + 0.2))); }
    else if (t == t3.y) col = d.y > 0.0 ? vec3(0.95) : mix(vec3(0.5, 0.42, 0.36), vec3(0.42, 0.48, 0.56), rnd);
    else col = mix(vec3(0.74, 0.8, 0.88), vec3(0.9, 0.86, 0.8), fract(rnd * 7.3));
    col *= mix(1.0, 0.42, t / cap);
    vec3 day = vec3(0.5);
    #if NUM_HEMI_LIGHTS > 0
      day = hemisphereLights[0].skyColor * 0.5;
    #endif
    float coarse = fract(sin(dot(floor(c / vec3(3.0, 1.0, 3.0)), vec3(7.1, 3.3, 5.7))) * 9431.3), on = step(1.0 - lights, mix(rnd, coarse, 0.55)) * step(0.14, fract(fh * 3.3)); ${bays?.lobby ? 'if (c.y < 0.5) on = 1.0;' : ''} vec3 lamp = mix(vec3(1.0, 0.72, 0.42), vec3(0.55, 0.8, 1.0), step(0.9, fract(rnd * 3.7))) * on * glow * 0.75;
    return col * (day + lamp);
  }`;
// 冬は葉のかたまりが影を落とさないよう、影の描画でも葉を抜く
function bareDepth(map, def) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSeason = season;
    s.vertexShader = `varying vec3 vWP;${def.stem ? ' attribute float aShed; varying float vShed;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 wm = modelMatrix;
      #ifdef USE_INSTANCING
        wm = modelMatrix * instanceMatrix;
      #endif
      vWP = (wm * vec4(position, 1.0)).xyz; ${def.stem ? 'vShed = aShed;' : ''}`);
    s.fragmentShader = `varying vec3 vWP;${def.stem ? ' varying float vShed;' : ''}\n` + s.fragmentShader.replace('#include <common>', `#include <common>${SEASON}`).replace('#include <map_fragment>', `#include <map_fragment>
      ${def.hollow && def.stem ? 'if (vShed < 0.5) discard;' : ''}
      ${def.bare ? `if (${def.stem ? 'vShed' : `leafCut(diffuseColor.rgb, ${(def.cut || 0).toFixed(2)})`} > 0.5 && shed(vWP) > 0.5) discard;` : ''}
      ${def.boughs ? `if (vWP.y < ${(GROUND + def.boughs).toFixed(2)} || leafCut(diffuseColor.rgb, ${(def.cut || 0).toFixed(2)}) < 0.5) discard;` : ''}${def.swap ? 'if (fadeOut(vWP) > 0.5) discard;' : ''}${def.winterOnly ? 'if (fadeIn(vWP) > 0.5) discard;' : ''}`);
  };
  m.customProgramCacheKey = () => `bareDepth${def.cut || 0}${!!def.stem}${!!def.hollow}${def.boughs || 0}${!!def.bare}${!!def.swap}${!!def.winterOnly}${!!def.shelter}${!!def.vine}`; return m;
}
// 近くに寄ったときの樹皮。縦に長い割れ目と、その間の板を重ねる。白樺は横に長い筋
const BARK = /* glsl */`
  vec3 bh3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
  vec3 plates(vec3 p) { vec3 c = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; // [割れ目までの近さ, 板ごとの乱数, 0]
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { vec3 g = vec3(float(i), float(j), float(k)), h = bh3(c + g), r = g + h - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d; }
    return vec3(sqrt(b) - sqrt(a), id, 0.0); }`;
const barky = (def) => /bare$/.test(def.id) || !!def.crown, NEARBARK = (def) => `{ float nb = 1.0 - smoothstep(2.2, 5.5, distance(cameraPosition, vWP)); // 1人称で木のそばに立ったとき、絵がぼやけて見えないように
          if (nb > 0.0${def.crown ? ' && inLeaf < 0.5' : ''}) { vec3 q = vWP + 0.02 * vec3(sin(vWP.y * 9.0 + vWP.x * 7.0), 0.0, sin(vWP.y * 8.0 + vWP.z * 6.0 + 2.0)); ${/^birch/.test(def.id) ? 'vec3 s = vec3(2.2, 15.0, 2.2); float lo = 0.9;' : 'vec3 s = vec3(13.0, 3.1, 13.0); float lo = 0.5;'}
            vec3 a = plates(q * s), b = plates(q * s * 2.6 + 7.0); float deep = smoothstep(0.03, 0.22, a.x), fine = smoothstep(0.02, 0.22, b.x);
            diffuseColor.rgb *= mix(1.0, mix(lo, 1.22, deep) * mix(0.86, 1.06, fine) * (0.9 + 0.22 * a.y), nb); } }`;
export function material(map, def, garden) {
  if (map) map.anisotropy = 8;
  const m = new THREE.MeshToonMaterial({ map, gradientMap: softRamp, side: THREE.DoubleSide });
  if (def.soft || def.sway || /^(maidbed|things1)$/.test(def.id)) m.defines.NO_GLOSS = 1; // 布や葉には艶を出さない
  if (def.tint) m.color.setScalar(def.tint); if (def.hue) m.color.setRGB(...def.hue);
  if (def.bright) { m.emissive.set(0xffe2b0); m.emissiveMap = map; m.emissiveIntensity = def.bright; }
  const plant = (def.leafy || def.sway); // 季節で色が変わる草木
  if (def.snowy || def.fire || def.neon) m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlow: def.lantern ? garden.lampGlow : garden.windows.glow, uSnow: snow, uSeason: season, uTime: shared.time, uWind: shared.wind, uNeon: neonPower }); if (def.id === 'mansion') s.uniforms.uAshlar = { value: stuff('ashlar', true, 2) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;\nvarying vec3 vWN, vWP; varying vec2 vLY;' + (BAYS[def.id] ? ' varying vec3 vBP, vBN, vBC; flat varying vec3 vBO;' : def.grid ? ' attribute vec3 aBay; flat varying vec2 vBay; flat varying vec3 vBO;' : '') + (def.stem ? '\nattribute float aShed; varying float vShed;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        vWN = normalize(mat3(wm) * normal); vWP = (wm * vec4(position, 1.0)).xyz; vLY = vec2(position.x, vWP.y - 0.0); ${BAYS[def.id] ? 'vBP = position; vBN = normal; vBC = (inverse(wm) * vec4(cameraPosition, 1.0)).xyz; vBO = vec3(wm[3].x, 0.0, wm[3].z);' : def.grid ? 'vBay = aBay.xy * vec2(length(wm[0].xyz), length(wm[1].xyz)); vBO = vec3(floor(wm[3].x * 0.37), aBay.z, floor(wm[3].z * 0.37));' : ''} ${def.stem ? 'vShed = aShed;' : ''} ${/^tree(low|edge)?$/.test(def.id) ? 'transformed -= normalize(normal) * 0.05;' : def.id === 'ginkgo' ? 'transformed -= normalize(normal) * 0.032;' : ''} ${def.sway ? SWAY : ''}`);
    const glassy = def.glow || def.lit !== undefined;
    if (cored(def)) s.uniforms.uLeaf = { value: leafTexture() };
    if (cored(def)) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#if NUM_HEMI_LIGHTS > 0
      if (inLeaf > 0.5) outgoingLight += (diffuseColor.rgb + vec3(0.012, 0.03, 0.006)) * hemisphereLights[0].skyColor * vec3(0.2, 0.25, 0.12); // 芯の下側も、まわりの葉と同じだけ明るむ
      #endif
      #include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${glassy ? '#define HAS_PANE\nfloat gPaneMask = 0.0; vec3 gRoom = vec3(0.0);' : ''}\n#include <common>\n${def.crown ? TOPSIDE_FN : ''}${barky(def) ? BARK : ''}\n${cored(def) ? LEAFLAYER : ''}\nuniform float uGlow, uSnow, uTime, uNeon; ${def.id === 'mansion' ? `uniform sampler2D uAshlar; vec3 gWall = vec3(0.0); float gSnowY = -1.0;\n${SLATES}` : ''}${def.stem ? '\nvarying float vShed;' : ''}\nvarying vec3 vWN, vWP; varying vec2 vLY;${BAYS[def.id] ? ' varying vec3 vBP, vBN, vBC; flat varying vec3 vBO;' : def.grid ? ' flat varying vec2 vBay; flat varying vec3 vBO; vec3 gridRay(vec3 d, vec3 n){ return vec3(dot(d, normalize(vec3(n.z, 0.0, -n.x))) / vBay.x, d.y / vBay.y, 1e-3); }' : ''}${plant || def.winterOnly || def.vine ? SEASON : ''}${def.shelter ? `\n${ROOFED}` : ''}`)
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>${glassy ? ROOM(BAYS[def.id], def.grid) : ''}`)
      .replace('#include <map_fragment>', `${def.glow ? CUT : ''}
        #include <map_fragment>
        ${def.wash ? WASH(def.wash) : ''}
        ${/^(tree|treelow|treeedge|maple|ginkgo)bare$|^(maple|tree|treelow|treeedge)twig$/.test(def.id) ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * vec3(1.35, 1.05, 0.88), 0.75);' : ''}${/^treebare$/.test(def.id) ? 'diffuseColor.rgb = diffuseColor.rgb * 1.4 + vec3(0.012, 0.008, 0.005);' : ''}
        ${def.id === 'fountain' ? '{ vec3 k = diffuseColor.rgb; float o = smoothstep(0.12, 0.3, k.r - k.b) * smoothstep(1.35, 1.9, k.r / max(k.g, 0.01)); diffuseColor.rgb = mix(k, vec3(0.5, 0.35, 0.14) * (0.35 + dot(k, vec3(0.4, 0.5, 0.1)) * 1.5), o); } // 橙色の金具を落ち着いた真鍮色に' : ''}
        ${def.id === 'mansion' ? ASHLAR : ''}
        ${def.id === 'mansion' ? '{ vec3 k = diffuseColor.rgb; float o = smoothstep(0.12, 0.25, k.r - k.b) * smoothstep(2.0, 2.7, k.r / max(k.g, 0.01)); diffuseColor.rgb = mix(k, vec3(0.33, 0.185, 0.135) * (0.5 + dot(k, vec3(0.5, 0.4, 0.1)) * 1.7), o); } // 煙突のれんがを落ち着いた色に\n        if (vWP.y < 10.2 && vWP.x > -11.6 && vWP.x < -9.9 && diffuseColor.b > diffuseColor.r * 0.95) diffuseColor.rgb = vec3(0.6, 0.49, 0.335) * (0.72 + 0.8 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))); // 塔のわきの、絵が青く抜けた所を石の色に' : ''}
        ${/^(tree|lime)$/.test(def.id) ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.12, 0.94, 0.78) * mix(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), 0.085, 0.6) * (0.86 + 0.28 * sin(vWP.y * 5.0 + 3.0 * sin(atan(vWN.z, vWN.x) * 9.0)) * 0.5), smoothstep(2.7, 1.9, vWP.y)); // 幹の絵の緑のまだらを、樹皮の色にそろえる' : ''}
        ${cored(def) && !def.crown ? 'float inLeaf = 1.0;' : ''}
        ${def.crown ? `float inLeaf = step(diffuseColor.r * 1.06, diffuseColor.g); if (diffuseColor.g > diffuseColor.r * 1.06) diffuseColor.rgb *= 0.55; // 葉の房の芯。葉のすき間から見える奥は暗く
        else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * vec3(1.12, 0.98, 0.84), 0.7) * 1.7 + vec3(0.05, 0.04, 0.03); // 幹の橙みを抑え、日陰でも樹皮が見える明るさにする` : ''}
        float luma = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        float pane = smoothstep(0.16, 0.3, diffuseColor.b - diffuseColor.r) * smoothstep(0.5, 0.3, abs(vWN.y)); // 水色のガラスだけを拾う
        ${def.id === 'mansion' ? '{ vec2 q = vWP.xz - vec2(14.5, -51.43); if (length(q) > 4.55 && q.y > 1.0 && abs(q.x) < 4.2 && vWP.y > 0.62 && vWP.y < 2.0 && diffuseColor.g < diffuseColor.r * 1.06) diffuseColor.rgb = vec3(0.05, 0.075, 0.02); } pane *= mix(1.0, smoothstep(0.26, 0.4, diffuseColor.b - diffuseColor.r), step(10.4, vWP.y)); if (diffuseColor.g > diffuseColor.r * 1.02 && diffuseColor.g > diffuseColor.b * 1.12) diffuseColor.rgb *= 0.38; // 屋根窓の青い石枠は光らせない。蔦の芯は暗くして葉の奥に沈める' : ''}
        ${def.lit !== undefined ? `{ vec3 sc = sqrt(diffuseColor.rgb); float lum = dot(sc, vec3(0.3, 0.59, 0.11)); pane = smoothstep(${(def.lit - 0.015).toFixed(3)}, ${(def.lit + 0.02).toFixed(3)}, sc.b - sc.r) * ${def.dark ? 'smoothstep(0.15, 0.11, sc.b - sc.r) * smoothstep(0.1, 0.16, lum) * smoothstep(0.36, 0.29, lum)' : `smoothstep(${def.deep ? '0.14, 0.24' : '0.3, 0.42'}, lum) * smoothstep(0.9, 0.8, lum)${def.cap ? ` * max(smoothstep(${(def.cap + 0.02).toFixed(2)}, ${(def.cap - 0.04).toFixed(2)}, lum), smoothstep(0.09, 0.13, sc.b - sc.r))` : ''}`} * smoothstep(0.5, 0.3, abs(vWN.y)); }` : ''}
        ${def.pane ? 'pane = 1.0;' : ''}
        ${glassy ? `gPaneMask = pane; if (pane > 0.01) { gRoom = room(${BAYS[def.id] ? 'vBP, (vBP - vBC) / length(vWP - cameraPosition), vBN' : def.grid ? 'vec3(vMapUv, 0.0), gridRay(normalize(vWP - cameraPosition), normalize(vWN)), vec3(0.0, 0.0, 1.0)' : 'vWP, normalize(vWP - cameraPosition), normalize(vWN)'}, ${def.glow ? '1.0' : def.few ? '0.38' : '0.5'}, clamp(uGlow, 0.0, 1.6));${def.glow ? ' gRoom *= mix(vec3(1.0), vec3(1.15, 0.8, 0.46), min(uGlow, 1.0));' : ''}${def.pane ? ' { vec3 r = reflect(normalize(vWP - cameraPosition), normalize(vWN)); float g = min(uGlow, 1.0); gRoom *= mix(vec3(' + (def.clear ? '0.62' : '0.36') + '), mix(vec3(0.2), vec3(1.12, 0.88, 0.62), smoothstep(0.2, 0.42, gRoom.r)), g); gRoom += vec3(0.16, 0.24, 0.34) * smoothstep(-0.1, 0.55, r.y) * (1.0 - 0.93 * g); }' : ''} diffuseColor.rgb *= mix(1.0, ${def.glow ? '0.5' : '0.34'}, pane); } // ガラスの色は薄く残し、奥の部屋を透かす` : ''}
        ${def.stem ? `${def.hollow ? 'if (vShed < 0.5) discard; ' : ''}if (vShed > 0.5 && shed(vWP) > 0.5) discard;` : def.bare ? `if (leafCut(diffuseColor.rgb, ${(def.cut || 0).toFixed(2)}) > 0.5 && shed(vWP) > 0.5) discard;` : ''}
        ${def.boughs ? `if (vWP.y < ${(GROUND + def.boughs).toFixed(2)} || leafCut(diffuseColor.rgb, ${(def.cut || 0).toFixed(2)}) < 0.5) discard;` : ''}${def.swap ? 'if (fadeOut(vWP) > 0.5) discard;' : ''}${def.winterOnly ? 'if (fadeIn(vWP) > 0.5) discard;' : ''}
        ${barky(def) ? NEARBARK(def) : ''}
        ${plant ? `diffuseColor.rgb = seasonal(diffuseColor.rgb, vWP, ${def.fall ? cored(def) ? '2.0' : '1.0' : '0.0'});` : ''}
        ${cored(def) ? `{ float px = max(length(dFdx(vWP)), length(dFdy(vWP))), near = 1.0 - smoothstep(26.0, 40.0, distance(cameraPosition, vWP)); // 芯の面にも葉を重ねて描き、葉のない所は抜いて向こうを見せる。遠くでは見分けられないので、近い木だけ
          if (inLeaf > 0.5) { vec3 k = diffuseColor.rgb${def.crown ? '' : ' * 0.72'}; diffuseColor.rgb = k * 0.85;
            if (near > 0.0) { vec3 a = abs(vWN), c = k * 0.5; vec2 p = a.y > max(a.x, a.z) ? vWP.xz : a.x > a.z ? vWP.zy : vWP.xy; float cover = 1.0 - near;
              for (int i = 0; i < 3; i++) { float fi = float(i); vec4 t = lfs(p, fi * 1.3 + 0.4, 2.5 - fi * 0.25, vec2(fi * 0.37, fi * 0.61), px); float m = smoothstep(0.3, 0.5, t.a); c = mix(c, k * t.rgb * (0.95 + fi * 0.6), m); cover = max(cover, m); }
              if (cover < 0.5) discard; diffuseColor.rgb = mix(k * 0.85, c, near); } } }` : ''}
        ${def.bloom ? 'diffuseColor.rgb = dried(diffuseColor.rgb, vWP, mix(0.7, 1.0, step(diffuseColor.g * 1.04 + 0.01, max(diffuseColor.r, diffuseColor.b)))); // 冬は花だけでなく葉も枯れ色に寄せる' : ''}
        ${def.vine ? `{ vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), sat = (hi - min(c.r, min(c.g, c.b))) / max(hi, 0.001); // 石の柱に絡むバラ。冬は花がしぼんだ茶色に、葉が枯れ色になる
          float leaf = smoothstep(0.02, 0.12, (c.g - max(c.r, c.b)) / max(hi, 0.001)), rose = smoothstep(0.3, 0.5, sat)${def.vine === 'urn' ? '' : ' * step(c.g, c.b * 1.35 + 0.02)'} * step(c.b, c.r);
          diffuseColor.rgb = mix(c, vec3(0.34, 0.23, 0.15) * (dot(c, vec3(0.3, 0.59, 0.11)) * 0.9 + 0.22), max(leaf, rose) * uSeason.y * 0.95 * step(vWP.y, 4.0)); }` : ''}
        ${def.snowy ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), uSnow * smoothstep(0.3, 0.6, ${def.id === 'mansion' ? '(gSnowY > 0.0 ? gSnowY : vWN.y)' : def.few ? 'normalize(cross(dFdx(vWP), dFdy(vWP))).y' : 'vWN.y'})${def.crown ? ' * ' + TOPSIDE('vWP') : ''}${def.shelter ? ' * (1.0 - min(roofed(vWP), 1.0) * step(vWP.y, 1.6))' : ''});` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${def.id === 'mansion' ? '\nif (dot(gWall, gWall) > 0.5) normal = gWall;' : ''}`)
      .replace('#include <emissivemap_fragment>', (glassy ? 'totalEmissiveRadiance += gRoom * gPaneMask;' + (def.id === 'mansion' ? PORCH('vWP', 'vWN', 'uGlow') : '')
        : def.lantern ? 'totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * smoothstep(0.45, 0.65, luma) * step(1.9, vWP.y) * uGlow;'
        : def.fire ? 'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.35, 0.7, diffuseColor.r - diffuseColor.b) * (1.5 + 0.5 * sin(uTime * 9.0 + vWP.y * 14.0) * sin(uTime * 5.3 + vWP.x * 9.0 + vWP.z * 9.0));' : '')
        + (def.neon || def.glow ? `\n{ vec3 c = sqrt(diffuseColor.rgb); totalEmissiveRadiance += vec3(0.5, 0.8, 0.9) * smoothstep(0.35, 0.55, c.g - c.r) * smoothstep(0.62, 0.78, c.g) * uNeon * ${def.glow ? '0.1' : '0.18'}; }` : ''));
  };
  if (/^(maidbed|wardrobe)$/.test(def.id) || (def.wing && def.id === 'armchair')) m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vWP = (modelMatrix * vec4(position, 1.0)).xyz;
        #ifdef USE_INSTANCING
          vWP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <map_fragment>', `#include <map_fragment>
        ${def.id === 'wardrobe' ? WARDROBE : def.id === 'armchair' ? ARMCHAIR : `{ vec3 k = diffuseColor.rgb; float o = smoothstep(0.3, 0.46, (k.r - k.b) / max(k.r, 0.01)) * smoothstep(0.06, 0.14, k.g) * (1.0 - smoothstep(1.7, 2.1, k.r / max(k.g, 0.01))), l = dot(k, vec3(0.3, 0.59, 0.11)); int b = int(floor((-70.6 - vWP.z) / 6.0)) + (vWP.y > 5.0 ? 6 : 0);
          vec3 q = b == 3 ? vec3(0.85, 0.58, 0.2) : b == 4 ? vec3(0.62, 0.7, 0.85) : b == 5 ? vec3(0.4, 0.62, 0.38) : b == 7 ? vec3(0.5, 0.36, 0.74) : b == 8 ? vec3(0.86, 0.44, 0.2) : b == 9 ? vec3(0.22, 0.36, 0.68) : b == 10 ? vec3(0.4, 0.62, 0.88) : vec3(0.88, 0.46, 0.6); if (b == 5) { vec2 g = vec2(vWP.x - vWP.y * step(26.5, vWP.x) + vWP.y * step(vWP.x, 26.5), vWP.z) / 0.34, w = abs(fract(g) - 0.5), t = abs(fract(g + 0.5) - 0.5); float a = (smoothstep(0.2, 0.17, w.x) + smoothstep(0.2, 0.17, w.y)) * 0.5, n = max(smoothstep(0.035, 0.02, t.x), smoothstep(0.035, 0.02, t.y)); q = mix(mix(vec3(0.08, 0.4, 0.37), vec3(0.03, 0.12, 0.14), a * 0.75), vec3(0.93, 0.84, 0.62), n * 0.75); }
          float d = abs(vWP.z + 73.6 + 6.0 * floor((-70.6 - vWP.z) / 6.0)) - 1.8, white = smoothstep(0.38, 0.45, d) * smoothstep(0.32, 0.38, vWP.y - (vWP.y > 5.0 ? 5.5 : 0.46)) * smoothstep(0.1, 0.2, l); // 枕とシーツは白くそろえる。まくら側だけ
          vec3 c = mix(k, q * (0.25 + l * 0.95), o); diffuseColor.rgb = mix(c, vec3(0.93, 0.9, 0.85) * (0.55 + 0.45 * smoothstep(0.1, 0.75, l)), white * (smoothstep(0.42, 0.52, k.g / max(k.r, 0.01))));
          if (b == 5) { float cl = max(o, smoothstep(0.42, 0.52, k.g / max(k.r, 0.01))) * smoothstep(0.03, 0.08, l), sh = 0.55 + 0.45 * smoothstep(0.1, 0.75, l), e = smoothstep(0.398, 0.406, d); vec3 bl = mix(q * (0.25 + l * 0.95), vec3(0.07, 0.34, 0.32) * sh, smoothstep(0.36, 0.366, d)); diffuseColor.rgb = mix(k, mix(bl, vec3(0.93, 0.9, 0.85) * sh, e), cl); } } // 掛け布団を部屋の色に。毛布とシーツの境目はまっすぐに`}
`);
  };
  if (def.ivory) m.onBeforeCompile = (s) => { // 白い塗装に焼き込まれた角張った陰を、むらのない象牙色にそろえる。ふたの裏も同じ色にする。金具と黒鍵はそのまま
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = sqrt(max(diffuseColor.rgb, 0.0)); float hi = max(c.r, max(c.g, c.b)), sat = (hi - min(c.r, min(c.g, c.b))) / max(hi, 0.001), paint = max(smoothstep(0.34, 0.2, sat), smoothstep(0.15, 0.09, (c.g - c.b) / max(hi, 0.001)) * smoothstep(0.55, 0.45, sat)) * smoothstep(0.26, 0.36, hi);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.77, 0.66) * mix(0.72, 1.0, smoothstep(0.3, 0.7, hi)), paint * 0.92); }`);
  };
  if (def.mirror) m.onBeforeCompile = (s) => { // 鏡台の鏡。本当に映すと重いので、向かいの壁と床と扉がある部屋を計算で描いて映り込みに見せる
    const { c, n, r, s: st } = def.mirror, f = (v) => v.toFixed(4), v3 = (a) => `vec3(${a.map(f).join(', ')})`; // c 鏡の中心、n 向き、r 横と縦の半径、s 縦のまっすぐな部分の半分
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP, vMW, vMN, vMO;').replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 mm = modelMatrix;
        #ifdef USE_INSTANCING
          mm = modelMatrix * instanceMatrix;
        #endif
        vMP = position; vMW = (mm * vec4(position, 1.0)).xyz; vMN = normalize(mat3(mm) * ${v3(n)}); vMO = (mm * vec4(${f(c[0])}, 0.0, ${f(c[2])}, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP, vMW, vMN, vMO;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 mN = normalize(vMN) * (dot(cameraPosition - vMW, vMN) > 0.0 ? 1.0 : -1.0), mp = vMP - ${v3(c)}, mu = normalize(cross(${v3(n)}, vec3(0.0, 1.0, 0.0)));
        vec2 mq = vec2(sign(mp.y) * max(abs(mp.y) - ${f(st)}, 0.0) / ${f(r[1] - st)}, dot(mp, mu) / ${f(r[0])}); float mirror = step(abs(dot(mp, ${v3(n)})), ${st ? '0.004' : '0.012'}) * step(0.6, abs(dot(normalize(cross(dFdx(vMW), dFdy(vMW))), mN))) * smoothstep(1.0, 0.97, length(mq) * ${st ? '0.84' : '1.0'});
        if (mirror > 0.0) normal = normalize((viewMatrix * vec4(mN, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `if (mirror > 0.0) {
          vec3 N = normalize(mN * vec3(1.0, 0.0, 1.0)), T = normalize(cross(vec3(0.0, 1.0, 0.0), N)), d = vMW - vMO, r = reflect(normalize(vMW - cameraPosition), mN);
          vec3 o = vec3(dot(d, T), d.y, dot(d, N)), v = vec3(dot(r, T), r.y, max(dot(r, N), 0.001)), far = vec3(v.x > 0.0 ? 2.7 : -2.7, v.y > 0.0 ? 3.6 : 0.0, 5.0), k = (far - o) / (v + vec3(1e-5)); float t = min(k.x, min(k.y, k.z)); vec3 p = o + v * t, c;
          if (t == k.y) c = v.y > 0.0 ? vec3(0.86, 0.8, 0.68) : mix(vec3(0.24, 0.1, 0.045), vec3(0.36, 0.27, 0.19), step(abs(p.x), 1.7) * step(abs(p.z - 2.6), 1.5));
          else { c = mix(vec3(0.16, 0.08, 0.045), vec3(0.62, 0.5, 0.4), smoothstep(0.98, 1.02, p.y));
            if (t == k.z) { vec2 a = abs(vec2(p.x + 0.2, p.y - 1.05)) - vec2(0.55, 1.05); c = mix(c, vec3(0.7, 0.6, 0.45), smoothstep(0.1, 0.08, max(a.x, a.y))); c = mix(c, vec3(0.2, 0.1, 0.05), smoothstep(0.01, 0.0, max(a.x, a.y))); }
            else { vec2 a = abs(vec2(p.z - 2.4, p.y - 2.1)) - vec2(0.6, 0.42); c = mix(c, vec3(0.62, 0.42, 0.13), smoothstep(0.09, 0.07, max(a.x, a.y))); c = mix(c, vec3(0.22, 0.34, 0.36), smoothstep(0.01, 0.0, max(a.x, a.y))); } }
          c *= 0.72 + 0.28 * smoothstep(0.0, 0.9, min(min(2.7 - abs(p.x), 5.0 - p.z) + 0.2, min(p.y, 3.6 - p.y) + 0.3)); // 部屋の隅を少し暗く
          vec3 light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.05));
          float ms = mp.y / ${f(r[1])} + dot(mp, mu) / ${f(r[0])} * 0.8, sheen = smoothstep(0.09, 0.0, abs(ms - 0.35)) * 0.1 + smoothstep(0.03, 0.0, abs(ms - 0.08)) * 0.08;
          outgoingLight = mix(outgoingLight, (c * 0.95 + vec3(0.02, 0.025, 0.03) + sheen) * light * mix(1.0, 0.7, smoothstep(0.85, 1.0, length(mq))), mirror); }
        #include <opaque_fragment>`);
  };
  if (REHUE[def.id]) { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); // 持ち物の布や塗りを、部屋のテーマカラーの色相へ替える。明暗と濃淡はそのまま
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vHP = (modelMatrix * vec4(position, 1.0)).xyz;
        #ifdef USE_INSTANCING
          vHP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;').replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 k = diffuseColor.rgb; float hi = max(k.r, max(k.g, k.b)) + 1e-4, sat = (hi - min(k.r, min(k.g, k.b))) / hi, w = 0.0; vec3 q = k; ${REHUE[def.id]} if (vHP.x > 22.0) diffuseColor.rgb = mix(k, q, w); }`); }; }
  m.customProgramCacheKey = () => `prop${barky(def) ? 'B' + def.id : ''}${cored(def) ? 'L' + def.id : ''}${REHUE[def.id] ? def.id : ''}${/^(maidbed)$/.test(def.id)}${def.id === 'wardrobe'}${!!def.wing && def.id === 'armchair'}${!!def.grid}${def.mirror ? JSON.stringify(def.mirror) : ''}${!!def.ivory}${!!def.glow}${!!def.sway}${!!def.lantern}${!!def.fire}${!!def.snowy}${def.lit}${!!def.deep}${def.cap || 0}${!!def.neon}${def.wash}${!!def.few}${plant}${!!def.fall}${!!def.bare}${def.cut || 0}${!!def.bloom}${!!def.stem}${!!def.dark}${!!def.hollow}${def.boughs || 0}${!!def.swap}${!!def.winterOnly}${!!def.shelter}${def.vine}${['mansion', 'maplebare', 'treebare', 'treelowbare', 'ginkgo', 'fountain'].indexOf(def.id)}${def.crown ? def.id : ''}${/bare$/.test(def.id) || BAYS[def.id] ? def.id : ''}${!!def.pane}${!!def.clear}`;
  return def.in ? keepIndoor(m) : m;
}

const noPoint = new THREE.MeshDistanceMaterial(); noPoint.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position = vec4(2.0, 2.0, 2.0, 1.0);'); }; // 館の外側の模型はホールの中へ食い込んでいる。館内の灯りの影には入れない
const cache = new Map(), inner = [], MODELS = __MODELS__;
export const have = (file) => MODELS.includes(file); // have: その模型が入っているか。模型を外した版でも、コードで組んだ所だけで開けるようにする
const fetched = (loader, file) => cache.get(file) || cache.set(file, bring(loader, `${import.meta.env.BASE_URL}models/${file}.glb`)).get(file);
export function fetchAhead(loader) { for (const d of PROPS) if ((d.put?.length || d.like) && !BUILT[d.id] && !MAKE[d.id] && d.id !== 'chandelier' && have(d.file || d.id)) fetched(loader, d.file || d.id); } // 建物を組んでいるあいだに、模型を取り寄せておく
export const arrived = () => Promise.allSettled([...cache.values()]); // 取り寄せた模型が、全部届いたら
export const roomParts = [];
export function showInner(p) { // 外の遠くからは見えない館内の物を省く。2階の部屋の物は、館に近づくまで描かない
  const hall = p.z < 4, rooms = p.z < -51.5, wings = p.z < -66 || (Math.abs(p.x) > 15 && p.z < -52); for (const m of inner) m.visible = m.userData.shop ? p.z > 14 : m.userData.wing ? wings : m.userData.room ? rooms : hall; // 棟の家具は棟や中庭のそば、店の家具は門の外でだけ描く
  for (const o of roomParts) o.visible = rooms;
}
function stretch(o) {
  const src = o.geometry, p = src.attributes.position, q = src.attributes.normal, n = p.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); let z = v.z * VILLA.k + VILLA.z; const far = z < VILLA.cut; if (far) z = VILLA.cut + (z - VILLA.cut) * VILLA.deep;
    P.set([v.x * VILLA.k, v.y * VILLA.k + VILLA.y, z], i * 3); v.fromBufferAttribute(q, i).applyMatrix3(nm); if (far) v.z /= VILLA.deep; v.normalize(); N.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(src.index); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', src.attributes.uv); o.geometry = g; o.matrixWorld.identity();
}
const isLeaf = (def, r, g, b) => (def.leafy?.gold ? r >= b * 1.5 && g >= b * 1.3 && r + g >= 250 : def.fall ? r > b * 1.5 && r > 120 && r > g * 1.1 : g >= r * 1.06 && g >= b * 1.06);
// 重い計算は、裏(crew.js)でも作れるように、画面の物(o)ではなく形・位置・絵の色だけを受け取る
const slim = (g, ...keys) => { const q = new THREE.BufferGeometry(); for (const k of keys) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); return g.index ? q.setIndex(g.index) : q; };
const at16 = (o) => o.matrixWorld.toArray(), M4 = (a) => new THREE.Matrix4().fromArray(a), tight = (I) => new THREE.BufferGeometry().setIndex(I).index.array; // 頂点の数に合った型の並び
const pixels = (o, n) => { const img = o.material.map?.image; if (!img || !o.geometry.attributes.uv) return null; const cv = document.createElement('canvas'); cv.width = cv.height = n; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, n, n); return cx.getImageData(0, 0, n, n).data; };
const kind = ({ id, leafy, fall, crown, boughs, low, tint }) => ({ id, leafy, fall, crown, boughs, low, tint });
const OAKIN = [[0, 9], [0.127, 9], [0.13, 0.33], [0.254, 0.33], [0.3, 0.285], [0.42, 0.27], [0.53, 0.215], [0.634, 0.14], [0.74, 0.04], [0.78, 0]]; // 樫の葉の内側の半径。[高さ, 半径]
const cored = (def) => def.crown || /^(ginkgo|maple|willow)$/.test(def.id); // 葉のかたまりの芯が、葉のすき間から見える木
// 0.1mm単位で同じ位置の頂点に、同じ番号を付ける。番号は order(なければ頂点の並び)で初めて出た順。order にない頂点は、同じ位置の番号か -1
function numbered(P, order) {
  const n = P.count, id = new Int32Array(n).fill(-1); let used = 0;
  if (!(P.array instanceof Float32Array) || P.isInterleavedBufferAttribute) { const ids = new Map(), key = (q) => [P.getX(q), P.getY(q), P.getZ(q)].map((x) => x.toFixed(4)).join(), see = (q) => { const k = key(q); if (!ids.has(k)) ids.set(k, used++); }; if (order) order.forEach(see); else for (let q = 0; q < n; q++) see(q); for (let q = 0; q < n; q++) id[q] = ids.get(key(q)) ?? -1; return { id, used }; }
  const A = P.array, w = P.itemSize, cut = (x) => (x < 0 ? -Math.round(-x * 1e4) || -1e9 : Math.round(x * 1e4)) | 0; let size = 16; while (size < n * 2) size *= 2; const slot = new Int32Array(size).fill(-1), K = new Int32Array(n * 3); // 四捨五入は toFixed(4) と同じ決まり(0.5は0から遠いほうへ、-0.0000は0.0000と別)
  const look = (q, add) => { const x = cut(A[q * w]), y = cut(A[q * w + 1]), z = cut(A[q * w + 2]); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791), j; h = (h ^ (h >>> 15)) & size - 1; while ((j = slot[h]) >= 0 && (K[j * 3] !== x || K[j * 3 + 1] !== y || K[j * 3 + 2] !== z)) h = (h + 1) & size - 1; if (j < 0 && add) { j = slot[h] = used++; K[j * 3] = x; K[j * 3 + 1] = y; K[j * 3 + 2] = z; } return j; };
  if (order) { for (let i = 0; i < order.length; i++) if (id[order[i]] < 0) id[order[i]] = look(order[i], true); for (let q = 0; q < n; q++) if (id[q] < 0) id[q] = look(q, false); } else for (let q = 0; q < n; q++) id[q] = look(q, true); return { id, used };
}
const droopShape = job('droop', NEXT + 60, (g, name, m16, h, want) => { // 柳の太い枝の、垂れ下がった先。葉のある間は葉に隠れず縄のように見えるので、冬だけ見せる側へ分ける。残る枝は、切り口へ向けて細くすぼめる
  const M = M4(m16), P = g.attributes.position, n = P.count, v = new THREE.Vector3(), W = Array.from({ length: n }, (_, q) => new THREE.Vector3().fromBufferAttribute(P, q)), { id, used: kinds } = numbered(P), up = Int32Array.from({ length: kinds }, (_, i) => i), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const hi = new Float64Array(n), out = new Float64Array(n); for (let q = 0; q < n; q++) { v.copy(W[q]).applyMatrix4(M); hi[q] = v.y / h / 3; out[q] = Math.hypot(v.x, v.z) / h / 3; } const X = g.index.array; // 頂点ごとの高さと、幹からの隔たり
  const T = []; for (let i = 0; i < X.length; i += 3) { const t = [X[i], X[i + 1], X[i + 2]]; let y = 0, r = 0; for (const q of t) { y += hi[q]; r += out[q]; } const keep = name === 'limbs' ? !(r > 0.3 && y < 0.6) : !(r > 0.2 && y < 0.7); if (keep) for (const q of t) up[root(id[q])] = root(id[t[0]]); T.push([t, keep]); }
  const size = {}; for (const [t, keep] of T) if (keep) size[root(id[t[0]])] = (size[root(id[t[0]])] || 0) + 1; const main = Math.max(...Object.values(size)), inn = T.map(([t, keep]) => keep && size[root(id[t[0]])] > main * 0.2); // 切れて宙に浮くかけらは冬だけ
  const a = new Set(), b = new Set(); T.forEach(([t], i) => { for (const q of t) (inn[i] ? a : b).add(id[q]); }); const cut = new Set([...a].filter((x) => b.has(x))), link = new Map([...cut].map((x) => [x, x])), top = (x) => { while (link.get(x) !== x) x = link.get(x); return x; };
  T.forEach(([t], i) => { if (!inn[i]) return; const c = t.map((q) => id[q]).filter((x) => cut.has(x)); for (let k = 1; k < c.length; k++) link.set(top(c[k]), top(c[0])); });
  const ends = {}, seen = new Set(); W.forEach((p, q) => { if (!cut.has(id[q]) || seen.has(id[q])) return; seen.add(id[q]); const e = (ends[top(id[q])] ??= { p: new THREE.Vector3(), n: 0 }); e.p.add(p); e.n++; }); const E = Object.values(ends).map((e) => e.p.divideScalar(e.n)), R = 0.17 * h, near = (p) => { let m = 9; for (const e of E) m = Math.min(m, e.distanceTo(p)); return m; }, I = [];
  T.forEach(([t], i) => { if (want ? !inn[i] || near(W[t[0]]) < R * 1.1 : inn[i]) I.push(...t); });
  if (!want) { const used = [...new Set(I)].filter((q) => near(W[q]) < R + 0.05 * h).map((q) => [q, W[q]]), G = 0.04 * h, box = new Map(), at = (x, y, z) => `${x},${y},${z}`, cell = (p) => [Math.floor(p.x / G), Math.floor(p.y / G), Math.floor(p.z / G)]; // 近い頂点だけを見られるように、升目に分けておく
    used.forEach(([, p], i) => { const k = at(...cell(p)); (box.get(k) || box.set(k, []).get(k)).push(i); }); const around = new Map(), beside = (p) => { const [x, y, z] = cell(p), k = at(x, y, z); let l = around.get(k); if (!l) { l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) l.push(...(box.get(at(x + a, y + b, z + c)) || [])); around.set(k, l.sort((a, b) => a - b)); } return l; };
    for (const [q, p] of used) { const d = near(p); if (d > R) continue; if (cut.has(id[q])) { const e = ends[top(id[q])].p; P.setXYZ(q, e.x, e.y, e.z); continue; }
    const c = new THREE.Vector3(); let m = 0; for (const j of beside(p)) { const w = used[j][1]; if (w.distanceToSquared(p) < G ** 2) { c.add(w); m++; } } c.divideScalar(m); const k = 0.12 + 0.88 * THREE.MathUtils.smoothstep(d / R, 0, 1); c.lerp(p, k); P.setXYZ(q, c.x, c.y, c.z); } }
  return { I: tight(I), P: P.array };
});
const oakShape = job('oak', NEXT + 160, (g, name, m16, part) => {
  const pipe = name === 'limbs', M = M4(m16), P = g.attributes.position, v = new THREE.Vector3(), T = [], X = g.index.array, { id, used: kinds } = numbered(P, X), up = Int32Array.from({ length: kinds }, (_, i) => i), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const weld = (q) => id[q], hi = new Float64Array(P.count), out = new Float64Array(P.count); for (let q = 0; q < P.count; q++) { v.fromBufferAttribute(P, q).applyMatrix4(M); hi[q] = v.y / 3; out[q] = Math.hypot(v.x, v.z); }
  for (let i = 0; i < X.length; i += 3) { const t = [X[i], X[i + 1], X[i + 2]]; let y = 0, r = 0; for (const q of t) { y += hi[q]; r = Math.max(r, out[q]); }
    const j = Math.max(1, OAKIN.findIndex((a) => a[0] > y)), [a, b] = [OAKIN[j - 1], OAKIN[j]], lim = y > 0.78 ? 0 : a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) + (pipe ? 0.07 : 0), w = t.map(weld), keep = r < lim; if (keep) { up[root(w[1])] = root(w[0]); up[root(w[2])] = root(w[0]); } T.push([t, w[0], keep]); }
  const size = {}; for (const [, w, keep] of T) if (keep) size[root(w)] = (size[root(w)] || 0) + 1; // 幹から切れて宙に浮く小さなかけらは、枝先と一緒に冬だけ見せる
  const inn = T.map(([, w, keep]) => keep && (pipe || size[root(w)] > 400)), a = new Set(), b = new Set(); T.forEach(([t], i) => { for (const q of t) (inn[i] ? a : b).add(weld(q)); });
  const cut = new Set([...a].filter((n) => b.has(n))), link = new Map([...cut].map((n) => [n, n])), top = (n) => { while (link.get(n) !== n) n = link.get(n); return n; }, sum = {}, I = []; // 切り口の輪
  T.forEach(([t], i) => { const c = t.map(weld).filter((n) => cut.has(n)); if (inn[i]) for (let k = 1; k < c.length; k++) link.set(top(c[k]), top(c[0])); if (inn[i] === (part === 'in') || c.length) if (part === 'out' || inn[i]) I.push(...t); });
  if (part === 'in') { for (let q = 0; q < P.count; q++) { const n = id[q]; if (!cut.has(n)) continue; const e = (sum[top(n)] ??= { q: [], v: new THREE.Vector3() }); e.q.push(q); e.v.add(v.fromBufferAttribute(P, q)); } for (const e of Object.values(sum)) { e.v.divideScalar(e.q.length); for (const q of e.q) P.setXYZ(q, e.v.x, e.v.y, e.v.z); } } // 夏に見せる側は切り口をすぼめて閉じる。冬は外側の枝が重なって隠す
  return { I: tight(I), P: P.array };
});
const redraw = (o, g) => ({ I, P }) => { const p = g.attributes.position; if (P !== p.array) p.array.set(P); g.setIndex(new THREE.BufferAttribute(I, 1)); o.geometry = g; }; // 計算の結果を、形へ書き戻す
const leavesShape = job('leaves', NEXT + 20, (g, px, def) => { // 絵の色を見て、幹と枝の面を外す。根元の緑のまだらも外す
  const P = g.attributes.position, uv = g.attributes.uv, I = []; g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0;
  for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map((k) => g.index.getX(i + k)), m = (f) => (f(t[0]) + f(t[1]) + f(t[2])) / 3, u = m((q) => uv.getX(q)), v = m((q) => uv.getY(q)), q = (Math.min(255, Math.floor((v - Math.floor(v)) * 256)) * 256 + Math.min(255, Math.floor((u - Math.floor(u)) * 256))) * 4;
    const look = (w) => { const a = t.reduce((s, k, n) => s + uv.getX(k) * w[n], 0), b = t.reduce((s, k, n) => s + uv.getY(k) * w[n], 0), e = (Math.min(255, Math.floor((b - Math.floor(b)) * 256)) * 256 + Math.min(255, Math.floor((a - Math.floor(a)) * 256))) * 4; return isLeaf(def, px[e], px[e + 1], px[e + 2]) ? 1 : 0; }, green = look([0.8, 0.1, 0.1]) + look([0.1, 0.8, 0.1]) + look([0.1, 0.1, 0.8]) + look([0.5, 0.5, 0]) + look([0, 0.5, 0.5]) + look([0.5, 0, 0.5]); // 面の7か所を見て、ほとんどが緑なら葉
    if (def.boughs) { if (green || isLeaf(def, px[q], px[q + 1], px[q + 2])) I.push(...t); continue; } // 幹を裸木の模型で出す木は、描いても捨てられる樹皮の面だけを外す
    if (green > 4 && isLeaf(def, px[q], px[q + 1], px[q + 2]) && !((m((k) => P.getY(k)) - y0) < h * 0.3 && Math.hypot(m((k) => P.getX(k)), m((k) => P.getZ(k))) < h * 0.16)) I.push(...t); }
  return tight(I); });
// 木のモデルの葉の面に、葉の房を生やす。色はモデルの絵から拾う
const tuftShape = job('tufts', NEXT + 80, (meshes, def, k, twigs) => { // twigs = 葉のかたまりの外へ出ることのある枝の模型
  const boughs = []; for (const { g, m, step } of twigs?.parts || []) { const M = M4(m), c2 = new THREE.Vector3(...twigs.c), P = g.attributes.position, I = g.index, at = (i) => new THREE.Vector3().fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(M).sub(c2).multiplyScalar(twigs.k); for (let i = 0; i < (I ? I.count : P.count); i += step) { const A = at(i), B = at(i + 1), C = at(i + 2); boughs.push({ A, B, C, n: B.clone().sub(A).cross(C.clone().sub(A)).normalize() }); } }
  const { n: base, size, per = 3 } = def.leafy, rand = rng(def.id.length * 131 + 7), tris = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3(); let total = 0, wsum = 0;
  for (const { g, m, px } of meshes) {
    const pos = g.attributes.position, uv = g.attributes.uv, idx = g.index, MW = M4(m); if (!px) continue;
    const nt = (idx ? idx.count : pos.count) / 3, at = (i) => (idx ? idx.getX(i) : i);
    for (let t = 0; t < nt; t++) {
      const i0 = at(t * 3), i1 = at(t * 3 + 1), i2 = at(t * 3 + 2), u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      const q = (Math.min(255, Math.max(0, Math.floor((v - Math.floor(v)) * 256))) * 256 + Math.min(255, Math.max(0, Math.floor((u - Math.floor(u)) * 256)))) * 4, r = px[q], gg = px[q + 1], bb = px[q + 2];
      const green = isLeaf(def, r, gg, bb); if (!green && def.id !== 'mansion') continue; // 緑の面だけが葉。gold は黄葉
      const A = a.fromBufferAttribute(pos, i0).applyMatrix4(MW).clone(), B = b.fromBufferAttribute(pos, i1).applyMatrix4(MW).clone(), C = c.fromBufferAttribute(pos, i2).applyMatrix4(MW).clone();
      if (!green) { const wx = A.x * k + 0.12 - 14.5, wz = A.z * k - 55.3 + 51.43, wy = A.y * k + GROUND; if (Math.hypot(wx, wz) < 4.55 || wy < 0.62 || wy > 2.0 || Math.abs(wx) > 4.2 || wz < 1) continue; } // 円い塔の植え込みの、絵が白く抜けた所にも葉を生やす
      if (green && def.id === 'mansion' && Math.hypot(A.x * k + 0.12 - 14.5, A.z * k - 55.3 + 51.43) < (A.x * k < 10.9 ? 4.8 : 4.45)) continue; // 塔の壁の中に埋もれた面からは生やさない
      if (def.id === 'mansion' && Math.abs(A.x * k + 0.12) < 14.4 && A.z * k < 2.2 || def.id === 'mansion' && (A.z * k < 4.1 || A.x * k > -10 && A.x * k < 1.8)) continue; // 館内にかかる面には蔦の葉を生やさない
      const n = B.clone().sub(A).cross(C.clone().sub(A)), porch = def.id === 'mansion' && A.x * k < 9, area = n.length() / 2 * (porch ? 2.2 : 1); if (area < 1e-9) continue; // 玄関わきの蔦は葉を濃くする
      tris.push({ A, B, C, n: n.normalize(), w: (total += area), col: green ? new THREE.Color().setRGB(r / 255, gg / 255, bb / 255, THREE.SRGBColorSpace) : new THREE.Color(0x4a6b22) }); if (def.id !== 'mansion' || porch) { mid.addScaledVector(A.clone().add(B).add(C), area / 3); wsum += area; }
    }
  }
  if (!tris.length) return null; { const lum = (q) => q.r * 0.3 + q.g * 0.6 + q.b * 0.1, mean = new THREE.Color(0, 0, 0); for (const t of tris) mean.add(t.col); mean.multiplyScalar(1 / tris.length); const M = lum(mean); for (const t of tris) if (lum(t.col) < M * 0.6) t.col = t.col.clone().lerp(mean, 0.8); } // 絵の黒い所から拾った色は、周りの葉の色へ寄せる
  mid.multiplyScalar(1 / wsum); if (def.crown || def.boughs) { const lo = def.boughs ? def.boughs / k : tris.reduce((m, t) => Math.max(m, t.A.y), 0) * (def.low || 0.13); total = 0; for (let i = tris.length; i--;) if (tris[i].A.y < lo) tris.splice(i, 1); for (const t of tris) t.w = (total += t.B.clone().sub(t.A).cross(t.C.clone().sub(t.A)).length() / 2); } // 根もとの草には葉を生やさない
  const outer = [], tone0 = new THREE.Color(0, 0, 0); if (boughs.length && tris.length) { const near = tris.filter((t, i) => i % Math.ceil(tris.length / 900) === 0).map((t) => t.A), r2 = (0.34 / k) ** 2, lo = (def.boughs || 0) / k; for (const t of tris) tone0.add(t.col); tone0.multiplyScalar(1 / tris.length); for (const t of boughs) if (t.A.y > lo && !near.some((c) => c.distanceToSquared(t.A) < r2)) outer.push({ ...t, col: tone0 }); }
  const count = base + (outer.length ? Math.min(def.leafy.more, Math.round(outer.length * 0.6)) : 0); // 外へ出ている枝にも葉を付ける
  const tuft = def.crown || def.id === 'ginkgo'; // 房の面に沿って葉を寝かせ、芯をおおう
  const L = size / k, leaf = leafGeometry(L, L * 0.92, L * 0.2), lp = leaf.attributes.position, ln = leaf.attributes.normal, lc = leaf.attributes.color, lu = leaf.attributes.uv, li = leaf.index.array, nv = lp.count;
  const P = new Float32Array(count * per * nv * 3), N = new Float32Array(P.length), Cc = new Float32Array(P.length), Uv = new Float32Array(count * per * nv * 2), I = new Uint32Array(count * per * li.length);
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3(), col = new THREE.Color(); let o = 0, io = 0;
  for (let s = 0; s < count; s++) {
    const x = rand() * total; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m].w < x) lo = m + 1; else hi = m; }
    const far = s >= base, t = far ? outer[Math.floor(rand() * outer.length)] : tris[lo]; let u = rand(), w = rand(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    p.copy(t.A).addScaledVector(t.B.clone().sub(t.A), u).addScaledVector(t.C.clone().sub(t.A), w); nn.copy(t.n); const own = def.id !== 'mansion' || t.A.x * k < 9; if (own) { v.copy(p).sub(mid); if (def.id === 'mansion') v.y *= 0.15; } // 屋敷の蔦は、玄関わきだけ塊の中心から外へ。円い塔の蔦は模型の面の向きのまま
    if (own && def.id !== 'mansion' && nn.dot(v) < 0) nn.negate();
    if (own) nn.lerp(v.normalize(), 0.45).normalize(); // 塊としてなめらかに陰がつくよう、外向きに寄せる
    if (far) nn.set(p.x, 0, p.z).normalize().setY(0.6).normalize();
    const shade = 0.86 + 0.3 * THREE.MathUtils.smoothstep(nn.y, -0.6, 0.9) + (rand() - 0.5) * 0.12;
    for (let j = 0; j < per; j++) {
      d.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.95).addScaledVector(nn, tuft ? 0.42 : def.id === 'mansion' ? 0.6 : 1); if (def.leafy.hang) d.set((rand() - 0.5) * 0.5 + nn.x * 0.25, -1, (rand() - 0.5) * 0.5 + nn.z * 0.25); d.y -= 0.35; d.normalize(); // 外へ伸びて少し垂れる
      q.setFromUnitVectors(Y, d); q2.setFromAxisAngle(Y, rand() * 6.283); q.multiply(q2); const sc = 0.75 + rand() * 0.55, tone = shade * (0.94 + rand() * 0.12) * (def.tint || 1) * (tuft ? 1.14 : 1);
      col.copy(t.col).offsetHSL((rand() - 0.5) * 0.03, 0.04, 0);
      for (let m = 0; m < nv; m++, o += 3) {
        v.fromBufferAttribute(lp, m).multiplyScalar(sc); v.y += L * 0.42 * sc; v.applyQuaternion(q).add(p).addScaledVector(nn, L * (tuft ? 0.06 : -0.12)); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z;
        v.fromBufferAttribute(ln, m).applyQuaternion(q); if (v.dot(nn) < 0) v.negate(); v.lerp(nn, 0.72).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z;
        Uv[(o / 3) * 2] = lu.getX(m); Uv[(o / 3) * 2 + 1] = lu.getY(m); Cc[o] = col.r * lc.getX(m) * tone; Cc[o + 1] = col.g * lc.getY(m) * tone; Cc[o + 2] = col.b * lc.getZ(m) * tone;
      }
      const base = (s * per + j) * nv; for (let m = 0; m < li.length; m++) I[io++] = base + li[m];
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uv, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
});
const stainShape = job('stain', 20, (parts, puts) => stain(parts.map(([g, m]) => [g, M4(m)]), puts)); // 足もとの陰
const builtShape = job('built', 120, (id) => { const [make, light] = BUILT[id], f = make(light); return { ...f, bays: OFFICE_ROOMS[f.glass] }; });
async function load(loader, def, scene, garden) {
  if (!def.put?.length) return;
  if (BUILT[def.id]) { // 町家とビル。模型は使わず、壁・窓・手すり・屋根を形から作る。paleは白い石の家
    const k = BUILT[def.id][2]; ask(builtShape, def.id).use((f) => { const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), glass = (BAYS[f.glass] ||= f.bays, material(null, { id: f.glass, pane: true, lit: 0.03, snowy: true, hue: [0.2, 0.27, 0.34], ...f.look }, garden));
    for (const [g, mat, tint] of [...f.tinted.map(([g, how]) => [g, dress(how), 1]), ...[f.roof, ...(f.more || [])].map(([g, how]) => [g, dress(how), 0]), [f.pane, glass, 0]]) { const im = new THREE.InstancedMesh(g, mat, def.put.length); im.name = def.id; def.put.forEach(({ at, yaw = 0, s = 1, pale }, i) => { im.setMatrixAt(i, m.compose(new THREE.Vector3(...at), q.setFromAxisAngle(up, yaw - HP), new THREE.Vector3(s * k, s * k, s * k))); if (tint) im.setColorAt(i, pale ? c.setRGB(1.14, 1.26, 1.56) : c.setHex(TINTS[(i * 3) % TINTS.length])); }); im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); } });
    return;
  }
  const file = def.file || def.id; if (!MAKE[def.id] && !have(file)) return;
  const src = MAKE[def.id] ? MAKE[def.id]() : (await fetched(loader, file)).scene.clone(), turn = new THREE.Group();
  src.rotation.y = -HP; turn.add(src); turn.updateMatrixWorld(true); // 元のモデルは+X向き
  const box = new THREE.Box3().setFromObject(turn), size = box.getSize(new THREE.Vector3()), k = def.scale || (def.fit ? def.fit[1] / size[def.fit[0]] : 1);
  if (!def.scale) src.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2); else src.position.y = -box.min.y; if (/^tree/.test(file)) src.position.y -= 0.12 / k; // 根を少し土に沈める
  turn.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), place = def.put.map(({ at, yaw = 0, s = 1 }) => new THREE.Matrix4().compose(new THREE.Vector3(...at), q.setFromAxisAngle(up, yaw).clone(), (Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)).multiply(new THREE.Vector3(k, k * (def.tall || 1), k))));
  const meshes = []; src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (def.in) { const K = new THREE.Matrix4().makeScale(k, k, k); ask(stainShape, meshes.map((o) => [slim(o.geometry, 'position'), K.clone().multiply(o.matrixWorld).toArray()]), def.put.map(({ at, yaw, s }) => ({ at, yaw, s }))).use(() => {}); }
  if (def.crease) for (const o of meshes) o.geometry = toCreasedNormals(o.geometry, def.crease); // 面を減らした模型の角張った陰をならす
  for (const o of meshes) {
    if (o.name !== 'twigs' && /^willow(bare|twig)$/.test(def.id)) { const g = o.geometry.clone(), r = ask(droopShape, slim(g, 'position'), o.name, at16(o), size.y, def.part === 'twigs').got; redraw(o, g)(fast ? await r : r); } else if (/^(trunk|boughs)$/.test(def.part)) { if (/^(limbs|twigs)$/.test(o.name) !== (def.part === 'boughs')) continue; } else if (def.part && def.part !== 'out' && (o.name === 'twigs') !== (def.part === 'twigs')) continue; // 細い小枝は冬だけ見せる
    if ((def.part === 'in' || def.part === 'out') && o.name !== 'twigs') { const g = o.geometry.clone(), r = ask(oakShape, slim(g, 'position'), o.name, at16(o), def.part).got; redraw(o, g)(fast ? await r : r); }
    if (def.id === 'oak' || (def.crown && def.boughs)) { const g = o.geometry, px = g.index && pixels(o, 256), r = px && ask(leavesShape, slim(g, 'position', 'uv'), px, kind(def)).got; if (px) { g.setIndex(new THREE.BufferAttribute(fast ? await r : r, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); } } // 割れていた幹と枝を外し、葉だけ残す
    const add = (mat, shade) => {
      if (def.id === 'station') { const g = o.geometry, P = g.attributes.position, I = [], v = new THREE.Vector3(); // 右の壁の読めない看板、粗い庇、雨どい、塔を外す(作り直した物はcivic.js)
        for (let i = 0; i < g.index.count; i += 3) { let sign = false, hood = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, g.index.getX(i + k)).applyMatrix4(o.matrixWorld).applyMatrix4(place[0]); const dz = v.z - STATION.z, dx = Math.abs(v.x - 0.44); if (v.y > 11.35 || (dx > 2.88 && dx < 4 && (dz < -2.9 || dz > 5.0) && v.y > 6.42 && v.y < 8.12) || (dx > 3.05 && dx < 3.8 && dz > 5.12 && v.y < 7.75) || (v.x > 7.95 && v.y > 5 && v.y < 6.64) || (dx < 1.9 && dz < -3.62 && v.y > 3.1 && v.y < 5) || (dx < 3.2 && dz < -4.3 && v.y > 1.5 && v.y < 5.2) || (dx < 0.6 && dz < -4.3 && v.y > 5.6 && v.y < 7.1) || (dx > 3.05 && dx < 3.75 && dz < -3.05 && v.y < 7.75)) sign = true; if (Math.abs(v.x - 0.44) < 3.6 && v.z < STATION.z - 3.98 && v.y > 1.5 && v.y < 5.2) hood++; } if (!sign && hood < 2) I.push(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)); } g.setIndex(I); }
      const im = new THREE.InstancedMesh(o.geometry, mat, place.length); im.name = def.id; place.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
      if (def.id === 'mansion') im.customDistanceMaterial = noPoint; im.castShadow = shade && !def.far; im.receiveShadow = shade; im.computeBoundingSphere(); if (def.swap || (def.bare && !shade)) { im.userData.fade = !!def.swap && shade; winterSwap.leafed.push(im); } if (def.winterOnly) { im.visible = false; winterSwap.bare.push(im); } else if (/bare$/.test(def.id) && o.name === 'limbs' && im.castShadow && def.id !== 'ginkgobare') winterSwap.cast.push(im); if ((def.bare || def.winterOnly) && shade && im.castShadow) im.customDepthMaterial = bareDepth(o.material.map, def); if (def.in) { tagIndoor(im); im.userData.room = def.put.every(({ at }) => Math.abs(at[0]) > H.x); im.userData.wing = !!def.wing; im.userData.shop = !!def.shop; inner.push(im); } scene.add(im);
    };
    add(material(o.material.map, def, garden), true); if (!def.line || o.userData.plain) continue;
    if (!o.geometry.attributes.smoothNormal) addSmoothNormals(o.geometry); o.geometry.computeBoundingBox();
    const g = o.geometry.boundingBox.getSize(new THREE.Vector3()), s0 = def.put[0].s, sk = Array.isArray(s0) ? Math.max(...s0) : 1, unit = Math.max(g.x, g.y, g.z) / (Math.max(size.x, size.y, size.z) * k * sk);
    add(outlineMaterial(def.line * unit, 0x3a2c38, true), false);
  }
  if (def.leafy) { // 葉の房。影は元のモデルが落とすので、ここでは受けるだけ
    const b = def.leafy.on && PROPS.find((x) => x.id === def.leafy.on); let twigs = null;
    if (b && have(b.file || b.id)) { const s2 = (await fetched(loader, b.file || b.id)).scene.clone(), t2 = new THREE.Group(); s2.rotation.y = -HP; t2.add(s2); t2.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(t2), c2 = b2.getCenter(new THREE.Vector3()).setY(b2.min.y); twigs = { c: c2.toArray(), k: b.fit[1] / (b2.max.y - b2.min.y) / k, parts: [] };
      s2.traverse((o) => { if (o.isMesh && /^(twigs|limbs)$/.test(o.name)) twigs.parts.push({ g: slim(o.geometry, 'position'), m: at16(o), step: o.name === 'twigs' ? 6 : 12 }); }); }
    ask(tuftShape, meshes.map((o) => ({ g: slim(o.geometry, 'position', 'uv'), m: at16(o), px: pixels(o, 256) })), kind(def), k, twigs).use((g) => { if (!g) return; const im = new THREE.InstancedMesh(g, leafMat(def.far ? 0.006 : 0.014, !!def.fall, !!def.bare), place.length); place.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); });
  }
  if (/^(sofa|armchair|chair)$/.test(def.id)) for (const { at, yaw = 0 } of def.put) seat(...at, yaw, def.id === 'chair' ? 0.47 : 0.45, def.id === 'chair' ? 0.05 : 0.2);
  if (def.in && !def.pass) for (const { at, yaw = 0, s = 1 } of def.put) { const t = Array.isArray(s) ? s : [s, s, s], c = Math.abs(Math.cos(yaw)), n = Math.abs(Math.sin(yaw)), w = size.x * k * t[0] / 2, d = size.z * k * t[2] / 2; block(at[0], at[2], c * w + n * d, n * w + c * d, at[1]); }
}
export function loadProps(loader, scene, garden, town, progress) {
  for (const d of PROPS) if (town.put[d.id]) d.put = town.put[d.id];
  for (const d of PROPS) if (d.like) d.put = PROPS.find((x) => x.id === d.like).put; // 冬の裸木は、葉のある木と同じ場所に立つ
  for (const x of [-2.85, 2.85]) block(x, -71.12, 0.3, 0.3, F); block(-26, 11, 6, 6, GROUND, 1); block(46, -20, 1.3, 1.3, GROUND, 1); for (const [x, z] of COLUMNS) block(x, z, 0.12, 0.12, F);
  buildPiano(scene, block);
  buildChandeliers(scene, PROPS.splice(0, PROPS.length, ...PROPS.filter((d) => d.id !== 'chandelier')).filter((d) => d.id === 'chandelier').flatMap((d) => d.put));
  let n = 0; return Promise.all(PROPS.map((d) => load(loader, d, scene, garden).then(() => progress?.(++n / PROPS.length)))).then((v) => { const end = () => { buildContacts(scene); cache.clear(); return v; }; return fast ? settled().then(end) : end(); }); // 足もとの陰は、全部そろってから敷く
}
