import * as THREE from 'three';
import { Mesher, tools, made, greens, once, awning, quad, skin, C } from './townhouse.js';

// 街のビル6種(れんが・ガラス・石造りのオフィス、集合住宅、塔2つ)。柱・床の帯・窓枠・入口・屋上を形から作る。単位はm
// ガラスは1面に1枚だけ張り、窓1つごとの部屋は ROOMS の柱と床の位置で props.js が描き分ける
const { PI, cos, sin } = Math, FRAME = 0x23262c, FRAME2 = 0x363b44, BRONZE = 0x4b3a2c, BRONZE2 = 0x6a5038, BRASS = 0xc9a04e, STONE = 0xd9ccb0, STONE2 = 0xc2b394, LIME = 0xe6dcc6, WHITE = 0xffffff, ROOF = 0x7d8288, ROOF2 = 0x9aa0a6, DECK = 0x8f7c66, POT = 0x5a5f66;
const LEAF = [0x3f7a34, 0x4f8f3c, 0x35682f, 0x5b9a45];
export const ROOMS = {}; // 柱(x・z)と床(y)の位置。模型の座標
const V = (x, y, z) => new THREE.Vector3(x, y, z), span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const faces = (x0, x1, z0, z1) => [[1, 0, x1, -z1, -z0], [-1, 0, -x0, z0, z1], [0, 1, z1, x0, x1], [0, -1, -z0, -x1, -x0]]; // [向き, 壁までの距離, 横の範囲]
function kit(K) { const M = new Mesher(K), W = new Mesher(K), G = new Mesher(K), F = new Mesher(K), N = new Mesher(K), g = greens();
  const t = (nx, nz, d) => ({ m: tools(M, G, nx, nz, d), w: tools(W, G, nx, nz, d), n: tools(N, G, nx, nz, d) }); // m=石や金物、w=壁の柄、n=夜に光る物
  const solid = (m, x0, x1, y0, y1, z0, z1, c, under = false) => { const e = skin(c); x0 -= e; x1 += e; y0 -= e; y1 += e; z0 -= e; z1 += e; const k = C(c), p = (x, y, z) => V(x ? x1 : x0, y ? y1 : y0, z ? z1 : z0); quad(m, p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), k); quad(m, p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), k); quad(m, p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), k); quad(m, p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0), k); quad(m, p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0), k); if (under) quad(m, p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), k); };
  const box = (...a) => solid(M, ...a), flat = (x0, x1, z0, z1, y, c, up = true) => { y += up ? skin(c) : -skin(c); const p = [V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0)]; if (up) quad(M, ...p, C(c)); else quad(M, ...p.reverse(), C(c)); };
  const cyl = (x, z, r0, r1, y0, y1, c, n = 10, top = true) => { const p = (r, y, i) => V(x + r * cos(2 * PI * i / n), y, z + r * sin(2 * PI * i / n)); for (let i = 0; i < n; i++) { quad(M, p(r0, y0, i + 1), p(r0, y0, i), p(r1, y1, i), p(r1, y1, i + 1), C(c)); if (top) M.tri(V(x, y1, z), p(r1, y1, i + 1), p(r1, y1, i), C(c)); } };
  const q0 = new THREE.Quaternion(), Zp = V(0, 0, 1), leaf = (p, n, s, c) => { const d = n.clone().add(V(g.rnd() - 0.5, g.rnd() - 0.4, g.rnd() - 0.5).multiplyScalar(1.1)).normalize(), a = V(1, 0, 0).applyQuaternion(q0.setFromUnitVectors(Zp, d)), b = d.clone().cross(a), t = g.rnd() * 6.3, u = a.clone().multiplyScalar(cos(t)).addScaledVector(b, sin(t)), v = d.clone().cross(u), P = (i, j) => p.clone().addScaledVector(u, i * s).addScaledVector(v, j * s), k = C(c); F.tri(P(-0.62, 0), P(0.02, -0.3), P(0.62, 0), k); F.tri(P(-0.62, 0), P(0.62, 0), P(0.02, 0.3), k); };
  const tuft = (x, y, z, r, i, s = 0.16) => { g.blob(F, V(x, y, z), r * 0.72, 0x24481f); const n = Math.round(12 + 62 * Math.min(2.4, (r * r) / (s * s) / 6)); for (let j = 0; j < n; j++) { const a = g.rnd() * 6.283, h = g.rnd() * 1.75 - 0.75, q = Math.sqrt(1 - h * h), d = V(q * cos(a), h, q * sin(a)); leaf(V(x, y, z).addScaledVector(d, r * (0.78 + g.rnd() * 0.26)), d, s * (0.8 + g.rnd() * 0.5), LEAF[(i + j) % 4]); } }; // 葉のかたまり。暗い芯のまわりに小さな葉を外向きに散らす
  const bush = (x, y, z, r, n = 4) => { for (let i = 0; i < n; i++) tuft(x + (g.rnd() - 0.5) * r * 1.5, y + r * (0.25 + g.rnd() * 0.5), z + (g.rnd() - 0.5) * r * 1.5, r * (0.55 + g.rnd() * 0.35), i, Math.min(0.15, r * 0.6)); };
  const hedge = (x0, x1, y, z0, z1, r) => { const n = Math.max(2, Math.round(Math.max(x1 - x0, z1 - z0) / (r * 1.15))); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, a = x1 - x0 > z1 - z0; tuft(a ? x0 + (x1 - x0) * q : (x0 + x1) / 2, y + r * 0.35, a ? (z0 + z1) / 2 : z0 + (z1 - z0) * q, r * (0.85 + g.rnd() * 0.2), i, 0.13); } };
  const planter = (x0, x1, y, z0, z1, h = 0.5, r = 0.3, c = STONE2) => { box(x0, x1, y, y + h, z0, z1, c); box(x0 - 0.04, x1 + 0.04, y + h - 0.07, y + h, z0 - 0.04, z1 + 0.04, c); hedge(x0, x1, y + h, z0, z1, r); };
  const tree = (x, y, z, s) => { cyl(x, z, 0.07 * s, 0.05 * s, y, y + 0.9 * s, 0x5b4636, 6, false); for (let i = 0; i < 7; i++) tuft(x + (g.rnd() - 0.5) * 0.7 * s, y + (1.0 + g.rnd() * 0.8) * s, z + (g.rnd() - 0.5) * 0.7 * s, (0.34 + g.rnd() * 0.14) * s, i, 0.17 * s); };
  const cypress = (x, y, z, h) => { for (let i = 0; i < 5; i++) tuft(x, y + h * (0.14 + i * 0.18), z, h * (0.17 - i * 0.026), i + 2, h * 0.075); };
  const unit = (x, z, y, w, d, h) => { box(x - w / 2, x + w / 2, y + 0.12, y + h, z - d / 2, z + d / 2, ROOF2); for (let i = 0; i < 4; i++) box(x - w / 2 - 0.02, x + w / 2 + 0.02, y + 0.25 + i * (h - 0.35) / 4, y + 0.31 + i * (h - 0.35) / 4, z - d / 2 - 0.02, z + d / 2 + 0.02, POT); cyl(x, z, Math.min(w, d) * 0.36, Math.min(w, d) * 0.36, y + h, y + h + 0.08, POT, 12); }; // 空調の室外機
  const rails = (x0, x1, z0, z1, y, h = 0.55, c = FRAME) => { for (const [nx, nz, d, u0, u1] of faces(x0, x1, z0, z1)) { const { m } = t(nx, nz, d), n = Math.max(1, Math.round((u1 - u0) / 1.1)); for (const u of span(u0, u1, n)) m.box(u - 0.022, u + 0.022, y, y + h, -0.045, 0, c, false); for (const q of [0.35, 0.68, 1]) m.box(u0, u1, y + h * q - 0.022, y + h * q + 0.022, -0.045, 0.005, c); } };
  const louvre = (f, u0, u1, y0, y1, d) => { f.m.box(u0, u1, y0, y1, d - 0.06, d, POT); const n = Math.round((y1 - y0) / 0.2); for (let i = 0; i < n; i++) f.m.box(u0 + 0.05, u1 - 0.05, y0 + (i + 0.3) * (y1 - y0) / n, y0 + (i + 0.6) * (y1 - y0) / n, d, d + 0.05, ROOF2); };
  return { K, M, W, G, F, N, t, box, wall: (...a) => solid(W, ...a), flat, cyl, bush, planter, hedge, tree, cypress, unit, rails, louvre, out: (wall, glass, look) => ({ tinted: [[M.done(), made('plain')], [W.done(), wall]], roof: [F.done(), made('plain', {})], pane: G.done(), glass, look, more: N.p.length ? [[N.done(), made('neon')]] : [] }) }; }

