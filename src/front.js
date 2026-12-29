import { stuff } from './stuff.js';
import * as THREE from 'three';
import { toon, softRamp, Builder, raise } from './toon.js';
import { nature, GROUND } from './garden.js';
import { capital, leaf, shaft } from './column.js';
import { gable, dormer, SLATES } from './gable.js';
import { crown, BRICKS } from './roof.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ask, early, job } from './crew.js';

// 屋敷の正面の作り込み。模型は遠目にはよいが、近くでは窓や石段の線がゆがむ。
// 模型の窓の手前に本物の枠と桟とガラスを、石段の上にまっすぐな踏み石を、玄関に石のアーチを重ねる
const CREAM = 0xe9dfc6, STONE = 0xcdbf9f, STONE2 = 0xd9ccae;
const arch = (hw, y0, ys, rise, n = 28) => { const p = [[-hw, y0], [-hw, ys]]; for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); p.push([Math.cos(a) * hw, ys + Math.sin(a) * rise]); } p.push([hw, ys], [hw, y0]); return p.map((q) => new THREE.Vector2(...q)); };
const ring = (outer, inner, depth) => { const open = [outer[0], outer.at(-1), inner[0], inner.at(-1)].every((p) => Math.abs(p.y - outer[0].y) < 1e-6), s = new THREE.Shape(open ? [...outer, ...inner.slice().reverse()] : outer); if (!open) s.holes.push(new THREE.Path(inner)); /* 足もとの高さが同じなら馬蹄形にする。穴として抜くと、足もとに厚みのない板が残って床とちらつく */ return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }); };
const W = { hw: 0.75, spring: 2.1, rise: 0.7, z: -0.3 };
// 窓の位置。[中心, 壁の面, 向き(y軸の回転)]。模型の壁の面を測った値で、上下2段に並ぶ
const BAYS = [...[-8.61, -4.87, 4.815, 8.54].map((x) => [x, -51.82, 0]), ...[-16.08, -13.08].map((x) => [x, -47.72, 0]),
  ...[-1, 1].flatMap((s) => [-60.5, -56.34, -52.29].map((z) => [s * 18.55, z, s * Math.PI / 2]))];
const WINDOWS = BAYS.flatMap(([a, c, r], i) => [[a, 1.13, c, r, i * 2], [a, 6.2, c, r, i * 2 + 1]]);
const WALL = 0xcabd9f; // 模型の壁になじむ石の色

// 壁に向かって右がx、手前がzの、窓1つぶんの石の飾り。要石・縁・窓台・手すり子
const console3 = (w0, w1, h, d) => { // 渦を巻いた持ち送りの形の要石。横から見た形を幅へ押し出し、下へ細くする
  const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26; p.push([d * (0.36 + 0.64 * Math.pow(Math.cos(Math.min(1, t * 1.12) * Math.PI / 2), 0.9)) - d * 0.2 * Math.sin(t * Math.PI) + d * 0.16 * Math.exp(-(((t - 0.92) / 0.09) ** 2)), h * (1 - t)]); }
  const s = new THREE.Shape([[-0.12, h], ...p, [-0.12, 0]].map((q) => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(-Math.PI / 2);
  const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * (w1 + (w0 - w1) * a.getY(i) / h)); g.computeVertexNormals(); return g; };
const BAL = [[0.05, 0], [0.05, 0.05], [0.03, 0.07], [0.034, 0.1], [0.062, 0.17], [0.06, 0.22], [0.032, 0.31], [0.028, 0.34], [0.046, 0.355], [0.046, 0.4]];
function dressing(y, up) {
  const b = new Builder(), f = { outline: false }, ys = y + W.spring + (up ? 0.04 : 0), h0 = up ? 5.46 : 0.5, sill = y - 0.1, top = up ? 9.6 : 4.92;
  const o = [[-1.46, h0], [-1.46, top], [1.46, top], [1.46, h0]].map((q) => new THREE.Vector2(...q));
  b.add(ring(o, arch(0.84, y - 0.05, ys, 0.79), 0.5), WALL, { p: [0, 0, -0.46], ...f }); // 飾りを抜いた跡をふさぐ平らな石
  for (const [r0, r1, d, c] of [[1.12, 0.98, 0.17, STONE2], [1.0, 0.86, 0.12, STONE], [0.88, 0.75, 0.075, STONE2]]) b.add(ring(arch(r0, y - 0.03, ys, r0 - 0.05), arch(r1, y - 0.03, ys, r1 - 0.05), d + 0.4), c, { p: [0, 0, -0.4], ...f });
  for (const s of [-1, 1]) { b.box(0.44, 0.07, 0.3, STONE2, s * 0.99, ys + 0.05, 0.1, f); b.box(0.38, 0.11, 0.25, STONE, s * 0.99, ys - 0.04, 0.09, f); b.box(0.42, 0.045, 0.28, STONE2, s * 0.99, ys - 0.115, 0.1, f); } // 迫元
  const ky = ys + 0.72, kh = top - ky + (up ? 0.42 : -0.06); // 要石
  b.add(console3(0.54, 0.36, kh, 0.46), STONE2, { p: [0, ky, 0.05], ...f }); b.box(0.66, 0.07, 0.6, STONE2, 0, ky + kh + 0.02, 0.24, f); b.box(0.6, 0.05, 0.54, STONE, 0, ky + kh - 0.035, 0.22, f);
  for (const x of [-0.13, 0, 0.13]) { const g = console3(0.055, 0.045, kh - 0.1, 0.46); b.add(g, STONE2, { p: [x * 0.92, ky + 0.02, 0.082], ...f }); }
  for (const s of [-1, 1]) b.cyl(0.085, 0.085, 0.05, STONE, s * 0.28, ky + kh - 0.17, 0.36, 18, { r: [0, 0, Math.PI / 2], ...f });
  b.box(2.36, 0.09, 0.5, STONE2, 0, sill + 0.02, 0.2, f); b.box(2.26, 0.05, 0.44, STONE, 0, sill - 0.05, 0.18, f); // 窓台と手すり子
  const bh = sill - 0.075 - h0 - 0.06, k = bh / 0.4; b.box(2.2, 0.07, 0.4, STONE2, 0, h0 + 0.035, 0.16, f);
  for (const s of [-1, 1]) { b.box(0.24, bh, 0.34, STONE, s * 0.96, h0 + 0.06 + bh / 2, 0.15, f); b.box(0.14, bh * 0.62, 0.02, STONE2, s * 0.96, h0 + 0.06 + bh / 2, 0.325, f); }
  for (let i = 0; i < 9; i++) b.lathe(BAL.map(([r, t]) => [r * 1.25, t * k]), STONE2, -0.72 + i * 0.18, h0 + 0.06, 0.2, 12, f);
  return b;
}

