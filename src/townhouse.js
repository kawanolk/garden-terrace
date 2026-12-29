import * as THREE from 'three';
import { neonMat, toon } from './toon.js';
import { nature } from './garden.js';
import { SLATES } from './gable.js';

// 町家3種。クリーム色の家(townFacade)、緑の店の家(townShop)、れんがの家(townBrick)を、石積み・瓦・窓・手すりまで形から作る。
// 市場や通りから見える範囲(NEAR)は細かい版、離れた所は同じ作りの軽い版(lite)を使う
const { PI, cos, sin } = Math, S = 16.185; // 形の1 = 16.185m
let lite = false; // 軽い版を作っている間だけ真
export const COURSE = `vec3 courses(vec2 q, vec2 sz, float w, vec3 stone, vec3 mortar, float vary){ // 石やれんがを互い違いに積む。遠くでは目地を薄める
    float row = floor(q.y / sz.y), a = q.x / sz.x + mod(row, 2.0) * 0.5 + sin(row * 12.9) * 0.05, col = floor(a); vec2 f = vec2(fract(a), fract(q.y / sz.y)) * sz, e = min(f, sz - f);
    float px = max(fwidth(q.x), fwidth(q.y)), h = fract(sin(dot(vec2(row, col), vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h * 57.31), fade = 1.0 / (1.0 + px * 9.0 / sz.y);
    float line = smoothstep(w + px, w - px * 0.3, min(e.x, e.y)) * fade, lit = smoothstep(w * 3.2 + px, w * 1.1, sz.y - f.y) * (1.0 - line) * fade;
    vec3 c = stone * (1.0 - vary * 0.5 + vary * h + sin(q.y * 31.0 + sin(q.x * 3.1 + h * 20.0) * 1.7) * sin(q.x * 7.0 + h2 * 30.0) * 0.012); c = mix(c, c * vec3(1.03, 0.98, 0.9), h2);
    return mix(c * (1.0 + 0.08 * lit), mortar, line); }`;
export const NEAR = (x, z) => Math.abs(x) < 78 && z > 20 && z < 106; // 市場や通りから見える範囲

const STONE = 0xe3d6b8, TRIM = 0xeee4cd, TRIM2 = 0xdacdaf, IRON = 0x2a2930, SASH = 0xf3ecdd, WOOD = 0x7a4526, WOOD2 = 0x91552f, BRASS = 0xc9a04e, LEAD = 0x5d6b82, POT = 0xb8693f, NAVY = 0x2f4a6b, WHITE = new THREE.Color(1, 1, 1);
const cols = new Map(), C = (c) => cols.get(c) || cols.set(c, new THREE.Color(c)).get(c);
class Mesher { constructor(k) { this.k = k; this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col) { const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, fx = c.x - a.x, fy = c.y - a.y, fz = c.z - a.z, x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), u = x * l, v = y * l, w = z * l, { k } = this, { r, g, b: d } = col;
    this.p.push(a.x / k, a.y / k, a.z / k, b.x / k, b.y / k, b.z / k, c.x / k, c.y / k, c.z / k); this.n.push(u, v, w, u, v, w, u, v, w); this.c.push(r, g, d, r, g, d, r, g, d); }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; } }
