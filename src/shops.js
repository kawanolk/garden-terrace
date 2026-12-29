// 門の外の市場と、駅へ続く店の通りの並び。建物はC++(cpp/estate.cpp)がこの表から組む。
// 通りは門からまっすぐ南へ延びる。s: 東+1/西-1、z: 間口の北の端、w: 間口、d: 奥行き、split: 奥の部屋との仕切り
export const SK = -0.48, SF = -0.44, FRONT = 5.5; // 石畳の高さ、店の床の高さ、通りの中心から店の正面まで
export const PLAZA = { x: 22, z0: 28, z1: 54 }, AVENUE = { z0: 54, z1: 115 }, STATION = { z: 126.6 };
const HP = Math.PI / 2, def = (id, sign, s, z, o) => ({ id, sign, s, z, w: 9, d: 7.5, split: 0, awn: 0, noren: 0, roof: 0x52648c, ...o });
// 市場の屋台 [x, z, 向き]
export const STALLS = [[-8, 33.5, HP], [-8, 47.5, HP], [8, 40.5, -HP], [-16.5, 40.5, HP], [16.5, 33.5, -HP], [16.5, 47.5, -HP]],
  STALLS2 = [[-8, 40.5, HP], [8, 33.5, -HP], [8, 47.5, -HP], [-16.5, 33.6, HP]];
export const SHOPS = [
  def('cafe', 'CAFÉ', 1, 62, { d: 12.5, split: 7.5, wall: 0xead9bd, front: 0x4a2f24, awn: 0x6f4a8c, floor: 0x8a5a34, int: 0xf0e0c4, wain: 0x5a3a26 }), // カフェ。奥は読書室
  def('books', 'BOOKS', 1, 71, { wall: 0xcfd8e0, front: 0x27406a, awn: 0x2f4f86, floor: 0x7a5230, int: 0xeee4cf, wain: 0x4a3426, roof: 0x5a5868 }), // 本屋
  def('pens', 'STATIONERY', -1, 62, { wall: 0xd3e0cc, front: 0x2e5a44, awn: 0x3d7a58, floor: 0x9a6a3c, int: 0xf3ead6, wain: 0x5c4630, roof: 0x7a4f42 }), // 文具店
  def('aroma', 'AROMA ATELIER', -1, 71, { wall: 0xe6d5e2, front: 0x6a3f66, awn: 0x9a78b8, floor: 0xb0845a, int: 0xf4e8ef, wain: 0xcbb3c6 }), // アロマ工房
  def('salon', 'FITTING SALON', 1, 88, { wall: 0xf0e6d8, front: 0x5a1f2a, awn: 0x8a2a3a, floor: 0x6a3f2a, int: 0xf2e4d8, wain: 0x4a2a2a, roof: 0x4a4a58 }), // 試着サロン
  def('wagashi', '和菓子', 1, 97, { wall: 0xf2ead8, front: 0x4a3628, noren: 0xe9a3b4, floor: 0x9a7a52, int: 0xefe6d0, wain: 0x6a5238, roof: 0x55606a }), // 和菓子店
  def('onsen', '湯', -1, 88, { wall: 0xdccfb4, front: 0x5a4630, noren: 0x2f4a7a, floor: 0x8f9090, int: 0xd9c9a8, wain: 0x7a7468, roof: 0x4a5560 }), // 湯屋
  def('inn', 'お宿', -1, 97, { wall: 0xeee9dc, front: 0x3f3a34, noren: 0x7a3a34, floor: 0xb9bf7c, int: 0xe6dcc0, wain: 0xcdbf9c, roof: 0x4f5a66 }), // 宿
];
for (const a of SHOPS) { // 隣の店と接している側は外壁を作らない。隣より奥へ出ている分だけ作る
  const nb = (dz) => SHOPS.find((b) => b.s === a.s && b.z === a.z + dz), lo = nb(-9), hi = nb(9);
  a.e0 = lo ? (lo.d < a.d ? lo.d : 99) : 0; a.e1 = hi ? (hi.d < a.d ? hi.d : 99) : 0;
}
// 店の中の位置を世界座標に直す。u: 間口(北の端から南へ)、v: 正面の壁からの奥行き、y: 床からの高さ
export function inShop(id) {
  const a = SHOPS.find((q) => q.id === id), r = (u, v, yaw = 0, s = 1, y = 0) => ({ at: [a.s * (FRONT + v), SF + y, a.z + u], yaw, s });
  r.out = -a.s * HP; r.in = a.s * HP; r.shop = a; return r; // out: 通りのほうを向く
}