const arcBand = (r0, r1, h) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); s.absarc(0, 0, r0, Math.PI, 0, true); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 72 }); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; }; // 手前へふくらむ半円の帯

function paneArt() { // 窓の奥。暗い部屋の手前に、左右へ絞ったカーテン。右半分は夜に灯る所の絵
  const make = (night) => { const c = document.createElement('canvas'); c.width = 256; c.height = 480; const g = c.getContext('2d'), G = g.createLinearGradient(0, 0, 0, 480);
    if (night) { G.addColorStop(0, '#ffd58e'); G.addColorStop(0.55, '#f0a95a'); G.addColorStop(1, '#a8622e'); } else { G.addColorStop(0, '#39506e'); G.addColorStop(0.6, '#4d6a88'); G.addColorStop(1, '#6b8aa3'); }
    g.fillStyle = G; g.fillRect(0, 0, 256, 480);
    for (const s of [0, 1]) for (let i = 0; i < 9; i++) { const v = 0.8 + 0.2 * Math.sin(i * 2.1 + 0.6), edge = (t) => 96 - 62 * Math.sin(Math.min(1, t / 0.62) * Math.PI / 2) + (t > 0.62 ? (t - 0.62) * 60 : 0), col = night ? [255 * v, 214 * v, 150 * v] : [226 * v, 218 * v, 204 * v];
      g.fillStyle = `rgb(${col.map(Math.round)})`; g.beginPath(); for (let j = 0; j <= 24; j++) { const t = j / 24, w = edge(t) * (i / 9), x = s ? 256 - w : w; j ? g.lineTo(x, t * 480) : g.moveTo(x, 0); } for (let j = 24; j >= 0; j--) { const t = j / 24, w = edge(t) * ((i + 1) / 9), x = s ? 256 - w : w; g.lineTo(x, t * 480); } g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return [make(false), make(true)];
}

// 夜、玄関のランタンが柱と床と壁を照らす分
export const PORCH = (p, n, g) => `{ vec3 pl = vec3(0.0, 3.85, -49.0) - ${p}; float pd = length(pl), pk = (0.35 + 0.65 * max(dot(normalize(${n}), pl / pd), 0.0)) / (1.0 + pd * pd * 0.16) * smoothstep(9.0, 3.0, pd) * step(-52.2, ${p}.z) * step(${p}.y, 5.15) * smoothstep(5.2, 3.4, abs(${p}.x)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.34) * pk * 0.95 * clamp(${g} / 1.2, 0.0, 1.0); }`;
const frontShape = job('front', 700, () => {
  const b = new Builder(), flat = { outline: false }, geos = [];
  const kit = [dressing(1.13, 0), dressing(6.2, 1)];
  for (const [y, up, k] of [[1.13, 0, kit[0]], [6.2, 1, kit[1]]]) { const ys = y + W.spring + (up ? 0.04 : 0), z = W.z;
    k.add(ring(arch(0.93, y - 0.12, ys, 0.88), arch(W.hw - 0.055, y + 0.07, ys, W.rise - 0.055), 0.09), CREAM, { p: [0, 0, z - 0.02], ...flat });
    k.box(0.07, W.spring + W.rise, 0.09, CREAM, 0, y + (W.spring + W.rise) / 2, z + 0.03, flat); // 縦の桟
    k.box(W.hw * 2, 0.075, 0.1, CREAM, 0, ys, z + 0.03, flat); for (const q of [0.36, 0.7]) k.box(W.hw * 2, 0.036, 0.05, CREAM, 0, y + W.spring * q, z + 0.01, flat);
    for (const a of [-1, 1]) k.box(0.036, W.rise * 1.02, 0.05, CREAM, a * 0.24, ys + W.rise * 0.42, z + 0.01, { r: [0, 0, -a * 0.6], ...flat }); // 扇の桟
  }
  for (const [a, y, c, r, n] of WINDOWS) { for (const q of kit[n % 2].parts) { const g = q.g.clone(); g.rotateY(r); g.translate(a, 0, c); b.parts.push({ g, outline: false }); }
    const g = new THREE.PlaneGeometry(1.7, W.spring + W.rise + 0.16); g.translate(0, y + (W.spring + W.rise) / 2, W.z - 0.015); g.rotateY(r); g.translate(a, 0, c);
    g.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(4).fill([0.95, 0.7, 1, 0.25, 0.85, 1, 0.12, 0.8, 0.9, 0.15, 0.6, 1][n % 12]), 1)); geos.push(g); }
  // 角の石。長短を交互に積み、にじんだ模様の上に重ねる
  const quoin = (x, z, sx, sz) => { for (const [y0, y1] of [[0.52, 4.86], [5.48, 9.66]]) { const n = 9, h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const L = i % 2 ? 0.78 : 1.12, M = i % 2 ? 1.12 : 0.78, d = 0.12, y = y0 + h * (i + 0.5), c = i % 2 ? STONE : STONE2;
    b.box(L, h - 0.035, 0.2, c, x - sx * (L / 2 - d), y, z + sz * (d - 0.1), flat); b.box(0.2, h - 0.035, M, c, x + sx * (d - 0.1), y, z - sz * (M / 2 - d), flat); } } };
  const pier = (x, z, sx, sz) => { for (const [y0, y1] of [[0.5, 4.88], [5.46, 9.68]]) { const L = 1.2, d = 0.07, y = (y0 + y1) / 2; b.box(L, y1 - y0, 0.2, WALL, x - sx * (L / 2 - d), y, z + sz * (d - 0.1), flat); b.box(0.2, y1 - y0, L, WALL, x + sx * (d - 0.1), y, z - sz * (L / 2 - d), flat); } }; // 角石のすぐ奥の平らな下地。模型の波打った石を隠す
  for (const q of [[-18.55, -47.72, -1, 1], [-10.44, -47.72, 1, 1], [-18.55, -64.4, -1, -1], [18.58, -64.4, 1, -1]]) pier(...q);
  // 左右の壁の、窓の間の石積み。平らな目地の上に、段ごとに半分ずらした石を並べる
  const ashlar = (x, s, z0, z1) => { const bx = (w, h, d, c, X, y, z) => (s ? b.box(w, h, d, c, X, y, z, flat) : b.box(d, h, w, c, z, y, X, flat)), S = s || 1; /* s=0 は正面向き(x が奥行き、z0-z1 が横) */ for (const [y0, y1] of [[0.52, 4.58], [5.36, 9.66]]) { const n = 9, h = (y1 - y0) / n, W2 = z1 - z0; bx(0.1, y1 - y0, W2, 0xa3957a, x - S * 0.068, (y0 + y1) / 2, (z0 + z1) / 2);
    for (let i = 0; i < n; i++) { const cuts = [z0]; for (let c = z0 + (i % 2 ? 0.36 : 0.74); c < z1 - 0.2; c += 0.74) cuts.push(c); cuts.push(z1); for (let k = 0; k < cuts.length - 1; k++) bx(0.1, h - 0.022, cuts[k + 1] - cuts[k] - 0.022, [WALL, 0xc6b999, 0xcec2a5][(i * 2 + k) % 3], x - S * 0.05, y0 + h * (i + 0.5), (cuts[k] + cuts[k + 1]) / 2); } } };
  for (const s of [-1, 1]) for (const [z0, z1] of [[-63.4, -61.9], [-59.1, -57.7], [-54.95, -53.7]]) ashlar(s < 0 ? -18.58 : 18.645, s, z0, z1);
  for (const [x0, x1] of [[-10.5, -9.95], [-7.26, -6.2], [-3.5, -2.95], [2.95, 3.46], [6.2, 7.26], [9.98, 10.5]]) ashlar(-51.728, 0, x0, x1);
  for (const q of [-1, 1]) { b.box(0.24, 1.0, 1.1, WALL, q * 2.97, 4.96, -51.4, flat); b.box(7.5, 0.9, 0.12, WALL, q * 6.7, 4.96, -51.82, flat); b.box(7.5, 0.14, 0.2, STONE2, q * 6.7, 4.7, -51.78, flat); } // 正面の帯の裏当てと、下の縁
  b.box(0.1, 10.2, 1.95, WALL, -10.5, 5.1, -50.88, flat); // 左の塔の内側の壁。面の乱れで光が漏れるのを隠す
  b.box(0.5, 1.12, 0.92, STONE, -18.55, -0.06, -49.44, flat); b.box(0.42, 0.16, 0.42, STONE2, -19.02, -0.52, -49.34, flat); // 雨樋の足元
  quoin(-18.55, -47.72, -1, 1); quoin(-10.44, -47.72, 1, 1); quoin(-18.55, -64.4, -1, -1); quoin(18.58, -64.4, 1, -1);
  // 壁を回る帯。[高さの下, 上, 出]。下の土台、階の境、軒の下
  const BAND = [[0.08, 0.44, 0.27], [0.44, 0.52, 0.19], [4.8, 4.9, 0.2], [4.9, 5.02, 0.31], [5.02, 5.12, 0.43], [5.12, 5.2, 0.34], [5.2, 5.47, 0.05], [9.6, 9.7, 0.1], [9.7, 9.9, 0.17], [9.9, 10.14, 0.28], [10.14, 10.24, 0.46], [10.24, 10.36, 0.68], [10.36, 10.52, 0.86], [10.52, 10.78, 0.98], [10.78, 10.9, 0.9]];
  for (const [y0, y1, d] of BAND) { const h = y1 - y0, y = (y0 + y1) / 2, c = d > 0.3 || d < 0.1 ? STONE2 : STONE;
    for (const [x0, x1] of [[-10.4, -3.08], [3.08, 10.3]]) b.box(x1 - x0, h, d + 0.1, c, (x0 + x1) / 2, y, -51.82 + (d - 0.1) / 2, flat);
    b.box(8.11 + d * 2, h, d + 0.1, c, -14.495, y, -47.72 + (d - 0.1) / 2, flat); b.box(d + 0.1, h, 4.1, c, -10.44 + (d - 0.1) / 2, y, -49.77, flat);
    for (const [s, z0, z1] of [[-1, -64.4 - d, -47.72 + d], [1, -64.4 - d, -50.7]]) { const e = y > 9.6 ? d + 0.05 : d; b.box(e + 0.1, h, z1 - z0, c, s * (18.55 + (e - 0.1) / 2), y, (z0 + z1) / 2, flat); if (y > 9.6) b.box(8.2 + e, h, 0.3, c, s * (10.35 + (8.2 + e) / 2), y, -64.25 - e + 0.15, flat); } }
  for (const s of [-1, 1]) b.box(0.86, 0.16, 14.2, STONE, s * 18.9, 10.97, -57.6, flat); // 瓦の下端の押さえ
  crown(b, { STONE, STONE2 });
  // 玄関の柱頭と、バルコニーの手すり
  for (const x of [-1.84, 1.76]) capital(b, x, -47.76, 4.0, 4.92, 0.42, 0.62, 0.62); for (const x of [-2.62, 2.6]) capital(b, x, -49.55, 4.0, 4.92, 0.33, 0.5, 0.5);
  for (const s of [-1, 1]) { const x = -0.025 + s * 2.375, z = -49.8; capital(b, x, z, 8.92, 9.8, 0.36, 0.68, 0.56); b.box(1.08, 0.34, 1.0, STONE, x, 5.64, z, flat); b.box(1.0, 0.1, 0.92, STONE2, x, 5.86, z, flat); shaft(b, x, z, 5.91, 8.92, 0.4); b.lathe([[0.36, 0], [0.42, 0.03], [0.45, 0.07], [0.42, 0.11], [0.42, 0.29], [0.455, 0.33], [0.47, 0.38], [0.4, 0.43]], STONE, x, 8.5, z, 40, flat); } // バルコニーの柱。溶けたような模型の柱を、中に隠す太さと位置
  b.box(2.2, 0.4, 0.9, STONE, 0, 4.72, -47.03, flat); b.box(2.3, 0.06, 1.0, STONE2, 0, 4.5, -47.03, flat); for (const y of [4.57, 4.86]) b.box(2.1, 0.03, 0.04, STONE2, 0, y, -46.57, flat); // 下の板。丸い花を並べる
  for (let i = -3; i <= 3; i++) { for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI * 2; b.ball(0.036, i % 2 ? STONE2 : CREAM, i * 0.29 + Math.cos(a) * 0.062, 4.715 + Math.sin(a) * 0.062, -46.575, { s: [1, 1, 0.7], ...flat }); } b.ball(0.034, CREAM, i * 0.29, 4.715, -46.55, flat); }
  for (const [r0, r1, y, h, c] of [[2.95, 3.32, 5.42, 0.1, STONE], [2.99, 3.27, 5.52, 0.04, STONE2], [3.0, 3.26, 6.2, 0.05, STONE], [2.93, 3.34, 6.25, 0.11, STONE2], [2.99, 3.28, 6.36, 0.03, STONE2]]) { b.add(arcBand(r0, r1, h), c, { p: [0, y, -49.8], ...flat }); for (const s of [-1, 1]) b.box(r1 - r0, h, 2.0, c, s * (r0 + r1) / 2, y + h / 2, -50.8, flat); }
  // バルコニーの床の縁。手すりと同じ曲線で段を重ね、歯の形の飾りを並べる。下は平らな天井に、灯りを囲む丸い縁
  for (const [r0, r1, y, h, c] of [[2.7, 3.37, 4.86, 0.1, STONE], [2.8, 3.42, 4.96, 0.05, STONE2], [2.8, 3.4, 5.01, 0.12, STONE], [2.8, 3.51, 5.13, 0.05, STONE2], [2.8, 3.55, 5.18, 0.13, STONE], [2.8, 3.58, 5.31, 0.05, STONE2], [2.8, 3.46, 5.36, 0.065, STONE2]]) { b.add(arcBand(r0, r1, h), c, { p: [0, y, -49.8], ...flat }); for (const s of [-1, 1]) b.box(r1 - r0, h, 2.0, c, s * (r0 + r1) / 2, y + h / 2, -50.8, flat); }
  for (let i = 0; i <= 62; i++) { const a = i / 62 * Math.PI; b.box(0.09, 0.085, 0.1, STONE2, Math.cos(a) * 3.43, 5.075, -49.8 + Math.sin(a) * 3.43, { r: [0, Math.PI / 2 - a, 0], ...flat }); } for (const s of [-1, 1]) for (let i = 1; i < 11; i++) b.box(0.1, 0.085, 0.09, STONE2, s * 3.43, 5.075, -49.8 - i * 0.174, flat);
  { const g = new THREE.CircleGeometry(3.3, 72, 0, Math.PI).rotateX(Math.PI / 2); b.add(g, WALL, { p: [0, 4.89, -49.8], ...flat }); b.box(6.6, 0.03, 2.0, WALL, 0, 4.905, -50.8, flat); }
  // バルコニーの床。扉の前から扇の形に石を敷く
  { const Y = 5.512, R = [0.42, 0.78, 1.24, 1.72, 2.2, 2.34, 2.92], SL = [0xe2d6ba, 0xd6c8aa, 0xeadfc6, 0xcdbfa2], sec = (r0, r1, a0, a1, c) => { const k = Math.max(2, Math.ceil((a1 - a0) * 10)), P = [], I = []; for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; P.push(Math.cos(a) * r0, 0, Math.sin(a) * r0, Math.cos(a) * r1, 0, Math.sin(a) * r1); } for (let i = 0; i < k; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } b.add(g, c, { p: [0, Y, -49.8], ...flat }); };
    b.box(5.9, 0.012, 0.34, 0x8f8470, 0, 5.499, -49.97, flat); sec(0, 2.95, 0, Math.PI, 0x8f8470); b.parts.at(-1).g.translate(0, -0.007, 0); sec(0.006, 0.12, 0.01, Math.PI - 0.01, 0x9a6a58); for (let i = 0; i < 7; i++) sec(0.128, 0.408, i / 7 * Math.PI + 0.02, (i + 1) / 7 * Math.PI - 0.02, i % 2 ? 0xeadfc6 : 0xc8a98a);
    for (let q = 0; q < R.length - 1; q++) { const r0 = R[q] + 0.008, r1 = R[q + 1] - 0.008, thin = R[q + 1] - R[q] < 0.2, k = thin ? 44 : 4 + q * 2, off = q % 2 && !thin ? 0.5 : 0; for (let i = off ? -1 : 0; i < k; i++) { const a0 = Math.max(0, (i + off) / k * Math.PI), a1 = Math.min(Math.PI, (i + 1 + off) / k * Math.PI), e = 0.007 / ((r0 + r1) / 2); if (a1 - a0 > 0.02) sec(r0, r1, a0 + e, a1 - e, thin ? (i % 2 ? 0x9a6a58 : 0xd9c9a4) : SL[(i * 5 + q * 3 + 8) % 4]); } }
    for (let i = 0; i < 9; i++) b.box(0.64, 0.006, 0.3, SL[(i * 3) % 4], (i - 4) * 0.655, Y - 0.002, -49.965, flat); }
  for (const [r, t] of [[0.52, 0.03], [0.44, 0.016], [0.2, 0.022]]) b.add(new THREE.TorusGeometry(r, t, 8, 56).rotateX(Math.PI / 2), STONE2, { p: [0, 4.885, -49.0], ...flat });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, g = leaf(0.055, 0.2, 0.03); g.rotateX(Math.PI / 2); g.rotateY(a); b.add(g, i % 2 ? STONE2 : CREAM, { p: [Math.sin(a) * 0.19, 4.875, -49.0 + Math.cos(a) * 0.19], ...flat }); }
  for (const x of [-0.72, 0, 0.72]) { b.box(0.6, 0.02, 0.6, STONE, x, 4.465, -47.03, flat); b.box(0.5, 0.02, 0.5, CREAM, x, 4.452, -47.03, flat); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.ball(0.045, STONE2, x + Math.cos(a) * 0.085, 4.44, -47.03 + Math.sin(a) * 0.085, { s: [1, 0.5, 1], ...flat }); } b.ball(0.05, CREAM, x, 4.435, -47.03, { s: [1, 0.6, 1], ...flat }); }
  const post = (x, z) => b.lathe(BAL.map(([r, t]) => [r * 1.75, t * 1.62]), STONE2, x, 5.555, z, 14, flat);
  for (let i = 0; i <= 34; i++) { const a = i / 34 * Math.PI; post(Math.cos(a) * 3.13, -49.8 + Math.sin(a) * 3.13); } for (const s of [-1, 1]) for (let i = 1; i < 7; i++) post(s * 3.13, -49.8 - i * 0.286);
  for (const [r0, r1, z, c] of [[1.34, 1.16, -50.1, STONE2], [1.2, 1.0, -50.15, STONE], [1.04, 0.85, -50.2, STONE2]]) b.add(ring(arch(r0, 5.5, 8.3, r0, 36), arch(r1, 5.5, 8.3, r1, 36), 0.4), c, { p: [0, 0, z - 0.4], ...flat }); // 2階中央の縁
  b.add(console3(0.5, 0.34, 1.0, 0.5), STONE2, { p: [0, 9.22, -50.22], ...flat }); b.box(0.62, 0.07, 0.6, STONE2, 0, 10.2, -50.02, flat);
  // 円い塔の窓枠。細い窓は幅を縮める
  for (const [y, up] of [[1.13, 0], [6.2, 1]]) for (const [a, sx] of [[0, 0.95], [-0.55, 0.66], [0.55, 0.66]]) { const t = new Builder(), ys = y + W.spring + (up ? 0.04 : 0);
    t.add(ring(arch(0.9, y - 0.12, ys, 0.85), arch(0.69, y + 0.07, ys, 0.64), 0.09), CREAM); t.box(0.07 / sx, 2.8, 0.09, CREAM, 0, y + 1.4, 0.05); t.box(1.5, 0.075, 0.1, CREAM, 0, ys, 0.05); for (const q of [0.36, 0.7]) t.box(1.5, 0.036, 0.05, CREAM, 0, y + W.spring * q, 0.03);
    const pane = new THREE.PlaneGeometry(1.7, 2.96); pane.translate(0, y + 1.4, 0.015); pane.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(4).fill(up ? 0.9 : 0.6), 1)); const put = (g) => { g.scale(sx, 1, 1); g.translate(0, 0, 3.83); g.rotateY(a); g.translate(14.5, 0, -51.43); };
    for (const q of t.parts) { put(q.g); b.parts.push({ g: q.g, outline: false }); } put(pane); geos.push(pane); }
  // 飾りを抜いた跡の裏当て。壁の面のすぐ奥に石を置き、すき間から中が見えないようにする
  for (const [x0, x1] of [[-10.4, -10.0], [-7.2, -6.28], [-3.46, -2.9], [2.9, 3.4], [6.2, 7.14], [9.95, 10.3]]) b.box(x1 - x0, 9.3, 0.1, WALL, (x0 + x1) / 2, 5.1, -51.94, flat);
  for (const [x0, x1] of [[-18.5, -17.5], [-11.7, -10.5]]) b.box(x1 - x0, 9.3, 0.1, WALL, (x0 + x1) / 2, 5.1, -47.86, flat); b.box(0.12, 9.1, 0.1, WALL, -14.58, 5.1, -47.72, flat);
  for (const s of [-1, 1]) for (const [z0, z1] of [[-64.3, -61.9], [-59.1, -57.7], [-54.95, -53.7], [-50.9, -50.3]]) b.box(0.1, 9.3, z1 - z0, WALL, s * 18.42, 5.1, (z0 + z1) / 2, flat);
  b.add(ring([[-1.5, 8.2], [-1.5, 10.7], [1.5, 10.7], [1.5, 8.2]].map((q) => new THREE.Vector2(...q)), arch(1.1, 8.2, 8.3, 1.1, 30), 0.12), WALL, { p: [0, 0, -50.46], ...flat });
  for (const s of [-1, 1]) { b.box(1.62, 1.15, 0.12, WALL, s * 2.2, 9.35, -50.42, flat); b.box(0.12, 1.15, 1.4, WALL, s * 2.95, 9.35, -51.1, flat); }
  b.box(1.7, 0.42, 0.06, CREAM, 0, 9.08, -50.56, flat);
  b.add(arcBand(0.02, 3.0, 0.03), STONE2, { p: [0, 5.465, -49.8], ...flat });
  // 円い塔の、窓の上の帯・縁・要石・持ち送り
  const turn = (g, a, r, y, c, sx = 1) => { const t = g.index ? g.toNonIndexed() : g; t.scale(sx, 1, 1); t.translate(0, y, r); t.rotateY(a); t.translate(14.5, 0, -51.43); b.add(t, c, flat); };
  const drum = (r, y0, y1, c) => { const g = new THREE.CylinderGeometry(r, r, y1 - y0, 96, 1, false, -1.57, 3.14); g.translate(14.5, (y0 + y1) / 2, -51.43); b.add(g, c, flat); };
  for (const [r, y0, y1, c] of [[4.76, 10.14, 10.24, STONE], [4.96, 10.24, 10.36, STONE2], [5.12, 10.36, 10.52, STONE], [5.24, 10.52, 10.78, STONE2], [5.16, 10.78, 10.9, STONE], [4.8, 4.78, 4.9, STONE], [4.95, 4.9, 5.02, STONE2], [5.07, 5.02, 5.2, STONE2], [4.98, 5.2, 5.3, STONE], [4.9, 5.3, 5.37, STONE2], [4.43, 5.3, 6.2, WALL], [4.5, 9.12, 9.82, STONE], [4.56, 9.1, 9.17, STONE2], [4.58, 9.74, 9.8, STONE2], [4.64, 9.8, 9.9, STONE], [4.5, 9.88, 10.3, STONE], [4.44, 4.05, 4.96, STONE], [4.5, 4.05, 4.12, STONE2], [4.55, 4.68, 4.78, STONE2]]) drum(r, y0, y1, c);
  for (const [r0, r1, y, h, c] of [[3.7, 5.2, 10.88, 0.13, STONE2], [4.25, 4.82, 4.74, 0.05, STONE], [4.66, 4.94, 5.86, 0.05, STONE], [4.6, 5.0, 5.91, 0.13, STONE2], [4.66, 4.94, 6.04, 0.04, STONE]]) b.add(arcBand(r0, r1, h), c, { p: [14.5, y, -51.43], ...flat }); // バルコニーの手すり
  for (let i = 0; i <= 52; i++) { const a = (i / 52 - 0.5) * 3.08; if (i % 13 === 0) turn(new THREE.BoxGeometry(0.3, 0.5, 0.26), a, 4.8, 5.61, STONE); else b.lathe(BAL.map(([r, t]) => [r * 1.5, t * 1.24]), STONE2, 14.5 + Math.sin(a) * 4.8, 5.365, -51.43 + Math.cos(a) * 4.8, 12, flat); }
  for (const [a, sx] of [[0, 0.95], [-0.55, 0.66], [0.55, 0.66]]) { turn(new THREE.BoxGeometry(1.7 * sx, 0.95, 0.3), a, 3.98, 5.72, STONE); turn(new THREE.BoxGeometry(2.1 * sx, 0.08, 0.72), a, 4.1, 6.222, STONE2); }
  for (const up of [0, 1]) for (const [a, sx] of [[0, 0.95], [-0.55, 0.66], [0.55, 0.66]]) { const y = up ? 5.36 : 1.13, ys = (up ? 6.24 : 1.13) + W.spring;     for (const [r0, r1, d, c] of [[1.0, 0.84, 0.13, STONE2], [0.88, 0.73, 0.07, STONE]]) turn(ring(arch(r0, y, ys, r0 - 0.05), arch(r1, y, ys, r1 - 0.05), d + 0.4), a, a ? 3.92 : 4.02, 0, c, sx);
    if (!up && a) { turn(new THREE.BoxGeometry(2.1 * sx, 0.09, 0.62), a, 4.14, 1.09, STONE2); turn(new THREE.BoxGeometry(1.9 * sx, 0.12, 0.5), a, 4.14, 0.99, STONE); continue; }
    const ky = ys + 0.66, kh = (up ? 10.08 : 4.84) - ky; turn(console3(a ? 0.38 : 0.52, a ? 0.24 : 0.34, a ? 0.66 : kh, a ? 0.24 : 0.42), a, a ? 4.36 : 4.42, ky, STONE2);
    if (!a) for (const x of [-0.12, 0, 0.12]) { const g = console3(0.05, 0.04, kh - 0.08, 0.42); g.translate(x, 0, 0); turn(g, a, 4.45, ky + 0.02, CREAM); } }
  turn(new THREE.BoxGeometry(0.66, 0.1, 0.56), 0, 4.6, 10.1, STONE2); turn(new THREE.BoxGeometry(1.1, 0.16, 0.36), 0, 4.55, 10.22, STONE);
  for (const a of [-0.31, 0.31]) { turn(console3(0.46, 0.3, 0.72, 0.5), a, 4.42, 4.1, STONE2); for (const x of [-0.11, 0, 0.11]) { const g = console3(0.045, 0.035, 0.66, 0.5); g.translate(x, 0, 0); turn(g, a, 4.45, 4.12, CREAM); } turn(new THREE.BoxGeometry(0.58, 0.07, 0.62), a, 4.62, 4.84, STONE2); }
  for (const a of [-0.31, 0.31]) for (let j = -1; j <= 1; j++) { const g = new THREE.CylinderGeometry(j ? 0.09 : 0.16, j ? 0.09 : 0.16, 0.08, 28); g.rotateX(Math.PI / 2); g.translate(j * 0.3, 0, 0); turn(g, a, 4.52, 9.46, j ? CREAM : STONE2); }
  // 屋根の飾り破風と屋根窓
  const lits = (g, x, y, z, l) => { g.translate(x, y, z); g.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(4).fill(l), 1)); geos.push(g); }, parts = { STONE, STONE2, CREAM, SLATE: 0x46536f, leaf, console3, arch, ring };
  gable(b, parts, lits); [[-8.4, -51.6, 0.9], [-4.9, -51.6, 0.2], [4.8, -51.6, 1], [8.38, -51.6, 0.7], [-14.8, -47.1, 0.8], [14.68, -47.1, 0.25]].forEach(([x, z, l]) => dormer(b, parts, lits, x, z, l, z > -50 ? -2.0 : -2.27));
  for (const [x, z, l] of [[-4.9, -63.1, 0.7], [4.87, -63.1, 0.3]]) { const t = new Builder(); dormer(t, parts, (g, px, py, pz, q) => { g.rotateY(Math.PI); lits(g, x - px, py, z - pz, q); }, 0, 0, l); for (const q of t.parts) { q.g.rotateY(Math.PI); q.g.translate(x, 0, z); b.parts.push(q); } } // 裏側
  // 石段。上の面を少し張り出し、角に影の線を作る
  const T = [[4.18, -0.42, -45.44], [3.84, -0.26, -45.71], [3.5, -0.1, -46.02], [3.18, 0.06, -46.35], [2.93, 0.22, -46.67]];
  T.forEach(([hw, y, z], i) => { const y0 = i ? T[i - 1][1] - 0.02 : GROUND - 0.05, back = i < 4 ? 0.46 : 0.5;
    b.box(hw * 2, y - 0.045 - y0, back, STONE, 0, (y - 0.045 + y0) / 2, z - back / 2 - 0.03, flat); b.box(hw * 2 + 0.06, 0.05, back + 0.04, STONE2, 0, y - 0.022, z - back / 2 - 0.01, flat);
    if (i < 4) for (const s of [-1, 1]) { const len = 3.4; b.box(0.42, y - 0.045 - y0, len, STONE, s * (hw - 0.21), (y - 0.045 + y0) / 2, z - len / 2 - 0.03, flat); b.box(0.45, 0.05, len, STONE2, s * (hw - 0.195), y - 0.022, z - len / 2 - 0.01, flat); } });
  // 玄関のアーチ。ぎざぎざした模型の切り口を、丸い石の縁で隠す
  b.add(ring(arch(1.2, 0.3, 3.42, 1.08, 40), arch(0.955, 0.3, 3.42, 0.8, 40), 1.35), STONE2, { p: [0.0, 0, -51.72], ...flat });
  b.add(ring(arch(1.3, 0.3, 3.42, 1.18, 40), arch(1.2, 0.3, 3.42, 1.08, 40), 0.12), STONE, { p: [0.0, 0, -50.42], ...flat }); b.box(0.34, 0.5, 0.2, STONE2, 0, 4.42, -50.3, flat);
  // 玄関のアーチの縁と柱形
  b.add(ring([[-2.95, 0.3], [-2.95, 5.12], [2.95, 5.12], [2.95, 0.3]].map((q) => new THREE.Vector2(...q)), arch(1.19, 0.3, 3.42, 1.07, 40), 0.1), WALL, { p: [0, 0, -50.43], ...flat });
  for (const [r0, h0, r1, h1, f, c] of [[1.76, 1.42, 1.3, 1.18, -50.24, STONE2], [1.76, 1.42, 1.62, 1.33, -50.17, STONE], [1.56, 1.3, 1.44, 1.24, -50.2, CREAM]]) b.add(new THREE.ExtrudeGeometry(new THREE.Shape([...arch(r0, 3.42, 3.42, h0, 40).slice(1, -1), ...arch(r1, 3.42, 3.42, h1, 40).slice(1, -1).reverse()]), { depth: f + 50.4, bevelEnabled: false }), c, { p: [0, 0, -50.4], ...flat });
  for (const s of [-1, 1]) { const x = s * 1.53; b.box(0.44, 3.0, 0.2, STONE2, x, 1.8, -50.3, flat); b.box(0.26, 2.3, 0.05, CREAM, x, 1.85, -50.19, flat); b.box(0.16, 2.2, 0.05, STONE2, x, 1.85, -50.18, flat);
    b.box(0.54, 0.26, 0.28, STONE, x, 0.43, -50.28, flat); b.box(0.5, 0.08, 0.25, STONE2, x, 0.6, -50.28, flat); b.box(0.5, 0.07, 0.25, STONE, x, 3.2, -50.28, flat); b.box(0.54, 0.12, 0.3, STONE2, x, 3.295, -50.27, flat); b.box(0.62, 0.09, 0.36, STONE, x, 3.4, -50.26, flat); }
  b.add(console3(0.34, 0.26, 0.56, 0.3), STONE, { p: [0, 4.36, -50.28], ...flat }); b.box(0.42, 0.07, 0.4, STONE2, 0, 4.93, -50.24, flat);
  // 玄関の柱。四角い台、二重の丸い座、溝のある胴
  for (const [x, z, r] of [[-1.84, -47.7, 0.36], [1.77, -47.7, 0.36], [-2.6, -49.55, 0.29], [2.55, -49.55, 0.29]]) { const k = r / 0.36, F2 = 0.2, w = 1.02 * k;
    b.box(w, 0.2, w, STONE, x, F2 + 0.1, z, flat); b.box(w * 0.94, 0.52, w * 0.94, STONE2, x, F2 + 0.45, z, flat); b.box(w, 0.08, w, STONE, x, F2 + 0.74, z, flat);
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) b.box(dx ? 0.02 : w * 0.6, 0.32, dz ? 0.02 : w * 0.6, CREAM, x + dx * w * 0.475, F2 + 0.45, z + dz * w * 0.475, flat);
    shaft(b, x, z, F2 + 0.78, 4.0, r); }
  b.box(1.1, 1.12, 0.3, STONE2, 9.75, -0.08, -51.72, flat); b.box(5.86, 0.05, 3.5, STONE2, 0, 0.2, -48.4, flat); // 玄関の床
  b.box(5.86, 0.86, 1.7, STONE, 0, -0.21, -50.9, flat); b.box(2.42, 0.1, 0.8, STONE, 0, 0.27, -50.22, flat); b.box(2.5, 0.04, 0.84, STONE2, 0, 0.33, -50.2, flat); b.box(2.3, 0.28, 0.6, STONE, 0, 0.3, -50.4, flat); b.box(2.36, 0.045, 0.62, STONE2, 0, 0.4625, -50.38, flat); // 床と扉のあいだの土台と踏み段。ここがないと、下の芝生まで抜けて見える
  for (const [a0, a1, r] of [[-1.56, -0.7, 4.52], [-0.7, 0.7, 4.62], [0.7, 1.56, 4.38]]) for (const [y0, y1, q, c] of [[-0.65, 0.4, 0, STONE2], [0.4, 0.5, 0.05, STONE], [0.5, 0.58, 0.1, STONE2]]) { const s = new THREE.Shape(); s.absarc(0, 0, r + q, a0, a1, false); s.absarc(0, 0, r - 0.4, a1, a0, true); const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 }); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 2); g.translate(14.5, y0, -51.43); b.add(g, c, flat); } // 円い塔の土台
  // 円い塔の石積み。半分ずつずらした石を丸く並べる
  for (const [a0, a1, r] of [[-1.54, -0.7, 4.42], [-0.4, -0.22, 4.47], [0.22, 0.4, 4.47], [0.7, 1.54, 4.28]]) for (const [y0, y1, n] of [[0.56, 4.06, 8], [6.2, 9.12, 7]]) { const h = (y1 - y0) / n, st = 0.19, arc = (R3, y, H, s0, s1, c) => { const g = new THREE.CylinderGeometry(R3, R3, H, Math.max(3, Math.ceil((s1 - s0) * 24)), 1, true, s0, s1 - s0); g.translate(14.5, y, -51.43); b.add(g, c, flat); };
    arc(r - 0.02, (y0 + y1) / 2, y1 - y0, a0, a1, 0xa3957a);
    for (let i = 0; i < n; i++) { const cuts = [a0]; for (let c = a0 + (i % 2 ? st / 2 : st); c < a1 - 0.05; c += st) cuts.push(c); cuts.push(a1); for (let k = 0; k < cuts.length - 1; k++) arc(r, y0 + h * (i + 0.5), h - 0.022, cuts[k] + 0.0025, cuts[k + 1] - 0.0025, [WALL, 0xc6b999, 0xcec2a5][(i * 2 + k) % 3]); } }
  { const g = new THREE.CylinderGeometry(4.46, 4.46, 0.56, 12, 1, true, -0.27, 0.54); g.translate(14.5, 0.84, -51.43); b.add(g, STONE, flat); turn(new THREE.BoxGeometry(2.3, 0.1, 0.8), 0, 4.2, 1.12, STONE2); turn(new THREE.BoxGeometry(1.5, 0.34, 0.06), 0, 4.45, 0.82, CREAM); } // 塔の中央の窓の下
  // 本館と円い塔の境の雨樋
  b.cyl(0.085, 0.085, 10.2, 0x4f5c78, 10.0, 4.6, -51.5, 20, flat); b.box(0.36, 0.3, 0.36, 0x5d6b88, 10.0, 9.7, -51.5, flat); for (const y of [0.9, 3.2, 6.4, 8.6]) b.cyl(0.115, 0.115, 0.1, 0x5d6b88, 10.0, y, -51.5, 20, flat); b.box(0.4, 0.16, 0.4, STONE2, 10.0, -0.52, -51.5, flat);
  { const z = -49.0, I = 0x3a3230, G2 = 0xb98a3e; b.cyl(0.11, 0.07, 0.05, I, 0, 4.86, z, 20, flat); b.cyl(0.014, 0.014, 0.5, I, 0, 4.6, z, 8, flat); // 玄関の吊りランタン。六角の枠に硝子
    b.lathe([[0.02, 0.42], [0.05, 0.38], [0.04, 0.33], [0.1, 0.3], [0.25, 0.14], [0.27, 0.1], [0.24, 0.08]], I, 0, 3.96, z, 6, flat); b.lathe([[0.0, -0.62], [0.035, -0.58], [0.03, -0.53], [0.1, -0.5], [0.19, -0.46], [0.19, -0.43], [0.0, -0.43]], I, 0, 4.03, z, 6, flat); b.ball(0.035, G2, 0, 3.4, z, flat);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, g = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6); b.add(g, I, { p: [Math.sin(a) * 0.205, 3.84, z + Math.cos(a) * 0.205], r: [0.1 * Math.cos(a), 0, -0.1 * Math.sin(a)], ...flat }); }
  }
  b.box(2.9, 0.42, 0.44, WALL, -0.03, 4.73, -47.74, flat); // 玄関の梁の下のすき間をふさぐ
  // 左前の雨樋。跡の壁をふさぎ、丸い管と受け口と留め具を付ける
  b.box(0.22, 10.6, 1.12, WALL, -18.45, 5.1, -49.36, flat); b.cyl(0.095, 0.095, 10.3, 0x4f5c78, -19.02, 4.6, -49.34, 20, flat); b.box(0.42, 0.34, 0.42, 0x5d6b88, -18.98, 9.8, -49.34, flat); b.box(0.5, 0.07, 0.5, 0x4f5c78, -18.98, 9.99, -49.34, flat);
  b.box(0.5, 0.52, 0.8, STONE2, -18.68, 5.02, -49.36, flat); b.box(0.58, 0.08, 0.9, STONE, -18.68, 5.3, -49.36, flat); // 管が帯を通る所の石の受け
  for (const y of [0.9, 3.2, 6.4, 8.6]) { b.cyl(0.125, 0.125, 0.1, 0x5d6b88, -19.02, y, -49.34, 20, flat); b.box(0.5, 0.05, 0.05, 0x5d6b88, -18.7, y, -49.34, flat); }
  for (const [x, z0, z1] of [[-18.6, -63.6, -48.72], [18.58, -63.6, -50.4]]) b.box(0.32, 0.24, z1 - z0, STONE2, x, 4.7, (z0 + z1) / 2, flat); b.box(6.1, 0.08, 1.6, WALL, 0, 5.02, -49.7, flat); // 帯の下の、にじんだ縁をおおう
  return { body: b.shape(), panes: mergeGeometries(geos) };
});
// 玄関の石段と床。1枚ずつ違う石を並べ、継ぎ目を入れる
const PAVED = `
  if (vRP.y < 0.5 && vRP.z < -45.3 && vRP.z > -50.9 && abs(vRP.x) < 4.3) { vec3 n = abs(normalize(vRN)); bool top = n.y > 0.5; if (top || vRP.y < 0.2 || (vRP.z < -49.75 && abs(vRP.x) < 1.26)) {
    bool deck = top && vRP.y > 0.2 && vRP.y < 0.24; float a = (n.x > 0.5 || (top && !deck && abs(vRP.x) > 3.0 && vRP.z < -46.6)) ? vRP.z : vRP.x, b = top ? vRP.z : vRP.y, H = deck ? 0.82 : top ? 0.6 : 0.24, row = deck ? floor(b / H) : floor((vRP.y + 0.62) / 0.16), W = 1.12;
    float s = a / W + mod(row, 2.0) * 0.5 + 0.5, id = floor(s), h = fract(sin(dot(vec2(row, id), vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h * 57.31); vec2 f = vec2(fract(s), fract(b / H)), g = vec2(fwidth(a) / W, fwidth(b) / H);
    vec2 e = min(f, 1.0 - f) * vec2(W, H); float j = deck ? min(e.x, e.y) : e.x, px = max(fwidth(a), 0.0008), line = smoothstep(0.006 + px, 0.004, j) / (1.0 + px * 30.0);
    diffuseColor.rgb *= (0.93 + 0.14 * h) * mix(vec3(1.0), 2.0 * textureGrad(uAshlar, vec2(floor(h * 4.0), floor(h2 * 4.0)) * 0.25 + clamp(f * 0.25, 0.003, 0.247), vec2(g.x * 0.25, 0.0), vec2(0.0, g.y * 0.25)).rgb, 0.55) * (1.0 - 0.45 * line); } }`;
