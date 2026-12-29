// 離れた木と生け垣は、葉1枚を4面から2面にする。違いは中央の折れだけで、離れると見分けがつかない。頂点の並びは同じ物を使い回す
import * as THREE from 'three';
const FULL = [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4], FLAT = [0, 2, 5, 0, 5, 3], made = new Map(), list = []; // leafGeometry(garden.js)の面の並び
function flat(g) {
  if (made.has(g)) return made.get(g); const I = g.index?.array, n = I ? I.length / 12 : 0; let ok = n >= 8 && Number.isInteger(n);
  for (let j = 0; ok && j < n; j++) { const o = I[j * 12]; for (let m = 0; m < 12; m++) if (I[j * 12 + m] !== o + FULL[m]) { ok = false; break; } }
  let f = null; if (ok) { const J = new I.constructor(n * 6); for (let j = 0; j < n; j++) for (let m = 0; m < 6; m++) J[j * 6 + m] = I[j * 12] + FLAT[m]; f = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(new THREE.BufferAttribute(J, 1)); f.boundingBox = g.boundingBox; f.boundingSphere = g.boundingSphere; }
  made.set(g, f); return f;
}
export const lod = { near: 17, list };
export function leafLod(cells) { for (const c of cells) for (const { o } of c.items) { const f = flat(o.geometry); if (f) list.push({ o, box: c.box, full: o.geometry, flat: f, far: false }); } return list.length; }
let tick = 0;
export function thin(camera, now) { if (lod.off || (!now && ++tick % 6)) return; for (const q of list) { const d = q.box.distanceToPoint(camera.position), far = d > lod.near + (q.far ? 0 : 3); if (far !== q.far) { q.far = far; q.o.geometry = far ? q.flat : q.full; } } }