// 柱と床の帯で組む壁。piers=[中心, 幅]、ys=床の高さ。窓枠は縦横とも通しで1本ずつ張り、帯と柱の後ろに隠す
function curtain({ m, w }, { u0, u1, ys, piers, back = 0.34, pd = 0, sd = -0.1, sill = 0.5, head = 0.4, mull = 1, tr = [0.72], fc = FRAME, pc = WHITE, sc = pc, r = 0.028, ledge, lintel, top = head, pier = w, band = w }) {
  const yb = ys[0], yt = ys[ys.length - 1], g = -back + 0.02, n = ys.length - 1, a0 = piers[0][0], a1 = piers[piers.length - 1][0]; // 横桟は端の柱の中で止める
  { const [p, w0] = piers[0], [q, w1] = piers[piers.length - 1], l = p + w0 / 2, r = q - w1 / 2; m.glass([[l, yb], [r, yb], [r, yt], [l, yt]], g); } // ガラスは端の柱まで。角の柱の側面と同じ面に重ねない
  for (const [c, wd] of piers) pier.box(c - wd / 2, c + wd / 2, yb, yt, -back, pd, pc, false);
  for (let i = 0; i <= n; i++) { const a = i ? ys[i] - (i === n ? top : head) : yb, b = i === n ? yt : ys[i] + sill; if (b - a > 0.01) band.box(u0, u1, a, b, -back, sd, sc); if (i === n) break;
    const lo = b, hi = ys[i + 1] - (i + 1 === n ? top : head); for (const y of [lo + 0.03, hi - 0.03, ...tr.map((q) => lo + (hi - lo) * q)]) m.box(a0, a1, y - r, y + r, g, g + 0.08, fc); if (ledge) m.box(a0, a1, lo - 0.02, lo + 0.06, -back, sd + 0.07, ledge); if (lintel) m.box(a0, a1, hi, hi + 0.16, -back, sd + 0.03, lintel); }
  for (let i = 0; i < piers.length - 1; i++) { const a = piers[i][0] + piers[i][1] / 2, b = piers[i + 1][0] - piers[i + 1][1] / 2; for (const u of [a + r, b - r, ...span(a, b, mull + 1).slice(1, -1)]) m.box(u - r, u + r, yb, yt, g, g + 0.1, fc, false); } }
const piersOf = (u0, u1, n, w, e) => span(u0 + e / 2, u1 - e / 2, n).map((u, i) => [u, i && i < n ? w : e]); // 端の柱は幅e、間の柱は幅w
const mids = (p) => p.slice(1, -1).map(([u]) => u);
// 入口。金物の枠、両開きのガラス扉、吊り下げの庇、両わきの灯り
function portal(k, { m, n }, u, h, H, c = FRAME, { out = 0.12, hood = 1.15, back = -0.3, rod = true } = {}) {
  for (const s of [-1, 1]) m.box(u + s * (h + 0.09) - 0.09, u + s * (h + 0.09) + 0.09, 0, H + 0.18, back, out, c); m.box(u - h, u + h, H, H + 0.18, back, out, c); const T = H * 0.76;
  m.glass([[u - h, 0.05], [u + h, 0.05], [u + h, H], [u - h, H]], back + 0.1); m.box(u - h, u + h, T - 0.04, T + 0.04, back + 0.1, back + 0.2, c); for (const q of [-0.5, 0, 0.5]) m.box(u + q * h - 0.018, u + q * h + 0.018, T, H, back + 0.1, back + 0.17, c, false);
  for (const s of [-1, 1]) { const a = s < 0 ? u - h : u + 0.012, b = s < 0 ? u - 0.012 : u + h; for (const [p, q] of [[a, a + 0.07], [b - 0.07, b]]) m.box(p, q, 0.05, T - 0.04, back + 0.1, back + 0.17, c, false); m.box(a, b, 0.05, 0.3, back + 0.1, back + 0.17, c); m.box(a, b, T - 0.12, T - 0.04, back + 0.1, back + 0.17, c); m.box(u + s * 0.13 - 0.018, u + s * 0.13 + 0.018, 0.75, 1.45, back + 0.2, back + 0.25, BRASS); }
  m.box(u - h - 0.25, u + h + 0.25, 0, 0.05, back, out + 0.5, STONE2);
  if (hood) { m.box(u - h - 0.35, u + h + 0.35, H + 0.18, H + 0.32, 0, hood, c); n.box(u - h - 0.25, u + h + 0.25, H + 0.165, H + 0.18, 0.1, hood - 0.1, WHITE); if (rod) for (const s of [-1, 1]) { const x = u + s * (h + 0.2), a = m.at(x - 0.018, H + 0.32, hood - 0.12), b = m.at(x + 0.018, H + 0.32, hood - 0.12), d = m.at(x + 0.018, H + 1.0, 0.02), e = m.at(x - 0.018, H + 1.0, 0.02); quad(k.M, a, b, d, e, C(c)); quad(k.M, e, d, b, a, C(c)); } }
  for (const s of [-1, 1]) { const x = u + s * (h + 0.09); n.box(x - 0.05, x + 0.05, H * 0.62, H * 0.62 + 0.34, out, out + 0.1, WHITE); m.box(x - 0.07, x + 0.07, H * 0.62 + 0.34, H * 0.62 + 0.38, out, out + 0.12, c); m.box(x - 0.07, x + 0.07, H * 0.62 - 0.04, H * 0.62, out, out + 0.12, c); } }
