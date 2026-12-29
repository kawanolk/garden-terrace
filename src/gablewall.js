import * as THREE from 'three';
import { Builder, raise, toon, softRamp, rng } from './toon.js';
import { ask, early, job } from './crew.js';
import { Foliage, nature, raiseFoliage } from './garden.js';
import { SHOPS, FRONT, SK } from './shops.js';
import { lampLit } from './gazebo.js';

// 市場に面した店の横壁(カフェと文具店の北の面)。窓辺の花の箱、角を伝うつる草、カフェには灯りのついた飾り看板を付ける
const { sin, cos, PI } = Math, n = { outline: false }, Y0 = -0.44, TOP = 3.16, BRASS = 0xc99a48, IRON = 0x33302f, WOOD = 0x8a5a3a, RED = [0xe2465a, 0xf07a8c, 0xf7c3cc, 0xffffff];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function cup() { // 看板の絵。湯気の立つカップと豆
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const x = c.getContext('2d'), B = '#4a2f24', P = '#6f4a8c'; x.fillStyle = '#f6ecd4'; x.fillRect(0, 0, 1024, 768); x.strokeStyle = B; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center';
  x.fillStyle = P; x.beginPath(); x.ellipse(512, 424, 214, 40, 0, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.lineWidth = 9; x.beginPath(); x.moveTo(372, 246); x.bezierCurveTo(378, 350, 420, 410, 470, 416); x.lineTo(554, 416); x.bezierCurveTo(604, 410, 646, 350, 652, 246); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.ellipse(512, 246, 140, 30, 0, 0, 7); x.fillStyle = '#8a5230'; x.fill(); x.stroke(); x.lineWidth = 17; x.beginPath(); x.moveTo(646, 282); x.bezierCurveTo(728, 262, 728, 356, 616, 356); x.stroke();
  x.lineWidth = 10; x.strokeStyle = '#b08a6a'; for (const q of [-58, 0, 58]) { x.beginPath(); x.moveTo(512 + q, 206); x.bezierCurveTo(512 + q - 34, 172, 512 + q + 34, 140, 512 + q, 100); x.stroke(); }
  for (const s of [-1, 1]) for (const [a, b, r] of [[262, 372, 0.5], [318, 432, -0.3]]) { x.save(); x.translate(512 + s * a, b - 40); x.rotate(s * r); x.fillStyle = B; x.beginPath(); x.ellipse(0, 0, 21, 31, 0, 0, 7); x.fill(); x.strokeStyle = '#f6ecd4'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -26); x.bezierCurveTo(13, -8, -13, 8, 0, 26); x.stroke(); x.restore(); }
  x.fillStyle = B; x.font = '700 168px Georgia, "Times New Roman", serif'; x.letterSpacing = '26px'; x.fillText('CAFÉ', 525, 622); x.letterSpacing = '0px'; x.fillRect(262, 662, 190, 5); x.fillRect(572, 662, 190, 5); x.save(); x.translate(512, 664); x.rotate(PI / 4); x.fillRect(-12, -12, 24, 24); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function plaque(w, h, r) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a, -b, r, PI, PI / 2, true); s.lineTo(a, b - r); s.absarc(a, b, r, -PI / 2, -PI, true); s.lineTo(-a + r, b); s.absarc(-a, b, r, 0, -PI / 2, true); s.lineTo(-a, -b + r); s.absarc(-a, -b, r, PI / 2, 0, true); return s; }