// 色ちがいの板が同じ面に重なると、カメラが動くたびにちらつく。色ごとに0.4mmずつ厚みを変えて、同じ面にならないようにする
const tone = new Map(), skin = (c) => { let i = tone.get(c); if (i === undefined) tone.set(c, i = tone.size); return i * 0.0004; };
const quad = (m, a, b, c, d, col) => { m.tri(a, b, c, col); m.tri(a, c, d, col); };
const outline = (w) => { const N = lite ? 8 : 14, o = [[w.u - w.h, w.y0], [w.u + w.h, w.y0]]; if (w.arch) for (let i = 0; i <= N; i++) o.push([w.u + w.h * cos(PI * i / N), w.y1 + w.h * sin(PI * i / N)]); else o.push([w.u + w.h, w.y1], [w.u - w.h, w.y1]); return o; };
// 1つの面で使う道具。u=横、y=高さ、d=壁からの出っぱり(m)
function tools(M, G, nx, nz, dist) {
  const n = new THREE.Vector3(nx, 0, nz), t = new THREE.Vector3(nz, 0, -nx), at = (u, y, d) => new THREE.Vector3(0, y, 0).addScaledVector(t, u).addScaledVector(n, dist + d);
  const box = (u0, u1, y0, y1, d0, d1, c, caps = true) => { const e0 = skin(c); u0 -= e0; u1 += e0; y0 -= e0; y1 += e0; d1 += e0; const k = C(c), A = at(u0, y0, d1), B = at(u1, y0, d1), D = at(u1, y1, d1), E = at(u0, y1, d1), a = at(u0, y0, d0), b = at(u1, y0, d0), e = at(u1, y1, d0), f = at(u0, y1, d0);
    quad(M, A, B, D, E, k); quad(M, B, b, e, D, k); quad(M, a, A, E, f, k); if (caps && !(lite && d1 - d0 < 0.14)) { quad(M, E, D, e, f, k); quad(M, a, b, B, A, k); } };
  const poly = (pts, d0, d1, c) => { d1 += skin(c); const sh = new THREE.Shape(); pts.forEach(([u, y], i) => sh[i ? 'lineTo' : 'moveTo'](u, y)); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d1 - d0, bevelEnabled: false }), P = g.attributes.position, v = (i) => at(P.getX(i), P.getY(i), d0 + P.getZ(i)); for (let i = 0; i < P.count; i += 3) M.tri(v(i), v(i + 1), v(i + 2), C(c)); };
  const ring = (w, r0, r1, d0, d1, c) => { const e = skin(c); r0 -= e; r1 += e; d1 += e; const N = lite ? 8 : 14; for (let i = 0; i < N; i++) { const a = PI * i / N, b = PI * (i + 1) / N, p = (r, q) => [w.u + r * cos(q), w.y1 + r * sin(q)]; const [A, B, D, E] = [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], v = (q, d) => at(q[0], q[1], d); quad(M, v(A, d1), v(B, d1), v(D, d1), v(E, d1), C(c)); quad(M, v(B, d1), v(B, d0), v(D, d0), v(D, d1), C(c)); quad(M, v(A, d0), v(A, d1), v(E, d1), v(E, d0), C(c)); } };
  const bars = (u0, u1, d, y0, h, along) => { // 手すりの縦桟。along が真なら壁と平行、偽なら壁へ向かう
    const len = u1 - u0, m = Math.max(1, Math.round(len / (lite ? 0.24 : 0.16))); for (let i = 0; i <= m; i++) { const q = u0 + len * i / m, r = i % (lite ? 4 : 6) ? (lite ? 0.015 : 0.012) : 0.022; if (along) box(q - r, q + r, y0, y0 + h, d - r, d + r, IRON, false); else box(d - r, d + r, y0, y0 + h, q - r, q + r, IRON, false); }
    for (const [y, r, o] of [[h, 0.028, 0.03], [h - 0.17, 0.014, 0.014], [0.07, 0.016, 0.016]]) if (along) box(u0 - o, u1 + o, y0 + y - r, y0 + y + r, d - o, d + o, IRON); else box(d - o, d + o, y0 + y - r, y0 + y + r, u0, u1, IRON); };
  const rail = (u0, u1, d, y0, h = 0.92, ends = true) => { bars(u0, u1, d, y0, h, true); if (ends) for (const u of [u0, u1]) bars(0, d, u, y0, h, false); };
  const console_ = (u, y1, d, h = 0.36, w = 0.085) => { if (lite) { box(u - w, u + w, y1 - h * 0.45, y1, 0, d, TRIM); box(u - w * 0.8, u + w * 0.8, y1 - h, y1 - h * 0.45, 0, d * 0.5, TRIM2); return; } box(u - w, u + w, y1 - 0.09, y1, 0, d, TRIM); box(u - w * 0.85, u + w * 0.85, y1 - h * 0.6, y1 - 0.09, 0, d * 0.72, TRIM2); box(u - w * 0.7, u + w * 0.7, y1 - h, y1 - h * 0.6, 0, d * 0.4, TRIM2); }; // 持ち送り
  const glass = (pts, d) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))).toNonIndexed(), P = g.attributes.position, v = (i) => at(P.getX(i), P.getY(i), d); for (let i = 0; i < P.count; i += 3) G.tri(v(i), v(i + 1), v(i + 2), WHITE); };
  const sash = (w, D0, D1, c = SASH, e = 0.07, rows = [0.36, 0.7], tr = 0.74) => { // ガラスと窓枠。両開きで、上に横長の小窓
    const { u, h, y0, y1 } = w, T = w.arch ? y1 : y0 + (y1 - y0) * tr, k = e * 0.5; glass(outline(w), D0);
    for (const s of [-1, 1]) { box(u + (s < 0 ? -h : h - e), u + (s < 0 ? -h + e : h), y0, y1, D0, D1, c, false); for (const q of rows) box(u + (s < 0 ? -h + e : 0.03), u + (s < 0 ? -0.03 : h - e), y0 + (T - y0) * q - e * 0.2, y0 + (T - y0) * q + e * 0.2, D0, D1 - 0.03, c); }
    box(u - k, u + k, y0, (w.arch ? y1 + h : y1) - 0.02, D0, D1 + 0.015, c, false); if (w.arch || tr < 1) box(u - h, u + h, T - k, T + k, D0, D1 + 0.02, c); box(u - h, u + h, y0, y0 + e, D0, D1, c); if (w.arch) ring(w, h - e, h, D0, D1, c); else box(u - h, u + h, y1 - e, y1, D0, D1, c); };
  const casing = (w, r, d0, d1, c, sill = 0.05) => { const { u, h, y0, y1 } = w; for (const s of [-1, 1]) box(u + (s < 0 ? -h - r : h), u + (s < 0 ? -h : h + r), y0, y1, d0, d1, c); box(u - h - r, u + h + r, y1, y1 + r, d0, d1, c); box(u - h - r - 0.05, u + h + r + 0.05, y0 - r * 0.8, y0, d0, d1 + sill, c); }; // 窓の縁取り
  return { at, box, poly, ring, rail, console_, glass, sash, casing };
}
const plain = (o = { tinted: false }) => { const m = nature(toon(0xffffff, { vertexColors: true }), o); m.shadowSide = THREE.FrontSide; return m; };
function stoneWall(key, k, code) { const m = plain(), base = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => key + k0();
  m.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTQ;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTQ = vec2(abs(normal.x) > 0.5 ? position.z : position.x, position.y) * ${k.toFixed(3)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vTQ;\n${COURSE}`).replace('#include <color_fragment>', code + '\n        '); }; return m; }
function slateRoof(k) { const m = plain(), base = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => 'townroof' + k + k0();
  m.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP, vTN;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTP = position * ${k.toFixed(3)}; vTN = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTP, vTN;\n${SLATES}`).replace('#include <color_fragment>', 'diffuseColor.rgb = slates(vTP, normalize(vTN) * vec3(1.0, 0.9, 1.0));\n        '); }; return m; }
function mansard(M, Q, L, T0, T1) { // 腰折れ屋根。すそは少し反らせ、折れ目と隅と上は鉛でおさえる。L・T0・T1は[横, 奥行き, 高さ]
  const V = (x, y, z) => new THREE.Vector3(x, y, z), corner = ([a, b, y], i) => V([a, a, -a, -a][i], y, [b, -b, -b, b][i]), skirt = (m, p, q, c) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(m, corner(p, i), corner(p, j), corner(q, j), corner(q, i), c); } };
  const beam = (p, q, r, c) => { const d = q.clone().sub(p).normalize(), a = V(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a), o = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [0, -1]].map(([x, y]) => a.clone().multiplyScalar(x * r).addScaledVector(b, y * r)); for (let i = 0; i < 6; i++) { const e = o[i], f = o[(i + 1) % 6]; quad(M, p.clone().add(e), p.clone().add(f), q.clone().add(f), q.clone().add(e), C(c)); } };
  const n = L.length - 1, [a, b, y] = L[n], k = corner; for (let i = 0; i < n; i++) skirt(Q, L[i], L[i + 1], WHITE); skirt(Q, T0, T1, WHITE);
  for (const [e, y0, y1] of [[0.1, -0.04, 0.08], [0.17, 0.08, 0.18], [0.06, 0.18, 0.28]]) { const p = [a + e, b + e, y + y0], q = [a + e, b + e, y + y1], g = [a - 0.2, b - 0.2]; skirt(M, p, q, C(LEAD)); skirt(M, q, [...g, y + y1], C(LEAD)); skirt(M, [...g, y + y0], p, C(LEAD)); }
  M.tri(k(T1, 0), k(T1, 1), k(T1, 2), C(LEAD)); M.tri(k(T1, 0), k(T1, 2), k(T1, 3), C(LEAD));
  for (let i = 0; i < 4; i++) { for (let j = 0; j < n; j++) beam(k(L[j], i), k(L[j + 1], i), 0.065, LEAD); beam(k(T0, i), k(T1, i), 0.06, LEAD); beam(k(T1, i), k(T1, (i + 1) % 4), 0.07, LEAD); } }
