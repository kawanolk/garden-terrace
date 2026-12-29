// 街灯。鋳物の柱と六角のランタンを形から作る。色は3本の帯の絵で塗り、模型の絵と同じ扱いにする(夜はガラスの明るい所が灯る)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI } = Math, PAINT = [0x2b2d33, 0x927440, 0xf3e2b8], IRON = 0, BRASS = 1, GLASS = 2; let made = null;
export function lamp() {
  if (!made) {
    const D = new Uint8Array(PAINT.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255, 255])), map = new THREE.DataTexture(D, 3, 1); map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
    const out = [], put = (g, c) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c + 0.5) / 3, 0.5); out.push(g); };
    const lathe = (P, n, c, flat = false) => { let g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n, n === 6 ? PI / 6 : 0); if (flat) { g = g.toNonIndexed(); g.computeVertexNormals(); const N = g.attributes.position.count; g.setIndex([...Array(N).keys()]); } put(g, c); };
    lathe([[0, 0], [0.2, 0], [0.2, 0.07], [0.175, 0.1], [0.175, 0.13]], 8, IRON, true); // 八角の台
    lathe([[0.165, 0.13], [0.165, 0.16], [0.13, 0.2], [0.115, 0.34], [0.128, 0.44], [0.105, 0.5], [0.07, 0.54]], 16, IRON); lathe([[0.07, 0.54], [0.092, 0.555], [0.092, 0.575], [0.066, 0.59]], 16, BRASS);
    lathe([[0.066, 0.59], [0.058, 0.8], [0.055, 1.06]], 12, IRON); lathe([[0.055, 1.06], [0.074, 1.075], [0.074, 1.1], [0.052, 1.115]], 14, BRASS); lathe([[0.052, 1.115], [0.046, 1.6], [0.04, 2.14]], 12, IRON);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, g = new THREE.CylinderGeometry(0.0085, 0.011, 1.0, 4, 1, true); g.translate(sin(a) * 0.047, 1.62, cos(a) * 0.047); put(g, IRON); } // 柱の縦の筋
    lathe([[0.04, 2.14], [0.068, 2.155], [0.068, 2.18], [0.04, 2.195]], 14, BRASS); lathe([[0.04, 2.195], [0.036, 2.27], [0.06, 2.33], [0.115, 2.4], [0.15, 2.43], [0.15, 2.46], [0.13, 2.46]], 14, IRON);
    { const g = new THREE.CylinderGeometry(0.013, 0.013, 0.52, 8); g.rotateZ(PI / 2); g.translate(0, 2.245, 0); put(g, IRON); for (const s of [-1, 1]) { const q = new THREE.SphereGeometry(0.026, 10, 8); q.translate(s * 0.27, 2.245, 0); put(q, BRASS); } } // はしごを掛ける横棒
    lathe([[0.132, 2.46], [0.2, 2.92]], 6, GLASS, true); lathe([[0.155, 2.445], [0.155, 2.485], [0.135, 2.485]], 6, IRON, true); lathe([[0.2, 2.89], [0.222, 2.89], [0.222, 2.925]], 6, IRON, true);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + PI / 6, g = new THREE.BoxGeometry(0.022, 0.462, 0.02); g.rotateX(0.147); g.translate(0, 2.69, 0.17); g.rotateY(a); put(g, IRON); const m = new THREE.BoxGeometry(0.16, 0.012, 0.012); m.translate(0, 2.74, 0.153); m.rotateY(a + PI / 6); put(m, IRON); const s = new THREE.ConeGeometry(0.014, 0.075, 6); s.translate(sin(a) * 0.245, 2.985, cos(a) * 0.245); put(s, BRASS); } // 桟と、軒の角の飾り
    lathe([[0.2, 2.92], [0.265, 2.92], [0.265, 2.95], [0.235, 2.97], [0.15, 3.05], [0.105, 3.12]], 6, IRON, true); lathe([[0.085, 3.11], [0.085, 3.165], [0.115, 3.175], [0.115, 3.19], [0.05, 3.235], [0.022, 3.26]], 14, IRON); lathe([[0.016, 3.25], [0.032, 3.275], [0.034, 3.295], [0.012, 3.325], [0, 3.36]], 12, BRASS);
    made = new THREE.Mesh(mergeGeometries(out), new THREE.MeshToonMaterial({ map }));
  }
  const g = new THREE.Group(); g.add(made.clone()); return g;
}
