import { GARDEN, TERRACE, RAILS, PILLARS, ROOMS, FRONTS } from './solids.js';
import { book } from './crew.js';
import { GROUND, TZ, GREENHOUSE as GH, GAZEBOS } from './garden.js';
import { YAWS as GYAW } from './gazebo.js';
import { HALL as H } from './hall.js';
import { SK, SF, FRONT, PLAZA, AVENUE } from './shops.js';

// 歩ける場所の一覧。それぞれ範囲[x0, x1, z0, z1]と床の高さを持ち、段差が小さい隣どうしだけを行き来できる
export const EYE = 1.55;
const F = H.floor, U = F + H.upper, L = F + H.landing, S = H.stair, lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
const flat = (y) => () => y;
const ramp = (za, ya, zb, yb) => Object.assign((x, z) => lerp(ya, yb, (z - za) / (zb - za)), { slope: true }); // 階段の上には物を置かない
const side = (x) => lerp(L, U, (Math.abs(x) - S.mid) / (H.edge - S.mid));
const both = (x0, x1, z0, z1, y) => [[x0, x1, z0, z1, y], [-x1, -x0, z0, z1, y]];
export const AREAS = [
  [-6.5, 6.5, TZ - 3.5, TZ + 7.1, flat(0)], // テラス
  [-2.1, 2.1, TZ - 5.5, TZ - 3.4, ramp(TZ - 5.4, GROUND, TZ - 3.9, 0)], [-2.1, 2.1, TZ + 7, TZ + 8.8, ramp(TZ + 7.2, 0, TZ + 8.5, GROUND)],
  [-62, 62, -45.2, 23.4, flat(GROUND)], [-62, 62, -121, -80, flat(GROUND)], ...both(19.5, 62, -80.2, -45, flat(GROUND)), // 庭。屋敷の横を回って裏の池まで
  [-1.4, 1.4, -47.1, -45.1, ramp(-45.2, GROUND, -46.8, 0.225)], [-0.75, 0.75, -53.5, -47, Object.assign((x, z) => (z > -49.7 ? 0.225 : z < -50.2 ? F + 0.02 : lerp(0.225, F + 0.02, (-49.7 - z) / 0.5)), { slope: true })], // 玄関。石の床と、扉の前の踏み段
  [-6.6, 6.6, H.z1 + 0.4, H.z0 - 0.35, flat(F)], // ホール1階
  [-1.35, 1.35, S.top - 0.1, S.foot + 0.2, ramp(S.foot, F, S.top, L)], [-S.mid, S.mid, H.z1 + 0.4, S.top, flat(L)], // 中央の階段と踊り場
  ...both(S.mid - 0.1, H.edge + 0.25, H.z1 + 0.4, S.top - 0.35, side), // 左右に分かれる階段
  ...both(H.edge + 0.22, H.x - 0.4, H.z1 + 0.4, H.z0 - 0.35, flat(U)), [-H.edge - 0.3, H.edge + 0.3, H.z0 - H.bridge + 0.25, H.z0 - 0.35, flat(U)], // 回廊
  [-0.5, 0.5, H.z0 - 0.4, -49.6, flat(U)], [-1.85, 1.85, -50, -48, flat(U)], [-1.1, 1.1, -48.1, -47.5, flat(U)], // バルコニー
  ...both(H.x - 0.5, H.x + 0.7, H.roomDoor - 0.5, H.roomDoor + 0.5, flat(U)), ...both(H.x + 0.5, H.roomX - 0.4, H.room1 + 0.4, H.room0 - 0.4, flat(U)), // 2階の部屋
  ...both(H.x - 0.5, H.x + 0.7, H.roomDoor - 0.5, H.roomDoor + 0.5, flat(F)), ...both(H.x + 0.5, H.roomX - 0.4, H.back + 0.4, H.room0 - 0.4, flat(F)), ...both(H.backDoor - 0.5, H.backDoor + 0.5, H.back - 0.6, H.back + 0.5, flat(F)), // 1階の左右の部屋と、裏の回廊へ出る扉
];
// 通れない物。[x, z, 横の半幅, 奥行の半幅, 床の高さ]
const solid = book('solid', [[0, 1.7 + TZ, 7.6, 6.4, GROUND], [0, -13, 2.9, 2.9, GROUND, 1], [0, (H.z1 + S.foot) / 2, 1.95, (S.foot - H.z1) / 2 + 0.15, F]]);
export const block = (x, z, hx, hz, y, round = 0) => solid.push([x, z, hx + 0.25, hz + 0.25, y, round]);
block(0, -104, 15.2, 15.2, GROUND, 1); // 裏の池
// 小川。西の木立の泉から裏の池へ流れる。絵(town.js)と同じ点を使う。小道が渡る所は石橋
const smooth = (pts, n = 3) => { for (; n--;) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]); } o.push(pts[pts.length - 1]); pts = o; } return pts; };
export const STREAM = smooth([[-13.5, -108.5], [-19, -106.2], [-25, -103.2], [-31.8, -103.6], [-38, -105.6], [-44, -103], [-50, -100.4], [-55, -101]]), SPRING = { x: -57, z: -101.4, r: 3.2 };
export const BRIDGE = { x: -31.8, z: -103.6, half: 3, top: 1.2, rise: 0.44, w: 1.1 }, GINKGO = { x: 0, z: -81.6, r: 2.3, dx: 0.18, dz: -0.78 }; // dx,dz: 幹がモデルの中心からずれている分
for (const [x, z] of STREAM) if (Math.abs(x - BRIDGE.x) > BRIDGE.w + 0.5) block(x, z, 1.05, 1.05, GROUND, 1);
block(SPRING.x, SPRING.z, SPRING.r, SPRING.r, GROUND, 1); block(GINKGO.x, GINKGO.z, GINKGO.r, GINKGO.r, GROUND, 1);
AREAS.push([BRIDGE.x - BRIDGE.w, BRIDGE.x + BRIDGE.w, BRIDGE.z - BRIDGE.half, BRIDGE.z, ramp(BRIDGE.z - BRIDGE.half, GROUND, BRIDGE.z - BRIDGE.top, GROUND + BRIDGE.rise)], [BRIDGE.x - BRIDGE.w, BRIDGE.x + BRIDGE.w, BRIDGE.z, BRIDGE.z + BRIDGE.half, ramp(BRIDGE.z + BRIDGE.top, GROUND + BRIDGE.rise, BRIDGE.z + BRIDGE.half, GROUND)]);
// あずまや。正面の石段から上がって中に立てる。壁の外は「床なし」(-99)
GAZEBOS.forEach(([x, z], i) => { const c = Math.cos(GYAW[i]), s = Math.sin(GYAW[i]); block(x, z, 2.28, 2.28, GROUND, 1); AREAS.push([x - 2.7, x + 2.7, z - 2.7, z + 2.7, Object.assign((px, pz) => { const u = (px - x) * c - (pz - z) * s, v = (px - x) * s + (pz - z) * c, r = Math.hypot(u, v); return (r < 1.32 && v > 0.1) || r < 0.92 || (Math.abs(u) < 0.42 && v > 0 && r < 2.62) ? GROUND + 0.48 * Math.min(1, Math.max(0, (2.55 - v) / 0.68)) : -99; }, { slope: true })]); });
// 門の外。門を抜けて市場の広場へ出て、店の通りを駅前まで歩ける
AREAS.push([-1.15, 1.15, 23.0, 25.5, ramp(24.3, GROUND, 25.3, SK)], [-PLAZA.x + 0.4, PLAZA.x - 0.4, 25.4, PLAZA.z1 + 0.1, flat(SK)], [-FRONT + 0.05, FRONT - 0.05, PLAZA.z1, AVENUE.z1, flat(SK)], [-9, 9, AVENUE.z1 - 0.1, AVENUE.z1 + 5.6, flat(SK)]);
// 温室。壁と、通路の両わきの植物の台。東の扉から入る
for (const q of [-1, 1]) { block(GH.x, GH.z + q * GH.hz, GH.hx, 0.05, GROUND); block(GH.x + GH.hx, GH.z + q * (GH.hz / 2 + 0.55), 0.05, GH.hz / 2 - 0.55, GROUND); block(GH.x + 2.75, GH.z + q * (GH.hz / 2 + 1.1), 1.0, GH.hz / 2 - 1.1, GROUND); }
block(GH.x - GH.hx, GH.z, 0.05, GH.hz, GROUND); block(GH.x - 2.75, GH.z, 1.0, GH.hz, GROUND);

