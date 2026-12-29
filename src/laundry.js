import * as THREE from 'three';
import { stain } from './contact.js';
import { HALL as H } from './hall.js';
import { keepIndoor, tagIndoor } from './indoor.js';
import { Builder, softRamp, toon } from './toon.js';
import { canvas, cloth, drape, weave } from './wafu.js';
import { block } from './walk.js';

// 洗濯室(東棟1階)の道具。アイロン台、棚と石けん、天井から下げた物干し。a: 廊下側の壁から、n: 部屋の中心から北へ
export function buildLaundry(scene) {
  const Y = H.floor, X = (a) => 22 + a, Z = (n) => -73.6 - 12 - n, o = { outline: false }, b = new Builder(), all = new Builder(), WOOD = 0x9a5f38, IRON = 0x3a4048, BRASS = 0xc9973a;
  const hang = (w, h, draw, seed, p, yaw = 0) => { const m = new THREE.Mesh(drape(1, w, h, seed), keepIndoor(cloth(canvas(256, Math.round(256 * h / w), (g, W, HH) => { draw(g, W, HH); weave(g, W, HH, 0.035); })))); m.position.set(...p); m.rotation.y = yaw; m.receiveShadow = true; tagIndoor(m); scene.add(m); };
  const linen = (stripe, bars = 2) => (g, W, h) => { g.fillStyle = '#f3efe6'; g.fillRect(0, 0, W, h); g.fillStyle = stripe; for (let i = 0; i < bars; i++) g.fillRect(0, h - 26 - i * 20, W, i ? 5 : 11); };
  { // アイロン台。原点は台の真ん中の床
    const S = new THREE.Shape(); S.moveTo(-0.68, -0.17); S.lineTo(0.3, -0.17); S.bezierCurveTo(0.52, -0.17, 0.7, -0.09, 0.7, 0); S.bezierCurveTo(0.7, 0.09, 0.52, 0.17, 0.3, 0.17); S.lineTo(-0.68, 0.17); S.closePath();
    const top = new THREE.ExtrudeGeometry(S, { depth: 0.03, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.016, bevelSegments: 4, curveSegments: 16 }).rotateX(-Math.PI / 2); b.add(top, 0xb9d3e8, { p: [0, 0.84, 0], ...o }); b.add(new THREE.ExtrudeGeometry(S, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2), WOOD, { p: [0, 0.812, 0], ...o });
    const leg = (x0, x1, z) => { const d = Math.hypot(x1 - x0, 0.81), g = new THREE.CylinderGeometry(0.016, 0.019, d, 12); b.add(g, WOOD, { p: [(x0 + x1) / 2, 0.405, z], r: [0, 0, Math.atan2(x0 - x1, 0.81)], ...o }); }; for (const s of [-1, 1]) { leg(-0.46, 0.34, s * 0.13); leg(0.46, -0.34, s * 0.1); }
    for (const [x, y] of [[-0.46, 0.03], [0.46, 0.03], [0, 0.41]]) b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10).rotateX(Math.PI / 2), y > 0.1 ? BRASS : WOOD, { p: [x, y, 0], ...o });
    const I = new THREE.Shape(); I.moveTo(-0.1, -0.055); I.bezierCurveTo(0.02, -0.065, 0.09, -0.03, 0.125, 0); I.bezierCurveTo(0.09, 0.03, 0.02, 0.065, -0.1, 0.055); I.closePath(); // 鉄のアイロン
    b.add(new THREE.ExtrudeGeometry(I, { depth: 0.05, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 12 }).rotateX(-Math.PI / 2), IRON, { p: [0.12, 0.894, 0.01], r: [0, 0.5, 0], ...o }); const c = Math.cos(0.5), s = Math.sin(0.5), at = (x) => [0.12 + x * c, 0.01 - x * s]; for (const x of [-0.065, 0.055]) { const [q, z] = at(x); b.cyl(0.006, 0.007, 0.07, BRASS, q, 0.985, z, 10, o); } { const [q, z] = at(-0.005); b.add(new THREE.CapsuleGeometry(0.0155, 0.12, 6, 14).rotateZ(Math.PI / 2), 0x5a2f1c, { p: [q, 1.026, z], r: [0, 0.5, 0], ...o }); }
    for (let i = 0; i < 4; i++) b.add(new THREE.CapsuleGeometry(0.017, 0.19, 6, 14).rotateX(Math.PI / 2).scale(7, 1, 1), [0xf4f0e6, 0xdbe6f0, 0xf4f0e6, 0xf2d9d6][i], { p: [-0.4, 0.905 + i * 0.033, 0.005], r: [0, 0.06 * (i % 2 ? 1 : -1), 0], ...o }); // たたんだ布
    const M = new THREE.Matrix4().makeRotationY(0).setPosition(X(2.45), Y, Z(2.2)); stain(b.parts.map((q) => [q.g, new THREE.Matrix4()]), [{ at: [X(2.45), Y, Z(2.2)] }]); for (const q of b.parts) { q.g.applyMatrix4(M); all.parts.push(q); } block(X(2.45), Z(2.2), 0.72, 0.22, Y); }
  { // 壁の棚。石けんの瓶とたたんだ布、下に前掛けと布を掛ける
    const y = Y + 1.72, z = Z(2.9) + 0.13, cx = X(2.45); all.box(1.7, 0.032, 0.24, WOOD, cx, y, z, o); all.box(1.7, 0.07, 0.02, WOOD, cx, y - 0.17, Z(2.9) + 0.02, o);
    for (const x of [-0.7, 0.7]) { all.box(0.026, 0.2, 0.026, WOOD, cx + x, y - 0.11, Z(2.9) + 0.024, o); const g = new THREE.TorusGeometry(0.17, 0.011, 8, 18, Math.PI / 2); all.add(g, WOOD, { p: [cx + x, y - 0.19, Z(2.9) + 0.21], r: [0, Math.PI / 2, 0], ...o }); }
    const jar = (x, r, h, c, lid) => { all.lathe([[0, 0], [r * 0.92, 0], [r, 0.01], [r, h * 0.72], [r * 0.92, h * 0.82], [r * 0.7, h * 0.87], [r * 0.7, h * 0.92], [0, h * 0.92]], c, cx + x, y + 0.016, z, 28, o); all.lathe([[0, h * 0.9], [r * 0.78, h * 0.9], [r * 0.78, h * 0.98], [r * 0.2, h], [r * 0.16, h * 1.06], [0, h * 1.08]], lid, cx + x, y + 0.016, z, 24, o); };
    jar(-0.7, 0.062, 0.2, 0xe8eef2, 0x9a6b42); jar(-0.54, 0.055, 0.17, 0xbfd4e2, 0x9a6b42); jar(-0.4, 0.05, 0.15, 0xf0e2c4, 0x9a6b42); jar(0.68, 0.045, 0.24, 0x5f8f86, BRASS);
    for (let i = 0; i < 3; i++) all.add(new THREE.CapsuleGeometry(0.02, 0.12, 6, 14).rotateX(Math.PI / 2).scale(6.4, 1, 1), [0xf4f0e6, 0xc9dcea, 0xf4f0e6][i], { p: [cx - 0.05, y + 0.038 + i * 0.039, z], ...o }); for (const [x, q, c, r] of [[0.3, 0, 0xf3e6c8, 0.2], [0.42, 0, 0xe9d3d0, -0.15], [0.36, 1, 0xd9e6d4, 0.5]]) all.add(new THREE.CapsuleGeometry(0.02, 0.05, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.8, 1.35), c, { p: [cx + x, y + 0.033 + q * 0.032, z + 0.01], r: [0, r, 0], ...o }); // 石けん
    for (const x of [-0.5, -0.16, 0.2, 0.54]) all.add(new THREE.CapsuleGeometry(0.009, 0.05, 4, 10).rotateX(Math.PI / 2 - 0.35), BRASS, { p: [cx + x, y - 0.165, Z(2.9) + 0.055], ...o });
    hang(0.34, 0.52, linen('#4f7fb0', 1), 3, [cx - 0.33, y - 0.17, Z(2.9) + 0.07]); hang(0.3, 0.42, linen('#b9606a', 2), 8, [cx + 0.37, y - 0.17, Z(2.9) + 0.07]); }
  { // 天井から滑車で下げた物干し。歩く頭の上に、敷布と枕の布を干す
    const y = Y + 2.95, x = X(3.3), top = Y + H.upper - 0.75; for (const dx of [-0.36, -0.12, 0.12, 0.36]) all.add(new THREE.CylinderGeometry(0.017, 0.017, 2.7, 12).rotateX(Math.PI / 2), 0xb98a58, { p: [x + dx, y, Z(-0.1)], ...o });
    for (const n of [-1.15, 0.95]) { all.box(0.86, 0.035, 0.045, IRON, x, y, Z(n), o); for (const s of [-1, 1]) all.add(new THREE.CylinderGeometry(0.006, 0.006, Math.hypot(0.38, 0.5), 8), 0xe6dcc4, { p: [x + s * 0.19, y + 0.25, Z(n)], r: [0, 0, s * Math.atan2(0.38, 0.5)], ...o }); all.cyl(0.007, 0.007, top - y - 0.5, 0xe6dcc4, x, (top + y + 0.5) / 2, Z(n), 8, o); all.cyl(0.05, 0.05, 0.03, IRON, x, top, Z(n), 16, o); }
    const Q = Math.PI / 2; hang(1.15, 1.05, linen('#4f7fb0', 3), 5, [x - 0.36, y + 0.012, Z(-0.6)], Q); hang(0.62, 0.7, linen('#c79a4a', 1), 11, [x - 0.36, y + 0.012, Z(0.55)], Q); hang(0.95, 0.95, linen('#b9606a', 2), 14, [x + 0.12, y + 0.012, Z(0.35)], Q); hang(0.6, 0.8, linen('#5f8f6a', 2), 19, [x + 0.36, y + 0.012, Z(-0.85)], Q); }
  const g = all.build({ outline: 0, cast: false, material: keepIndoor(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp })) }); tagIndoor(g); scene.add(g);
}
