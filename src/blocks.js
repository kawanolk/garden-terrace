import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, neonMat, glassMat, toon } from './toon.js';
import { nature } from './garden.js';
import { material } from './props.js';
import { ask, early, job } from './crew.js';

// 街の低中層ビル。角の丸い床板とガラスを重ねて組み、同じ形をまとめて並べる
const W = 0xe2ddd4, G = 0x4a5057, S = 0xa3abb4, // コンクリートの壁、濃い灰色の金物、設備
  TINTS = [0xffffff, 0xe9d9c4, 0xc9d0d8, 0xcf9a82, 0xf3efe8, 0xb9a48e, 0xdfe4ea, 0xa8adb5], n = { outline: false };
const round = (w, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
const slab = (w, d, r, h, x, y, z) => new THREE.ExtrudeGeometry(round(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 7 }).rotateX(-Math.PI / 2).translate(x, y, z);
const hoop = (w, d, r, h, x, y, z) => { // 側面だけの帯。uは周の長さ、vは高さ
  const p = round(w, d, r).getSpacedPoints(56), P = [], N = [], U = []; let l = 0;
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], q = a.distanceTo(b); if (q < 1e-4) continue; const nx = (b.y - a.y) / q, nz = (b.x - a.x) / q, A = [x + a.x, z - a.y], B = [x + b.x, z - b.y]; for (const [c, v, u] of [[A, 0, l], [B, 0, l + q], [B, h, l + q], [A, 0, l], [B, h, l + q], [A, h, l]]) { P.push(c[0], y + v, c[1]); N.push(nx, 0, nz); U.push(u, v); } l += q; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
};

