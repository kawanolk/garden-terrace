import { stuff } from './stuff.js';
import { rugMesh } from './rug.js';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Builder, softRamp, toon } from './toon.js';
import { keepIndoor, tagIndoor, INDOOR } from './indoor.js';
import { capital, shaft } from './column.js';
import { UNWEIGH } from './edges.js';

// 館内。庭と同じ空間の、屋敷の外壁の内側にそのまま置く。2階の床は外のバルコニーの高さに合わせてある
const z0 = -53.1, z1 = -70;
export const HALL = { x: 7, z0, z1, floor: 0.46, h: 9, door: 0.96, doorH: 3.78, upper: 5.04, landing: 2.94, edge: 5.15, bridge: 2.1, front: -50.6, stair: { mid: 1.9, half: 1.6, top: z1 + 2.4, foot: z1 + 8.4 }, roomX: 14, room0: -57.4, room1: -68.4, roomH: 3.7, roomDoor: -61, back: -70.3, backDoor: 10.5, backWin: 8.3 }; // back: 1階の部屋の奥の壁。その先は裏の回廊
const { x: X, floor: F, h: TOP, door, doorH, upper: U, landing: L, edge: E, stair: S, roomX: RX, room0: R0, room1: R1, roomH: RH, roomDoor: RD } = HALL;
export const ROOM_WINDOWS = [8.75, 12.35]; // 部屋の奥の窓の中心x
export const COLUMNS = [];
const P = 0xf6efe2, T = 0xfffaf0, G = 0xd9ab50, RED = 0x9e2f42, WOOD = 0x7a2b2c, STONE = 0xe9e0d2, n = { outline: false }, UP = new THREE.Vector3(0, 1, 0);

function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
let seed = 11; /* 乱数。床の絵は、描く順番が変わっても同じ模様になるように、絵ごとに始まりの数を決めてある */ const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function veins(c, w, h, col, k) { // 大理石の筋
  for (let i = 0; i < k; i++) {
    let x = R() * w, y = R() * h, a = 0.6 + R() * 0.7; c.strokeStyle = col; c.lineWidth = 0.5 + R() * 2.2; c.globalAlpha = 0.12 + R() * 0.3; c.beginPath(); c.moveTo(x, y);
    for (let j = 0; j < 14; j++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * w * 0.05; y += Math.sin(a) * h * 0.05; c.lineTo(x, y); } c.stroke();
  } c.globalAlpha = 1;
}
const marble = () => tex(1024, 1024, (c, w) => {
  seed = 1214433413; const h = w / 2;
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * h, y = (i >> 1) * h, dark = (i + (i >> 1)) % 2; c.save(); c.beginPath(); c.rect(x, y, h, h); c.clip(); c.translate(x, y);
    const g = c.createLinearGradient(0, 0, h, h); g.addColorStop(0, dark ? '#ddd0c2' : '#f8f1e6'); g.addColorStop(1, dark ? '#d2c3b3' : '#ece2d3'); c.fillStyle = g; c.fillRect(0, 0, h, h);
    veins(c, h, h, dark ? '#e8dccf' : '#b09a86', 26); c.strokeStyle = 'rgba(120,96,80,.55)'; c.lineWidth = 3; c.strokeRect(0, 0, h, h); c.restore();
  }
  for (const [x, y] of [[0, 0], [h, 0], [0, h], [h, h], [w, 0], [0, w], [w, w], [w, h], [h, w]]) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#7d3340'; c.fillRect(-34, -34, 68, 68); c.strokeStyle = '#d9ab50'; c.lineWidth = 6; c.strokeRect(-34, -34, 68, 68); c.restore(); }
});
// 長い敷物。幅wメートル、長さ1.2メートルで繰り返す。縁の帯と、つる草でつないだ花の飾り
const runner = (w) => { const q = 280, t = tex(Math.round(w * q), 336, (c, W, H) => {
  const mid = W / 2, m = (v) => v * q, pet = (x, y, r, k, col, a = 0, f = 0.42) => { c.fillStyle = col; for (let i = 0; i < k; i++) { c.save(); c.translate(x, y); c.rotate(a + (i * 2 * Math.PI) / k); c.beginPath(); c.ellipse(0, -r * 0.58, r * f * 0.62, r * 0.44, 0, 0, 7); c.fill(); c.restore(); } }, dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.fillStyle = '#8d2337'; c.fillRect(0, 0, W, H); const fw = m(w - 0.44), x0 = (W - fw) / 2;
  c.strokeStyle = '#9f3447'; c.lineWidth = 3; const n = Math.max(2, Math.round(fw / 56)), g = fw / n; for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const x = x0 + (i + 0.5) * g, y = (j + 0.5) * 56; c.beginPath(); c.moveTo(x, y - 28); c.lineTo(x + g / 2, y); c.lineTo(x, y + 28); c.lineTo(x - g / 2, y); c.closePath(); c.stroke(); dot(x, y, 4, '#a53b4e'); }
  for (const s of [-1, 1]) { c.strokeStyle = '#c4964a'; c.lineWidth = 4; c.beginPath(); for (let y = -8; y <= H + 8; y += 4) { const x = mid + s * m(0.155) * Math.cos((2 * Math.PI * y) / H - Math.PI) * 0.5 + s * m(0.13); y < 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    for (let j = 0; j < 8; j++) { const y = ((j + 0.5) * H) / 8, x = mid + s * m(0.155) * Math.cos((2 * Math.PI * y) / H - Math.PI) * 0.5 + s * m(0.13); c.save(); c.translate(x, y); c.rotate(s * (j % 2 ? 1 : -1) * 0.95); c.fillStyle = j % 2 ? '#c4964a' : '#dcc292'; c.beginPath(); c.ellipse(0, -11, 5.5, 13, 0, 0, 7); c.fill(); c.restore(); } }
  dot(mid, H / 2, m(0.165), '#5c1424'); pet(mid, H / 2, m(0.155), 8, '#e9d6b4'); pet(mid, H / 2, m(0.1), 8, '#a53046', Math.PI / 8); dot(mid, H / 2, m(0.036), '#c4964a'); dot(mid, H / 2, m(0.018), '#5c1424');
  for (const y of [0, H]) { pet(mid, y, m(0.1), 6, '#c4964a'); pet(mid, y, m(0.058), 6, '#e9d6b4', Math.PI / 6); dot(mid, y, m(0.018), '#5c1424'); }
  for (const s of [0, 1]) { const X = (v) => (s ? W - m(v) : m(v)), bar = (a, b, col) => { c.fillStyle = col; c.fillRect(Math.min(X(a), X(b)), 0, Math.abs(X(b) - X(a)), H); }; bar(0, 0.215, '#4d101f'); bar(0.022, 0.034, '#c4964a'); bar(0.172, 0.184, '#c4964a'); bar(0.2, 0.207, '#dcc292');
    for (let j = 0; j < 6; j++) { const y = (j + 0.5) * 56, x = X(0.103); c.fillStyle = '#e9d6b4'; c.beginPath(); c.moveTo(x, y - 19); c.lineTo(x + 14, y); c.lineTo(x, y + 19); c.lineTo(x - 14, y); c.fill(); c.fillStyle = '#a53046'; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 7, y); c.lineTo(x, y + 10); c.lineTo(x - 7, y); c.fill(); for (const v of [y - 28]) { dot(x - 8, v, 3.4, '#c4964a'); dot(x + 8, v, 3.4, '#c4964a'); dot(x, v, 4, '#c4964a'); } } }
}); return t; };
export const parquet = () => stuff('herring'); // ヘリンボーン張りの床。1枚ずつ木目の違うオークの板
export const damask = (base, ink) => tex(256, 384, (c, w, h) => { // 壁紙の唐草。曲線の格子の中に葉飾りを置く
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = ink; c.lineCap = 'round';
  const leaf = (a, l, t, y) => { c.save(); c.translate(0, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(t, -l * 0.55, 0, -l); c.quadraticCurveTo(-t, -l * 0.55, 0, 0); c.fill(); c.restore(); };
  const motif = (x, y) => {
    c.save(); c.translate(x, y); leaf(0, 66, 17, 14); for (const s of [-1, 1]) { leaf(s * 0.55, 56, 14, 18); leaf(s * 1.1, 46, 12, 24); leaf(s * 1.75, 34, 10, 28); leaf(s * 2.5, 36, 9, 26); c.lineWidth = 4; c.beginPath(); c.arc(s * 27, 42, 9, s > 0 ? 2.6 : -5.6, s > 0 ? 7 : 0.6); c.stroke(); } leaf(Math.PI, 52, 9, 26); c.restore();
    c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y - h / 2); c.bezierCurveTo(x + s * 10, y - h / 4, x + s * w / 2, y - h / 4, x + s * w / 2, y); c.bezierCurveTo(x + s * w / 2, y + h / 4, x + s * 10, y + h / 4, x, y + h / 2); c.stroke(); }
  };
  motif(w / 2, h / 2); for (const x of [0, w]) for (const y of [0, h]) motif(x, y);
});
const rugTex = (a, b, g) => tex(768, 512, (c, w, h) => {
  c.fillStyle = a; c.fillRect(0, 0, w, h); c.strokeStyle = g; c.lineWidth = 8; c.strokeRect(22, 22, w - 44, h - 44); c.fillStyle = b; c.fillRect(44, 44, w - 88, h - 88); c.lineWidth = 4; c.strokeRect(54, 54, w - 108, h - 108);
  c.save(); c.translate(w / 2, h / 2); for (let r = 3; r > 0; r--) for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * Math.PI / 8); c.fillStyle = r % 2 ? a : g; c.beginPath(); c.ellipse(0, -r * 42, 15, 32, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = g; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); c.restore();
  for (let x = 92; x < w - 60; x += 49) for (const y of [84, h - 84]) { c.fillStyle = g; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = a; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
});