const rooms = (id, K, x, y, z) => { ROOMS[id] = { x: x.map((v) => v / K), y: y.map((v) => v / K), z: z.map((v) => v / K), lobby: true }; };
const PANELS = (sz, st, mo, w = 0.012, v = 0.07) => `{ diffuseColor.rgb = courses(vTQ, vec2(${sz}), ${w}, vec3(${st}), vec3(${mo}), ${v}) * vColor.rgb; diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(1.0, 0.0, vTQ.y); }`;

// れんがのオフィス。太いれんがの柱に、鉄の窓枠の大きな窓。1階は店と入口、屋上は庭とガラスの部屋
const officeBrick = once(() => {
  const K = 20, k = kit(K), X = 6.35, Z = 5.2, Y0 = 4.05, H = 2.72, N = 5, ys = span(Y0, Y0 + H * N, N), top = Y0 + H * N, px = piersOf(-X, X, 5, 0.6, 0.92), pz = piersOf(-Z, Z, 4, 0.6, 0.92);
  rooms('paneofficebrick', K, mids(px), [3.6, ...ys.slice(1, -1)], mids(pz));
  for (const [nx, nz, d, u0, u1] of faces(-X, X, -Z, Z)) { const f = k.t(nx, nz, d), { m, w } = f, piers = nx ? pz : px, door = nx > 0 ? 1 : nz ? 2 : -1;
    curtain(f, { u0, u1, ys, piers, sd: -0.13, sill: 0.46, head: 0.42, mull: 3, tr: [0.33, 0.7], ledge: STONE, lintel: STONE2, r: 0.022 });
    for (const [c, wd] of piers) { w.box(c - wd / 2, c + wd / 2, 0.5, 3.4, -0.34, 0, WHITE, false); m.box(c - wd / 2 - 0.05, c + wd / 2 + 0.05, 0, 0.5, -0.34, 0.06, STONE2); m.box(c - wd / 2 - 0.02, c + wd / 2 + 0.02, 0.5, 0.56, -0.34, 0.03, STONE); m.box(c - wd / 2 - 0.05, c + wd / 2 + 0.05, 3.12, 3.24, -0.3, 0.06, STONE); m.box(c - wd / 2 - 0.02, c + wd / 2 + 0.02, 3.24, 3.36, -0.3, 0.03, STONE2);
      m.box(c - wd / 2 - 0.03, c + wd / 2 + 0.03, top - 0.62, top - 0.5, -0.2, 0.05, STONE); } // 柱の石の根元と頭
    // 1階の店先。腰板、大きなガラス、上に小さな横長の窓
    m.glass([[u0, 0.5], [u1, 0.5], [u1, 3.36], [u0, 3.36]], -0.28);
    for (let i = 0; i < piers.length - 1; i++) { const a = piers[i][0] + piers[i][1] / 2, b = piers[i + 1][0] - piers[i + 1][1] / 2, c = (a + b) / 2, r = 0.035; if (i === door) { portal(k, f, c, (b - a) / 2 - 0.2, 2.55); for (const s of [a + 0.01, b - 0.01]) m.box(s - 0.02, s + 0.02, 0, 3.36, -0.34, -0.2, FRAME, false); m.box(a, b, 2.73, 3.36, -0.34, -0.24, FRAME2); continue; }
      m.box(a, b, 0, 0.56, -0.34, -0.16, FRAME); m.box(a + 0.12, c - 0.06, 0.12, 0.46, -0.16, -0.13, FRAME2); m.box(c + 0.06, b - 0.12, 0.12, 0.46, -0.16, -0.13, FRAME2); m.box(a, b, 0.54, 0.62, -0.3, -0.08, FRAME2);
      for (const u of [a + r, c, b - r]) m.box(u - r, u + r, 0.6, 3.36, -0.28, -0.17, FRAME, false); m.box(a, b, 2.42, 2.52, -0.28, -0.15, FRAME); for (const u of [(a + c) / 2, (b + c) / 2]) m.box(u - 0.02, u + 0.02, 2.5, 3.36, -0.28, -0.2, FRAME, false); m.box(a, b, 3.28, 3.36, -0.28, -0.17, FRAME);
      if ((nx > 0 && i !== door) || (nz && (i === 0 || i === 4))) awning(k.M, m, c, (b - a) / 2 - 0.02, 1, 2.98, -0.12, 2.5, 0.85, 0.16, 0x3b4a3f, 0x32403a); }
    m.box(u0 - 0.1, u1 + 0.1, 3.36, 3.42, -0.34, 0.14, FRAME); m.box(u0 - 0.02, u1 + 0.02, 3.42, 3.62, -0.34, 0.03, FRAME2); m.box(u0 - 0.1, u1 + 0.1, 3.62, 3.68, -0.34, 0.14, FRAME); // 鉄骨のはり
    for (let i = 0, n = Math.round((u1 - u0) / 0.4); i < n; i++) { const u = u0 + (i + 0.5) * (u1 - u0) / n; m.box(u - 0.03, u + 0.03, 3.49, 3.55, 0.03, 0.055, FRAME, false); }
    m.box(u0 - 0.1, u1 + 0.1, 3.68, 3.95, -0.34, 0.1, STONE); m.box(u0 - 0.16, u1 + 0.16, 3.95, 4.05, -0.34, 0.16, STONE2);
    // 軒。れんがの歯形と石の帯、手すり壁
    w.box(u0 - 0.05, u1 + 0.05, top - 0.3, top, 0, 0.05, WHITE); for (let i = 0, n = Math.round((u1 - u0) / 0.34); i < n; i++) { const u = u0 + (i + 0.5) * (u1 - u0) / n; w.box(u - 0.085, u + 0.085, top - 0.2, top + 0.02, 0.05, 0.16, 0xf0e4da); }
    m.box(u0 - 0.24, u1 + 0.24, top, top + 0.12, -0.3, 0.24, STONE2); m.box(u0 - 0.3, u1 + 0.3, top + 0.12, top + 0.22, -0.3, 0.3, STONE); w.box(u0, u1, top + 0.22, top + 0.78, -0.3, 0, WHITE); m.box(u0 - 0.07, u1 + 0.07, top + 0.78, top + 0.9, -0.38, 0.07, STONE);
    quad(k.M, m.at(u1 - 0.3, top + 0.2, -0.3), m.at(u0 + 0.3, top + 0.2, -0.3), m.at(u0 + 0.3, top + 0.8, -0.3), m.at(u1 - 0.3, top + 0.8, -0.3), C(0x8a5a44)); // 手すり壁の裏
    if (nx > 0) { m.box(u1 - 0.16, u1 - 0.04, 0.56, top - 0.62, 0, 0.12, FRAME2); } }
  const R = top + 0.24; k.flat(-X, X, -Z, Z, R, DECK); k.rails(-X + 0.05, X - 0.05, -Z + 0.05, Z - 0.05, top + 0.9, 0.42);
  // 屋上のガラスの部屋
  const A = 3.3, B = 2.7, T = R + 2.55; for (const [nx, nz, d, u0, u1] of faces(-A, A - 0.6, -B, B)) curtain(k.t(nx, nz, d), { u0, u1, ys: [R, T], piers: piersOf(u0, u1, 4, 0.08, 0.14), back: 0.14, sill: 0.16, head: 0.1, sd: 0.02, mull: 0, tr: [0.8], pc: FRAME2, sc: FRAME2, pier: k.t(nx, nz, d).m, band: k.t(nx, nz, d).m });
  k.box(-A - 0.6, A, T, T + 0.22, -B - 0.6, B + 0.6, FRAME2, true); k.box(-A - 0.66, A + 0.06, T + 0.14, T + 0.26, -B - 0.66, B + 0.66, STONE2); k.wall(A - 0.6, A + 1.0, R, T + 0.75, -1.5, 1.5, WHITE); k.box(A - 0.66, A + 1.06, T + 0.75, T + 0.87, -1.56, 1.56, STONE); k.unit(-1.6, 0.6, T + 0.26, 1.3, 1.1, 0.8); k.unit(0.4, -0.9, T + 0.26, 1.0, 1.0, 0.65);
  for (const s of [-1, 1]) { k.planter(-X + 0.5, X - 1.2, R, s * (Z - 0.75) - 0.25, s * (Z - 0.75) + 0.25, 0.5, 0.33, POT); k.tree(-X + 1.1, R + 0.4, s * (Z - 0.75), 1.15); k.tree(X - 1.8, R + 0.4, s * (Z - 0.75), 0.95); } k.planter(-X + 0.5, -X + 1.0, R, -3.2, 3.2, 0.5, 0.33, POT);
  return k.out(made('wall', 'officebrickwall', K, `{ diffuseColor.rgb = courses(vTQ, vec2(0.32, 0.11), 0.008, vec3(0.36, 0.155, 0.075), vec3(0.4, 0.29, 0.2), 0.36) * vColor.rgb; diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(1.0, 0.0, 3.4 - vTQ.y) * step(vTQ.y, 3.4); }`), 'paneofficebrick', {});
});