const pots = (M, at, us, d, y, r, h) => { const N = lite ? 6 : 10; for (const u of us) for (const [r0, r1, y0, y1] of [[r, r * 0.8, y, y + h], [r, r, y + h, y + h + 0.06]]) for (let k = 0; k < N; k++) { const p = (q, v, j) => at(u + q * cos(2 * PI * j / N), v, d + q * sin(2 * PI * j / N)); quad(M, p(r0, y0, k + 1), p(r0, y0, k), p(r1, y1, k), p(r1, y1, k + 1), C(POT)); } }; // 煙突の素焼きの筒
const stack = (M, { box, at }, c, h, y0, y1, n) => { box(c - h, c + h, y0, y1, -0.5, 0, STONE); box(c - h - 0.05, c + h + 0.05, y0, y0 + 0.72, -0.55, 0.05, TRIM2); box(c - h - 0.06, c + h + 0.06, y1 - 0.12, y1, -0.56, 0.06, TRIM2); box(c - h - 0.12, c + h + 0.12, y1, y1 + 0.14, -0.62, 0.12, TRIM); // 石の煙突
  pots(M, at, Array.from({ length: n }, (_, i) => c - h + 0.2 + i * (2 * h - 0.4) / (n - 1)), -0.25, y1 + 0.14, 0.12, 0.38); };
const holed = (W, at, pts, wins) => { const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); for (const w of wins) sh.holes.push(new THREE.Path(outline(w).map((p) => new THREE.Vector2(...p)))); // 窓の穴をあけた壁
  const g = new THREE.ShapeGeometry(sh).toNonIndexed(), P = g.attributes.position, v = (i) => at(P.getX(i), P.getY(i), 0); for (let i = 0; i < P.count; i += 3) W.tri(v(i), v(i + 1), v(i + 2), WHITE); };
const awning = (M, { at }, u, w, N, y0, d0, y1, d1, drop, c0, c1) => { for (let i = 0; i < N; i++) { const a = u - w + 2 * w * i / N, b = u - w + 2 * w * (i + 1) / N, c = C(i % 2 ? c0 : c1); // 縞の日よけ。裏表とも張る
    for (const [p, q, r, t] of [[y1, d1, y0, d0], [y1 - drop, d1, y1, d1]]) { quad(M, at(a, p, q), at(b, p, q), at(b, r, t), at(a, r, t), c); quad(M, at(a, r - 0.02, t - 0.01), at(b, r - 0.02, t - 0.01), at(b, p - 0.02, q - 0.01), at(a, p - 0.02, q - 0.01), c); } }
  for (const s of [-1, 1]) { const x = u + s * w, a = at(x, y0, d0), b = at(x, y1, d1), c = at(x, y1, d0); M.tri(a, b, c, C(c1)); M.tri(a, c, b, C(c1)); } };
