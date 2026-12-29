import * as THREE from 'three';
import { softRamp, toon } from './toon.js';
import { nature } from './garden.js';
import { stuff } from './stuff.js';

// 本館の模型(mansion.glb)が入っていないときの、簡単な屋根と壁。模型を外した版でも、本館に屋根や壁の穴ができないようにする
const SLATE = new THREE.Color(0x7488b4), box = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; // 上から見て、手前の左から時計と逆回り
// 塔の丸い側。手前は半円、奥は四角。上の四角へは、中心から見た向きをそろえてつなぐ
const drum = (cx, cz, r, back, half, top) => { const lo = [], hi = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * (1 - i / 28), c = Math.cos(a), s = Math.sin(a), k = half / Math.max(Math.abs(c), Math.abs(s)); lo.push([cx + c * r, cz + s * r]); hi.push([cx + c * k, top + s * k]); } lo.push([cx + r, back], [cx - r, back]); hi.push([cx + half, top - half], [cx - half, top - half]); return [lo, hi]; };
export function bareHouse(scene) {
  const stone = nature(toon(0xcdbf9f, { gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false }), add = (g, mat, name) => { const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; scene.add(m); };
  const wall = (x0, x1, y0, y1, z, d, doors = []) => { const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((q) => new THREE.Vector2(...q))); for (const [w, a, b] of doors) { const h = new THREE.Path(); h.moveTo(-w, a); h.lineTo(-w, b); h.absarc(0, b, w, Math.PI, 0, true); h.lineTo(w, a); h.closePath(); s.holes.push(h); } add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, z), stone, 'barewall'); };
  wall(-10.4, 10.4, -0.6, 10.95, -52.4, 0.15, [[1.3, 0.3, 2.6], [1.3, 5.4, 7.9]]); wall(-3.05, 3.05, 5.35, 10.95, -50.95, 0.2, [[1.3, 5.4, 7.7]]); // 正面の壁と、バルコニーの奥の張り出し。どちらも扉の所を開ける
  for (const x of [-3.05, 2.9]) wall(x, x + 0.15, 5.35, 10.95, -52.3, 1.5); wall(-10.4, -10.15, -0.6, 10.95, -52.3, 4.5); // 張り出しの横と、左の塔の内側
  const P = [], N = [], T = [], C = [], flat = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const quad = (p, q, r, s, far) => { // p→q が軒、s→r が上の辺。石板の絵は1mを単位に張る
    n.crossVectors(b.copy(q).sub(p), c.copy(s).sub(p)).normalize(); const u = b.normalize().clone(), v = n.clone().cross(u), at = (w) => [far + a.copy(w).sub(p).dot(u), a.copy(w).sub(p).dot(v)];
    for (const w of [p, q, r, p, r, s]) { P.push(w.x, w.y, w.z); N.push(n.x, n.y, n.z); T.push(...at(w)); C.push(SLATE.r, SLATE.g, SLATE.b); }
  };
  const loft = (lo, y0, hi, y1, cap) => {
    let far = 0; for (let i = 0; i < lo.length; i++) { const j = (i + 1) % lo.length, v = ([x, z], y) => new THREE.Vector3(x, y, z), p = v(lo[i], y0), q = v(lo[j], y0); quad(p, q, v(hi[j], y1), v(hi[i], y1), far); far += p.distanceTo(q); }
    const edge = new THREE.Shape(lo.map(([x, z]) => new THREE.Vector2(x, -z))), rim = new THREE.ExtrudeGeometry(edge, { depth: 0.16, bevelEnabled: false }); flat.push(rim.rotateX(-Math.PI / 2).translate(0, y0 - 0.16, 0)); // 軒の下の縁
    if (cap) flat.push(new THREE.ShapeGeometry(new THREE.Shape(hi.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y1, 0)); // 平らな屋上
  };
  loft(box(-10.9, 10.9, -62.7, -52.1), 11, box(-9, 9, -60.1, -54.6), 15.95); // 中央。上は屋上の台がふさぐ
  loft(box(-3, 3, -55.5, -51.3), 13.4, box(-1.2, 1.2, -54.6, -51.9), 15.9, true); // 飾り破風の裏
  for (const s of [-1, 1]) { const X = (p, q) => [Math.min(s * p, s * q), Math.max(s * p, s * q)]; loft(box(...X(10.3, 18.95), -64.7, -53.9), 10.97, box(...X(12.3, 16.7), -62.4, -54.1), 16.02, true); } // 両翼
  loft(box(-19.1, -10.05, -54.3, -47.45), 10.95, box(-16.1, -13.06, -53.67, -50.63), 17.5, true); // 左の四角い塔
  loft(...((q) => [q[0], 10.95, q[1], 17.5])(drum(14.55, -51.43, 4.95, -54.3, 1.52, -52.15)), true); // 右の丸い塔
  const tex = stuff('slate'); tex.repeat.set(1 / 2.4, 1 / 2.8); const g = new THREE.BufferGeometry(); for (const [k, A, w] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(A, w));
  const lead = nature(toon(0x5a6783, { gradientMap: softRamp }), { tinted: false });
  for (const m of [new THREE.Mesh(g, nature(new THREE.MeshToonMaterial({ vertexColors: true, map: tex, gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false })), ...flat.map((f) => new THREE.Mesh(f, lead))]) { m.name = 'bareroof'; m.castShadow = m.receiveShadow = true; scene.add(m); }
}
