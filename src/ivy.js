// 玄関わきのつるバラ。模型の植え込みから壁を伝って上がり、1階の軒の下に沿って左右へ伸びる。根もとは低い株で地面につなぐ
import * as THREE from 'three';
import { Builder, raise, toon, softRamp, rng } from './toon.js';
import { ask, early, job } from './crew.js';
import { Foliage, nature, raiseFoliage } from './garden.js';
const n = { outline: false }, W = -51.52, G = -0.58, ROSE = [0xffffff, 0xfff1ea, 0xf9d5dc], LEAF = [0x4f8f45, 0x5c9a4c, 0x3f7d3c, 0x6cad56];
const ivyShape = job('ivy', 60, () => {
  const b = new Builder(), fol = new Foliage(), rand = rng(4127), pick = () => ROSE[Math.floor(rand() * 3)];
  const grow = (P, r0, r1, bloom) => { const cv = new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))), k = Math.round(cv.getLength() / 0.11); b.add(new THREE.TubeGeometry(cv, 44, 0.02, 5), 0x6b4a34, n);
    for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, q = cv.getPoint(t), r = (r0 + (r1 - r0) * t) * (0.75 + rand() * 0.5); fol.ball(q.x + (rand() - 0.5) * r0, q.y + (rand() - 0.5) * r0, q.z + 0.03, r, LEAF[i % 4], { rand, density: 2.2, leaf: 0.5, core: false }); if (i % bloom === 0) fol.roses.push({ p: new THREE.Vector3(q.x + (rand() - 0.5) * r * 1.6, q.y + (rand() - 0.5) * r * 1.6, q.z + r + 0.04), d: new THREE.Vector3((rand() - 0.5) * 0.8, 0.25, 1).normalize(), s: 0.62 + rand() * 0.25, c: pick() }); } };
  grow([[3.35, 2.7, -49.7], [3.55, 3.4, -50.6], [3.75, 3.95, W], [3.68, 4.4, W], [3.95, 4.7, W], [4.7, 4.72, W + 0.12], [5.4, 4.8, W + 0.14], [6.2, 4.7, W], [6.9, 4.74, W]], 0.23, 0.12, 5); // 壁を上がり、軒の下を右へ
  grow([[3.5, 3.1, -50.2], [3.95, 3.7, W], [3.9, 4.6, W]], 0.24, 0.2, 4); grow([[6.75, 4.72, W], [6.86, 4.3, W], [6.76, 3.85, W], [6.84, 3.4, W]], 0.16, 0.07, 4); // 重ねの枝と、垂れる枝
  for (const [x, z, dx, r] of [[4.28, -49.75, 0.1, 0.05], [4.4, -49.35, -0.05, 0.042], [4.22, -48.95, 0.05, 0.046], [4.36, -49.95, 0.2, 0.036]]) { const cv = new THREE.CatmullRomCurve3([[x, G - 0.05, z], [x - 0.1, -0.15, z + 0.05], [3.85 + dx, 0.22, -49.35 + (z + 49.45) * 0.6], [3.5 + dx, 0.75, -49.2], [3.25 + dx, 1.5, -49.15]].map((q) => new THREE.Vector3(...q)));
    b.add(new THREE.TubeGeometry(cv, 24, r, 7), 0x5f4430, n); for (let i = 0; i < 9; i++) { const q = cv.getPoint(0.08 + i * 0.075), w = 0.17 + i * 0.024; fol.ball(q.x + (rand() - 0.5) * 0.16, q.y + 0.04, q.z + (rand() - 0.5) * 0.16, w * (0.8 + rand() * 0.4), [0x2f6530, 0x39743a, 0x2a5c2c][i % 3], { rand, density: 1.8, leaf: 0.55, core: false, roses: i % 3 === 1 ? 1 : 0, bloom: 0.8, flowers: ROSE }); } } // 根もとの茎。石段の脇の土から、植え込みへつなぐ
  if (!__MODELS__.includes('mansion')) for (const [x, y, z, r] of [[3.1, 2.05, -49.15, 0.8], [3.05, 2.75, -49.25, 0.62], [3.35, 3.15, -49.6, 0.45], [3.15, 1.35, -49.1, 0.6], [3.2, 0.8, -49.1, 0.42], [2.85, 2.3, -49.55, 0.6], [3.55, 2.3, -49.55, 0.55]]) fol.ball(x, y, z, r, LEAF[2], { rand, density: 1.7, leaf: 0.75 }); // 本館の模型が入っていないときは、植え込みもここで作る
  for (let i = 0; i < 34; i++) { const a = -0.7 + rand() * 2.3, u = -0.75 + rand() * 1.6, c = Math.sqrt(1 - Math.min(0.96, u * u)), d = new THREE.Vector3(Math.sin(a) * c, u, Math.cos(a) * c); fol.roses.push({ p: new THREE.Vector3(3.1 + d.x * (u < 0 ? 0.62 : 0.76), 2.05 + d.y * 1.35, -49.1 + d.z * 0.84), d: d.clone().setY(d.y * 0.5 + 0.15).normalize(), s: 0.85 + rand() * 0.35, c: pick() }); } // 植え込みの表面に咲く花
  for (const [x, z, r] of [[4.3, -48.55, 0.42], [4.6, -49.15, 0.4], [4.35, -49.75, 0.42], [3.9, -48.95, 0.5]]) fol.ball(x, G + r * 0.55, z, r, LEAF[2], { rand, squash: 0.85, density: 1.6, leaf: 0.6, roses: 5, bloom: 0.75, flowers: ROSE }); // 根もとの株
  return { stems: b.shape(), green: fol.shape() };
});
early(ivyShape);
export function buildIvy(scene) { ask(ivyShape).use(({ stems, green }) => scene.add(raise(stems, { outline: 0, material: nature(toon(0xffffff, { vertexColors: true, gradientMap: softRamp }), { tinted: false }) }), raiseFoliage(green))); }