export function buildHall(scene) {
  const b = new Builder(), d = z0 - z1, zc = (z0 + z1) / 2, root = new THREE.Group(), W = 0xffffff;
  const mats = { living: damask('#e7dcc0', '#dccfae'), dining: damask('#ead9c4', '#dfcbb2'), hall: damask('#b3c7c2', '#a3bab5'), library: damask('#6f8274', '#637667'), bedroom: damask('#f0d9da', '#e6c8cb') };
  const papers = {}; const wallGeo = (key, w, h, x, y, z, ry) => { // 壁紙を貼った面。模様の大きさはどの壁でも同じ
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.8, uv.getY(i) * h / 1.2);
    g.rotateY(ry); g.translate(x, y, z); (papers[key] ??= []).push(g);
  };
  const flip = { z: [0, Math.PI], x: [Math.PI / 2, -Math.PI / 2] };
  // 穴のある壁。axis='z'は奥行きz=atの面(u=x)、'x'は横x=atの面(u=z)。dirは見える側
  const wall = (key, axis, at, u0, u1, y0, y1, dir, holes = []) => {
    const put = (a, c, lo, hi) => { if (c - a < 0.001 || hi - lo < 0.001) return; const u = (a + c) / 2, y = (lo + hi) / 2, ry = flip[axis][dir > 0 ? 0 : 1], o = at + dir * 0.01; axis === 'z' ? wallGeo(key, c - a, hi - lo, u, y, o, ry) : wallGeo(key, c - a, hi - lo, o, y, u, ry); };
    let u = u0; for (const [a, c, lo, hi] of [...holes].sort((p, q) => p[0] - q[0])) { put(u, a, y0, y1); put(a, c, y0, lo); put(a, c, hi, y1); u = c; } put(u, u1, y0, y1);
    // 腰壁と廻り縁
    const trim = (w, y, h, t, col, o = n) => { let v = u0; const cut = holes.filter((q) => q[2] < y0 + y + h / 2 && q[3] > y0 + y).sort((p, q) => p[0] - q[0]); for (const [a, c] of [...cut.map((q) => [q[0], q[1]]), [u1, u1]]) { const m = (v + a) / 2, l = a - v; if (l > 0.02) axis === 'z' ? b.box(l, h, t, col, m, y0 + y, at + dir * t / 2, o) : b.box(t, h, l, col, at + dir * t / 2, y0 + y, m, o); v = c; } };
    trim(0, 0.5, 1, 0.05, P); trim(0, 0.09, 0.18, 0.1, T); trim(0, 1.03, 0.08, 0.11, T); trim(0, 1.085, 0.03, 0.13, G); trim(0, y1 - y0 - 0.12, 0.24, 0.14, T); trim(0, y1 - y0 - 0.27, 0.05, 0.16, G);
    for (let v = u0 + 0.75; v < u1 - 0.4; v += 1.3) { if (holes.some((q) => q[2] < y0 + 1 && v > q[0] - 0.7 && v < q[1] + 0.7)) continue; const fr = (w, h, dy, du) => (axis === 'z' ? b.box(w, h, 0.03, T, v + du, y0 + 0.57 + dy, at + dir * 0.06, n) : b.box(0.03, h, w, T, at + dir * 0.06, y0 + 0.57 + dy, v + du, n)); fr(1, 0.035, 0.3, 0); fr(1, 0.035, -0.3, 0); fr(0.035, 0.6, 0, 0.5); fr(0.035, 0.6, 0, -0.5); }
  };
  const plane = (w, dz, x, y, z, map, rep) => { const t = map; t.repeat.set(w / rep, dz / rep); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, dz), keepIndoor(new THREE.MeshToonMaterial({ map: t, gradientMap: softRamp }))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m); return m; };
  const rod = (a, c, r, col, o = {}) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...c), v = q.clone().sub(p), l = v.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())); p.add(q).multiplyScalar(0.5); b.cyl(r, r, l, col, p.x, p.y, p.z, 10, { r: [e.x, e.y, e.z], ...o }); };
  const posts = [], G2 = 0xc99d4e, RISE = 0xe3d6c0, LINE = 0xb8a68c, WINE = 0x4d101f;
  const rail = (a, c) => { // 手すり。坂でも子柱はまっすぐ立てる
    const k = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.26)), at = (t, y) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + y, a[2] + (c[2] - a[2]) * t];
    rod(at(0, 0.9), at(1, 0.9), 0.055, WOOD); rod(at(0, 0.84), at(1, 0.84), 0.028, G, n); rod(at(0, 0.02), at(1, 0.02), 0.045, T, n);
    for (let i = 0; i < k; i++) posts.push(at((i + 0.5) / k, 0.03));
  };
  const newel = (x, y, z) => { b.box(0.26, 1.08, 0.26, T, x, y + 0.54, z); b.box(0.2, 0.7, 0.28, G, x, y + 0.55, z, n); b.box(0.16, 0.64, 0.3, T, x, y + 0.55, z, n); b.box(0.34, 0.07, 0.34, G, x, y + 1.11, z); b.lathe([[0.05, 0], [0.09, 0.03], [0.04, 0.08], [0.11, 0.17], [0.12, 0.23], [0.07, 0.32], [0, 0.38]], G, x, y + 1.14, z, 16); };

  // ---- 大きな面 ----
  const floor = plane(X * 2, d, 0, F, zc, marble(), 2.4);
  b.box(2, 0.06, 2.6, STONE, 0, F - 0.035, z0 + 1.3, n); b.box(2.2, 0.1, 2.5, T, 0, F + doorH + 0.05, z0 + 1.25, n);
  const bd = [-0.78, 0.78, F + U, F + U + 3.3]; // バルコニーへの出口
  wall('hall', 'z', z0, -X, X, F, F + U - 0.2, -1, [[-door, door, F, F + doorH]]); wall('hall', 'z', z0, -X, X, F + U, F + TOP, -1, [bd]);
  const big = [-1.55, 1.55, F + L + 1.5, F + 8.1], slim = [3.1, 4.3, F + U + 0.75, F + 8.1];
  wall('hall', 'z', z1, -X, X, F, F + TOP, 1, [big, slim, [-slim[1], -slim[0], slim[2], slim[3]]]);
  for (const s of [-1, 1]) wall('hall', 'x', s * X, z1, z0, F, F + U - 0.2, -s, [[RD - 0.75, RD + 0.75, F, F + 2.75]]), wall('hall', 'x', s * X, z1, z0, F + U, F + TOP, -s, [[RD - 0.75, RD + 0.75, F + U, F + U + 2.75]]);
  b.box(X * 2, 0.1, d, T, 0, F + TOP + 0.05, zc, n);
  for (let i = 0; i < 6; i++) b.box(X * 2, 0.2, 0.26, P, 0, F + TOP - 0.1, z0 - 0.15 - i * (d - 0.3) / 5, n); for (const x of [-X + 0.1, -2.4, 2.4, X - 0.1]) b.box(0.26, 0.2, d, P, x, F + TOP - 0.1, zc, n);
  for (let i = 0; i < 5; i++) for (const x of [-4.7, 0, 4.7]) { const w = x ? 4 : 4.2, z = z0 - 0.15 - (i + 0.5) * (d - 0.3) / 5; for (const q of [-1, 1]) { b.box(w, 0.04, 0.05, G, x, F + TOP - 0.04, z + q * 1.35, n); b.box(0.05, 0.04, 2.7, G, x + q * w / 2, F + TOP - 0.04, z, n); } }
  // ---- 窓 ----
  const window = (a, c, lo, hi, z, cols, rows) => {
    const w = c - a, h = hi - lo, x = (a + c) / 2, y = (lo + hi) / 2;
    for (const q of [-1, 1]) { b.box(0.16, h + 0.3, 0.3, T, x + q * (w / 2 + 0.04), y, z + 0.02); b.box(0.04, h + 0.3, 0.34, G, x + q * (w / 2 + 0.13), y, z + 0.02, n); }
    b.box(w + 0.36, 0.16, 0.36, T, x, hi + 0.06, z + 0.02); b.box(w + 0.5, 0.12, 0.5, T, x, lo - 0.05, z + 0.04);
    for (let i = 1; i < cols; i++) b.box(i === cols / 2 ? 0.07 : 0.04, h, 0.06, T, a + (w * i) / cols, y, z, n); for (let i = 1; i < rows; i++) b.box(w, i === rows - 1 ? 0.08 : 0.04, 0.06, T, x, lo + (h * i) / rows, z, n);
    if (w > 2) { const g = new THREE.TorusGeometry(w / 2 - 0.05, 0.035, 8, 40, Math.PI); b.add(g, G, { p: [x, lo + (h * (rows - 1)) / rows, z + 0.03], s: [1, h / rows / (w / 2), 1], ...n }); }
  };
  window(...big, z1, 4, 4); window(...slim, z1, 2, 3); window(-slim[1], -slim[0], slim[2], slim[3], z1, 2, 3);
  // ---- 玄関とバルコニーの出口 ----
  for (const s of [-1, 1]) {
    b.box(0.2, doorH, 2.5, T, s * (door + 0.1), F + doorH / 2, z0 + 1.25); b.box(0.24, doorH + 0.2, 0.12, T, s * (door + 0.1), F + doorH / 2 + 0.1, z0 - 0.06);
    b.box(0.2, 3.3, 2.72, T, s * 0.88, F + U + 1.65, z0 + 1.36); b.box(0.2, 3.4, 0.12, T, s * 0.9, F + U + 1.7, z0 - 0.06);
    b.box(0.05, 3.1, 0.06, G, s * 0.8, F + U + 1.55, z0 - 0.13, n);
    for (const y of [0.35, 1.25, 2.15, 3.05]) b.box(0.05, 0.05, 0.7, T, s * 0.74, F + U + y, z0 + 0.5, n); for (const z of [0.15, 0.5, 0.85]) b.box(0.05, 2.75, z === 0.5 ? 0.04 : 0.07, T, s * 0.74, F + U + 1.7, z0 + z, n); // 開いたガラス戸
  }
  b.box(2.5, 0.22, 0.2, T, 0, F + doorH + 0.14, z0 - 0.1); b.box(2.6, 0.06, 0.26, G, 0, F + doorH + 0.28, z0 - 0.12, n);
  b.box(2, 0.2, 2.8, T, 0, F + U + 3.4, z0 + 1.4, n); b.box(1.6, 0.06, 2.95, STONE, 0, F + U - 0.03, z0 + 1.45, n); b.box(2.3, 0.2, 0.2, T, 0, F + U + 3.45, z0 - 0.1);
  // ---- 大階段 ----
  const N = 18, run = S.foot - S.top, M = 13, side = E - S.mid;
  for (let i = 0; i < N; i++) { const y = ((i + 1) * L) / N, z = S.foot - ((i + 0.5) * run) / N, w = (S.half + (i < 2 ? 0.22 - i * 0.1 : 0)) * 2, t = run / N; b.box(w, y, t, RISE, 0, F + y / 2, z, n); b.box(w + 0.02, 0.014, 0.02, LINE, 0, F + y - 0.05, z + t / 2 + 0.004, n); b.box(w + 0.08, 0.042, t + 0.05, T, 0, F + y - 0.02, z + 0.02, n); rod([-w / 2 - 0.04, F + y - 0.021, z + t / 2 + 0.036], [w / 2 + 0.04, F + y - 0.021, z + t / 2 + 0.036], 0.02, T, n); b.box(1.88, 0.022, t + 0.062, WINE, 0, F + y + 0.006, z + 0.024, n); b.box(1.88, L / N, 0.02, WINE, 0, F + y - L / N / 2, z + t / 2 + 0.05, n); rod([-1.0, F + y - L / N + 0.04, z + t / 2 + 0.078], [1.0, F + y - L / N + 0.04, z + t / 2 + 0.078], 0.011, G2, n); for (const q of [-1, 1]) b.ball(0.02, G2, q * 1.0, F + y - L / N + 0.04, z + t / 2 + 0.078, n); }
  b.box(S.mid * 2, L, 2.4, P, 0, F + L / 2, z1 + 1.2, n); b.box(S.mid * 2, 0.05, 2.46, T, 0, F + L - 0.02, z1 + 1.22); b.box(1.88, 0.02, 2.35, WINE, 0, F + L + 0.006, z1 + 1.25, n);
  for (const s of [-1, 1]) {
    const rise = (U - L) / M, tx = side / M; for (let i = 0; i < M; i++) { const y = L + (i + 1) * rise, x = S.mid + (i + 0.5) * tx; b.box(tx, 0.6, 2.2, RISE, s * x, F + y - 0.3, z1 + 1.1, n); b.box(0.02, 0.014, 2.2, LINE, s * (x - tx / 2 - 0.004), F + y - 0.05, z1 + 1.1, n); b.box(tx + 0.045, 0.042, 2.24, T, s * (x - 0.02), F + y - 0.02, z1 + 1.11, n); b.box(tx + 0.05, 0.022, 1.3, WINE, s * (x - 0.024), F + y + 0.006, z1 + 1.15, n); b.box(0.02, rise, 1.3, WINE, s * (x - tx / 2 - 0.046), F + y - rise / 2, z1 + 1.15, n); rod([s * (x - tx / 2 - 0.074), F + y - rise + 0.04, z1 + 0.46], [s * (x - tx / 2 - 0.074), F + y - rise + 0.04, z1 + 1.84], 0.011, G2, n); }
    // 側板。段の端を隠し、その上に子柱を立てる
    const sl = Math.atan2(U - L, side), ln = Math.hypot(side, U - L), cs = Math.cos(sl), str = (h0, h1, z, dz, col, ex = 0.04) => b.box(ln + ex, (h1 - h0) * cs, dz, col, s * (S.mid + side / 2), F + (L + U) / 2 + (h0 + h1) / 2, z, { r: [0, 0, s * sl], ...n });
    str(-0.6, 0.19, z1 + 2.27, 0.08, T); str(0.17, 0.215, z1 + 2.28, 0.13, T); str(-0.66, -0.6, z1 + 2.27, 0.11, T); str(-0.585, -0.565, z1 + 2.29, 0.06, G2); str(-0.46, 0.06, z1 + 2.309, 0.008, LINE, -0.62); str(-0.445, 0.045, z1 + 2.31, 0.012, 0xf3e9d8, -0.66); str(-0.375, -0.363, z1 + 2.314, 0.008, G2, -0.8); str(-0.037, -0.025, z1 + 2.314, 0.008, G2, -0.8); str(-0.68, -0.62, z1 + 1.1, 2.24, P);
    { const shape = (pts, d, col) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))); g.rotateY(-Math.PI / 2); b.add(g, col, { p: [s * (S.half + d), F, 0], ...n }); }, sy = (z) => (L * (S.foot - 0.1 - z)) / (run - 0.1); // 大階段の側面。側板と、段に沿って高くなる鏡板
      const zf = S.foot - 0.06, zt = S.top, bar = (h0, h1, d0, d1, col) => { const lo = (z) => Math.max(0.0, sy(z) + h0), zc0 = Math.min(zf, S.foot - 0.1 + (h0 * (run - 0.1)) / L); for (const d of [d0, d1]) shape([[zf, lo(zf)], [zc0, lo(zc0)], [zt, lo(zt)], [zt, sy(zt) + h1], [zf, sy(zf) + h1]], d, col);
        const a = [zf, sy(zf) + h1], c = [zt, sy(zt) + h1], w = d1 - d0, len = Math.hypot(a[0] - c[0], a[1] - c[1]); b.box(w, 0.012, len, col, s * (S.half + (d0 + d1) / 2), F + (a[1] + c[1]) / 2 - 0.004, (a[0] + c[0]) / 2, { r: [Math.atan2(c[1] - a[1], a[0] - c[0]), 0, 0], ...n }); };
      bar(-0.24, 0.19, -0.03, 0.05, T); bar(0.165, 0.212, -0.05, 0.075, T); bar(-0.275, -0.235, 0, 0.065, T); bar(-0.226, -0.208, 0, 0.058, G2);
      b.box(0.05, 0.15, run - 0.75, T, s * (S.half + 0.02), F + 0.075, S.top + (run - 0.75) / 2, n); b.box(0.035, 0.03, run - 0.9, G2, s * (S.half + 0.02), F + 0.165, S.top + (run - 0.9) / 2, n);
      const face = (za, zb, lo, up, d, col) => { if (sy(za) - up > lo + 0.04) shape([[za, lo], [zb, lo], [zb, sy(zb) - up], [za, sy(za) - up]], d, col); };
      for (let i = 0; i < 4; i++) { const za = S.foot - 1.42 - i * 1.13, zb = za - 1.03; for (const [e, d, col] of [[0, 0.004, 0xfffaf0], [0.022, 0.007, LINE], [0.036, 0.01, 0xf3e9d8], [0.11, 0.013, G2], [0.122, 0.016, 0xf3e9d8]]) face(za - e, zb + e, 0.27 + e, 0.38 + e * 1.45, d, col); } }
    { const X = s * S.mid, q = (z0, z1_, y0, y1, d, col) => b.box(d * 2, y1 - y0, z1_ - z0, col, X, F + (y0 + y1) / 2, (z0 + z1_) / 2, n), a0 = z1 + 0.02, a1 = z1 + 2.4; // 踊り場の下の側面。大階段と同じ鏡板
      q(a0, a1 + 0.02, 0, 0.15, 0.045, T); q(a0, a1, 0.15, 0.18, 0.03, G2); q(a0, a1 + 0.02, L - 0.26, L - 0.05, 0.05, T); q(a0, a1, L - 0.3, L - 0.26, 0.065, T); q(a0, a1, L - 0.226, L - 0.208, 0.058, G2);
      for (let i = 0; i < 2; i++) { const za = a0 + 0.08 + i * 1.15, zb = za + 1.05; for (const [e, d, col] of [[0, 0.008, 0xfffaf0], [0.022, 0.011, LINE], [0.036, 0.014, 0xf3e9d8], [0.11, 0.017, G2], [0.122, 0.02, 0xf3e9d8]]) q(za + e, zb - e, 0.27 + e, L - 0.4 - e, d, col); } }
    rail([s * (S.half + 0.012), F + 0.19, S.foot - 0.1], [s * (S.half + 0.012), F + L + 0.19, S.top]); rail([s * S.mid, F + L + 0.19, z1 + 2.28], [s * E, F + U + 0.19, z1 + 2.28]);
    newel(s * (S.half + 0.06), F, S.foot + 0.06); newel(s * (S.half + 0.14), F + L, S.top); newel(s * E, F + U, z1 + 2.28);
    // ---- 2階の回廊 ----
    const zb = z0 - HALL.bridge, len = zb - z1; b.box(X - E, 0.24, d, P, s * (X + E) / 2, F + U - 0.12, zc, n); b.box(0.12, 0.34, zb - (z1 + 2.2), T, s * (E - 0.03), F + U - 0.17, (zb + z1 + 2.2) / 2); b.box(0.14, 0.05, zb - (z1 + 2.2), G, s * (E - 0.04), F + U - 0.3, (zb + z1 + 2.2) / 2, n);
    b.box(X - E - 0.55, 0.014, len + 0.46, WINE, s * (X + E) / 2, F + U + 0.006, zc - 0.77, n);
    rail([s * E, F + U, z1 + 2.28], [s * E, F + U, zb]); newel(s * E, F + U, zb);
    // 部屋の入口
    for (const q of [-1, 1]) b.box(0.34, 2.85, 0.16, T, s * (X + 0.08), F + U + 1.42, RD + q * 0.82); b.box(0.36, 0.22, 1.9, T, s * (X + 0.08), F + U + 2.85, RD); b.box(0.42, 0.06, 2, G, s * (X + 0.08), F + U + 2.98, RD, n); b.box(0.3, 0.04, 1.5, WOOD, s * (X + 0.08), F + U, RD, n);
  }
  { const zb = z0 - HALL.bridge, w = E * 2; b.box(w, 0.24, HALL.bridge, P, 0, F + U - 0.12, z0 - HALL.bridge / 2, n); b.box(w, 0.34, 0.12, T, 0, F + U - 0.17, zb - 0.01); b.box(w, 0.05, 0.14, G, 0, F + U - 0.3, zb - 0.02, n); b.box(X * 2 - 0.5, 0.014, 1.24, WINE, 0, F + U + 0.006, z0 - 1, n); rail([-E, F + U, zb], [E, F + U, zb]); }
  // 1階の敷物
  b.box(2.3, 0.02, 8.26, WINE, 0, F + 0.008, z0 - 4.28, n);
  { const maps = {}, strip = (pts, across, w, off = 0) => { // 折れ線に沿って敷物の柄を貼る。acrossは幅の向き
      const pos = [], nor = [], uv = [], A = new THREE.Vector3(...across), P3 = pts.map((p) => new THREE.Vector3(...p)); let v = off, sg = 0;
      for (let i = 0; i + 1 < P3.length; i++) { const a = P3[i], c = P3[i + 1], t = c.clone().sub(a), l = t.length(); if (l < 1e-4) continue; const m = t.clone().cross(A).normalize(); if (!sg) sg = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 1; m.multiplyScalar(sg);
        const q = [[a, -1, v], [c, -1, v + l / 1.2], [c, 1, v + l / 1.2], [a, 1, v]].map(([p, e, k]) => [p.clone().addScaledVector(A, (e * w) / 2), (e + 1) / 2, k]); const o = q[1][0].clone().sub(q[0][0]).cross(q[2][0].clone().sub(q[0][0])).dot(m) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const k of o) { pos.push(...q[k][0].toArray()); nor.push(m.x, m.y, m.z); uv.push(q[k][1], q[k][2]); } v += l / 1.2; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, (maps[w] ??= keepIndoor(new THREE.MeshToonMaterial({ map: runner(w), gradientMap: softRamp })))); m.receiveShadow = true; root.add(m); };
    strip([[0, F + 0.021, z0 - 0.16], [0, F + 0.021, S.foot + 0.21]], [1, 0, 0], 2.26);
    const up = [[0, F + 0.001, S.foot + 0.066]]; for (let i = 0; i < N; i++) { const y = F + ((i + 1) * L) / N + 0.019, z = S.foot - (i * run) / N + 0.066; up.push([0, y, z], [0, y, i < N - 1 ? z - run / N : z1 + 0.09]); } strip([[0, F + 0.001, S.foot + 0.067], ...up], [1, 0, 0], 1.84);
    for (const s of [-1, 1]) { const p = [[s * 0.95, F + L + 0.02, z1 + 1.15]]; for (let i = 0; i < M; i++) { const x = s * (S.mid + (i * side) / M - 0.058), y = F + L + ((i + 1) * (U - L)) / M; p.push([x, i ? y - (U - L) / M + 0.019 : F + L + 0.02, z1 + 1.15], [x, y + 0.019, z1 + 1.15]); } p.push([s * (E + 0.27), F + U + 0.019, z1 + 1.15]); strip(p, [0, 0, 1], 1.26);
      const x = (s * (X + E)) / 2; strip([[x, F + U + 0.0145, z1 + 0.07], [x, F + U + 0.0145, z0 - 1.64]], [1, 0, 0], X - E - 0.6); b.box(0.34, 0.014, 1.3, WINE, s * (E + 0.12), F + U + 0.006, z1 + 1.15, n); }
    strip([[-X + 0.28, F + U + 0.0155, z0 - 1], [X - 0.28, F + U + 0.0155, z0 - 1]], [0, 0, 1], 1.2); }
  // ---- 2階の部屋 ----
  const rz = (R0 + R1) / 2, rd = R0 - R1, rw = RX - X - 0.16;
  for (const [s, key] of [[1, 'library'], [-1, 'bedroom']]) {
    const xi = s * (X + 0.16), xo = s * RX, y0 = F + U, y1 = y0 + RH, lo = Math.min(xi, xo), hi = Math.max(xi, xo);
    wall(key, 'x', xi, R1, R0, y0, y1, s, [[RD - 0.75, RD + 0.75, y0, y0 + 2.75]]); wall(key, 'x', xo, R1, R0, y0, y1, -s); wall(key, 'z', R0, lo, hi, y0, y1, -1);
    const ws = ROOM_WINDOWS.map((x) => [s * x - 0.7, s * x + 0.7, y0 + 0.75, y0 + 3.05]); wall(key, 'z', R1, lo, hi, y0, y1, 1, ws); for (const q of ws) window(...q, R1, 2, 3);
    plane(rw, rd, (xi + xo) / 2, y0 + 0.001, rz, parquet(), 1.6); b.box(rw, 0.1, rd, T, (xi + xo) / 2, y1 + 0.05, rz, n);
    for (const q of [-1, 1]) { b.box(rw - 1.4, 0.05, 0.08, G, (xi + xo) / 2, y1 - 0.02, rz + q * (rd / 2 - 0.9), n); b.box(0.08, 0.05, rd - 1.8, G, (xi + xo) / 2 + q * (rw / 2 - 0.7), y1 - 0.02, rz, n); }
    b.lathe([[0, 0], [0.7, 0.02], [0.75, 0.06], [0.5, 0.08]], P, (xi + xo) / 2, y1 - 0.08, rz, 32, n);
    const rug = rugMesh(3.1, 4.6, s > 0 ? 0x6e2a3a : 0xd79aa8); rug.position.set(s * 10.7, y0 + 0.014, -62.6); rug.receiveShadow = true; root.add(rug);
  }
  // ---- 1階の左右の部屋(西はリビング、東はダイニングとキッチン)。奥の扉から裏の回廊へ出られる ----
  const B1 = HALL.back, BD = HALL.backDoor, rd1 = R0 - B1, rz1 = (R0 + B1) / 2;
  for (const [s, key] of [[1, 'dining'], [-1, 'living']]) {
    const xi = s * (X + 0.16), xo = s * RX, y0 = F, y1 = F + U - 0.4, lo = Math.min(xi, xo), hi = Math.max(xi, xo), cx = (xi + xo) / 2;
    const dr = [s * BD - 0.75, s * BD + 0.75, y0, y0 + 2.75], wn = [s * HALL.backWin - 0.6, s * HALL.backWin + 0.6, y0 + 0.9, y0 + 3.1];
    wall(key, 'x', xi, B1, R0, y0, y1, s, [[RD - 0.75, RD + 0.75, y0, y0 + 2.75]]); wall(key, 'x', xo, B1, R0, y0, y1, -s); wall(key, 'z', R0, lo, hi, y0, y1, -1); wall(key, 'z', B1, lo, hi, y0, y1, 1, [dr, wn]); window(...wn, B1, 2, 3);
    plane(rw, rd1, cx, y0 + 0.001, rz1, parquet(), 1.6); b.box(rw, 0.3, rd1, T, cx, y1 + 0.15, rz1, n);
    for (const q of [-1, 1]) { b.box(rw - 1.4, 0.05, 0.08, G, cx, y1 - 0.02, rz1 + q * (rd1 / 2 - 0.9), n); b.box(0.08, 0.05, rd1 - 1.8, G, cx + q * (rw / 2 - 0.7), y1 - 0.02, rz1, n); }
    for (const q of [-1, 1]) b.box(0.34, 2.85, 0.16, T, s * (X + 0.08), y0 + 1.42, RD + q * 0.82); b.box(0.36, 0.22, 1.9, T, s * (X + 0.08), y0 + 2.85, RD); b.box(0.42, 0.06, 2, G, s * (X + 0.08), y0 + 2.98, RD, n); b.box(0.3, 0.04, 1.5, WOOD, s * (X + 0.08), y0, RD, n); // ホールとの間の入口
    const rug = rugMesh(3.3, 4.8, 0x8fa883); rug.position.set(s > 0 ? 10.9 : -10.4, y0 + 0.014, s > 0 ? -61.2 : -64.6); rug.receiveShadow = true; root.add(rug);
    if (s > 0) { const zk = -64.3; for (const [a, c] of [[xi, xi + 0.9], [xo - 0.9, xo]]) b.box(c - a, y1 - y0, 0.3, P, (a + c) / 2, (y0 + y1) / 2, zk); b.box(rw, 0.7, 0.3, P, cx, y1 - 0.35, zk); b.box(rw - 1.8, 0.08, 0.36, WOOD, cx, y1 - 0.74, zk, n);
      b.box(0.05, 1.75, 4.1, 0xf4efe4, xo - 0.03, y0 + 1.95, -67.1, n); for (let i = 1; i < 14; i++) b.box(0.055, 1.75, 0.012, 0xd9cfbd, xo - 0.03, y0 + 1.95, -69.15 + i * 0.293, n); for (let i = 1; i < 6; i++) b.box(0.055, 0.012, 4.1, 0xd9cfbd, xo - 0.03, y0 + 1.08 + i * 0.29, -67.1, n); b.box(0.08, 0.07, 4.2, WOOD, xo - 0.04, y0 + 2.86, -67.1, n); // 調理台の後ろのタイル
      b.box(0.5, 1.1, 1.0, 0xf0e2c2, xo - 0.25, y1 - 0.55, -66.25, n); } // フードの上の煙突 // ダイニングとキッチンの間の広い開口
    for (const q of [-1, 1]) b.box(0.16, 2.85, 0.24, T, s * BD + q * 0.82, y0 + 1.42, B1 - 0.02); b.box(1.9, 0.22, 0.26, T, s * BD, y0 + 2.85, B1 - 0.02); b.box(1.5, 0.04, 0.4, WOOD, s * BD, y0, B1 - 0.1, n); // 回廊へ出る扉
  }
  const mat = keepIndoor(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp })); root.add(b.build({ outline: 0.005, cast: true, material: mat }));
  { // 手すりの子柱。くびれと段のある形に、溝の陰を色で付ける
    const pr = [[0.03, 0.1], [0.046, 0.108], [0.046, 0.125], [0.03, 0.135], [0.026, 0.155], [0.04, 0.2], [0.052, 0.255], [0.055, 0.3], [0.05, 0.36], [0.038, 0.44], [0.027, 0.53], [0.023, 0.6], [0.024, 0.63], [0.038, 0.64], [0.038, 0.655], [0.025, 0.665], [0.03, 0.69], [0.04, 0.705], [0.04, 0.72]], q = new Builder();
    q.box(0.1, 0.1, 0.1, T, 0, 0.05, 0, n); q.box(0.085, 0.11, 0.085, T, 0, 0.775, 0, n); q.lathe(pr, T, 0, 0, 0, 12, n); let src; q.build({ outline: 0, material: mat }).traverse((o) => { if (o.isMesh) src ??= o; });
    const g = src.geometry, p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)); if (y < 0.0999 || y > 0.7201) continue; const k = 0.66 + 0.34 * Math.min(1, Math.max(0, (r - 0.022) / 0.026)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * 0.985, c.getZ(i) * k * 0.95); }
    const im = new THREE.InstancedMesh(g, mat, posts.length), t = new THREE.Matrix4(); posts.forEach((a, i) => im.setMatrixAt(i, t.makeTranslation(...a))); im.castShadow = im.receiveShadow = true; root.add(im); }
  { const c = new Builder(), top = U - 0.24, M = 0xf3eadb, M2 = 0xe6dac6; // ホールの柱。白い大理石に金の柱頭
    c.box(0.64, 0.12, 0.64, M2, 0, 0.06, 0, n); c.box(0.58, 0.3, 0.58, M, 0, 0.27, 0, n); c.box(0.64, 0.06, 0.64, M2, 0, 0.45, 0, n); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) c.box(dx ? 0.012 : 0.4, 0.17, dz ? 0.012 : 0.4, G, dx * 0.29, 0.27, dz * 0.29, n), c.box(dx ? 0.016 : 0.37, 0.14, dz ? 0.016 : 0.37, M, dx * 0.29, 0.27, dz * 0.29, n);
    shaft(c, 0, 0, 0.48, top - 0.5, 0.2, M); capital(c, 0, 0, top - 0.5, top, 0.2, 0.32, 0.32, [G, 0xe8c070, G]);
    let src; c.build({ outline: 0, cast: true, material: mat }).traverse((o) => { if (o.isMesh) src ??= o; });
    const at = [1, -1].flatMap((s) => [...[2.1, 5.4, 8.7, 12].map((q) => [s * E, z0 - q]), [s * 2.35, z0 - 2.1]]), im = new THREE.InstancedMesh(src.geometry, src.material, at.length), t = new THREE.Matrix4();
    at.forEach(([x, z], i) => im.setMatrixAt(i, t.makeTranslation(x, F, z))); im.castShadow = im.receiveShadow = true; root.add(im); }
  for (const [key, list] of Object.entries(papers)) for (const g of list) { const m = new THREE.Mesh(g, (mats[key].isTexture ? (mats[key] = keepIndoor(new THREE.MeshToonMaterial({ map: mats[key], gradientMap: softRamp, side: THREE.DoubleSide }))) : mats[key])); m.receiveShadow = m.castShadow = true; root.add(m); }

  // ---- 灯り ----
  const lamp = (x, y, z, i, r) => { const l = new THREE.PointLight(0xffdcae, i, r, 1.2); l.position.set(x, y, z); root.add(l); return l; };
  const main = lamp(0, F + 4.9, z0 - 8.2, 13, 22); main.castShadow = true; main.shadow.mapSize.set(1024, 1024); main.shadow.bias = -0.004; main.shadow.normalBias = 0.04; main.shadow.radius = 5; main.shadow.camera.near = 0.2; main.shadow.camera.far = 22; main.shadow.autoUpdate = false;
  lamp(0, F + 4.6, z0 - 4, 2.6, 15); const rooms = [lamp(10.6, F + U + 2.05, -62.8, 3.4, 10), lamp(-10.6, F + U + 2.05, -62.8, 3.4, 10), lamp(10.6, F + 3.5, -64, 4.2, 13), lamp(-10.6, F + 3.5, -64, 4.2, 13)];
  // ---- 窓から差す光の筋 ----
  const rayMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 tint; varying vec2 vUv; void main(){ float a = smoothstep(0.0, 0.5, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x); gl_FragColor = vec4(tint * a, 1.0); }' });
  const beam = (x0, x1, y, z, h, len) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z, x1, y, z, x0 - 0.5, y - h, z + len, x1 + 0.5, y - h, z + len], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 2, 1, 1, 2, 3]); const m = new THREE.Mesh(g, rayMat); m.renderOrder = 4; root.add(m); };
  for (let i = 0; i < 4; i++) beam(-1.5 + i * 0.77, -0.81 + i * 0.77, F + 8, z1 + 0.1, 5.6, 8.4); for (const s of [-1, 1]) for (const x of ROOM_WINDOWS) for (const q of [-0.35, 0.35]) beam(s * x + q - 0.31, s * x + q + 0.31, F + U + 3, R1 + 0.1, 2.9, 4);
  tagIndoor(root); scene.add(root);

  // ---- 磨いた床の映り込み ----
  const mirror = new Reflector(new THREE.PlaneGeometry(X * 2, d), { textureWidth: 1024, textureHeight: 1024, multisample: 4, shader: {
    name: 'PolishedFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vP; varying vec3 vV; void main(){ vP = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: UNWEIGH + ' uniform sampler2D tDiffuse; varying vec4 vP; varying vec3 vV; void main(){ vec2 u = vP.xy / vP.w; vec3 c = vec3(0.0); for (int i = 0; i < 5; i++) c += unweigh(texture2D(tDiffuse, u + vec2(float(i) - 2.0, mod(float(i) * 2.0, 5.0) - 2.0) * 0.0011)); float f = 0.1 + 0.5 * pow(max(1.0 - abs(normalize(vV).y), 0.0), 3.0); gl_FragColor = vec4(c / 5.0, f); }',
  } });
  mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, F + 0.003, zc); mirror.renderOrder = 1; scene.add(mirror);
  { // 映り込みは1コマおきに、本番の前に描く(main.js が毎コマ reflect を呼び、beat を進める)。本番の途中で描くと、three.jsが館内の材質を毎コマ用意し直して、CPUが重くなる
    const paint = mirror.onBeforeRender, level = new THREE.Plane(), up = new THREE.Vector3(0, 1, 0), sight = new THREE.Frustum(), PV = new THREE.Matrix4(); let drawn = -9; mirror.beat = 0; mirror.onBeforeRender = () => {};
    // three.jsの鏡は、奥行きを逆向きに記録する描き方に対応していない(床より下を切り取る式が合わず、映り込みが真っ黒になる)。描く直前に、その式だけを入れ替える
    const slant = (cam, main) => { const e = cam.projectionMatrix.elements, m = main.projectionMatrix.elements, { normal: n, constant: w } = level.set(up, -mirror.position.y).applyMatrix4(cam.matrixWorldInverse); const a = 1 / (n.x * (Math.sign(n.x) + e[8]) / e[0] + n.y * (Math.sign(n.y) + e[9]) / e[5] - n.z + w * m[10] / m[14]); e[2] = -a * n.x; e[6] = -a * n.y; e[10] = -1 - a * n.z; e[14] = -a * w; };
    mirror.reflect = (r, s, c) => { if (!mirror.visible || (mirror.beat & 1 && mirror.beat - drawn < 2)) return; c.updateMatrixWorld(); if (!sight.setFromProjectionMatrix(PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth).intersectsObject(mirror)) return; drawn = mirror.beat; const draw = r.render; if (c.reversedDepth) r.render = (sc, cam) => { r.render = draw; slant(cam, c); draw.call(r, sc, cam); }; paint.call(mirror, r, s, c); r.render = draw; };
  }
  return { mirror, rayMat, main, rooms, floor, prepare(camera) { mirror.getReflectionCamera(camera).layers.set(INDOOR); scene.traverse((o) => { if (o.isLight) o.layers.enable(INDOOR); }); main.shadow.needsUpdate = true; } };
}
