// 花鉢。大理石の鉢と、花びらを1枚ずつ重ねたバラ。
// 色は細い帯の絵(BAND)を縦にたどって塗る。模型の絵と同じ扱いになるので、季節・雪・館内の明かりの描き方がそのまま効く
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './toon.js';
const { sin, cos, abs, max, min, sqrt, PI } = Math, SIDE = THREE.DoubleSide;
// [根もと, なか, 縁]。0・1: 杏色  2・3: 赤  4・5: 葉  6: 大理石  7: 茂みの奥
const BAND = [[0xa3461a, 0xf0a266, 0xffdcb4], [0x9a3b12, 0xec9355, 0xffcf9e], [0x4a0a13, 0xc0222c, 0xf07070], [0x57110f, 0xd23a33, 0xf68d76], [0x143419, 0x33703a, 0x72aa58], [0x0f2917, 0x2a6032, 0x5c9746], [0x8d8888, 0xd9d5d0, 0xf5f2ed], [0x0d1c0e, 0x15301a, 0x24471f]];
const N = BAND.length, H = 64; let paint = null, made = null;
function bands() {
  if (paint) return paint; const D = new Uint8Array(N * H * 4), a = new THREE.Color(), b = new THREE.Color();
  for (let j = 0; j < H; j++) BAND.forEach((q, i) => { const t = j / (H - 1), k = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45; a.setHex(q[t < 0.55 ? 0 : 1], THREE.LinearSRGBColorSpace).lerp(b.setHex(q[t < 0.55 ? 1 : 2], THREE.LinearSRGBColorSpace), k); D.set([a.r * 255, a.g * 255, a.b * 255, 255].map(Math.round), (j * N + i) * 4); });
  paint = new THREE.DataTexture(D, N, H); paint.colorSpace = THREE.SRGBColorSpace; paint.magFilter = paint.minFilter = THREE.LinearFilter; paint.needsUpdate = true; return paint;
}
// f(t, w) は t: 0〜1、w: -1〜1 で [x, y, z, 明るさ] を返す。Tは縦の刻み
function sheet(f, T, m, band, round = false) { // roundは、縁の丸みがなめらかに出るように端ほど細かく刻む
  const P = [], U = [], I = [], n = T.length - 1; for (const t of T) for (let j = 0; j <= m; j++) { const [x, y, z, v] = f(t, round ? sin((j / m - 0.5) * PI) : j / m * 2 - 1); P.push(x, y, z); U.push((band + 0.5) / N, min(0.99, max(0.01, v))); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n), LIP = [0, 0.4, 0.7, 0.88, 1], IN = [0, 0.45, 0.8, 1];
// バラ1輪。上がy、半径r。[枚数, 根もとからの広がり, 高さ, 開き, 花びらの半分の幅(角度), 下げる量]
const RING = [[2, 0.16, 1.04, -0.03, 1.75, 0], [3, 0.31, 1.02, 0.02, 1.35, 0.02], [3, 0.48, 0.96, 0.1, 1.25, 0.06], [5, 0.64, 0.84, 0.26, 0.84, 0.12], [5, 0.78, 0.62, 0.46, 0.84, 0.18]];
function rose(r, band, rand) {
  const out = [], spin = rand() * 6.3;
  RING.forEach(([n, R, h, open, hw, dy], j) => { for (let i = 0; i < n; i++) { const a0 = spin + i / n * PI * 2 + j * 0.83 + (rand() - 0.5) * 0.16, tall = 1 + (rand() - 0.5) * 0.12, wide = open * (0.85 + rand() * 0.3), tone = (rand() - 0.5) * 0.1;
    out.push(sheet((s, w) => { const top = 0.42 + 0.58 * sqrt(1 - abs(w) ** 2.4), t = s * top, a = a0 + w * hw * (0.35 + 0.65 * sin(min(1, s * 1.25) * PI / 2)), lip = max(0, t - 0.72) / 0.28, q = r * (R * (0.3 + 0.7 * t ** 0.55) + wide * t ** 2.4 + 0.12 * lip * lip * (j ? 1 : 0) + (j ? 0.075 : 0.05) * w), y = h * tall * t; // topは花びらの縁の丸み。高さと開きの両方にかける
      return [cos(a) * q, r * (y - dy - 0.12 * lip * lip * (j > 1 ? 1 : 0)), sin(a) * q, 0.04 + min(1, y / h) ** 2.1 * (0.66 + 0.075 * j) + tone]; }, j < 3 ? IN : LIP, j < 3 ? 4 : 6, band, true)); } });
  out.push(sheet((t, w) => { const a = w * PI, q = [0.34, 0.3, 0.22, 0.02][Math.round(t * 3)]; return [cos(a) * q * r, r * [0, 0.45, 0.72, 0.8][Math.round(t * 3)], sin(a) * q * r, 0.02]; }, steps(3), 6, band)); // 芯
  return mergeGeometries(out);
}
const leaf = (L, W, band, sag = 0.12) => sheet((t, w) => { const q = sin(PI * t ** 0.8) ** 0.75; return [w * W * q, -L * sag * t * t + abs(w) * W * 0.28 * q, L * t, 0.3 + 0.36 * t + 0.2 * (1 - abs(w))]; }, steps(6), 2, band); // 中の筋で浅く折れた葉。sagは先の垂れ
const lathe = (P, seg, shade = 0.66, f = null) => { const T = steps(P.length - 1); return sheet((t, w) => { const [r, y, v = shade] = P[Math.round(t * (P.length - 1))], a = -w * PI, k = f ? f(a, t) : [1, 0]; return [sin(a) * r * k[0], y, cos(a) * r * k[0], v + k[1]]; }, T, seg, 6); };
const pipe = (C, r, n, m, v = 0.66) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(C.map((p) => new THREE.Vector3(...p))), n, r, m), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 6.5 / N, v); return g; };
function pot() {
  const out = [], S = 32, box = new THREE.BoxGeometry(0.36, 0.075, 0.36).translate(0, 0.0375, 0), u = box.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 6.5 / N, 0.62); out.push(box);
  out.push(lathe([[0.152, 0.074, 0.4], [0.166, 0.082], [0.17, 0.095], [0.16, 0.108, 0.5]], S), lathe([[0.146, 0.108, 0.42], [0.112, 0.124, 0.5], [0.087, 0.154], [0.074, 0.19], [0.071, 0.214, 0.45]], S), lathe([[0.071, 0.214, 0.4], [0.097, 0.221], [0.105, 0.235, 0.74], [0.097, 0.249], [0.078, 0.256, 0.36]], S));
  out.push(lathe([[0.076, 0.256, 0.34], [0.134, 0.272, 0.5], [0.186, 0.313], [0.218, 0.368], [0.232, 0.428, 0.58]], 96, 0.66, (a, t) => { const c = sqrt(abs(cos(a * 8))), k = sin(PI * min(1, t * 1.15 + 0.08)); return [1 + (0.1 * c - 0.05) * k, (c - 0.75) * 0.5 * k]; })); // 丸みのある縦の溝
  out.push(lathe([[0.23, 0.428, 0.36], [0.25, 0.434], [0.256, 0.447, 0.76], [0.25, 0.46], [0.23, 0.466, 0.4]], S), lathe([[0.229, 0.466, 0.42], [0.221, 0.52, 0.6], [0.221, 0.58], [0.234, 0.64], [0.261, 0.69, 0.6], [0.294, 0.722, 0.46]], S), lathe([[0.292, 0.722, 0.38], [0.322, 0.727, 0.56], [0.336, 0.742], [0.336, 0.758, 0.74], [0.322, 0.772, 0.8], [0.302, 0.776, 0.76], [0.288, 0.764, 0.5], [0.28, 0.73, 0.24]], S));
  const R = (y) => 0.221 + max(0, y - 0.58) ** 1.6 * 0.85; for (let k = 0; k < 4; k++) { const a0 = k * PI / 2 + PI / 4, C = Array.from({ length: 7 }, (_, i) => { const q = i / 3 - 1, y = 0.676 - 0.088 * (1 - q * q), a = a0 + q * PI / 4, r = R(y) + 0.009 + 0.006 * (1 - q * q); return [sin(a) * r, y, cos(a) * r]; }); // 花綱
    out.push(pipe(C, 0.0125, 12, 5, 0.7)); const a = k * PI / 2, r = R(0.68) + 0.01, b = new THREE.SphereGeometry(0.021, 8, 6).translate(sin(a) * r, 0.678, cos(a) * r), q = b.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, 6.5 / N, 0.78); out.push(b); }
  for (const s of [-1, 1]) out.push(pipe([[0.236, 0.452, 0], [0.288, 0.462, 0], [0.33, 0.505, 0], [0.336, 0.565, 0], [0.312, 0.615, 0], [0.276, 0.63, 0], [0.254, 0.612, 0], [0.262, 0.588, 0], [0.282, 0.592, 0]].map(([x, y, z]) => [s * x, y, z]), 0.0145, 18, 6, 0.66)); // 渦巻きの取っ手
  return mergeGeometries(out.map((g) => { const q = g.index ? g : g; for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); return q; }));
}
function flowers() {
  const rand = rng(77), out = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), C = [0, 0.8, 0], one = new THREE.Vector3(1, 1, 1);
  const set = (g, el, az, d, roll = 0) => { E.set(cos(el) * sin(az), sin(el), cos(el) * cos(az)); Q.setFromUnitVectors(up, E); if (roll) Q.multiply(new THREE.Quaternion().setFromAxisAngle(up, roll)); v.set(C[0] + E.x * d * 1.06, C[1] + E.y * d * 0.94, C[2] + E.z * d * 1.06); out.push(g.applyMatrix4(M.compose(v, Q, one))); };
  const dome = sheet((t, w) => { const a = w * PI, e = t * PI / 2 - 0.12; return [cos(e) * sin(a) * 0.275, 0.765 + sin(e) * 0.255, cos(e) * cos(a) * 0.275, 0.2 + 0.2 * t]; }, steps(4), 14, 7); out.push(dome); // すき間から奥が抜けて見えないように、暗い茂みを詰める
  const on = [], dir = (el, az) => new THREE.Vector3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  let n = 0; for (const [m, el0, r] of [[1, PI / 2, 0.062], [6, 1.0, 0.061], [10, 0.5, 0.061], [12, 0.15, 0.06]]) for (let i = 0; i < m; i++) { const red = [0, 1, 0, 0, 1][(n++ * 2 + m) % 5], el = el0 + (rand() - 0.5) * 0.1, az = (i + (m % 2) * 0.5) / m * PI * 2 + (rand() - 0.5) * 0.08; on.push(dir(el, az)); set(rose(r * (0.94 + rand() * 0.14), red * 2 + (rand() > 0.5 ? 1 : 0), rand), el, az, 0.264 + rand() * 0.016); }
  for (let k = 0, left = 30; k < 900 && left; k++) { const el = 0.08 + rand() * 1.35, az = rand() * PI * 2, d = dir(el, az); if (on.some((q) => q.angleTo(d) < (q.leaf ? 0.17 : 0.235))) continue; d.leaf = 1; on.push(d); left--; // 葉は花のすき間を探して、花びらの下に寝かせる
    const L = 0.1 + rand() * 0.035; set(leaf(L, L * 0.33, rand() > 0.5 ? 4 : 5).translate(0, 0, -L / 2).rotateX((rand() - 0.6) * 0.3), el, az, 0.268, rand() * 6.3); }
  for (let i = 0; i < 20; i++) { const mid = i < 12, az = mid ? (i + 0.5) / 12 * PI * 2 + (rand() - 0.5) * 0.12 : rand() * PI * 2, L = (mid ? 0.13 : 0.1) + rand() * 0.045; // 下の段の葉は、花の間から出て鉢の縁を越えて垂れる
    out.push(leaf(L, L * (0.27 + rand() * 0.06), rand() > 0.5 ? 4 : 5, 0.45 + rand() * 0.35).rotateZ((rand() - 0.5) * 0.5).rotateY((rand() - 0.5) * 0.8).rotateX(rand() * 0.12).rotateY(az).translate(sin(az) * 0.292, 0.786 + rand() * 0.012, cos(az) * 0.292)); }
  return mergeGeometries(out);
}
export function urn() {
  if (!made) { const mat = new THREE.MeshBasicMaterial({ map: bands(), side: SIDE }), body = new THREE.Mesh(pot(), mat), top = new THREE.Mesh(flowers(), mat); top.userData.plain = true; made = new THREE.Group(); made.add(body, top); } // 花には輪郭線を付けない
  return made.clone();
}
