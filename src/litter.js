import * as THREE from 'three';
import { GAZEBOS, GREENHOUSE as GH, GROUND, nature } from './garden.js';
import { LAKE } from './town.js';
import { flock, rng, rowsOf, softRamp, toon } from './toon.js';
import { ask, job } from './crew.js';
import { GINKGO, SPRING, STREAM } from './walk.js';

// 秋の落ち葉。イチョウは扇、楓は5つに裂けた葉、ほかの木は先のとがった葉を、木の下ほど多く散らす。1枚ずつ、秋が深まるにつれて増える
const near = (x, z) => { let m = 99; for (let i = 1; i < STREAM.length; i++) { const [ax, az] = STREAM[i - 1], [bx, bz] = STREAM[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return m; };
const dry = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 1.2 && near(x, z) > 1.9 && Math.hypot(x - SPRING.x, z - SPRING.z) > SPRING.r + 0.6 && !(Math.abs(x - GH.x) < GH.hx + 0.3 && Math.abs(z - GH.z) < GH.hz + 0.3) && !GAZEBOS.some((g) => Math.hypot(x - (g.x ?? g[0]), z - (g.z ?? g[1])) < 3.2);

// 葉1枚。ふちの点を中心から扇につなぎ、ふちを少し持ち上げて反らせる。pts: [x, z, 高さ, 明るさ]
function leaf(pts, stem, mid = 0.82) {
  const P = [], C = [], N = [], put = (x, y, z, k) => { P.push(x, y, z); C.push(k, k, k); N.push(-x * 0.35, 1, -z * 0.35); };
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; put(0, 0, 0, mid); put(a[0], a[2], a[1], a[3]); put(b[0], b[2], b[1], b[3]); }
  const w = 0.035; for (const [x, z] of [[-w, 0.1], [w, 0.1], [w * 0.7 + 0.08, -stem], [-w, 0.1], [w * 0.7 + 0.08, -stem], [-w * 0.7 + 0.08, -stem]]) put(x, 0.02, z, 0.6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const SHAPES = {
  fan: () => { const q = []; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, a = u * 1.28, r = (0.98 - 0.1 * u * u) * (i === 5 ? 0.72 : 1 + (i % 2 ? 0.05 : -0.03)); q.push([Math.sin(a) * r, Math.cos(a) * r, 0.05 + 0.26 * u * u, i === 5 ? 0.86 : 1.06]); } return leaf(q, 0.85, 0.78); },
  star: () => { const q = [], tip = [[-2.35, 0.5], [-1.25, 0.86], [0, 1.05], [1.25, 0.86], [2.35, 0.5]]; tip.forEach(([a, r], i) => { if (i) { const [b, s] = tip[i - 1], m = (a + b) / 2; q.push([Math.sin(m) * (r + s) * 0.19, Math.cos(m) * (r + s) * 0.19, 0.02, 0.84]); } for (const [d, k] of [[-0.17, 0.62], [0, 1], [0.17, 0.62]]) q.push([Math.sin(a + d) * r * k, Math.cos(a + d) * r * k, k > 0.9 ? 0.2 : 0.07, k > 0.9 ? 1.08 : 0.98]); }); return leaf(q, 0.7); },
  oval: () => { const q = []; for (const [x, z, y] of [[0, -0.62, 0], [-0.34, -0.3, 0.13], [-0.43, 0.1, 0.16], [-0.24, 0.52, 0.1], [0, 0.95, 0.16], [0.24, 0.52, 0.06], [0.43, 0.1, 0.1], [0.34, -0.3, 0.08], [0, -0.62, 0]]) q.push([x, z, y, x < 0 ? 0.92 : 1.07]); return leaf(q, 0.95, 0.88); },
};

const litterShape = job('litter', 200, (trees, edges) => { // 32m四方ごとの、葉の置き方と色の表。イチョウ、楓、ほかの木の順
  const r = rng(907), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
  const out = [], lay = (shape, list) => { const cells = new Map(); for (const q of list) { const k = `${Math.floor(q[0] / 32)},${Math.floor(q[2] / 32)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
    const g = SHAPES[shape](), tables = []; for (const l of cells.values()) { const im = new THREE.InstancedMesh(g, undefined, l.length); l.forEach(([x, y, z, s, col], i) => { const flip = r() < 0.3 ? Math.PI : 0; im.setMatrixAt(i, M.compose(V.set(x, y + (flip ? s * 0.2 : 0), z), Q.setFromEuler(E.set(flip + (r() - 0.5) * 0.3, r() * 6.283, (r() - 0.5) * 0.3, 'YXZ')), S.set(s * (0.88 + r() * 0.24), s * (0.7 + r() * 0.8), s))); im.setColorAt(i, col); }); im.computeBoundingSphere(); tables.push(rowsOf(im)); } out.push({ g, tables }); };
  const floor = () => GROUND + 0.034 + r() * 0.012;
  { const l = [], { x, z, r: R } = GINKGO, shade = () => c.setHex(r() < 0.84 ? 0xf2c230 : r() < 0.5 ? 0xd99a2a : 0xc8c84a).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.12).clone();
    for (let i = 0; i < 3400; i++) { const d = R + 0.1 + Math.pow(r(), 1.45) * 7.6, a = r() * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d * 0.9; if (Math.hypot(X - x, Z - z) < R + 0.1 || !dry(X, Z)) continue; l.push([X, floor(), Z, 0.048 + r() * 0.034, shade()]); }
    for (let i = 0; i < 90; i++) { const d = R - 0.28 + r() * 0.3, a = r() * 6.283; l.push([x + Math.cos(a) * d, GROUND + 0.507, z + Math.sin(a) * d, 0.048 + r() * 0.03, shade()]); } // 腰掛けの石の上
    lay('fan', l); }
  { const l = []; for (const { at: [x, , z], s = 1 } of trees.maple) for (let i = 0; i < 420; i++) { const d = 0.4 + Math.pow(r(), 0.8) * 3.6 * (Array.isArray(s) ? s[0] : s), a = r() * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (dry(X, Z)) l.push([X, floor(), Z, 0.062 + r() * 0.04, c.setHex([0xc8321e, 0xdd5a22, 0xa82418, 0xe08a2c][Math.min(3, (r() * 4.4) | 0)]).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08).clone()]); } lay('star', l); }
  { const l = [], one = ([x, , z], s, n) => { for (let i = 0; i < n; i++) { const d = 0.35 + Math.sqrt(r()) * 2.7 * s, a = r() * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (dry(X, Z)) l.push([X, floor(), Z, 0.066 + r() * 0.045, c.setScalar(0.85 + r() * 0.3).clone()]); } };
    for (const t of trees.garden) one(t.at, t.s, Math.round(125 * t.s)); for (const t of edges) one(t.at, Array.isArray(t.s) ? t.s[0] : t.s, 80); lay('oval', l); }
  return out;
});
export function buildLitter(scene, trees, edges) {
  const skin = (warm) => { const m = nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp }), { snowy: false }), base = m.onBeforeCompile, key = m.customProgramCacheKey(); m.defines.NO_GLOSS = 1;
    m.onBeforeCompile = (s, q) => { base(s, q); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uSeason;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= step(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 4375.85), smoothstep(0.08, 0.95, uSeason.x) * 1.001); // 1枚ずつ増える');
      if (warm) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float n = clamp(sNoise(vSP.xz * 0.16 + 3.7) + (sNoise(vSP.xz * 5.3) - 0.5) * 0.45, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(0.86, 0.6, 0.12), mix(vec3(0.82, 0.34, 0.08), vec3(0.6, 0.12, 0.07), smoothstep(0.55, 0.8, n)), smoothstep(0.3, 0.5, n)); } // 真上の木の紅葉とそろえる`); };
    m.customProgramCacheKey = () => key + 'litter' + warm; return m; };
  const group = new THREE.Group(), spots = (l) => l.map(({ at, s }) => ({ at, s }));
  ask(litterShape, { garden: spots(trees.garden), maple: spots(trees.maple) }, spots(edges)).use((sorts) => sorts.forEach(({ g, tables }, i) => { const mat = skin(i === 2); for (const q of tables) { const im = flock(g, mat, q); im.receiveShadow = true; group.add(im); } }));
  // 遠くの葉は見えないので描かない
  group.cull = (p) => { for (const m of group.children) { const b = m.boundingSphere; m.visible = b.center.distanceTo(p) < b.radius + 42; } };
  scene.add(group); return group;
}