// 窓の絵のマス目が、柱と階にぴったり合うガラス。n=1周の窓の数、f=階の数。aBay は窓1つの幅・高さと、階の番号の始まり
const bay = (g, w, h, y) => { const c = g.attributes.position.count, a = new Float32Array(c * 3); for (let i = 0; i < c; i++) a.set([w, h, Math.round(y)], i * 3); g.setAttribute('aBay', new THREE.BufferAttribute(a, 3)); return g; };
const pane = (w, d, r, h, x, y, z, { n, f } = {}) => {
  const g = hoop(w, d, r, h, x, y, z), U = g.attributes.uv; let l = 0; for (let i = 0; i < U.count; i++) l = Math.max(l, U.getX(i)); n = n || Math.max(1, Math.round(l / 2.6)); f = f || Math.max(1, Math.round(h / 3.3));
  for (let i = 0; i < U.count; i++) U.setXY(i, (U.getX(i) / l) * n * 2.6, (U.getY(i) / h) * f * 3.3); return bay(g, l / n, h / f, y);
};
const paneBox = (X, Z, h, y, f, v0 = 0) => { // 四角いビル用。X・Zは[柱の位置, 次の柱までの窓の数]の並び
  const gs = []; let u = 0;
  for (const [E, o, nx, nz] of [[X, Z[Z.length - 1][0], 0, 1], [Z, X[X.length - 1][0], 1, 0], [X, Z[0][0], 0, -1], [Z, X[0][0], -1, 0]]) for (let i = 0; i < E.length - 1; i++) {
    const n = E[i][1], a = E[i][0], b = E[i + 1][0], L = nz - nx > 0 ? [a, b] : [b, a], q = (t) => (nz ? [t, o] : [o, t]), A = q(L[0]), B = q(L[1]), g = new THREE.BufferGeometry(), v1 = (v0 + f) * 3.3, P = [], U = [];
    for (const [c, k, s] of [[A, 0, 0], [B, 0, 1], [B, 1, 1], [A, 0, 0], [B, 1, 1], [A, 1, 0]]) { P.push(c[0], y + k * h, c[1]); U.push((u + s * n) * 2.6, k ? v1 : v0 * 3.3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([nx, 0, nz]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gs.push(bay(g, (b - a) / n, h / f, y)); u += n;
  }
  return mergeGeometries(gs);
};

function kit() { const b = new Builder(), nl = new Builder(), gl = []; return { b, nl, gl, put: (g, c) => b.add(g, c, n), neon: (g) => nl.add(g, 0xffffff, n), glass: (...a) => gl.push(pane(...a)), glassBox: (...a) => gl.push(paneBox(...a)) }; }
const green = (k, x, y, z, r) => { for (let i = 0; i < 5; i++) { const a = i * 2.4 + x, q = r * (0.42 + 0.12 * Math.sin(i * 3 + z)); k.put(new THREE.IcosahedronGeometry(q, 1).translate(x + Math.cos(a) * r * 0.6 * (i ? 1 : 0), y - 0.1 + q * 0.4, z + Math.sin(a) * r * 0.6 * (i ? 1 : 0)), i % 2 ? 0x5c9a50 : 0x74b25f); } };
const TYPES = {
  condo() { // 帯状のバルコニーが重なる住棟
    const k = kit(), H = 3.1, N = 7; k.glass(7, 6.6, 1.2, 4, 0, 0, 0); k.put(slab(8.2, 8, 2, 0.4, 0, 3.9, 0), W); k.neon(hoop(8.24, 8.04, 2.02, 0.08, 0, 4.0, 0));
    for (let i = 0; i < N; i++) { const y = 4.3 + i * H, t = i % 2 ? 0.35 : -0.35; k.glass(6.4, 6.2, 1.2, H, 0, y, 0); k.put(slab(8.1, 7.9, 2.1, 0.32, t, y + H - 0.32, 0), W); k.put(hoop(8.1, 7.9, 2.1, 0.62, t, y + H, 0), i === N - 1 ? W : 0xcfcabf); k.put(hoop(8.16, 7.96, 2.12, 0.07, t, y + H + 0.6, 0), G); if (i % 2) for (const x of [-2.4, 2.1]) green(k, t + x, y + H + 0.5, 3.3, 0.42); }
    const top = 4.3 + N * H; k.put(new THREE.BoxGeometry(2.2, top + 1.6, 2).translate(-2.3, (top + 1.6) / 2, -2.6), W); k.neon(new THREE.BoxGeometry(0.1, top, 0.06).translate(-2.3, top / 2 + 0.4, -3.63)); k.neon(new THREE.BoxGeometry(0.06, top - 5, 0.1).translate(-3.43, top / 2 + 2.5, -2.6)); for (const [x, z, r] of [[1.6, 1, 1], [2.4, -1.2, 0.8], [0, 2, 0.8]]) green(k, x, top + 0.5, z, r); return k;
  },
  shop() { // 縦のフィンが並ぶ店舗ビル
    const k = kit(), H = 3.3, N = 3; k.glass(7.6, 7.4, 0.9, 4.2, 0, 0, 0); k.put(slab(8.6, 8.4, 1.2, 0.5, 0, 4.1, 0), W); k.neon(hoop(8.64, 8.44, 1.22, 0.14, 0, 4.2, 0)); for (const x of [-3.3, 3.3]) for (const z of [-3.3, 3.3]) k.put(new THREE.CylinderGeometry(0.2, 0.2, 4.1, 12).translate(x * 1.1, 2.05, z * 1.1), W);
    k.glass(7.2, 7, 0.9, N * H, 0, 4.6, 0, { n: 17 }); for (const [i, p] of round(7.5, 7.3, 0.95).getSpacedPoints(34).entries()) if (i < 34) k.put(new THREE.BoxGeometry(0.14, N * H, 0.34).rotateY(Math.atan2(p.x, -p.y)).translate(p.x, 4.6 + N * H / 2, -p.y), i % 6 === 0 ? G : W);
    for (let i = 1; i < N; i++) k.put(hoop(7.3, 7.1, 0.92, 0.3, 0, 4.6 + i * H - 0.15, 0), S); const top = 4.6 + N * H; k.put(slab(8.1, 7.9, 1.2, 0.5, 0, top, 0), W); k.put(hoop(8.14, 7.94, 1.22, 0.1, 0, top + 0.36, 0), G); k.put(new THREE.BoxGeometry(2.4, 1.2, 2.4).translate(1.4, top + 1, -1), S);
    k.put(new THREE.BoxGeometry(0.3, 5.4, 1.2).translate(3.95, top - 3.4, 3.9), W); k.neon(new THREE.BoxGeometry(0.34, 4.8, 0.1).translate(3.95, top - 3.4, 4.2)); for (const y of [0, 1.1, 2.2]) k.neon(new THREE.TorusGeometry(0.28, 0.04, 6, 20).rotateY(Math.PI / 2).translate(4.12, top - 4.4 + y, 3.75)); return k;
  },
  loft() { // ずれて積み重なる箱型の集合スタジオ
    const k = kit(), H = 3.5; [[0, 0, 7.6, 7.4], [0.5, 0.3, 7.4, 6.6], [-0.5, -0.3, 7.2, 7], [0.4, 0, 5.6, 5.6]].forEach(([x, z, w, d], i) => { const y = i * H; k.glass(w - 0.5, d - 0.5, 1.1, H, x, y, z); k.put(slab(w + 0.3, d + 0.3, 1.5, 0.4, x, y + H - 0.4, z), W); k.put(hoop(w + 0.34, d + 0.34, 1.52, 0.07, x, y + H - 0.1, z), G); if (i) k.put(slab(w + 0.1, d + 0.1, 1.4, 0.25, x, y, z), W); else k.neon(hoop(w + 0.34, d + 0.34, 1.52, 0.1, x, y + H - 0.3, z)); if (i % 2) k.put(new THREE.BoxGeometry(1.9, H - 0.6, d - 0.1).translate(x - w / 2 + 1.6, y + H / 2, z), W); });
    for (const [x, z, y] of [[-2.8, 2.4, 3], [2.9, -2.3, 3], [2.6, 2.3, 2], [-2.6, -2.6, 2], [2.9, 2, 3]]) green(k, x, y * H + (y === 3 ? 0.4 : 0.4), z, 0.6); green(k, 0.4, 4 * H + 0.5, 0, 1); return k;
  },
};
// 霞の中に立つ遠いビル。四角いガラスに柱と屋根だけの軽い形
const mass = (w, d, h, top) => () => { const k = kit(), e = (m) => { const n = Math.max(3, Math.round(m / 2.6)); return [[-m / 2, n], [m / 2, 0]]; }; k.glassBox(e(w), e(d), h, 0, Math.round(h / 3.3)); for (const a of [-1, 1]) for (const b of [-1, 1]) k.put(new THREE.BoxGeometry(0.9, h, 0.9).translate(a * (w / 2 - 0.35), h / 2, b * (d / 2 - 0.35)), W); for (let y = 4.2; y < h; y += Math.max(6.6, h / 6)) k.put(new THREE.BoxGeometry(w + 0.3, 0.6, d + 0.3).translate(0, y, 0), W); k.put(new THREE.BoxGeometry(w + 0.5, 0.9, d + 0.5).translate(0, h, 0), W); k.put(new THREE.BoxGeometry(w * 0.5, top, d * 0.5).translate(w * 0.08, h + top / 2, -d * 0.06), S); return k; };
Object.assign(TYPES, { masslow: mass(7.8, 7.6, 13.2, 1.4), massmid: mass(14, 13, 23.1, 2.6), masshigh: mass(12.6, 11.8, 52.8, 5) });
const taper = (k, w, d, r, h, y, x = 0, z = 0) => { k.glass(w, d, r, h, x, y, z); };
Object.assign(TYPES, { // 遠くの高層ビル。細かい格子は窓の絵に任せ、形は縦の線と頂部の段で変える
  tower1() { const k = kit(), H = 62; k.glass(13, 12, 3.4, H, 0, 0, 0, { n: 13, f: 20 }); for (const [, p] of round(13.3, 12.3, 3.5).getSpacedPoints(26).entries()) k.put(new THREE.BoxGeometry(0.34, H + 1.4, 0.5).rotateY(Math.atan2(p.x, -p.y)).translate(p.x, (H + 1.4) / 2, -p.y), W); for (let y = 15.5; y < H; y += 15.5) k.put(hoop(13.5, 12.5, 3.6, 0.9, 0, y, 0), S); k.put(slab(12.6, 11.6, 3.3, 0.6, 0, H, 0), W); taper(k, 8, 7.4, 2.4, 5, H + 0.6); k.put(slab(8.6, 8, 2.6, 0.5, 0, H + 5.6, 0), W); return k; },
  tower2() { const k = kit(); [[14, 13, 0, 30], [11.4, 10.6, 30, 24], [8.4, 7.8, 54, 18], [4.6, 4.2, 72, 7]].forEach(([w, d, y, h]) => { { const e = (m) => { const s = Math.max(1, Math.round((0.32 * m) / 2.6)); return [[-m / 2, s], [-0.18 * m, Math.max(1, Math.round((0.36 * m) / 2.6))], [0.18 * m, s], [m / 2, 0]]; }; k.glassBox(e(w), e(d), h, y, Math.round(h / 3.3)); } for (const a of [-1, 1]) for (const b of [-1, 1]) k.put(new THREE.BoxGeometry(1.5, h, 1.5).translate(a * (w / 2 - 0.62), y + h / 2, b * (d / 2 - 0.62)), W); for (const a of [-0.18, 0.18]) for (const b of [-1, 1]) { k.put(new THREE.BoxGeometry(0.5, h, 0.35).translate(a * w, y + h / 2, b * (d / 2 + 0.08)), W); k.put(new THREE.BoxGeometry(0.35, h, 0.5).translate(b * (w / 2 + 0.08), y + h / 2, a * d), W); } k.put(slab(w + 0.5, d + 0.5, 0.9, 0.9, 0, y + h - 0.45, 0), W); }); k.put(new THREE.CylinderGeometry(0.12, 0.3, 9, 8).translate(0, 83, 0), S); return k; },
  tower3() { const k = kit(), H = 50; taper(k, 15, 8.4, 3.9, H, 0); for (let i = 1; i <= 15; i++) k.put(hoop(15.5, 8.9, 4.1, 0.55, 0, (i * H) / 15 - 0.5, 0), W); k.put(new THREE.BoxGeometry(3.4, H + 5, 3).translate(-5.2, (H + 5) / 2, -3.4), W); k.put(slab(14.4, 7.8, 3.6, 0.5, 0, H, 0), W); taper(k, 7, 5, 2, 3.6, H + 0.5, 1.5); k.put(slab(7.6, 5.6, 2.2, 0.4, 1.5, H + 4.1, 0), W); return k; },
  office() { const k = kit(), H = 24; k.glass(13.6, 12.6, 0.6, 4.6, 0, 0, 0); k.put(slab(15, 14, 0.8, 0.6, 0, 4.4, 0), W); k.glassBox(Array.from({ length: 7 }, (_, i) => [-7 + i * 2.333, 1]), Array.from({ length: 7 }, (_, i) => [-6.5 + i * 2.1667, 1]), H - 5, 5, (H - 5) / 3.3, 0.03); for (let i = 0; i <= 6; i++) for (const b of [-1, 1]) { k.put(new THREE.BoxGeometry(0.5, H - 5, 0.5).translate(-7 + i * 2.333, (H + 5) / 2, b * 6.55), W); k.put(new THREE.BoxGeometry(0.5, H - 5, 0.5).translate(b * 7.05, (H + 5) / 2, -6.5 + i * 2.166), W); } for (let y = 8.2; y < H; y += 3.3) k.put(hoop(14.3, 13.3, 0.6, 0.6, 0, y - 0.3, 0), W); k.put(slab(14.7, 13.7, 0.7, 0.8, 0, H - 0.2, 0), W); k.put(slab(9, 8, 0.6, 2.6, 0.8, H + 0.6, -0.6), S); for (const [x, z] of [[-5, 4.6], [-3, 5], [5.4, 4.8]]) green(k, x, H + 0.9, z, 1); return k; },
});
function windows() { // 方立の入った窓
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#7fa9c6'); g.addColorStop(1, '#4b7696'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = 'rgba(255,255,255,.14)'; for (const o of [10, 138]) { x.beginPath(); x.moveTo(o, 200); x.lineTo(o + 60, 0); x.lineTo(o + 90, 0); x.lineTo(o + 30, 200); x.fill(); } x.fillStyle = '#4a5057'; x.fillRect(0, 0, 9, 256); x.fillRect(125, 0, 6, 256); x.fillRect(0, 0, 256, 10); x.fillRect(0, 196, 256, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 2.6, 1 / 3.3); t.anisotropy = 8; return t;
}

// 1種類ぶんの形。壁、ガラス、光の帯の順
const blockShape = job('blocks', 25, (id) => { const k = TYPES[id](); return [mergeGeometries(k.b.parts.map((p) => p.g)), mergeGeometries(k.gl), k.nl.parts.length ? mergeGeometries(k.nl.parts.map((p) => p.g)) : null]; });
for (const id of Object.keys(TYPES)) early(blockShape, () => [id]);
export function buildBlocks(scene, garden, put) {
  const map = windows(), mats = [nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), { tinted: false }), material(map, { lit: 0.12, snowy: true, grid: true }, garden), neonMat()], M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const id of Object.keys(TYPES)) {
    const list = put[id]; delete put[id]; if (!list?.length) continue;
    ask(blockShape, id).use((geos) => geos.forEach((g, j) => { if (!g) return; const im = new THREE.InstancedMesh(g, mats[j], list.length); list.forEach(({ at, yaw, s }, i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(...at), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s * (0.86 + ((i * 7) % 5) * 0.07), s)))); if (j < 2) { const c = new THREE.Color(); list.forEach(({ at }, i) => im.setColorAt(i, j ? c.setHSL(0.53 + ((i * 5) % 7) * 0.014, 0.16 + ((i * 3) % 4) * 0.05, 0.62 + ((i * 11) % 6) * 0.06) : c.setHex(TINTS[Math.abs(Math.round(at[0] * 3 + at[2] * 7)) % TINTS.length]))); } im.receiveShadow = j < 2; im.frustumCulled = false; scene.add(im); }));
  }
}