// 庭と町と館内に置いた物。体の幅は block が足す
for (const [x, z, w, d] of GARDEN) block(x, z, w * 0.46, d * 0.46, GROUND, 1); for (const [x, z, w, d] of TERRACE) block(x, z, w * 0.5, d * 0.5, 0, 1); for (const [x, z, w, d] of RAILS) block(x, z, w / 2, d / 2, 0);
for (const [x, z] of PILLARS) block(x, z, 0.3, 0.3, F, 1); for (const [x, z, w, d] of ROOMS) for (const y of [F, U]) block(x, z, w / 2, d / 2, y); for (const z of FRONTS) for (const s of [-1, 1]) { block(s * (FRONT - 0.15), z, 0.12, 1.45, SK); block(s * (FRONT + 0.35), z, 0.1, 1.3, SF); }

const blocked = (x, z, y) => solid.some(([cx, cz, hx, hz, f, round]) => {
  if (Math.abs(f - y) > 0.3) return false; const dx = (x - cx) / hx, dz = (z - cz) / hz; return round ? dx * dx + dz * dz < 1 : Math.abs(dx) < 1 && Math.abs(dz) < 1;
});
function floorAt(x, z, y) { // 足もとにいちばん近く、ふさがれていない床の高さ。階段と平らな床が重なる所では階段を選ぶ
  let best = null, slope = null;
  for (const [x0, x1, z0, z1, f] of AREAS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) {
    const h = f(x, z); if (Math.abs(h - y) >= 0.42) continue;
    if (f.slope) { if (slope === null || Math.abs(h - y) < Math.abs(slope - y)) slope = h; } else if ((best === null || Math.abs(h - y) < Math.abs(best - y)) && !blocked(x, z, h)) best = h;
  }
  return slope ?? best;
}
// C++で組んだ棟の歩ける範囲と壁を足す
export function setWorld(areas, solids) {
  for (const [x0, x1, z0, z1, lo, hi, axis] of areas) AREAS.push([x0, x1, z0, z1, axis ? Object.assign(axis === 1 ? (x) => lerp(lo, hi, (x - x0) / (x1 - x0)) : (x, z) => lerp(lo, hi, (z - z0) / (z1 - z0)), { slope: true }) : () => lo]);
  for (const [x, z, hx, hz, y, r] of solids) { const e = Math.abs(y - GROUND) < 0.01 ? 0.3 : 0; solid.push([x, z, hx + e, hz + e, y, r]); } // 外壁の中へ入りこまないよう、体の幅を足す
}
export function feetAt(p) { // いまの位置にいちばん近い床を探す
  let best = null, gap = 1e9;
  for (const [x0, x1, z0, z1, f] of AREAS) {
    const x = Math.min(x1, Math.max(x0, p.x)), z = Math.min(z1, Math.max(z0, p.z)), y = f(x, z), d = Math.hypot(x - p.x, z - p.z) * 2 + Math.abs(y + EYE - p.y);
    if (d < gap && floorAt(x, z, y) !== null) { gap = d; best = { x, y, z }; }
  }
  return best;
}
// 壁に当たったら壁沿いに滑らせる
export function stepTo(feet, dx, dz) {
  for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) {
    if (!a && !b) continue; const y = floorAt(feet.x + a, feet.z + b, feet.y);
    if (y !== null) { feet.x += a; feet.z += b; feet.y = y; return true; }
  }
  return false;
}

