import * as THREE from 'three';
import { GROUND, nature, leafGeometry, leafMat, dropDepth, winterSwap } from './garden.js';
import { flock, rowsOf, toon, softRamp, rng } from './toon.js';
import { ask, job } from './crew.js';

// アジサイの株。小枝の葉でドームを作り、四枚の花びらの小花を集めた手まり形の花房を載せる
function floret() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2 + 0.3); const g = x.createRadialGradient(0, 0, 4, 0, 0, 60); g.addColorStop(0, '#b9c0b0'); g.addColorStop(0.25, '#e8e8f0'); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-34, -10, -36, -52, 0, -60); x.bezierCurveTo(36, -52, 34, -10, 0, 0); x.fill(); x.strokeStyle = 'rgba(90,90,130,.3)'; x.lineWidth = 2; x.stroke(); x.beginPath(); x.moveTo(0, -6); x.lineTo(0, -46); x.strokeStyle = 'rgba(110,110,150,.22)'; x.stroke(); x.restore(); }
  x.fillStyle = '#e9e3a8'; x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill();
  const im = x.getImageData(0, 0, 128, 128), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 0) d[i] = d[i + 1] = d[i + 2] = 215; x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const golden = (i, n) => { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
function headGeometry(r) {
  const P = [], N = [], U = [], C = [], I = [], n = 74, X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(0.1, 1, 0.2).normalize(), s = 0.47;
  for (let i = 0; i < n; i++) { const d = golden(i, n); if (d.y < -0.55) continue; const nn = d.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.35)).normalize(); X.crossVectors(up, nn).normalize(); Y.crossVectors(nn, X); const a = r() * 6.28, k = s * (0.9 + r() * 0.25), rr = 0.93 + r() * 0.1, b = P.length / 3, v = 0.84 + r() * 0.2 + d.y * 0.1;
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = u * Math.cos(a) - w * Math.sin(a), q = u * Math.sin(a) + w * Math.cos(a); P.push(d.x * rr + (X.x * p + Y.x * q) * k * 0.5, d.y * rr * 0.86 + (X.y * p + Y.y * q) * k * 0.5, d.z * rr + (X.z * p + Y.z * q) * k * 0.5); N.push(d.x, d.y, d.z); U.push((u + 1) / 2, (w + 1) / 2); C.push(v, v, v); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
// 冬に見える茎。根もとから花房へ弓なりに伸び、先に芽がつく
function canes(list) {
  const P = [], N = [], C = [], I = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), T = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.2, 0.93), lo = new THREE.Color(0x54402f), hi = new THREE.Color(0x9a7c5c), c = new THREE.Color(), S = 5;
  for (const [a, m, b, r0] of list) for (let i = 0; i <= S + 2; i++) { // 終わりの2段は芽
    const t = Math.min(1, i / S), u = 1 - t, w = i <= S ? r0 * (1 - 0.5 * t) : i === S + 1 ? r0 * 1.15 : 0.0005, base = P.length / 3; q.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(m, 2 * u * t).addScaledVector(b, t * t); T.set(0, 0, 0).addScaledVector(a, -u).addScaledVector(m, u - t).addScaledVector(b, t).normalize(); if (i > S) q.addScaledVector(T, r0 * (i === S + 1 ? 1.6 : 5));
    X.crossVectors(up, T).normalize(); Y.crossVectors(T, X); c.copy(lo).lerp(hi, t); for (let k = 0; k < 4; k++) { const h = k * Math.PI / 2, n = X.clone().multiplyScalar(Math.cos(h)).addScaledVector(Y, Math.sin(h)); P.push(q.x + n.x * w, q.y + n.y * w, q.z + n.z * w); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); if (i) { const d = base + k, e = base + (k + 1) % 4; I.push(d - 4, e, d, d - 4, e - 4, e); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const flowerShape = job('hydrangeas', 80, (list) => { // 葉、花房、株の芯の並べ方と、花房・芯・冬の茎の形
  const r = rng(1201), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Yv = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), c = new THREE.Color(), leaves = [], heads = [], cores = [], stems = [];
  const HUES = [[0.61, 0.62, 0.55], [0.645, 0.55, 0.6], [0.72, 0.46, 0.6], [0.585, 0.55, 0.62], [0.91, 0.55, 0.68]];
  for (const { at: [x, , z], s } of list) {
    const hue = HUES[Math.floor((0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.23)) * 4.99)], R = 0.66 * s, H = 0.6 * s; cores.push([x, z, R, H]);
    const nl = Math.round(105 * s * s + 25); for (let i = 0; i < nl; i++) { const d = golden(i, nl * 1.35); if (d.y < -0.12) continue; const k = 0.8 + r() * 0.26, n = d.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(0.8)).normalize(); leaves.push([p.clone().set(x + d.x * R * k, GROUND + 0.1 * s + d.y * H * k, z + d.z * R * k), n, 0.95 + r() * 0.5, c.setHSL(0.27 + r() * 0.035, 0.36 + r() * 0.1, 0.27 + r() * 0.1 + d.y * 0.06).clone()]); }
    const nh = Math.round(13 * s + 4), off = r() * 6.28; for (let i = 0; i < nh; i++) { const t = (i + 0.5) / nh, el = Math.asin(1 - t * 0.86) , a = i * 2.39996 + off, k = 1.02, d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), y0 = GROUND + 0.1 * s, w = (i * 0.618) % 1 - 0.5; stems.push([new THREE.Vector3(x + d.x * R * 0.2 + w * 0.06, GROUND - 0.03, z + d.z * R * 0.2 - w * 0.06), new THREE.Vector3(x + d.x * R * (0.5 + w * 0.3), y0 + d.y * H * 0.6 + 0.06, z + d.z * R * (0.5 - w * 0.3)), new THREE.Vector3(x + d.x * R * k, y0 + d.y * H * k, z + d.z * R * k), 0.009 * (0.85 + 0.3 * Math.abs(w))]); heads.push([new THREE.Vector3(x + d.x * R * k, GROUND + 0.1 * s + d.y * H * k, z + d.z * R * k), d.clone().setY(d.y + 0.6).normalize(), 0.15 + r() * 0.06, c.setHSL(hue[0] + (r() - 0.5) * 0.05, hue[1] + (r() - 0.5) * 0.1, hue[2] + (r() - 0.5) * 0.09).clone()]); }
  }
  const put = (g, l) => { const im = new THREE.InstancedMesh(g, undefined, l.length); l.forEach(([pos, n, s, col], i) => { Q.setFromUnitVectors(g.userData.up ? Yv : Z, n); Q.multiply(Q2.setFromAxisAngle(g.userData.up ? Yv : Z, r() * 6.28)); im.setMatrixAt(i, M.compose(pos, Q, p.set(s, s, s))); im.setColorAt(i, col); }); im.computeBoundingSphere(); return rowsOf(im); };
  const foliage = put(leafGeometry(0.34, 0.32, 0.05), leaves), head = headGeometry(r); head.userData.up = true; const blooms = put(head, heads);
  const ball = new THREE.SphereGeometry(1, 14, 9, 0, 6.2832, 0, 1.75), core = new THREE.InstancedMesh(ball, undefined, cores.length); cores.forEach(([x, z, R, H], i) => core.setMatrixAt(i, M.compose(p.set(x, GROUND + 0.06, z).clone(), Q.identity(), new THREE.Vector3(R * 0.84, H * 0.84, R * 0.84)))); core.computeBoundingSphere();
  return { foliage, head, blooms, ball, cores: rowsOf(core), canes: canes(stems) };
});
export function hydrangeas(scene, list) { ask(flowerShape, list.map(({ at, s }) => ({ at, s }))).use(({ foliage, head, blooms, ball, cores, canes }) => {
  const put = (g, m, rows) => { const im = flock(g, m, rows); im.receiveShadow = true; scene.add(im); return im; }; put(leafGeometry(0.34, 0.32, 0.05), leafMat(0.01, false, false, [1.01, 0]), foliage);
  const hm = nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, map: floret(), alphaTest: 0.4, gradientMap: softRamp }), { sway: 0.01, bloom: 'old', drop: [0.3, 0.8] }); hm.defines.NO_GLOSS = 1; hm.alphaToCoverage = true; { const im = put(head, hm, blooms); im.customDepthMaterial = dropDepth([0.3, 0.8]); winterSwap.cast.push(im); } // 夏の影は芯が落とし、冬は枯れた花房と茎が落とす
  const core = put(ball, nature(toon(0x24361a), { snowy: false, drop: [1.01, 0, 3.4] }), cores); core.castShadow = true; core.customDepthMaterial = dropDepth([1.01, 0, 3.4]);
  const cane = new THREE.Mesh(canes, nature(toon(0xffffff, { vertexColors: true }), { tinted: false })); cane.castShadow = true; cane.receiveShadow = true; cane.visible = false; winterSwap.bare.push(cane); scene.add(cane);
}); }
