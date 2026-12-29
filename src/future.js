import * as THREE from 'three';
import { Builder, neonMat, shared, toon, rng } from './toon.js';
import { GROUND, nature } from './garden.js';
import { HALL as H } from './hall.js';
import { material } from './props.js';
import { tagIndoor } from './indoor.js';

// 街を走る高架のモノレール
const HP = Math.PI / 2, F = H.floor;
async function model(loader, id, axis, size, garden, def = {}) { // 正面を+Z、足元の中心を原点にそろえる
  const src = (await loader.loadAsync(`${import.meta.env.BASE_URL}models/${id}.glb`)).scene, g = new THREE.Group(); src.rotation.y = -HP + (def.turn || 0); g.add(src); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), k = size / s[axis], parts = [];
  src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale.setScalar(k); g.updateMatrixWorld(true);
  src.traverse((o) => { if (o.isMesh) parts.push({ geo: o.geometry, mat: material(o.material.map, { neon: true, ...def }, garden), m: o.matrixWorld.clone() }); });
  return { parts, single() { const r = new THREE.Group(); for (const p of parts) { const m = new THREE.Mesh(p.geo, p.mat); m.matrixAutoUpdate = false; m.matrix.copy(p.m); m.castShadow = !!def.cast; m.receiveShadow = true; r.add(m); } return r; } };
}

const holoMat = (color, opacity) => neonMat(color, 1, { transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
function hologram(kind, r) {
  const g = new THREE.Group(), spin = new THREE.Group(), cy = holoMat(0x49d8ff, 0.5), gold = holoMat(0xffcf7a, 0.75), thin = holoMat(0x8fe9ff, 0.1); g.add(spin); spin.position.y = r * 1.5;
  const ring = (R, t, mat, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 6, 72).rotateX(HP), mat); m.rotation.set(rx, 0, rz); spin.add(m); return m; };
  if (kind === 0) { // 地球儀
    const w = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(r * 0.72, 2)), new THREE.LineBasicMaterial({ color: 0x56dcff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); spin.add(w, new THREE.Mesh(new THREE.SphereGeometry(r * 0.7, 32, 20), thin));
    ring(r, 0.008, gold, 0.4); ring(r * 1.12, 0.006, cy, -0.3, 0.5);
  } else { // 花びらが開く結晶
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(r * (0.5 - k * 0.1), 10, 6, 0, 1.9, 0.4, 1.9), k === 2 ? gold : thin), q = new THREE.Group(); p.scale.set(0.8, 1, 0.5); p.position.set(0, r * 0.1 * k, r * (0.42 - k * 0.14)); p.rotation.set(0.75 - k * 0.3, -0.95, 0); q.add(p); q.rotation.y = i * 1.047 + k * 0.5; spin.add(q); }
    spin.add(new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.16), gold)); ring(r * 0.95, 0.007, cy, 0.15); ring(r * 1.08, 0.005, gold, -0.2, 0.2);
  }
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.28, r * 1.1, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.time }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ float a = (1.0 - vUv.y) * 0.22 * (0.75 + 0.25 * sin(vUv.y * 60.0 - uTime * 5.0)); gl_FragColor = vec4(vec3(0.25, 0.8, 1.0) * a, 1.0); }' }));
  cone.position.y = r * 0.55; g.add(cone); g.userData.tick = (t) => { spin.rotation.y = t * 0.45; spin.position.y = r * 1.5 + Math.sin(t * 1.3) * 0.03; }; return g;
}

function track(scene, z, y) { // 高架の軌道
  const b = new Builder(), nl = new Builder(), L = 340, o = { outline: false };
  b.box(L, 0.7, 8.4, 0xf2f5f9, 0, y - 0.35, z, o); b.box(L, 0.5, 0.25, 0xffffff, 0, y + 0.2, z - 4.2, o); b.box(L, 0.5, 0.25, 0xffffff, 0, y + 0.2, z + 4.2, o); for (const s of [-1, 1]) { nl.box(L, 0.1, 0.06, 0xffffff, 0, y - 0.1, z + s * 4.33, o); b.box(L, 0.09, 0.3, 0xd9b56a, 0, y + 0.47, z + s * 4.2, o); }
  for (let x = -169; x < 170; x += 26) { b.box(1.1, y - GROUND, 1.5, 0xe6ebf1, x, (y + GROUND) / 2 - 0.4, z, o); b.box(1.3, 0.7, 6.4, 0xf2f5f9, x, y - 0.95, z, o); nl.box(0.1, y - 3, 1.54, 0xffffff, x, (y + GROUND) / 2, z, o); }
  scene.add(b.build({ outline: 0, material: nature(toon(0xffffff, { vertexColors: true })) }), nl.build({ outline: 0, cast: false, receive: false, material: neonMat() }));
}

export async function loadFuture(loader, scene, garden) {
  const ticks = [], rand = rng(5), one = (p, make) => p.then(make);
  const put = (o, x, y, z, yaw = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; scene.add(o); if (o.userData.tick) ticks.push(o.userData.tick); return o; };
  return { update() { for (const f of ticks) f(shared.time.value); } };
}