const wallShape = job('gablewall', 90, () => {
  const b = new Builder(), fol = new Foliage(), rand = rng(612), signs = [];
  for (const a of SHOPS.filter((q) => q.z === 62)) { const X = (v) => a.s * (FRONT + v), z = 62 - 0.1, vs = [0.3, 0.7].map((t) => a.d * t);
    for (const v of vs) for (const [y, w] of [[0.56, 0.82], [3.96, 0.72]]) { const yb = y - 0.12; // 花の箱
      b.box(w * 2, 0.24, 0.27, WOOD, X(v), yb - 0.12, z - 0.29, n); b.box(w * 2 + 0.06, 0.04, 0.33, 0x9c6a46, X(v), yb, z - 0.29, n); b.box(w * 2 - 0.08, 0.02, 0.2, 0x4a3528, X(v), yb + 0.012, z - 0.29, n); for (let i = 0; i < 5; i++) b.box(0.03, 0.2, 0.02, 0x7a4e32, X(v) - w + 0.12 + i * (w * 2 - 0.24) / 4, yb - 0.12, z - 0.43, n);
      for (const q of [-1, 1]) b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(X(v) + q * w * 0.7, yb - 0.25, z - 0.38), V3(X(v) + q * w * 0.7, yb - 0.3, z - 0.2), V3(X(v) + q * w * 0.7, yb - 0.44, z - 0.08)]), 8, 0.013, 5), IRON, n);
      for (let i = 0; i < 6; i++) { const u = X(v) - w + 0.13 + i * (w * 2 - 0.26) / 5; fol.ball(u, yb + 0.12, z - 0.31, 0.17, i % 2 ? 0x5c9a4c : 0x6cad56, { rand, density: 2.4, leaf: 0.42, core: false, roses: 6, bloom: 0.5, flowers: RED }); if (i % 2) fol.ball(u, yb - 0.12, z - 0.44, 0.11, 0x62a24e, { rand, density: 2.6, leaf: 0.36, core: false, roses: 2, bloom: 0.42, flowers: RED }); } }
    // 裏側の角を伝い、階の境の帯に沿って伸びるつる草
    const D = a.d, P = [[D - 0.35, SK + 0.1], [D - 0.45, 1.0], [D - 0.3, 2.0], [D - 0.5, 3.0], [D - 0.35, 4.0], [D - 0.55, 5.0], [D - 0.9, 5.7]], Q = [[D - 0.5, 2.9], [D - 1.3, 3.2], [D - 2.1, 3.12], [D - 2.9, 3.28], [D - 3.6, 3.2]];
    for (const [p, k, r0, r1] of [[P, 26, 0.42, 0.26], [Q, 13, 0.3, 0.12]]) { const cv = new THREE.CatmullRomCurve3(p.map(([v, y]) => V3(X(v), y, z - 0.03))); b.add(new THREE.TubeGeometry(cv, 40, 0.026, 5), 0x6b4a34, n); for (let i = 0; i < k; i++) { const t = i / (k - 1), q = cv.getPoint(t), r = r0 + (r1 - r0) * t; fol.ball(q.x + (rand() - 0.5) * 0.34, q.y + (rand() - 0.5) * 0.2, z - 0.02, r * (0.75 + rand() * 0.4), [0x4f8f45, 0x5c9a4c, 0x6cad56][i % 3], { rand, density: 1.7, leaf: 0.5, core: false, roses: i % 3 ? 1 : 3, bloom: 0.55, flowers: [0xffffff, 0xfbe3ea] }); } }
    if (a.id !== 'cafe') continue;
    // 飾り看板と、真鍮の首の長い灯り
    const cx = X((vs[0] + vs[1]) / 2), cy = 4.66, ex = (w, h, r, d, c, zz) => b.add(new THREE.ExtrudeGeometry(plaque(w, h, r), { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 }).rotateY(PI), c, { p: [cx, cy, zz], ...n }); ex(1.98, 1.52, 0.2, 0.05, 0x4a2f24, z - 0.02); ex(1.9, 1.44, 0.2, 0.02, BRASS, z - 0.08);
    const g = new THREE.ShapeGeometry(plaque(1.82, 1.365, 0.19), 12), uv = g.attributes.uv, ps = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 1.82 + 0.5, ps.getY(i) / 1.365 + 0.5);
    signs.push([g, cx, cy, z - 0.118]);
    for (const q of [-0.5, 0.5]) { b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(cx + q, cy + 0.86, z), V3(cx + q, cy + 1.02, z - 0.12), V3(cx + q, cy + 1.08, z - 0.3), V3(cx + q, cy + 0.99, z - 0.42)]), 14, 0.013, 6), BRASS, n); b.cyl(0.05, 0.05, 0.02, BRASS, cx + q, cy + 0.86, z - 0.01, 14, { r: [PI / 2, 0, 0], ...n }); b.add(new THREE.LatheGeometry([[0.018, 0.07], [0.03, 0.06], [0.09, 0], [0.095, -0.012], [0.085, -0.008], [0.02, 0.05]].map((p) => new THREE.Vector2(...p)), 18), 0x4a2f24, { p: [cx + q, cy + 0.93, z - 0.44], r: [-0.35, 0, 0], ...n }); b.ball(0.03, 0xfff0cc, cx + q, cy + 0.915, z - 0.435, n); }
  }
  return { walls: b.shape(), green: fol.shape(), signs };
});
early(wallShape);
export function buildGableWalls(scene) { ask(wallShape).use(({ walls, green, signs }) => {
  for (const [g, ...p] of signs) { const m = new THREE.Mesh(g, lampLit(nature(new THREE.MeshToonMaterial({ map: cup(), gradientMap: softRamp, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })), [0, 0.95, 0.35], 2.2, 1.1)); m.rotation.y = PI; m.position.set(...p); m.receiveShadow = true; scene.add(m); }
  scene.add(raise(walls, { outline: 0, material: nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp }), { tinted: false }) }), raiseFoliage(green));
}); }
export const CAFELAMPS = [-0.5, 0.5].map((q) => [FRONT + 6.25 + q, 5.56, 61.45]);