// 角の丸い道すじを、短い平らな面に分ける
function loop(X, Z, r, n = 5) { const o = []; for (const [nx, nz, d, u0, u1] of faces(-X, X, -Z, Z)) o.push({ nx, nz, d, u0: u0 + r, u1: u1 - r, flat: true });
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let i = 0; i < n; i++) { const a = a0 + PI / 2 * (i + 0.5) / n, nx = cos(a), nz = sin(a), cx = sx * (X - r), cz = sz * (Z - r), e = PI / 4 / n, u = nz * cx - nx * cz; o.push({ nx, nz, d: nx * cx + nz * cz + r * cos(e), u0: u - r * sin(e), u1: u + r * sin(e), i }); } return o; }
const outline = (X, Z, r, n = 5) => { const p = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let i = 0; i <= n; i++) { const a = a0 + PI / 2 * i / n; p.push([sx * (X - r) + r * cos(a), sz * (Z - r) + r * sin(a)]); } return p; };
const fill = (M, p, y, c, up) => { for (let i = 1; i < p.length - 1; i++) { const q = [p[0], p[i], p[i + 1]].map(([x, z]) => V(x, y, z)); if (up) q.reverse(); M.tri(...q, C(c)); } };
// ガラスのオフィス。丸い角、白い縦のひれと床の帯。1階は柱の奥に引っ込んだロビー
const officeGlass = once(() => {
  const K = 20, k = kit(K), { M } = k, X = 5.55, Z = 6.95, R = 1.55, Y0 = 3.75, H = 2.58, N = 6, ys = span(Y0, Y0 + H * N, N), top = ys[N], W0 = 0xe9ebec, W1 = 0xcfd5da, BL = 0x7d99b3, nx_ = 4, nz_ = 5;
  rooms('paneofficeglass', K, span(-X + R, X - R, nx_), [Y0, ...ys.slice(1)], span(-Z + R, Z - R, nz_));
  const ring = (P, y0, y1, d0, d1, c, caps = true) => { for (const { nx, nz, d, u0, u1 } of P) k.t(nx, nz, d).m.box(u0 - 0.012, u1 + 0.012, y0, y1, d0, d1, c, caps); };
  const P = loop(X, Z, R), Q = loop(X - 1.15, Z - 1.15, 0.9), S = loop(X - 1.0, Z - 1.0, 1.1);
  for (const { nx, nz, d, u0, u1, flat, i } of P) { const { m } = k.t(nx, nz, d); m.glass([[u0, Y0], [u1, Y0], [u1, top], [u0, top]], -0.02);
    const n = flat ? (nx ? nz_ : nx_) * 2 : 1; for (const [j, u] of span(u0, u1, n).entries()) { if (!flat && j === 1) continue; if (!flat && i === 0) continue; const big = flat && j % 2 === 0; m.box(u - (big ? 0.06 : 0.035), u + (big ? 0.06 : 0.035), Y0, top + 0.1, -0.04, big ? 0.36 : 0.22, big ? W0 : W1, false); }
    for (let j = 0; j < N; j++) { m.box(u0 - 0.01, u1 + 0.01, ys[j] + 0.3, ys[j] + 0.62, -0.04, 0.015, BL); m.box(u0 - 0.01, u1 + 0.01, ys[j] + 0.62, ys[j] + 0.67, -0.03, 0.05, W1); m.box(u0 - 0.01, u1 + 0.01, ys[j + 1] - 0.5, ys[j + 1] - 0.46, -0.03, 0.04, W1); } }
  ring(P, Y0 - 0.5, Y0 + 0.3, -0.35, 0.44, W0); for (let j = 1; j < N; j++) ring(P, ys[j] - 0.12, ys[j] + 0.3, -0.05, 0.1, W0); ring(P, top - 0.12, top + 0.42, -0.3, 0.46, W0); ring(P, top + 0.42, top + 0.5, -0.34, 0.5, W1);
  fill(M, outline(X, Z, R), Y0 - 0.49, 0xd8dcdf, false); fill(M, outline(X, Z, R), top + 0.3, DECK, true); fill(M, outline(X + 0.5, Z + 0.5, R + 0.5), 0.1, STONE2, true); ring(P, 0, 0.1, 0.2, 0.5, STONE2);
  // ロビー。床から天井までのガラスと丸い柱
  for (const { nx, nz, d, u0, u1, flat } of Q) { const { m } = k.t(nx, nz, d); m.glass([[u0, 0.1], [u1, 0.1], [u1, Y0 - 0.5], [u0, Y0 - 0.5]], 0); for (const u of span(u0, u1, flat ? (nx ? 8 : 6) : 1)) m.box(u - 0.028, u + 0.028, 0.1, Y0 - 0.5, 0, 0.1, FRAME2, false); m.box(u0, u1, 0.1, 0.26, 0, 0.1, FRAME2); m.box(u0, u1, 2.55, 2.62, 0, 0.09, FRAME2); }
  for (const x of span(-X + 0.75, X - 0.75, 3)) for (const z of [-1, 1]) k.cyl(x, z * (Z - 0.55), 0.17, 0.17, 0.1, Y0 - 0.5, W0, 12, false); for (const z of span(-Z + 0.55, Z - 0.55, 5).slice(1, -1)) for (const x of [-1, 1]) k.cyl(x * (X - 0.55), z, 0.17, 0.17, 0.1, Y0 - 0.5, W0, 12, false);
  { const f = k.t(1, 0, X - 1.1); portal(k, f, 0, 1.0, 2.45, FRAME, { back: -0.1, out: 0.5, hood: 0 }); } { const f = k.t(-1, 0, X - 1.1); portal(k, f, 0, 0.8, 2.35, FRAME, { back: -0.1, out: 0.3, hood: 0 }); }
  for (const s of [-1, 1]) { k.planter(X + 0.02, X + 0.42, 0.1, s * 3.6 - 1.3, s * 3.6 + 1.3, 0.42, 0.26, W1); }
  // 引っ込んだ最上階と、張り出した屋根
  const T = top + 2.35; for (const { nx, nz, d, u0, u1, flat } of S) { const { m } = k.t(nx, nz, d); m.glass([[u0, top + 0.3], [u1, top + 0.3], [u1, T], [u0, T]], 0); for (const u of span(u0, u1, flat ? (nx ? 6 : 5) : 1)) m.box(u - 0.03, u + 0.03, top + 0.3, T, 0, 0.09, FRAME2, false); m.box(u0, u1, top + 0.3, top + 0.42, 0, 0.09, FRAME2); }
  ring(P, T, T + 0.42, -0.4, 0.12, W0); fill(M, outline(X, Z, R), T + 0.01, 0xd8dcdf, false); fill(M, outline(X, Z, R), T + 0.34, ROOF2, true); ring(P, T + 0.42, T + 0.47, -0.42, 0.16, W1); k.unit(-1.8, 2.2, T + 0.34, 1.8, 1.5, 0.9); k.unit(-1.8, 0, T + 0.34, 1.8, 1.5, 0.9); k.box(0.4, 3.0, T + 0.34, T + 1.5, -3.2, 0.6, W1); k.louvre(k.t(1, 0, 3.0), -0.4, 3.0, T + 0.5, T + 1.36, 0.02);
  for (const s of [-1, 1]) k.hedge(-X + 1.2, X - 1.2, top + 0.5, s * (Z - 0.45) - 0.1, s * (Z - 0.45) + 0.1, 0.3);
  return k.out(made('plain'), 'paneofficeglass', { few: true, clear: true });
});