const gable = ({ box, poly }, u, h, y, up, d0, d1) => { poly([[u - h, y], [u + h, y], [u, y + up]], d0, d1 - 0.13, TRIM2); box(u - h - 0.02, u + h + 0.02, y - 0.03, y + 0.045, d0, d1 - 0.05, TRIM); for (const s of [-1, 1]) { const q = [[u, y + up], [u + s * (h + 0.08), y - 0.02], [u + s * (h + 0.1), y + 0.06], [u, y + up + 0.1]]; poly(s > 0 ? q.reverse() : q, d0 - 0.2, d1, LEAD); } }; // 屋根窓の破風
const made = (...how) => how, DRESS = { plain, wall: stoneWall, slate: slateRoof, neon: neonMat }; // 形と一緒に返すのは素材の作り方だけ。形を裏(crew.js)で作っても受け渡せる
export const dress = ([kind, ...a]) => DRESS[kind](...a);
const once = (f) => { const v = {}; return (l = false) => { if (!v[l]) { lite = l; tone.clear(); v[l] = f(); lite = false; } return v[l]; }; };
export const townFacade = once(() => { // 形は1つ作って、14軒で使い回す
  const M = new Mesher(S), W = new Mesher(S), G = new Mesher(S), Q = new Mesher(S);
  const face = (nx, nz, dist, half, us, hw, door) => {
    const { at, box, poly, ring, rail, console_, glass, sash, casing } = tools(M, G, nx, nz, dist);
    const wins = []; for (const u of us) { if (!(door && u === 0)) wins.push({ u, h: hw + 0.02, y0: 0.62, y1: 1.72, arch: true, f: 0 }); wins.push({ u, h: hw, y0: 3.26, y1: 5.16, f: 1 }, { u, h: hw, y0: 5.92, y1: 7.72, f: 2 }, { u, h: hw, y0: 8.58, y1: 10.12, f: 3 }); }
    if (door) wins.push({ u: 0, h: 0.78, y0: 0.06, y1: 1.72, arch: true, f: -1 });
    holed(W, at, [[-half, 0], [half, 0], [half, 10.7], [-half, 10.7]], wins);
    for (const w of wins) {
      const o = outline(w), R = 0.26; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; quad(M, at(a[0], a[1], 0), at(b[0], b[1], 0), at(b[0], b[1], -R), at(a[0], a[1], -R), C(TRIM2)); }); // 窓の奥行き
      const { u, h, y0, y1, f } = w, D0 = -0.21, D1 = -0.13;
      if (f >= 0) sash(w, D0, D1);
      // 縁取り
      if (w.arch) { const r = f < 0 ? 0.24 : 0.17; ring(w, h, h + r, 0, 0.06, TRIM); for (const s of [-1, 1]) box(u + (s < 0 ? -h - r : h), u + (s < 0 ? -h : h + r), y0, y1, 0, 0.06, TRIM); const kw = 0.1; poly([[u - kw * 0.7, y1 + h - 0.03], [u + kw * 0.7, y1 + h - 0.03], [u + kw * 1.25, y1 + h + r + 0.08], [u - kw * 1.25, y1 + h + r + 0.08]], 0, 0.13, TRIM); if (f === 0) { box(u - h - 0.24, u + h + 0.24, y0 - 0.12, y0, 0, 0.14, TRIM); } }
      else { const r = 0.17; for (const s of [-1, 1]) { box(u + (s < 0 ? -h - r : h), u + (s < 0 ? -h : h + r), y0, y1, 0, 0.055, TRIM); } box(u - h - r, u + h + r, y1, y1 + 0.17, 0, 0.055, TRIM); 
        if (f === 1) { for (const s of [-1, 1]) console_(u + s * (h + 0.09), y1 + 0.3, 0.17, 0.3, 0.06); box(u - h - 0.3, u + h + 0.3, y1 + 0.3, y1 + 0.38, 0, 0.24, TRIM); box(u - h - 0.24, u + h + 0.24, y1 + 0.38, y1 + 0.44, 0, 0.16, TRIM2); }
        else poly([[u - 0.07, y1 - 0.02], [u + 0.07, y1 - 0.02], [u + 0.13, y1 + 0.24], [u - 0.13, y1 + 0.24]], 0, 0.11, TRIM);
        if (f === 2) { const q = h + 0.36; box(u - q, u + q, y0 - 0.14, y0 - 0.02, 0, 0.42, TRIM); for (const s of [-1, 1]) console_(u + s * (h + 0.06), y0 - 0.14, 0.34, 0.4); rail(u - q + 0.06, u + q - 0.06, 0.36, y0 - 0.02, 0.86); }
        if (f === 3 && door) { const q = h + 0.42; box(u - q, u + q, y0 - 0.14, y0 - 0.02, 0, 0.42, TRIM); for (const s of [-1, 1]) console_(u + s * (h + 0.06), y0 - 0.14, 0.34, 0.4); rail(u - q + 0.06, u + q - 0.06, 0.36, y0 - 0.02, 0.82); } }
      if (f < 0) { // 両開きの扉と、上の半円窓
        box(u - h, u + h, y0, y1, -0.26, -0.2, WOOD); for (const s of [-1, 1]) { const a = s < 0 ? -h + 0.05 : 0.02, b = s < 0 ? -0.02 : h - 0.05; box(u + a, u + b, y0 + 0.03, y1 - 0.05, -0.2, -0.15, WOOD2); for (const [q0, q1] of [[0.16, 0.62], [0.74, 1.5]]) { box(u + a + 0.1, u + b - 0.1, y0 + q0, y0 + q1, -0.15, -0.125, WOOD); box(u + a + 0.15, u + b - 0.15, y0 + q0 + 0.05, y0 + q1 - 0.05, -0.125, -0.105, WOOD2); } box(u + s * 0.09 - 0.02, u + s * 0.09 + 0.02, y0 + 0.66, y0 + 0.72, -0.15, -0.08, BRASS); }
        glass(o.slice(1, -1).map((p) => [p[0], Math.max(p[1], y1)]), D0);
        box(u - h, u + h, y1 - 0.05, y1 + 0.05, D0, -0.1, WOOD); ring(w, h - 0.07, h, D0, D1, WOOD); for (const a of [0.25, 0.5, 0.75]) { const c = cos(PI * a), s = sin(PI * a), r = 0.02; poly([[u - s * r, y1 + c * r], [u + s * r, y1 - c * r], [u + c * (h - 0.05) + s * r, y1 + s * (h - 0.05) - c * r], [u + c * (h - 0.05) - s * r, y1 + s * (h - 0.05) + c * r]].reverse(), D0, D1, WOOD); }
        box(u - h - 0.3, u + h + 0.3, -0.02, 0.06, 0, 0.36, TRIM2); }
    }
    // 腰石、帯、軒
    const band = (y0, y1, d, c) => box(-half - d, half + d, y0, y1, 0, d, c), gap = door ? 1.05 : 0;
    for (const [a, b] of gap ? [[-half - 0.09, -gap], [gap, half + 0.09]] : [[-half - 0.09, half + 0.09]]) { box(a, b, 0, 0.4, 0, 0.09, TRIM2); box(a, b, 0.4, 0.48, 0, 0.13, TRIM); }
    band(2.86, 2.98, 0.1, TRIM2); band(2.98, 3.1, 0.5, TRIM2); band(3.1, 3.2, 0.58, TRIM); rail(-half - 0.52, half + 0.52, 0.52, 3.2, 0.94, false);
    { const m = 11; for (let i = 0; i < m; i++) { const u = -half + 0.12 + (2 * half - 0.24) * i / (m - 1); console_(u, 2.98, 0.42, 0.42); } }
    band(8.2, 8.3, 0.06, TRIM2); band(8.3, 8.4, 0.12, TRIM); band(5.66, 5.74, 0.05, TRIM);
    if (!door) { const q = Math.max(...us) + hw + 0.5; box(-q, q, 8.44, 8.56, 0, 0.42, TRIM); for (const u of us) for (const s of [-1, 1]) console_(u + s * (hw + 0.06), 8.44, 0.34, 0.4); rail(-q + 0.06, q - 0.06, 0.36, 8.56, 0.82); }
    band(10.52, 10.62, 0.07, TRIM2); band(10.62, 10.82, 0.03, STONE); { const m = Math.round(2 * half / (lite ? 0.45 : 0.3)); for (let i = 0; i < m; i++) { const u = -half + (i + 0.5) * 2 * half / m; box(u - 0.075, u + 0.075, 10.66, 10.82, 0.03, 0.17, TRIM); } }
    band(10.82, 10.94, 0.22, TRIM2); band(10.94, 11.18, 0.4, TRIM); band(11.18, 11.37, 0.5, TRIM); rail(-half - 0.4, half + 0.4, 0.4, 11.37, 0.6, false);
    // 角石
    for (const s of [-1, 1]) for (const [y0, y1, m] of [[3.24, 8.16, 13], [8.44, 10.48, 5]]) for (let j = 0; j < m; j++) { const H = (y1 - y0) / m, w = (j + (door ? 0 : 1)) % 2 ? 0.52 : 0.34, a = y0 + j * H + 0.012; box(s < 0 ? -half - 0.045 : half - w, s < 0 ? -half + w : half + 0.045, a, a + H - 0.024, 0, 0.045, j % 2 ? TRIM : STONE); }
    // 屋根窓。石の枠に小さな破風と鉛の屋根
    for (const u of us) { const h = 0.36, w = { u, h, y0: 11.86, y1: 13.02 }, y = w.y1 + 0.16; sash(w, -0.2, -0.12, SASH, 0.055); for (const s of [-1, 1]) box(u + (s < 0 ? -h - 0.17 : h), u + (s < 0 ? -h : h + 0.17), 11.4, y, -1.1, -0.04, TRIM); box(u - h, u + h, 11.4, w.y0, -1.1, -0.1, TRIM2); box(u - h - 0.22, u + h + 0.22, w.y0 - 0.1, w.y0, -0.3, 0.03, TRIM); box(u - h - 0.02, u + h + 0.02, w.y1, y, -1.1, -0.05, TRIM);
      gable({ box, poly }, u, h + 0.24, y, 0.44, -1.3, 0.09); box(u - 0.05, u + 0.05, y + 0.12, y + 0.22, -0.04, 0.0, TRIM); }
  };
  const X = 3.72, Z = 3.84, a3 = [-2.43, 0, 2.43], a2 = [-1.48, 1.48];
  face(1, 0, X, Z, a3, 0.5, true); face(-1, 0, X, Z, a3, 0.5, true); face(0, 1, Z, X, a2, 0.58, false); face(0, -1, Z, X, a2, 0.58, false);
  { const c = C(TRIM2), v = (x, z) => new THREE.Vector3(x, 11.36, z), a = X + 0.4, b = Z + 0.4; M.tri(v(-a, -b), v(-a, b), v(a, b), c); M.tri(v(-a, -b), v(a, b), v(a, -b), c); } // 屋根のすそのふた
  mansard(M, Q, [[3.76, 3.88, 11.36], [3.58, 3.7, 11.95], [3.4, 3.52, 12.9], [3.2, 3.32, 14.02]], [3.16, 3.28, 14.26], [1.5, 1.62, 15.0]);
  for (const s of [1, -1]) stack(M, tools(M, G, 0, s, 2.72), 0, 1.15, 14.0, 15.62, 6);
  const wall = made('wall', 'townwall', S, `{ float y = vTQ.y; vec3 st = vec3(0.66, 0.565, 0.42), m = vec3(0.34, 0.28, 0.2); // 1階は大きな石、上は細かい石。軒と露台の下は陰にする
      diffuseColor.rgb = (y < 2.9 ? courses(vTQ, vec2(1.2, 0.48), 0.02, st, m, 0.1) : courses(vTQ + vec2(0.0, 0.02), vec2(1.0, 0.36), 0.009, st, m * 1.15, 0.12)) * vColor.rgb;
      diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(1.0, 0.0, 2.95 - y) * step(y, 2.95) - 0.22 * smoothstep(0.8, 0.0, 10.6 - y) - 0.12 * smoothstep(0.9, 0.0, y); }`);
  return { tinted: [[M.done(), made('plain')], [W.done(), wall]], roof: [Q.done(), made('slate', S)], pane: G.done(), glass: 'townpane' };
});
// 緑の店の家。正面(+x)に店先と手すり付きの窓、横と裏は窓だけ
const G1 = 0x1d5a3a, G2 = 0x2a7049, G3 = 0x144029, CREAM = 0xf4ecd8, LEAF = [0x3f7a34, 0x4f8f3c, 0x35682f], PETAL = [0xf3e9dc, 0xe8b6bd, 0xd9717c];
function greens() { let seed = 7; const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 植木の葉と花のかたまり
  return { rnd, blob: (m, c, r, col) => { const k = [0.85 + rnd() * 0.4, 0.75 + rnd() * 0.4, 0.85 + rnd() * 0.4], v = (i) => new THREE.Vector3(ico.getX(i) * k[0], ico.getY(i) * k[1], ico.getZ(i) * k[2]).multiplyScalar(r).add(c); for (let i = 0; i < ico.count; i += 3) m.tri(v(i), v(i + 1), v(i + 2), C(col)); } }; }