early(frontShape);
export function buildFront(scene, glow) { ask(frontShape).use(({ body, panes }) => {
  { const lamp = new THREE.MeshToonMaterial({ color: 0xf3e2b8, gradientMap: softRamp }); lamp.onBeforeCompile = (s) => { s.uniforms.uGlow = glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.5, 0.95, 0.42) * clamp(uGlow / 1.2, 0.0, 1.0);'); }; lamp.customProgramCacheKey = () => 'porchlamp';
    const q = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.165, 0.46, 6), lamp); q.position.set(0, 3.83, -49.0); scene.add(q); }
  const mat = nature(toon(0xffffff, { vertexColors: true, gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false }), base = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat)();
  mat.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uPorch = glow; s.uniforms.uAshlar = { value: stuff('ashlar', true, 4) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPorch; uniform sampler2D uAshlar;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${PORCH('vRP', 'vRN', 'uPorch')}`); // 屋根窓の屋根(青い面)に瓦を描く
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRP, vRN;\n${SLATES}\n${BRICKS}`).replace('#include <color_fragment>', '#include <color_fragment>\nif (vRP.y < 15.8 && vColor.b > vColor.r * 2.0 && vRN.y > 0.3) diffuseColor.rgb = slates(vRP, normalize(vRN)); else if (vRP.y > 13.0 && vColor.r > vColor.g * 2.25 && vColor.r < 0.3) diffuseColor.rgb = bricks(vRP, normalize(vRN), vColor.rgb);' + PAVED); };
  mat.customProgramCacheKey = () => key + 'slates3';
  scene.add(raise(body, { outline: 0, material: mat }));

  const [day, night] = paneArt(), m = new THREE.MeshToonMaterial({ map: day, gradientMap: softRamp });
  m.onBeforeCompile = (s) => { s.uniforms.uGlow = glow; s.uniforms.uNight = { value: night };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit; varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#define HAS_PANE\nfloat gPaneMask = 0.55;\n#include <common>\nuniform float uGlow; varying float vLit; uniform sampler2D uNight;').replace('#include <emissivemap_fragment>', `
      { float k = clamp(uGlow / 1.2, 0.0, 1.0) * vLit; diffuseColor.rgb *= 1.0 - 0.6 * k; gPaneMask = mix(0.55, 0.2, k); totalEmissiveRadiance += texture2D(uNight, vMapUv).rgb * k * 0.95; }`); };
  m.customProgramCacheKey = () => 'frontpane'; const q = new THREE.Mesh(panes, m); q.receiveShadow = true; scene.add(q);
}); }