export const COURT = [[-4.9, 5.9], [-4.9, 2.6], [-1.4, 5.9]]; // 前庭の植え込み。木は town.js が街路樹と同じ物を植える
// 石造りのオフィス。高い棟と低い棟がL字に並び、内側に前庭と入口、低い棟の上は庭
const officeStone = once(() => {
  const K = 20, k = kit(K), Y0 = 4.0, H = 3.0, A = [1.1, 5.9, -6.9, 7.3], B = [-5.9, 1.1, -7.5, -1.4], bands = (n) => span(Y0, Y0 + H * n, n), GX = [-5.6, -3.92, -2.25, -0.57, 1.1, 2.7, 4.3, 5.6];
  rooms('paneofficestone', K, [-3.92, -2.25, -0.57, 1.1, 2.7, 4.3], [Y0, ...bands(4).slice(1)], [...span(-6.6, 7.0, 6).slice(1, -1)]);
  const wing = ([x0, x1, z0, z1], n, skip) => { const top = Y0 + H * n; faces(x0, x1, z0, z1).forEach(([nx, nz, d, u0, u1], i) => { if (skip[i] === 'all') return; const f = k.t(nx, nz, d), { m, w, n: lit } = f, bay = Math.round((u1 - u0) / (nx ? (n > 1 ? 2.27 : 3.0) : 1.65)), piers = piersOf(u0, u1, bay, 0.62, 0.7);
      const from = skip[i] || 0, ys = bands(n).filter((y) => y >= from); curtain(f, { u0, u1, ys, piers, back: 0.36, sd: 0, sill: 0.55, head: 0.45, mull: 1, tr: [0.74], fc: BRONZE, r: 0.026, ledge: LIME });
      if (!from) { curtain(f, { u0, u1, ys: [0, Y0], piers, back: 0.36, sd: 0, sill: 0.75, head: 0.7, mull: 1, tr: [0.7], fc: BRONZE, r: 0.03, ledge: LIME }); m.box(u0 - 0.05, u1 + 0.05, 0, 0.45, 0, 0.05, STONE2); m.box(u0 - 0.09, u1 + 0.09, Y0 - 0.32, Y0 - 0.2, 0, 0.09, LIME);
        piers.forEach(([c], j) => { if (!j || j === piers.length - 1) return; m.box(c - 0.07, c + 0.07, 2.05, 2.55, 0, 0.13, BRONZE); lit.box(c - 0.05, c + 0.05, 2.0, 2.05, 0.02, 0.11, WHITE); lit.box(c - 0.05, c + 0.05, 2.55, 2.6, 0.02, 0.11, WHITE); }); } // 壁の灯り
      m.box(u0 - 0.06, u1 + 0.06, top + 0.02, top + 0.1, 0, 0.06, STONE2); m.box(u0 - 0.14, u1 + 0.14, top + 0.1, top + 0.24, 0, 0.14, LIME); w.box(u0, u1, top, top + 0.8, -0.3, 0, WHITE); m.box(u0 - 0.08, u1 + 0.08, top + 0.8, top + 0.92, -0.38, 0.08, LIME); quad(k.M, m.at(u1, top, -0.3), m.at(u0, top, -0.3), m.at(u0, top + 0.8, -0.3), m.at(u1, top + 0.8, -0.3), C(STONE2)); });
    k.flat(x0, x1, z0, z1, top + 0.25, n > 1 ? ROOF2 : DECK); return top + 0.25; };
  const ta = wing(A, 4, [0, 0, 0, 0]), tb = wing(B, 1, ['all', 0, 0, 0]);
  // 前庭の入口。低い棟の前、角のきわ
  { const f = k.t(0, 1, -1.4 + 0.02), u = -0.57 + 0.83; f.m.box(u - 1.02, u + 0.83, 0, 3.55, -0.3, 0.1, BRONZE); portal(k, f, u - 0.09, 0.72, 2.6, BRONZE, { back: 0.1, out: 0.36, hood: 1.7 }); }
  k.box(-5.9, 1.05, 0, 0.1, -1.4, 7.3, STONE2); for (const [x, z] of COURT) { k.box(x - 0.75, x + 0.75, 0.1, 0.62, z - 0.75, z + 0.75, LIME); k.box(x - 0.82, x + 0.82, 0.54, 0.62, z - 0.82, z + 0.82, STONE); k.bush(x, 0.55, z, 0.42, 6); } for (const z of [3.9, 4.6]) { k.box(-5.2, -3.6, 0.42, 0.5, z - 0.22, z + 0.22, DECK); for (const x of [-5.0, -3.8]) k.box(x - 0.05, x + 0.05, 0.1, 0.42, z - 0.18, z + 0.18, FRAME); }
  for (const [x0, x1, z0, z1] of [[5.95, 6.35, -5.9, -1.6], [5.95, 6.35, 1.4, 6.6], [-6.35, -5.95, -7.0, -2.0]]) k.planter(x0, x1, 0, z0, z1, 0.42, 0.27, LIME);
  // 屋上
  k.planter(-5.3, 0.4, tb, -2.3, -1.8, 0.45, 0.34, LIME); k.planter(-5.5, -5.0, tb, -7.0, -2.6, 0.45, 0.34, LIME); for (const [x, z] of [[-4.4, -6.4], [-2.4, -6.6], [-0.4, -6.3]]) { k.box(x - 0.5, x + 0.5, tb, tb + 0.5, z - 0.5, z + 0.5, LIME); k.tree(x, tb + 0.4, z, 1.35); } k.box(-3.2, -1.4, tb + 0.38, tb + 0.46, -4.6, -4.1, DECK); for (const x of [-3.0, -1.6]) k.box(x - 0.05, x + 0.05, tb, tb + 0.38, -4.55, -4.15, FRAME);
  k.wall(2.0, 5.0, ta, ta + 2.1, -3.4, 2.6, 0xeae4d8); k.box(1.8, 5.2, ta + 2.1, ta + 2.28, -3.6, 2.8, LIME); for (const [nx, d, a, b] of [[1, 5.0, -2.2, 3.0], [-1, -2.0, -3.0, 2.2]]) k.louvre(k.t(nx, 0, d), a, b, ta + 0.4, ta + 1.8, 0.02); k.unit(3.5, 4.4, ta, 1.6, 1.4, 0.9); k.unit(3.5, -5.0, ta, 1.6, 1.4, 0.9);
  return k.out(made('wall', 'officestonewall', K, PANELS('1.18, 0.6', '0.69, 0.575, 0.42', '0.4, 0.32, 0.22')), 'paneofficestone', { few: true });
});

