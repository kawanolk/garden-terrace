import * as THREE from 'three';
import { HALL as H } from './hall.js';
import { GREENHOUSE as GH, GAZEBOS, ROSES, TZ } from './garden.js';
import { SHOPS, FRONT, PLAZA, AVENUE } from './shops.js';
import { SEATS } from './seats.js';

// 1人称の操作の部品。見ている向き、手の届く相手、いまいる場所の名前
export const face = { yaw: 0, pitch: 0, to: null, sens: 1 }; // to: 座ったときなど、ゆっくり向ける先  sens: 見回す速さ(設定)
export const aim = (d) => { face.to = null; face.yaw = Math.atan2(-d.x, -d.z); face.pitch = Math.asin(THREE.MathUtils.clamp(d.y / (Math.hypot(d.x, d.y, d.z) || 1), -1, 1)); };
export const turn = (dx, dy) => { if (!dx && !dy) return; face.to = null; face.yaw -= dx * face.sens; face.pitch = THREE.MathUtils.clamp(face.pitch - dy * face.sens, -1.5, 1.5); };
// 向きを一瞬で切り替えず、近いほうへゆっくり回して向ける(半回転で1.2秒ほど)。途中で見回したら、そこでやめる
export function swing(yaw, pitch) { const d = Math.atan2(Math.sin(yaw - face.yaw), Math.cos(yaw - face.yaw)); face.to = { yaw: face.yaw, pitch: face.pitch, dy: d, dp: pitch - face.pitch, t: 0, d: 0.4 + Math.abs(d) * 0.25 }; }
export function drift(dt) { const q = face.to; if (!q) return; q.t = Math.min(1, q.t + dt / q.d); const k = q.t * q.t * (3 - 2 * q.t); face.yaw = q.yaw + q.dy * k; face.pitch = q.pitch + q.dp * k; if (q.t === 1) face.to = null; }

// マウスで見回す。動きはいったんためて、1コマに1回だけ向きに足す。視点が吹っ飛ぶ元は3つあり、どれもここで止める。
// 1つめは、ブラウザが混ぜる大きな値。カーソルが窓の端(15%)に近づくと、ブラウザは真ん中へ戻す。その距離(窓の幅か高さの35%以上)が「動き」として届くことがある。
//   大きすぎる値は、次の1回まで預かる。同じ向きに大きく動き続けていれば本物なので足し、続かなければ捨てる。マウスから直に読めるときは戻す動きがないので、桁違いの値だけを疑う
// 2つめは、固定し直した直後や、窓の外から戻った直後の1回目。離れていた分や、前に動かした分が、まとめて混じる。1回目は使わない(fresh)
// 3つめは、画面が一瞬止まったあいだの動きが、まとめて届くこと。止まった直後だけ、1コマに回る角度を抑えて何コマかに分ける。動いた分は減らさない
const hand = { x: 0, y: 0, held: null, fresh: true, slow: false };
export const anew = () => { hand.fresh = true; hand.held = null; hand.x = hand.y = 0; };
export function sweep(x, y, k, lim = Infinity, t = performance.now()) { // x, y: 動いた量  k: 1あたりの角度  lim: これを超えたら疑う(0なら窓の広さから決める)
  if (!x && !y) return; if (hand.fresh) { hand.fresh = false; return; } const h = hand.held; hand.held = null;
  if (h && t - h.t < 90 && h.x * x + h.y * y > 0.2 * (h.x * h.x + h.y * h.y)) { x += h.x; y += h.y; }
  else if (Math.abs(x) > (lim || innerWidth * 0.3) || Math.abs(y) > (lim || innerHeight * 0.3)) { hand.held = { x, y, t }; return; }
  hand.x += x * k; hand.y += y * k;
}
export function swivel(gap) { // gap: 前のコマからの秒数
  const l = Math.hypot(hand.x, hand.y); if (!l) return; if (gap > 0.07) hand.slow = true;
  const k = Math.min(1, (hand.slow ? 0.2 : 1) / l); turn(hand.x * k, hand.y * k); hand.x *= 1 - k; hand.y *= 1 - k; if (k === 1) hand.slow = false;
}