// 場所どうしのつながり。視点ボタンで移動するときは、この道をたどって実際に歩く
const n = (x, y, z, up) => ({ p: [x, y + EYE, z], up }), E2 = H.x - 0.9, M = (H.z1 + S.top) / 2;
export const SPOTS = {
  fountain: n(5, GROUND, -9), fside: n(5, GROUND, -17, 'fountain'), path: n(0, GROUND, -24, 'fside'), porch: n(0, GROUND, -44, 'path'), entry: n(0, F, -50.5, 'porch'),
  hall: n(0, F + 0.5, -55.6, 'entry'), foot: n(0, F, S.foot + 0.4, 'hall'), top: n(0, L, S.top, 'foot'), land: n(0, L, M, 'top'),
  rs: n(S.mid, L, M, 'land'), re: n(H.edge, U, M, 'rs'), rc: n(E2, U, M + 1.4, 're'), rd: n(E2, U, H.roomDoor, 'rc'), library: n(H.x + 1.4, U, H.roomDoor + 0.1, 'rd'),
  ls: n(-S.mid, L, M, 'land'), le: n(-H.edge, U, M, 'ls'), lc: n(-E2, U, M + 1.4, 'le'), ld: n(-E2, U, H.roomDoor, 'lc'), bedroom: n(-H.x - 1.4, U, H.roomDoor + 0.1, 'ld'),
  upper: n(E2 - 0.35, U, H.z0 - 3.4, 'rd'), bridge: n(0, U, H.z0 - 0.9, 'upper'), balcony: n(0, U, -48.9, 'bridge'),
};
const chain = (k) => { const a = []; for (; k; k = SPOTS[k].up) a.push(k); return a; };
export function route(a, b) {
  const A = chain(a), B = chain(b), meet = A.find((k) => B.includes(k));
  return [...A.slice(0, A.indexOf(meet) + 1), ...B.slice(0, B.indexOf(meet)).reverse()];
}
export function nearSpot(p) { return Object.keys(SPOTS).reduce((m, k) => (Math.hypot(...SPOTS[k].p.map((v, i) => (v - p.getComponent(i)) * (i === 1 ? 3 : 1))) < Math.hypot(...SPOTS[m].p.map((v, i) => (v - p.getComponent(i)) * (i === 1 ? 3 : 1))) ? k : m)); }