// 集合住宅。白い壁とれんが色の縦帯、張り出したバルコニーに鉢植え
const apartment = once(() => {
  const K = 16, k = kit(K), X = 4.1, Z = 4.4, Y0 = 3.1, H = 2.85, N = 4, top = Y0 + H * N, ORANGE = 0xb5653f, ORANGE2 = 0x9a5233, WALL = 0xf6f0e4, RAIL = 0x2c3036;
  rooms('paneapartment', K, [-2.35, 1.25], [Y0, ...span(Y0, top, N).slice(1, -1)], [-1.6, 2.2]);
  for (const [nx, nz, d, u0, u1] of faces(-X, X, -Z, Z)) { const f = k.t(nx, nz, d), { m, w } = f, e = u1, s0 = e - 2.0, s1 = e - 0.75; // s0..s1 がれんが色の帯
    const wins = [[-e + 1.05, 0.42, 0.85, 2.2, 1], [-0.35, 1.05, 0.12, 2.25, 3], [(s0 + s1) / 2, 0.24, 0.35, 2.3, 0], [e - 0.36, 0.2, 0.85, 2.2, 0]]; // [中心, 半幅, 下, 上, 桟]
    const g = -0.2, cut = wins.map(([u, h]) => [u - h, u + h]).sort((a, b) => a[0] - b[0]); m.glass([[u0, Y0], [u1, Y0], [u1, top], [u0, top]], g);
    let a = u0; for (const [p, q] of [...cut, [u1, u1]]) { const c = (a + p) / 2; if (p - a > 0.01) w.box(a, p, Y0, top, g, 0, WHITE, false); a = q; void c; }
    for (let i = 0; i < N; i++) { const y = Y0 + i * H; for (const [u, h, b, t, n] of wins) { w.box(u - h, u + h, y, y + b, g, 0, WHITE); w.box(u - h, u + h, y + t, y + H, g, 0, WHITE); for (const x of [u - h + 0.03, u + h - 0.03, ...(n ? span(u - h, u + h, n + 1).slice(1, -1) : [])]) m.box(x - 0.03, x + 0.03, y + b, y + t, g, g + 0.1, RAIL, false); for (const v of [y + b + 0.03, y + t - 0.03]) m.box(u - h, u + h, v - 0.03, v + 0.03, g, g + 0.1, RAIL); if (b > 0.2) m.box(u - h - 0.05, u + h + 0.05, y + b - 0.05, y + b, 0, 0.09, RAIL); }
      // バルコニー
      const [q0, q1] = [-1.75, 1.05], D = 1.05; m.box(q0, q1, y - 0.14, y + 0.03, 0, D, RAIL); m.box(q0 + 0.05, q1 - 0.05, y + 0.03, y + 0.05, 0, D - 0.05, DECK); m.rail(q0 + 0.04, q1 - 0.04, D - 0.04, y + 0.03, 0.92);
      for (const [u, r] of i % 2 ? [[q0 + 0.35, 0.3], [q1 - 0.4, 0.24]] : [[q0 + 0.45, 0.24], [q0 + 1.0, 0.2], [q1 - 0.35, 0.32]]) { const p = m.at(u, 0, D - 0.36); k.cyl(p.x, p.z, r * 0.5, r * 0.62, y + 0.05, y + 0.05 + r * 1.2, i % 2 ? 0xe8e4da : ORANGE2, 8); k.bush(p.x, y + 0.05 + r * 1.1, p.z, r, 4); } }
    // 帯は壁から少し出す。細窓のまわりだけ残す
    const c = (s0 + s1) / 2; for (const [p, q] of [[s0, c - 0.24], [c + 0.24, s1]]) m.box(p, q, 0.5, top + 0.75, 0, 0.13, ORANGE); for (let i = -1; i < N; i++) { const y = Y0 + i * H, b = i < 0 ? 0.5 : y + 2.3, t = i < 0 ? Y0 + 0.35 : i === N - 1 ? top + 0.75 : y + H + 0.35; m.box(c - 0.24, c + 0.24, b, t, 0, 0.13, ORANGE); m.box(s0 - 0.01, s1 + 0.01, y + H - 0.02, y + H + 0.02, 0, 0.14, ORANGE2); } m.box(s0 - 0.04, s1 + 0.04, top + 0.75, top + 0.84, -0.3, 0.17, ORANGE2);
    // 1階。石の腰壁、店のガラス、入口
    const door = nx > 0 || nz < 0; curtain(f, { u0, u1, ys: [0, Y0], piers: [[-e + 0.35, 0.7], [-1.72, 0.36], [1.02, 0.36], [e - 1.05, 2.1]], back: 0.2, sd: 0, sill: 0.45, head: 0.6, mull: 1, tr: [0.78], fc: RAIL, pc: 0xd8d0c2, sc: 0xd8d0c2 }); m.box(u0 - 0.03, u1 + 0.03, Y0 - 0.12, Y0 + 0.02, 0, 0.05, STONE2);
    if (door) { m.box(-1.54, 0.84, 0, 2.5, -0.2, 0.02, RAIL); portal(k, f, -0.35, 0.78, 2.25, RAIL, { back: 0.02, out: 0.24, hood: 1.0, rod: false }); }
    m.box(u0 - 0.04, u1 + 0.04, 0, 0.3, 0, 0.04, STONE2); w.box(u0, u1, top, top + 0.62, -0.2, 0, WHITE); m.box(u0 - 0.05, u1 + 0.05, top + 0.62, top + 0.7, -0.28, 0.05, RAIL); quad(k.M, m.at(u1, top, -0.2), m.at(u0, top, -0.2), m.at(u0, top + 0.62, -0.2), m.at(u1, top + 0.62, -0.2), C(STONE2)); }
  const R = top + 0.12; k.flat(-X, X, -Z, Z, R, DECK); k.box(-1.6, 1.0, R, R + 1.05, -1.4, 1.4, WALL); k.box(-1.7, 1.1, R + 1.05, R + 1.16, -1.5, 1.5, RAIL); k.unit(2.2, -2.2, R, 1.2, 1.0, 0.75); k.planter(-3.6, 1.6, R, 3.4, 3.85, 0.45, 0.3, POT); k.tree(-2.9, R + 0.4, 3.6, 1.0); k.tree(3.0, R, 3.1, 1.1);
  return k.out(made('wall', 'apartmentwall', K, `{ float px = max(fwidth(vTQ.x), fwidth(vTQ.y)), g = min(abs(fract((vTQ.y - 3.1) / 2.85 + 0.5) - 0.5) * 2.85, abs(fract(vTQ.x / 2.9 + 0.23) - 0.5) * 2.9); diffuseColor.rgb = vec3(0.86, 0.79, 0.67) * vColor.rgb * (1.0 - 0.35 * smoothstep(0.014 + px, 0.0, g) / (1.0 + px * 14.0)) * (0.98 + 0.02 * sin(vTQ.x * 3.0 + sin(vTQ.y * 2.0))); }`), 'paneapartment', { clear: true });
});