export const townShop = once(() => {
  const K = 11.44, M = new Mesher(K), W = new Mesher(K), G = new Mesher(K), Q = new Mesher(K), F = new Mesher(K), X = 3.072, Z = 3.798, { at, box, glass } = tools(M, G, 1, 0, X), { rnd, blob } = greens();
  for (const [nx, nz, dist, half, us] of [[1, 0, X, Z, [-2.288, 0, 2.288]], [-1, 0, X, Z, [-2.288, 0, 2.288]], [0, 1, Z, X, [-1.4, 1.4]], [0, -1, Z, X, [-1.4, 1.4]]]) {
    const t = tools(M, G, nx, nz, dist), front = nx > 0, wins = us.flatMap((u) => [...(nx < 0 ? [[0.95, 2.35]] : []), [3.0, 4.55], [5.22, 6.77]].map(([y0, y1]) => ({ u, h: 0.4, y0, y1 }))); holed(W, t.at, [[-half, 0], [half, 0], [half, 7.24], [-half, 7.24]], wins);
    for (const w of wins) { const { u, y0, y1 } = w; t.sash(w, -0.15, -0.05, SASH, 0.06); for (const s of [-1, 1]) t.box(u + (s < 0 ? -0.55 : 0.4), u + (s < 0 ? -0.4 : 0.55), y0, y1, -0.15, 0.06, TRIM); t.box(u - 0.4, u + 0.4, y0 - 0.02, y0 + 0.01, -0.15, 0, TRIM2); t.box(u - 0.55, u + 0.55, y1, y1 + 0.17, -0.15, 0.07, TRIM); t.poly([[u - 0.07, y1 - 0.02], [u + 0.07, y1 - 0.02], [u + 0.12, y1 + 0.24], [u - 0.12, y1 + 0.24]], 0, 0.12, TRIM);
      if (front) { t.box(u - 0.74, u + 0.74, y0 - 0.14, y0, 0, 0.36, TRIM); if (y0 > 4) for (const s of [-1, 1]) t.console_(u + s * 0.5, y0 - 0.14, 0.28, 0.32, 0.07); t.rail(u - 0.68, u + 0.68, 0.3, y0, 0.62); } else t.box(u - 0.62, u + 0.62, y0 - 0.12, y0, 0, 0.16, TRIM); }
    if (!front) { t.box(-half - 0.08, half + 0.08, 0, 0.42, 0, 0.09, TRIM2); t.box(-half - 0.12, half + 0.12, 0.42, 0.5, 0, 0.13, TRIM); t.box(-half - 0.08, half + 0.08, 2.62, 2.79, 0, 0.09, TRIM); }
    t.box(-half - 0.05, half + 0.05, 4.92, 5.0, 0, 0.05, TRIM); t.box(-half - 0.06, half + 0.06, 7.0, 7.2, 0, 0.06, TRIM2); const m = Math.round(half * (lite ? 4 : 6.3)); for (let i = 0; i < m; i++) { const u = -half + (i + 0.5) * 2 * half / m; t.box(u - 0.08, u + 0.08, 7.05, 7.2, 0.06, 0.2, TRIM); }
    for (const s of [-1, 1]) for (let j = 0; j < 18; j++) { const a = 0.02 + j * 0.385, w = a > 2.85 && (j + (nx ? 0 : 1)) % 2 ? 0.46 : 0.32; t.box(s < 0 ? -half - 0.045 : half - w, s < 0 ? -half + w : half + 0.045, a, a + 0.361, 0, 0.045, j % 2 ? TRIM : STONE); } // 角石
    if (nx) for (const u of us) { const w = { u, h: 0.35, y0: 7.95, y1: 8.88 }; t.sash(w, 0.1, 0.18, SASH, 0.055); for (const s of [-1, 1]) t.box(u + (s < 0 ? -0.52 : 0.35), u + (s < 0 ? -0.35 : 0.52), 7.5, 9.05, -0.7, 0.25, TRIM); t.box(u - 0.35, u + 0.35, 7.5, 7.95, -0.5, 0.2, TRIM2); t.box(u - 0.6, u + 0.6, 7.86, 7.95, -0.2, 0.31, TRIM); t.box(u - 0.36, u + 0.36, 8.88, 9.05, -0.7, 0.24, TRIM); gable(t, u, 0.62, 9.07, 0.46, -0.9, 0.4); } // 屋根窓
  }
  { const T = tools(M, G, 0, 1, 0), slab = (x, z, y0, y1, c) => T.box(-x, x, y0, y1, -z, z, c); slab(X + 0.3, Z + 0.3, 7.2, 7.42, TRIM); slab(X + 0.42, Z + 0.42, 7.42, 7.64, LEAD); } // 軒の樋
  mansard(M, Q, [[3.24, 3.97, 7.6], [3.12, 3.85, 7.95], [3.02, 3.75, 8.5], [2.92, 3.65, 9.12]], [2.88, 3.61, 9.36], [1.75, 2.4, 10.3]);
  for (const s of [1, -1]) stack(M, tools(M, G, 0, s, 3.45), s * 0.5, 0.62, 9.0, 10.95, 4);
  // 店先
  const U = 3.42; box(-U, U, 0, 0.12, 0, 0.3, G3); box(-U, U, 2.2, 2.62, 0, 0.2, G1); box(-U + 0.2, U - 0.2, 2.27, 2.29, 0.2, 0.21, BRASS); box(-U + 0.2, U - 0.2, 2.53, 2.55, 0.2, 0.21, BRASS); box(-U, U, 2.14, 2.2, 0, 0.24, G2); box(-U - 0.05, U + 0.05, 2.62, 2.7, 0, 0.34, G2); box(-U - 0.1, U + 0.1, 2.7, 2.79, 0, 0.42, G1);
  for (const u of [-3.29, -1.05, 1.05, 3.29]) { box(u - 0.13, u + 0.13, 0.12, 2.2, 0, 0.22, G1); box(u - 0.08, u + 0.08, 0.72, 2.02, 0.22, 0.24, G2); box(u - 0.16, u + 0.16, 0.12, 0.56, 0, 0.26, G2); box(u - 0.16, u + 0.16, 2.06, 2.2, 0, 0.27, G2); box(u - 0.09, u + 0.09, 2.3, 2.6, 0.2, 0.28, G2); }
  for (const s of [-1, 1]) { const c = s * 2.17, h = 0.99; box(c - h, c + h, 0.12, 0.62, 0, 0.12, G1); for (const q of [-0.5, 0.5]) { box(c + q * h - 0.4, c + q * h + 0.4, 0.2, 0.54, 0.12, 0.145, G2); box(c + q * h - 0.33, c + q * h + 0.33, 0.26, 0.48, 0.145, 0.155, G1); } box(c - h, c + h, 0.62, 0.7, 0, 0.2, G2); // 飾り窓
    glass([[c - h, 0.7], [c + h, 0.7], [c + h, 2.16], [c - h, 2.16]], 0.05); for (const u of [c - h, c - h / 3, c + h / 3, c + h]) box(u - 0.03, u + 0.03, 0.7, 2.16, 0.05, 0.13, G2, false); box(c - h, c + h, 1.76, 1.81, 0.05, 0.13, G2); }
  box(-0.92, 0.92, 0.02, 2.2, 0, 0.04, G3); // 扉の合わせ目の奥
  for (const s of [-1, 1]) { const a = s < 0 ? -0.92 : 0.015, b = s < 0 ? -0.015 : 0.92; box(a, b, 0.12, 0.72, 0, 0.12, G1); box(a + 0.12, b - 0.12, 0.22, 0.62, 0.12, 0.14, G2); glass([[a, 0.72], [b, 0.72], [b, 2.16], [a, 2.16]], 0.05); for (const [p, q] of [[a, a + 0.1], [b - 0.1, b]]) box(p, q, 0.72, 2.16, 0.05, 0.13, G1, false); box(a, b, 0.72, 0.8, 0.05, 0.14, G1); box(a, b, 1.9, 1.98, 0.05, 0.13, G1); box(s * 0.07 - 0.015, s * 0.07 + 0.015, 0.9, 1.25, 0.13, 0.19, BRASS); }
  for (const s of [-1, 1]) { const u = s * 1.32; box(u - 0.2, u + 0.2, 0, 0.36, 0.42, 0.82, G1); box(u - 0.23, u + 0.23, 0.32, 0.4, 0.39, 0.85, G2); box(u - 0.025, u + 0.025, 0.4, 0.75, 0.595, 0.645, WOOD); for (let i = 0; i < (lite ? 5 : 16); i++) blob(F, at(u + (rnd() - 0.5) * 0.3, 0.92 + (rnd() - 0.5) * 0.3, 0.62 + (rnd() - 0.5) * 0.3), lite ? 0.17 : 0.13, LEAF[i % 3]); } // 入口の植木
  awning(M, { at }, 0, 1.1, 9, 2.36, 0.2, 1.9, 0.95, 0.16, CREAM, G2);
  const wall = made('wall', 'townwalla', K, `{ diffuseColor.rgb = courses(vTQ, vec2(1.0, 0.38), 0.011, vec3(0.66, 0.565, 0.42), vec3(0.38, 0.31, 0.22), 0.13) * vColor.rgb; diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.7, 0.0, 7.0 - vTQ.y); }`), z = (m) => m.done().translate(-0.0185, 0, 0);
  return { tinted: [[z(M), made('plain')], [z(W), wall]], roof: [z(Q), made('slate', K)], more: [[z(F), made('plain', {})]], pane: z(G), glass: 'townpanea' };
});
// れんがの家。壁・切妻の屋根・屋根窓・煙突・店先まで一から作る。長い面が左右(x)、破風の面が前後(z)
const BRICKWORK = `{ diffuseColor.rgb = courses(vTQ, vec2(0.36, 0.125), 0.009, vec3(0.42, 0.105, 0.062), vec3(0.46, 0.33, 0.24), 0.34) * vColor.rgb; diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.7, 0.0, 3.93 - vTQ.y) * step(vTQ.y, 3.93) - 0.14 * smoothstep(0.9, 0.0, vTQ.y); }`;
export const townBrick = once(() => {
  const K = 11.55, M = new Mesher(K), W = new Mesher(K), G = new Mesher(K), Q = new Mesher(K), F = new Mesher(K), B = new Mesher(K), X = 2.714, Z = 3.29, EX = 3.27, EY = 6.93, RY = 10.05, { rnd, blob } = greens();
  const planter = (t, u, h, y) => { t.box(u - h, u + h, y - 0.3, y - 0.03, 0.03, 0.36, WOOD); t.box(u - h - 0.03, u + h + 0.03, y - 0.06, y, 0.0, 0.39, WOOD2); for (const s of [-1, 1]) { t.box(u + s * h * 0.65 - 0.022, u + s * h * 0.65 + 0.022, y - 0.34, y - 0.3, 0, 0.34, IRON); t.box(u + s * h * 0.65 - 0.022, u + s * h * 0.65 + 0.022, y - 0.52, y - 0.3, 0, 0.04, IRON); } // 窓辺の植木箱
    const n = Math.round(h * (lite ? 9 : 26)), g = lite ? 1.5 : 1; for (let i = 0; i < n; i++) blob(F, t.at(u + (rnd() * 2 - 1) * (h - 0.06), y + 0.02 + rnd() * 0.13, 0.1 + rnd() * 0.24), (0.075 + rnd() * 0.05) * g, LEAF[i % 3]); for (let i = 0; i < n * 0.7; i++) blob(B, t.at(u + (rnd() * 2 - 1) * (h - 0.05), y + 0.13 + rnd() * 0.1, 0.12 + rnd() * 0.25), (0.032 + rnd() * 0.018) * g, PETAL[i % 3]); };
  const trim = (t, w, side = false) => { const { u, h, y0, y1 } = w, o = outline(w); o.forEach((a, i) => { const b = o[(i + 1) % o.length]; quad(M, t.at(a[0], a[1], 0), t.at(b[0], b[1], 0), t.at(b[0], b[1], -0.2), t.at(a[0], a[1], -0.2), C(TRIM2)); }); // 窓の奥行きと石の縁
    if (w.arch) { t.ring(w, h, h + 0.22, 0, 0.06, TRIM); t.poly([[u - 0.09, y1 + h - 0.03], [u + 0.09, y1 + h - 0.03], [u + 0.15, y1 + h + 0.32], [u - 0.15, y1 + h + 0.32]], 0, 0.11, TRIM); for (const s of [-1, 1]) t.box(u + s * (h + 0.11) - 0.15, u + s * (h + 0.11) + 0.15, y1 - 0.16, y1, 0, 0.09, TRIM); }
    else { t.box(u - h - 0.2, u + h + 0.2, y1, y1 + 0.26, 0, 0.06, TRIM); t.poly([[u - 0.08, y1 - 0.02], [u + 0.08, y1 - 0.02], [u + 0.14, y1 + 0.32], [u - 0.14, y1 + 0.32]], 0, 0.1, TRIM); }
    if (!w.arch || side) for (const s of [-1, 1]) for (let j = 0, m = Math.round((y1 - y0) / 0.26); j < m; j++) { const H = (y1 - y0) / m, d = j % 2 ? 0.13 : 0.22, a = y0 + j * H; t.box(s < 0 ? u - h - d : u + h, s < 0 ? u - h : u + h + d, a + 0.008, a + H - 0.008, 0, 0.05, TRIM); }
    if (y0 > 0.6) t.box(u - h - 0.22, u + h + 0.22, y0 - 0.13, y0, 0, 0.17, TRIM); };
  const quoins = (t, half) => { for (const s of [-1, 1]) for (let j = 0; j < 17; j++) { const a = 0.5 + j * 0.378, w = j % 2 ? 0.5 : 0.32; if (a + 0.37 > 6.95) break; t.box(s < 0 ? -half - 0.045 : half - w, s < 0 ? -half + w : half + 0.045, a + 0.01, a + 0.368, 0, 0.045, j % 2 ? TRIM : STONE); } };
  for (const nx of [1, -1]) { // 長い面。扉と飾り窓
    const t = tools(M, G, nx, 0, X), up = [-1.6, 0, 1.6].map((u) => ({ u, h: 0.46, y0: 4.95, y1: 6.2 })), win = { u: nx * 1.45, h: 0.68, y0: 1.25, y1: 2.42, arch: true }, door = { u: nx * -1.45, h: 0.72, y0: 0.18, y1: 2.38, arch: true }, low = [win, door]; holed(W, t.at, [[-Z, 0], [Z, 0], [Z, 7.25], [-Z, 7.25]], [...up, ...low]);
    for (const w of up) { trim(t, w); t.sash(w, -0.17, -0.08, SASH, 0.065, [0.45], 0.72); planter(t, w.u, 0.52, 4.98); }
    trim(t, win, true); t.sash(win, -0.17, -0.08, SASH, 0.07, [0.36, 0.7]); planter(t, win.u, 0.74, 1.28);
    trim(t, door, true); { const { u, h, y0, y1 } = door; t.glass(outline({ u, h, y0: y1, y1, arch: true }), -0.16); t.box(u - h, u + h, y0, y1, -0.24, -0.16, WOOD); t.ring(door, h - 0.08, h, -0.17, -0.06, WOOD2); t.box(u - h, u + h, y1 - 0.05, y1 + 0.05, -0.17, -0.04, WOOD2); for (const a of [0.25, 0.5, 0.75]) { const c = cos(PI * a), n = sin(PI * a), r = 0.022; t.poly([[u + n * r, y1 - c * r], [u + c * (h - 0.05) + n * r, y1 + n * (h - 0.05) - c * r], [u + c * (h - 0.05) - n * r, y1 + n * (h - 0.05) + c * r], [u - n * r, y1 + c * r]], -0.17, -0.08, WOOD2); }
      for (const s of [-1, 1]) { const a = u + (s < 0 ? -h + 0.03 : 0.015), b = u + (s < 0 ? -0.015 : h - 0.03); t.box(a, b, y0 + 0.02, y1 - 0.06, -0.16, -0.11, WOOD2); for (const [q0, q1] of [[0.18, 0.8], [0.95, 2.0]]) { t.box(a + 0.1, b - 0.1, y0 + q0, y0 + q1, -0.11, -0.09, WOOD); t.box(a + 0.15, b - 0.15, y0 + q0 + 0.06, y0 + q1 - 0.06, -0.09, -0.07, WOOD2); } t.box(u + s * 0.08 - 0.018, u + s * 0.08 + 0.018, y0 + 0.82, y0 + 0.98, -0.11, -0.03, BRASS); }
      t.box(u - h - 0.35, u + h + 0.35, 0, 0.09, 0, 0.62, TRIM2); t.box(u - h - 0.18, u + h + 0.18, 0.09, 0.17, -0.2, 0.34, TRIM); }
    for (const [a, b] of [[-Z - 0.08, door.u - 0.98], [door.u + 0.98, Z + 0.08]]) { t.box(a, b, 0, 0.42, 0, 0.09, TRIM2); t.box(a, b, 0.42, 0.5, 0, 0.13, TRIM); } t.box(-Z - 0.1, Z + 0.1, 3.93, 4.1, 0, 0.09, TRIM); t.box(-Z - 0.15, Z + 0.15, 4.1, 4.18, 0, 0.15, TRIM); quoins(t, Z);
    t.box(-Z, Z, 6.72, 7.0, 0, 0.1, TRIM); for (let i = 0; i < 16; i++) { const u = -Z + (i + 0.5) * Z / 8; t.box(u - 0.07, u + 0.07, 6.76, 7.02, 0.1, 0.4, TRIM); }
    { const q = tools(M, G, nx, 0, EX), g = Z + 0.42; q.box(-g, g, EY - 0.16, EY + 0.02, -0.14, 0.12, LEAD); q.box(-g - 0.02, g + 0.02, EY + 0.02, EY + 0.06, -0.14, 0.15, LEAD); for (const s of [-1, 1]) t.box(s * (Z - 0.62) - 0.045, s * (Z - 0.62) + 0.045, 0.5, EY - 0.1, 0.08, 0.17, LEAD); } // 樋
    { const d = { u: 0, h: 0.42, y0: 7.95, y1: 8.85 }, D = tools(M, G, nx, 0, 2.5); D.sash(d, -0.1, -0.02, SASH, 0.06, [0.45], 0.72); for (const s of [-1, 1]) D.box(s < 0 ? -0.64 : 0.42, s < 0 ? -0.42 : 0.64, 7.4, 9.04, -1.7, 0.05, TRIM); D.box(-0.42, 0.42, 7.4, 7.95, -1.0, 0.02, TRIM2); D.box(-0.72, 0.72, 7.85, 7.95, -0.5, 0.13, TRIM); D.box(-0.42, 0.42, 8.85, 9.04, -1.7, 0.03, TRIM); gable(D, 0, 0.7, 9.04, 0.54, -1.9, 0.18); }
    { const n = Z + 0.4, v = (x, y, z) => new THREE.Vector3(nx * x, y, nx * z), T = 0.2; quad(Q, v(EX, EY, n), v(EX, EY, -n), v(0, RY, -n), v(0, RY, n), WHITE); quad(M, v(EX, EY - T, -n), v(EX, EY - T, n), v(0, RY - T, n), v(0, RY - T, -n), C(WOOD)); } } // 屋根と軒裏
  for (const nz of [1, -1]) { // 破風の面。nz=1が店先
    const t = tools(M, G, 0, nz, Z), top = (x) => RY - 0.2 - Math.abs(x) * (RY - EY) / EX, up = { u: 0, h: 0.66, y0: 4.95, y1: 6.2 }, att = { u: 0, h: 0.3, y0: 7.55, y1: 8.1, arch: true }, low = nz > 0 ? [{ u: 0, h: 1.34, y0: 0.9, y1: 2.5 }] : [-1.15, 1.15].map((u) => ({ u, h: 0.46, y0: 1.3, y1: 2.6, arch: true }));
    holed(W, t.at, [[-X, 0], [X, 0], [X, top(X)], [0, top(0)], [-X, top(X)]], [up, att, ...low]); trim(t, up); t.sash(up, -0.17, -0.08, SASH, 0.065, [0.45], 0.72); planter(t, 0, 0.72, 4.98); trim(t, att, true); t.sash(att, -0.17, -0.08, SASH, 0.05, [0.5]); quoins(t, X);
    if (nz < 0) for (const w of low) { trim(t, w, true); t.sash(w, -0.17, -0.08, SASH, 0.065, [0.36, 0.7]); }
    else { const h = 1.34; for (const [a, b] of [[-h, -h / 3], [-h / 3, h / 3], [h / 3, h]]) t.sash({ u: (a + b) / 2, h: h / 3, y0: 0.9, y1: 2.5 }, -0.1, 0.0, WOOD2, 0.075, [], 0.76); for (const s of [-1, 1]) { t.box(s * 1.47 - 0.13, s * 1.47 + 0.13, 0.12, 2.5, -0.1, 0.14, WOOD); t.box(s * 1.47 - 0.08, s * 1.47 + 0.08, 0.95, 2.35, 0.14, 0.16, WOOD2); }
      t.box(-1.34, 1.34, 0.12, 0.9, -0.1, 0.07, WOOD); for (const u of [-0.89, 0, 0.89]) { t.box(u - 0.38, u + 0.38, 0.24, 0.78, 0.07, 0.09, WOOD2); t.box(u - 0.3, u + 0.3, 0.32, 0.7, 0.09, 0.1, WOOD); } t.box(-1.5, 1.5, 0.84, 0.92, -0.1, 0.16, WOOD2); t.box(-1.62, 1.62, 0, 0.12, 0, 0.18, TRIM2);
      t.box(-1.6, 1.6, 2.5, 3.2, -0.05, 0.12, WOOD); t.box(-1.45, 1.45, 2.95, 2.97, 0.12, 0.13, BRASS); t.box(-1.7, 1.7, 3.2, 3.32, 0, 0.26, TRIM); awning(M, t, 0, 1.6, 11, 3.14, 0.12, 2.55, 1.05, 0.2, CREAM, NAVY); }
    for (const [a, b] of nz > 0 ? [[-X - 0.08, -1.62], [1.62, X + 0.08]] : [[-X - 0.08, X + 0.08]]) { t.box(a, b, 0, 0.42, 0, 0.09, TRIM2); t.box(a, b, 0.42, 0.5, 0, 0.13, TRIM); } t.box(-X - 0.1, X + 0.1, 3.93, 4.1, 0, 0.09, TRIM); t.box(-X - 0.15, X + 0.15, 4.1, 4.18, 0, 0.15, TRIM);
    for (const s of [-1, 1]) for (const [a, b, d0, d1, c] of [[0.02, -0.36, 0.28, 0.42, TRIM], [0.09, -0.02, 0.26, 0.48, LEAD]]) { const e = c === LEAD ? 0.064 : 0.06, q = [[0, RY + b], [s * (EX + e), EY - 0.06 + b], [s * (EX + e), EY - 0.06 + a], [0, RY + a]]; t.poly(s > 0 ? q : q.reverse(), d0, d1, c); } } // 破風板
  { const t = tools(M, G, 0, 1, 0), n = Z + 0.46; t.poly([[-0.2, RY - 0.12], [0.2, RY - 0.12], [0.09, RY + 0.09], [-0.09, RY + 0.09]], -n, n, LEAD); // 棟と煙突
    const c = tools(W, G, 0, 1, -2.0), k = tools(M, G, 0, 1, -2.0), u = 1.35; c.box(u - 0.46, u + 0.46, 8.0, 11.0, -0.42, 0.42, 0xffffff); k.box(u - 0.56, u + 0.56, 8.2, 8.95, -0.52, 0.52, LEAD); k.box(u - 0.52, u + 0.52, 10.62, 10.72, -0.48, 0.48, TRIM2); k.box(u - 0.58, u + 0.58, 11.0, 11.16, -0.54, 0.54, TRIM);
    pots(M, k.at, [u - 0.24, u + 0.24], 0, 11.16, 0.15, 0.44); }
  const z = (m) => m.done().translate(0, 0, -0.045);
  return { tinted: [[z(M), made('plain')], [z(W), made('wall', 'townwallc', K, BRICKWORK)]], roof: [z(Q), made('slate', K)], more: [[z(F), made('plain', {})], [z(B), made('plain', { bloom: true })]], pane: z(G), glass: 'townpanec' };
});
export const NEWTOWN = { townn: [townFacade, false, 15.891], townna: [townShop, false, 11.4436], townnc: [townBrick, false, 11.5491], townb: [townFacade, true, 15.891], towna: [townShop, true, 11.4436], townc: [townBrick, true, 11.5491] }; // 作り、軽い版か、大きさ
export const TINTS = [0xffffff, 0xfff6ea, 0xf0f0f0, 0xfdf0e2, 0xe9ebee]; // 隣り合う家の石の色を少しずつ変える
export { Mesher, tools, made, greens, once, awning, quad, skin, C }; // office.js でも使う道具