const NAMES = { cafe: ['カフェ', '読書室'], books: ['本屋'], pens: ['文具店'], aroma: ['アロマ工房'], salon: ['試着サロン'], wagashi: ['和菓子店'], onsen: ['湯'], inn: ['お宿'] };
const EAST = [['談話室', '洗面所', '洗濯室', '個室1', '個室2', '個室3'], ['浴室', '個室4', '個室5', '個室6', '個室7', '個室8']];
const WEST = [['茶の間', '客間', '試作室', '図書室'], ['衣装部屋', '屋根裏1', '屋根裏2', '屋根裏3']];
const near = (x, z, [cx, cz], r) => Math.hypot(x - cx, z - cz) < r;
export function placeAt({ x, y, z }) { // 足もとの位置から、場所の名前を決める
  const up = y > 4.5 ? 1 : 0, a = Math.abs(x);
  if (y > -0.3 && z < -53.5 && z > H.back && a < H.roomX) {
    if (a < H.x) return up ? '2階の回廊' : y < 1 ? '玄関ホール' : null; // 階段の途中では変えない
    return up ? (z > H.room1 ? (x > 0 ? '書斎' : '主寝室') : null) : x < 0 ? 'リビング' : z > -64.4 ? 'ダイニング' : 'キッチン';
  }
  if (y > -0.3 && z < H.back && z > -73.3 && a < 28.2) return up ? '裏の回廊 2階' : '裏の回廊';
  if (y > -0.3 && z < -70.6 && a > 19.6 && a < 28.2 && z > (x > 0 ? -106.8 : -94.8)) { const b = Math.floor((-70.6 - z) / 6), w = x > 0 ? '東棟' : '西棟'; return a < 22.1 ? `${w} ${up + 1}階の廊下` : (x > 0 ? EAST : WEST)[up][b] ?? null; }
  if (up) return z > -50.2 ? 'バルコニー' : null;
  for (const s of SHOPS) if (x * s.s > FRONT + 0.2 && x * s.s < FRONT + s.d && z > s.z && z < s.z + s.w) return NAMES[s.id][s.split && x * s.s > FRONT + s.split ? 1 : 0];
  if (z > AVENUE.z1 - 2) return '駅前'; if (z > AVENUE.z0) return '店の通り'; if (z > 25) return '市場';
  if (Math.abs(x - GH.x) < GH.hx && Math.abs(z - GH.z) < GH.hz) return '温室';
  if (GAZEBOS.some((g) => near(x, z, g, 2.6))) return 'あずまや';
  if (near(x, z, [ROSES.x, ROSES.z], 11)) return 'バラ園';
  if (y > -0.3 && Math.abs(z - TZ) < 7.5 && a < 7) return 'テラス';
  if (near(x, z, [0, -13], 9)) return '噴水の広場'; if (z < -73 && z > -90 && a < 19) return '中庭'; if (near(x, z, [0, -104], 20)) return '池のほとり'; if (x < -24 && z < -94) return '小川の公園';
  return null;
}

// 正面にあって手の届く、話せる人か座れる場所
const p = new THREE.Vector3(), d = new THREE.Vector3(), f = new THREE.Vector3();
export function reach(camera, maids, floor) {
  let best = null, top = 0; camera.getWorldDirection(f);
  const test = (far, wide, hit) => { d.copy(p).sub(camera.position); const l = d.length(); if (l > far) return; const c = d.dot(f) / l; if (c > wide && c - l * 0.03 > top) { top = c - l * 0.03; best = hit; } };
  for (const m of maids) { m.headPos(p); p.y -= 0.45; test(3.4, 0.86, { maid: m, text: `${m.def.name}に話しかける` }); }
  for (const s of SEATS) { if (Math.abs(s.y - floor) > 0.5) continue; p.set(s.x, s.y + 0.55, s.z); test(2.3, 0.82, { seat: s, text: '座る' }); }
  return best;
}