// アール・デコの塔。縦に通る石の柱と青銅の帯が、上へ行くほど段々に細くなる。先は金の尖塔
const towerDeco = once(() => {
  const K = 84, k = kit(K), BASE = 11.6, FL = 2.5, BLUE = 0x55677c, BLUE2 = 0x7088a0, SHAFT = [[5.95, BASE, 16], [4.95, BASE + 40, 3], [4.0, BASE + 47.5, 3], [3.05, BASE + 55, 2]], cw = 1.35;
  rooms('panetowerdeco', K, [-2.3, 0, 2.3], [4.6, 8.1, ...Array.from({ length: 25 }, (_, i) => BASE + i * FL)], [-2.3, 0, 2.3]);
  SHAFT.forEach(([h, y0, n], q) => { const ys = span(y0, y0 + n * FL, n), top = ys[n], r = h / 5.95, last = q === SHAFT.length - 1; for (const [nx, nz, d, u0, u1] of faces(-h, h, -h, h)) { const f = k.t(nx, nz, d), { m, w } = f, e = cw * r + 0.15, ps = span(u0 + e, u1 - e, 4), pw = 0.42 * r;
      curtain(f, { u0: u0 + e, u1: u1 - e, ys, piers: ps.map((u) => [u, pw]), back: 0.5, pd: 0.16, sd: -0.3, sill: 0.62, head: 0.35, mull: 1, tr: [], fc: BRONZE, sc: BLUE, r: 0.035, band: m });
      for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) { const c = (ps[i] + ps[i + 1]) / 2; for (const s of [-1, 0, 1]) m.box(c + s * 0.27 * r - 0.05, c + s * 0.27 * r + 0.05, ys[j] - (j ? 0.3 : 0), ys[j] + 0.5 + (s ? 0 : 0.08), -0.3, -0.22, BLUE2, false); } // 帯の縦のうね
      for (const s of [-1, 1]) { const a = s < 0 ? u0 : u1 - e, b = a + e; w.box(a, b, y0, top + 0.5, -0.5, 0, WHITE); const c = (a + b) / 2; for (const v of [-1, 1]) w.box(c + v * e * 0.24 - 0.14 * r, c + v * e * 0.24 + 0.14 * r, y0, top + 0.9, 0, 0.14, 0xf4efe6); }
      ps.forEach((u, i) => { w.box(u - pw / 2 - 0.02, u + pw / 2 + 0.02, top, top + (i === 2 ? 1.9 : i % 2 ? 1.5 : 1.15), -0.45, 0.18, WHITE); m.box(u - pw * 0.3, u + pw * 0.3, top + 0.2, top + (i === 2 ? 1.6 : i % 2 ? 1.2 : 0.9), 0.18, 0.23, BRASS); });
      w.box(u0 + e, u1 - e, top, top + 0.75, -0.5, -0.1, 0xf4efe6); m.box(u0 + e, u1 - e, top + 0.3, top + 0.42, -0.1, -0.04, BRASS); }
    k.flat(-h, h, -h, h, top + 0.4, ROOF2); if (!last) { const g = SHAFT[q + 1][0], z = (h + g) / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) k.cypress(a * z, top + 0.4, b * z, 1.3); } });
  // 台座。大きな窓の3階ぶん、入口、帯の彫り
  const B = 6.55; for (const [nx, nz, d, u0, u1] of faces(-B, B, -B, B)) { const f = k.t(nx, nz, d), { m, w } = f, e = 1.6, ps = span(u0 + e, u1 - e, 3), door = nx !== 0;
    curtain(f, { u0: u0 + e, u1: u1 - e, ys: [0, 4.6, 8.1, 10.4], piers: ps.map((u) => [u, 0.72]), back: 0.55, pd: 0.12, sd: -0.3, sill: 0.55, head: 0.4, mull: 3, tr: [0.76], fc: BRONZE, sc: BLUE, r: 0.035, band: m });
    for (const s of [-1, 1]) { const a = s < 0 ? u0 : u1 - e; w.box(a, a + e, 0, 10.4, -0.55, 0, WHITE); for (const v of [0.3, 0.7]) w.box(a + e * v - 0.17, a + e * v + 0.17, 0.9, 9.9, 0, 0.12, 0xf4efe6); }
    w.box(u0, u1, 10.4, BASE, -0.5, 0.02, WHITE); m.box(u0 - 0.12, u1 + 0.12, 10.36, 10.5, 0, 0.14, LIME); m.box(u0 - 0.1, u1 + 0.1, BASE - 0.08, BASE + 0.1, -0.6, 0.1, LIME); for (let i = 0, n = 26; i < n; i++) { const u = u0 + 0.3 + (i + 0.5) * (u1 - u0 - 0.6) / n, h = [0.42, 0.6, 0.78, 0.6][i % 4]; m.box(u - 0.09, u + 0.09, 10.56, 10.56 + h, 0.02, 0.1, i % 4 === 2 ? BRASS : LIME); }
    for (const u of ps) { w.box(u - 0.2, u + 0.2, 10.0, 11.1, 0.12, 0.24, 0xf4efe6); m.box(u - 0.5, u + 0.5, 0, 0.7, 0, 0.2, 0x5d6066); } for (const s of [-1, 1]) { const a = s < 0 ? u0 : u1 - e; m.box(a - 0.06, a + e + 0.06, 0, 0.7, 0, 0.16, 0x5d6066); }
    if (door) { for (const [q, y, dd] of [[1.28, 4.9, 0.3], [1.1, 5.4, 0.22], [0.8, 5.9, 0.16]]) w.box(-q, q, 3.2, y, -0.3, dd, 0xf4efe6); for (const s of [-1, 1]) w.box(s * 1.13 - 0.15, s * 1.13 + 0.15, 0, 3.2, -0.3, 0.3, 0xf4efe6); m.box(-0.98, 0.98, 0, 3.2, -0.4, -0.12, BRONZE); portal(k, f, 0, 0.78, 2.75, BRONZE, { back: -0.12, out: 0.36, hood: 1.5, rod: false }); for (const [u, h] of [[-0.44, 0.7], [-0.22, 1.05], [0, 1.4], [0.22, 1.05], [0.44, 0.7]]) m.box(u - 0.06, u + 0.06, 3.7, 3.7 + h, 0.3, 0.36, BRASS); } }
  k.flat(-B, B, -B, B, BASE + 0.05, ROOF2);
  { let y = SHAFT[3][1] + 2 * FL + 0.4; for (const [h, t] of [[2.35, 2.0], [1.75, 1.8], [1.15, 1.7]]) { k.wall(-h, h, y, y + t, -h, h, WHITE); for (const [nx, nz, d] of faces(-h, h, -h, h)) { const { m, w } = k.t(nx, nz, d); for (const u of span(-h * 0.72, h * 0.72, 4)) w.box(u - h * 0.09, u + h * 0.09, y, y + t + 0.3, 0, 0.12, 0xf4efe6); m.box(-h - 0.06, h + 0.06, y + t - 0.12, y + t + 0.02, 0, 0.06, BRASS); } y += t; } k.cyl(0, 0, 0.75, 0.42, y, y + 1.5, BRASS, 8); k.cyl(0, 0, 0.3, 0.02, y + 1.5, 84, BRASS, 8); }
  return k.out(made('wall', 'towerdecowall', K, PANELS('1.3, 0.62', '0.72, 0.59, 0.41', '0.46, 0.36, 0.24', 0.014)), 'panetowerdeco', { few: true });
});

// 段々の塔。白いコンクリートの格子に、段ごとの庭
const towerStep = once(() => {
  const K = 44, k = kit(K), Y0 = 4.6, H = 2.85, up = (n) => Y0 + H * n, CON = 0xe8e2d4, BL = [[-7.8, 3.0, -7.2, 7.2, 18], [3.0, 7.9, -7.2, -2.4, 14], [3.0, 7.9, -2.4, 2.4, 10], [3.0, 7.9, 2.4, 7.2, 6]], gx = span(-7.8, 3.0, 6), gz = span(-7.2, 7.2, 9);
  rooms('panetowerstep', K, [...gx.slice(1), 4.63, 6.27], [Y0, ...span(Y0, up(18), 18).slice(1)], gz.slice(1, -1));
  BL.forEach(([x0, x1, z0, z1, n], b) => faces(x0, x1, z0, z1).forEach(([nx, nz, d, u0, u1], i) => { if (b && nx < 0) return; let from = 0; if (b === 1 && nz > 0) from = 10; if (b === 2 && nz > 0) from = 6; if (b > 1 && nz < 0) return; if (!b && nx > 0) from = 6;
    const f = k.t(nx, nz, d), { m, w } = f, top = up(n), c = Math.round((u1 - u0) / (nx ? 1.6 : 1.72)), ps = piersOf(u0, u1, c, 0.36, 0.4), ys = span(up(from), top, n - from); curtain(f, { u0, u1, ys, piers: ps, back: 0.42, sd: -0.06, sill: 0.42, head: 0.36, mull: 0, tr: [0.3], fc: FRAME2, r: 0.03 });
    w.box(u0, u1, top, top + 0.85, -0.3, 0, WHITE); m.box(u0 - 0.06, u1 + 0.06, top + 0.85, top + 0.95, -0.36, 0.06, CON); quad(k.M, m.at(u1, top, -0.3), m.at(u0, top, -0.3), m.at(u0, top + 0.85, -0.3), m.at(u1, top + 0.85, -0.3), C(STONE2));
    if (!from) { curtain(f, { u0, u1, ys: [0, Y0], piers: ps.filter((_, j) => j % 3 === 0 || j === ps.length - 1), back: 0.6, sd: -0.05, sill: 0.3, head: 0.75, mull: 2, tr: [0.7], fc: FRAME, r: 0.032 }); m.box(u0 - 0.12, u1 + 0.12, Y0 - 0.2, Y0 + 0.06, 0, 0.12, CON); } }));
  { const f = k.t(-1, 0, 7.8); f.m.box(-1.45, 1.45, 0, 3.5, -0.5, 0.06, FRAME2); portal(k, f, 0, 1.1, 2.8, FRAME, { back: 0.06, out: 0.4, hood: 1.9 }); } { const f = k.t(1, 0, 7.9); f.m.box(-1.2, 1.2, 0, 3.3, -0.5, 0.06, FRAME2); portal(k, f, 0, 0.9, 2.7, FRAME, { back: 0.06, out: 0.4, hood: 1.5 }); }
  BL.forEach(([x0, x1, z0, z1, n], b) => { const y = up(n) + 0.3; k.flat(x0, x1, z0, z1, y, b ? DECK : ROOF2); if (!b) return; k.planter(x1 - 0.85, x1 - 0.4, y, z0 + 0.4, z1 - 0.4, 0.5, 0.42, CON); k.tree(x1 - 1.6, y, z0 + 1.0, 1.7); k.tree(x1 - 1.4, y, z1 - 1.2, 1.4); for (const z of [z0 + 1.7, z1 - 2.0]) k.cypress(x1 - 0.65, y + 0.4, z, 2.4); k.bush(x0 + 0.8, y, z1 - 0.9, 0.6, 5); });
  { const y = up(18) + 0.3, T = y + 3.0; for (const [nx, nz, d, u0, u1] of faces(-6.2, 1.4, -5.4, 5.4)) { const f = k.t(nx, nz, d); curtain(f, { u0, u1, ys: [y, T], piers: piersOf(u0, u1, 5, 0.2, 0.3), back: 0.25, sd: 0, sill: 0.3, head: 0.25, mull: 1, tr: [0.75], fc: FRAME2 }); } k.box(-7.0, 2.2, T, T + 0.3, -6.2, 6.2, CON, true); k.unit(-3.6, 2.4, T + 0.3, 2.4, 2.0, 1.1); k.unit(-3.6, -0.6, T + 0.3, 2.4, 2.0, 1.1); for (const s of [-1, 1]) k.planter(-7.2, 2.2, y, s * 6.5 - 0.2, s * 6.5 + 0.2, 0.5, 0.4, CON); }
  return k.out(made('wall', 'towerstepwall', K, PANELS('1.6, 1.425', '0.72, 0.68, 0.6', '0.46, 0.43, 0.37', 0.016, 0.06)), 'panetowerstep', { few: true, clear: true });
});
export const OFFICES = { officebrick: [officeBrick, false, 20], officeglass: [officeGlass, false, 20], officestone: [officeStone, false, 20], apartment: [apartment, false, 16], towerdeco: [towerDeco, false, 84], towerstep: [towerStep, false, 44] };
