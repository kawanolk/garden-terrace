import * as THREE from 'three';
import './softshadow.js';
import { misty } from './haze.js';
import { OK, skyU, SKYU } from './oklch.js';
export { oklch } from './oklch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 陰影のグラデーション。境目をやわらかく見せる
function makeRamp(lo, a, b) {
  const data = new Uint8Array(64).map((_, i) => { const t = Math.min(1, Math.max(0, (i / 63 - a) / (b - a))); return Math.round((lo + (1 - lo) * t * t * (3 - 2 * t)) * 255); });
  const tex = new THREE.DataTexture(data, 64, 1, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}
export const ramp = makeRamp(0.42, 0.42, 0.72);
export const softRamp = makeRamp(0.68, 0.4, 0.75);

// 影と光の色づくり。式はoklch.jsにあり、水・ガラス・空も同じものを使う
THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader.replace('void main() {', `${OK}
void main() {`).replace('#include <opaque_fragment>', `
  {
    vec3 kA = max(diffuseColor.rgb, vec3(0.002)); vec3 kSun = vec3(1.0, 0.9, 0.74), kSky = vec3(0.6, 0.66, 0.9); float kLit, kAmt = 1.0;
    #if NUM_HEMI_LIGHTS > 0
      kSky = hemisphereLights[0].skyColor;
    #endif
    #if defined(INDOOR_ROOM) || NUM_DIR_LIGHTS == 0
      kLit = smoothstep(0.02, 0.3, dot(reflectedLight.directDiffuse, vec3(0.333)) / dot(kA, vec3(0.333))); kAmt = 0.55; // 室内は灯りの当たり方で決め、控えめにする
    #else
      kSun = directionalLights[0].color; kLit = clamp(dot(reflectedLight.directDiffuse, vec3(0.333)) * PI / max(dot(kA * kSun, vec3(0.333)), 1e-4), 0.0, 1.0);
    #endif
    outgoingLight = oklchLight(outgoingLight - totalEmissiveRadiance, kLit, kSun, kSky, kAmt) + totalEmissiveRadiance;
  }
  #include <opaque_fragment>`);

// 艶。色から金・白磁・ガラスを見分け、空や灯りの映り込みと鋭いハイライト、輪郭の光を重ねる
THREE.ShaderLib.toon.fragmentShader = THREE.ShaderLib.toon.fragmentShader.replace('#include <opaque_fragment>', `
  #ifndef NO_GLOSS
  {
    vec3 gN = normalize(normal), gV = normalize(vViewPosition), gR = inverseTransformDirection(reflect(-gV, gN), viewMatrix), gW = inverseTransformDirection(gN, viewMatrix);
    vec3 gA = sqrt(clamp(diffuseColor.rgb, 0.0, 1.0)); float gMx = max(gA.r, max(gA.g, gA.b)), gMn = min(gA.r, min(gA.g, gA.b)), gS = (gMx - gMn) / (gMx + 0.001), gQ = gA.g / (gA.r + 0.001);
    float gold = smoothstep(0.4, 0.5, gS) * smoothstep(0.58, 0.7, gA.r) * smoothstep(0.72, 0.78, gQ) * smoothstep(0.97, 0.91, gQ);
    float glaze = smoothstep(0.78, 0.92, gMn), pane = smoothstep(0.14, 0.3, gA.b - gA.r) * step(gA.g, gA.b * 1.08);
    #ifdef HAS_PANE
      pane = gPaneMask; glaze *= 1.0 - pane; gold *= 1.0 - pane;
    #endif
    float nv = clamp(dot(gN, gV), 0.0, 1.0), fr = pow(1.0 - nv, 4.0);
    vec3 gSky = vec3(0.5), gGnd = vec3(0.3);
    #if NUM_HEMI_LIGHTS > 0
      gSky = hemisphereLights[0].skyColor / PI; gGnd = hemisphereLights[0].groundColor / PI;
    #endif
    #ifdef INDOOR_ROOM
      gSky = gSky * uInSky + uInWarm * 1.1; gGnd = uInWarm * 0.9;
    #endif
    float band = smoothstep(0.22, 0.3, gR.y) * smoothstep(0.62, 0.5, gR.y) * (0.65 + 0.35 * sin(atan(gR.z, gR.x) * 4.0));
    vec3 gE = mix(gGnd * 0.45, gSky, smoothstep(-0.12, 0.22, gR.y)) + gSky * band * 1.1;
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(0.333)) / (dot(diffuseColor.rgb, vec3(0.333)) * 0.22 + 0.01), 0.0, 1.0); vec3 sp = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      #ifndef INDOOR_ROOM
        sp = directionalLights[0].color * smoothstep(0.35, 0.75, pow(max(dot(gN, normalize(directionalLights[0].direction + gV)), 0.0), 90.0)) * lit * 0.55;
      #endif
    #endif
    #if defined(INDOOR_ROOM) && NUM_POINT_LIGHTS > 0
      sp = vec3(1.0, 0.9, 0.72) * smoothstep(0.35, 0.8, pow(max(dot(gN, normalize(normalize(pointLights[0].position + vViewPosition) + gV)), 0.0), 70.0)) * 0.6;
    #endif
    outgoingLight = mix(outgoingLight, diffuseColor.rgb * (gE * 2.3 + 0.1) + vec3(1.0, 0.86, 0.55) * sp * 1.5, gold * 0.85);
    #ifdef HAS_PANE
      if (pane > 0.004) { // 窓ガラス。映る空も、日なたと影の色もOKLCHで決める
        vec3 gP = gE, gSunC = vec3(1.0, 0.9, 0.74); float gAmt = 0.55;
        #if NUM_DIR_LIGHTS > 0 && !defined(INDOOR_ROOM)
          gSunC = directionalLights[0].color; gAmt = 1.0;
          #ifdef USE_FOG
            gP = mix(gGnd * 0.45, fromOklab(skyLab(uHazeLow.rgb, uHazeMid.rgb, uHazeTop.rgb, gR.y)) * 0.55, smoothstep(-0.12, 0.1, gR.y)) + gSky * band * 0.7;
          #endif
        #endif
        outgoingLight = mix(outgoingLight, outgoingLight * (1.0 - 0.5 * fr) + oklchLight(gP, lit, gSunC, gSky, gAmt) * (0.1 + 0.75 * fr) + sp, pane);
      }
    #else
      outgoingLight = mix(outgoingLight, outgoingLight * 0.72 + gE * (0.28 + 0.6 * fr) + sp, pane * 0.75);
    #endif
    outgoingLight += glaze * (gE * (0.02 + 0.3 * fr) + sp * 0.4);
    outgoingLight += gSky * smoothstep(0.55, 1.0, 1.0 - nv) * smoothstep(-0.3, 0.5, gW.y) * 0.16 * (0.35 + 0.65 * lit);
  }
  #endif
  #ifdef INDOOR_ROOM
    { float pk = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (pk > 0.52) outgoingLight *= (0.52 + 0.4 * (1.0 - exp(-(pk - 0.52) / 0.4))) / pk; } // 室内の明るい所はなだらかに抑えて、白い柱や手すりの形を残す
  #else
    outgoingLight = min(outgoingLight, vec3(1.45, 1.4, 1.3)); // 灯りのすぐそばでも白く飛ばさない
  #endif
  #include <opaque_fragment>`);

export const shared = { time: { value: 0 }, wind: { value: 1 } };

export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts });
}

// 裏面を少し膨らませて描く輪郭線。スキニングにも対応する
export function outlineMaterial(width = 0.012, color = 0x3a2c38, fromOrigin = false) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWidth = { value: width };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWidth;\nattribute vec3 smoothNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat4 im = mat4(1.0);
          #ifdef USE_INSTANCING
            im = instanceMatrix;
          #endif
          float camDist = length((modelViewMatrix * im * vec4(${fromOrigin ? 'vec3(0.0)' : 'position'}, 1.0)).xyz);
          transformed += normalize(smoothNormal) * uWidth * clamp(camDist * 0.16, 0.35, 3.2);
        }`);
  };
  m.customProgramCacheKey = () => `outline${fromOrigin}`;
  return m;
}

// 同じ位置の頂点の法線を平均し、角で輪郭線が割れないようにする
export function addSmoothNormals(geo) {
  const flat = (a) => { if (a.itemSize === 3 && !a.isInterleavedBufferAttribute && !a.normalized) return a.array; const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } return o; };
  const c = geo.attributes.position.count, P = flat(geo.attributes.position), N = flat(geo.attributes.normal);
  let size = 16; while (size < c * 2) size *= 2; // 位置を0.5mm刻みの整数にして引く表。文字の鍵より5倍ほど速い
  const slot = new Int32Array(size).fill(-1), key = new Int32Array(c * 3), acc = new Float64Array(c * 3), id = new Int32Array(c); let used = 0;
  for (let i = 0; i < c * 3; i += 3) {
    const x = Math.round(P[i] * 2000) | 0, y = Math.round(P[i + 1] * 2000) | 0, z = Math.round(P[i + 2] * 2000) | 0;
    let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ (h >>> 15)) & (size - 1);
    let k; while ((k = slot[h]) >= 0 && (key[k] !== x || key[k + 1] !== y || key[k + 2] !== z)) h = (h + 1) & (size - 1);
    if (k < 0) { k = slot[h] = used; used += 3; key[k] = x; key[k + 1] = y; key[k + 2] = z; }
    id[i / 3] = k; acc[k] += N[i]; acc[k + 1] += N[i + 1]; acc[k + 2] += N[i + 2];
  }
  const out = new Float32Array(c * 3);
  for (let i = 0; i < c; i++) { const k = id[i], l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1; out[i * 3] = acc[k] / l; out[i * 3 + 1] = acc[k + 1] / l; out[i * 3 + 2] = acc[k + 2] / l; }
  geo.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
  return geo;
}

// 色ちがいの板が同じ面に重なると、どちらが手前か決まらず、カメラが動くたびにちらつく。重なりを見つけて、小さいほうの面を0.4mmずつ手前へ出す
function untie(parts) {
  const planes = new Map();
  parts.forEach(({ g }, i) => {
    const p = g.attributes.position.array, k = g.attributes.color.array, hue = `${k[0]},${k[1]},${k[2]}`;
    for (let t = 0; t < p.length; t += 9) {
      const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2], wx = p[t + 6] - p[t], wy = p[t + 7] - p[t + 1], wz = p[t + 8] - p[t + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, all = nx * nx + ny * ny + nz * nz; if (all < 1e-13 || Math.max(nx * nx, ny * ny, nz * nz) < all * 0.9996) continue; // 明らかに斜めの面は、正確に測らずに飛ばす
      const l = Math.hypot(nx, ny, nz), far = 0.9999 * l, ax = l < 1e-6 ? -1 : Math.abs(nx) > far ? 0 : Math.abs(ny) > far ? 1 : Math.abs(nz) > far ? 2 : -1; if (ax < 0) continue; // 軸に沿った面だけを見る
      const d = p[t + ax], s = (ax ? ax > 1 ? nz : ny : nx) > 0 ? 1 : -1, id = Math.round(d * 4321) * 6 + ax * 2 + (s > 0), a = ax ? 0 : 1, b = ax === 2 ? 1 : 2; let on = planes.get(id); if (!on) planes.set(id, on = new Map());
      let f = on.get(i); if (!f) on.set(i, f = { i, hue, d, s, ax, area: 0, rank: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, tri: [], under: [] }); f.area += l; f.tri.push([p[t + a], p[t + b], p[t + 3 + a], p[t + 3 + b], p[t + 6 + a], p[t + 6 + b]]);
      for (let v = t; v < t + 9; v += 3) { f.x0 = Math.min(f.x0, p[v + a]); f.x1 = Math.max(f.x1, p[v + a]); f.y0 = Math.min(f.y0, p[v + b]); f.y1 = Math.max(f.y1, p[v + b]); }
    }
  });
  const side = (x, y, v, i, j) => (x - v[j]) * (v[i + 1] - v[j + 1]) - (v[i] - v[j]) * (y - v[j + 1]), inside = (x, y, f) => f.tri.some((v) => { const a = side(x, y, v, 0, 2), b = side(x, y, v, 2, 4), c = side(x, y, v, 4, 0); return (a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0); });
  for (const on of planes.values()) {
    if (on.size < 2) continue; const F = [...on.values()].sort((a, b) => a.x0 - b.x0); let hit = false;
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length && F[j].x0 < F[i].x1 - 1e-4; j++) {
      const A = F[i], B = F[j], x0 = B.x0, x1 = Math.min(A.x1, B.x1), y0 = Math.max(A.y0, B.y0), y1 = Math.min(A.y1, B.y1); if (A.hue === B.hue || y1 - y0 < 1e-4) continue;
      find: for (let u = 0.5; u < 6; u++) for (let v = 0.5; v < 6; v++) { const x = x0 + (x1 - x0) * u / 6, y = y0 + (y1 - y0) * (v + 0.13) / 6.3; if (inside(x, y, A) && inside(x, y, B)) { const [big, small] = A.area > B.area || (A.area === B.area && A.i < B.i) ? [A, B] : [B, A]; small.under.push(big); hit = true; break find; } }
    }
    if (!hit) continue; F.sort((a, b) => b.area - a.area || a.i - b.i);
    for (const f of F) { for (const u of f.under) f.rank = Math.max(f.rank, u.rank + 1); if (!f.rank) continue; const p = parts[f.i].g.attributes.position.array; for (let v = f.ax; v < p.length; v += 3) if (Math.abs(p[v] - f.d) < 2e-4) p[v] += f.s * 0.0004 * f.rank; }
  }
}

// 多数の部品を色つきで1つのメッシュにまとめる
const xM = new THREE.Matrix4(), xN = new THREE.Matrix3(), xP = new THREE.Vector3(), xS = new THREE.Vector3(), xQ = new THREE.Quaternion(), xE = new THREE.Euler(), xC = new THREE.Color();
const plain3 = (a) => a.array instanceof Float32Array && a.itemSize === 3 && !a.isInterleavedBufferAttribute;
// 形を動かした写しを作り、三角形1つごとに頂点を持つ形へほどく。使い回されている頂点は1回だけ動かす(計算の順は three.js と同じなので、値も同じ)
function moved(geo, M) {
  const g = new THREE.BufferGeometry(), I = geo.index?.array, e = M.elements, n = xN.getNormalMatrix(M).elements;
  for (const [k, a] of Object.entries(geo.attributes)) {
    if (k !== 'position' && k !== 'normal') continue; const A = a.array, m = a.count * 3, T = new Float32Array(m);
    if (k === 'position') for (let i = 0; i < m; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); T[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; T[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; T[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; }
    else for (let i = 0; i < m; i += 3) { const a = A[i], b = A[i + 1], c = A[i + 2], x = n[0] * a + n[3] * b + n[6] * c, y = n[1] * a + n[4] * b + n[7] * c, z = n[2] * a + n[5] * b + n[8] * c, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); T[i] = x * l; T[i + 1] = y * l; T[i + 2] = z * l; }
    let O = T; if (I) { O = new Float32Array(I.length * 3); for (let i = 0, o = 0; i < I.length; i++) { const q = I[i] * 3; O[o++] = T[q]; O[o++] = T[q + 1]; O[o++] = T[q + 2]; } } g.setAttribute(k, new THREE.BufferAttribute(O, 3));
  }
  return g;
}
export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], outline = true } = {}) {
    xM.compose(xP.set(...p), xQ.setFromEuler(xE.set(r[0], r[1], r[2], r[3] ?? 'XYZ')), typeof s === 'number' ? xS.set(s, s, s) : xS.set(...s)); let g;
    if (plain3(geo.attributes.position) && (!geo.attributes.normal || plain3(geo.attributes.normal))) g = moved(geo, xM); else { g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(xM); }
    const { r: R, g: G, b: B } = xC.set(color), col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) { col[i] = R; col[i + 1] = G; col[i + 2] = B; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // 輪郭線用の向きは、輪郭線を描くと決まってから build() で作る
    this.parts.push({ g, outline });
    return this;
  }
  box(w, h, d, color, x, y, z, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, { p: [x, y, z], ...o }); }
  cyl(rt, rb, h, color, x, y, z, seg = 16, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, { p: [x, y, z], ...o }); }
  ball(r, color, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, 16, 12), color, { p: [x, y, z], ...o }); }
  lathe(pts, color, x, y, z, seg = 24, o = {}) {
    return this.add(new THREE.LatheGeometry(pts.map((a) => new THREE.Vector2(...a)), seg), color, { p: [x, y, z], ...o });
  }
  // 形だけを作る(g: 本体、line: 輪郭線)。裏でも動く。場面に置けるようにするのは raise()
  shape(outline = 0) {
    const outs = outline ? this.parts.filter((q) => q.outline).map((q) => q.g) : [], smooth = outs.map((g) => { const a = addSmoothNormals(g).attributes.smoothNormal; g.deleteAttribute('smoothNormal'); return a; }); // 重なりをずらす前の形で作る
    untie(this.parts); const g = mergeGeometries(this.parts.map((q) => q.g)); let line = null;
    if (outs.length) { outs.forEach((q, i) => q.setAttribute('smoothNormal', smooth[i])); line = mergeGeometries(outs); }
    return { g, line };
  }
  build(o = {}) { return raise(this.shape(o.outline ?? 0.01), o); }
}
export function raise({ g, line }, { outline = 0.01, cast = true, receive = true, material } = {}) {
  const group = new THREE.Group(), mesh = new THREE.Mesh(g, material || toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  mesh.castShadow = cast; mesh.receiveShadow = receive; group.add(mesh); if (line) group.add(new THREE.Mesh(line, outlineMaterial(outline)));
  return group;
}

// 同じ形をたくさん並べた物を、置き方(M)と色(C)の表で受け渡す。rowsOf で表にし、flock で並べる。three.js にまかせると、作るたびに全部をいったん初期値で埋めるので遅い
export const rowsOf = (im) => ({ n: im.count, M: im.instanceMatrix.array, C: im.instanceColor?.array ?? null, ball: im.boundingSphere && [...im.boundingSphere.center, im.boundingSphere.radius] });
export function flock(geo, mat, { n, M, C, ball }) {
  const im = new THREE.InstancedMesh(geo, mat, 0); im.count = n; im.instanceMatrix = new THREE.InstancedBufferAttribute(M, 16); if (C) im.instanceColor = new THREE.InstancedBufferAttribute(C, 3);
  if (ball) im.boundingSphere = new THREE.Sphere(new THREE.Vector3(ball[0], ball[1], ball[2]), ball[3]); return im;
}

// 決まった並びの乱数（読み込むたびに庭が変わらないようにする）
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 光のライン。昼は控えめに、夜は強く光る
export const neonPower = { value: 1 };
const neons = [];
// 細い光のラインは、昼は目立たない白い間接照明として扱う
export function neonMat(color = 0xfff0d8, gain = 0.8, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...opts }); neons.push({ m, base: new THREE.Color(color), gain }); return m;
}
// 夜、奥の明かりが布を透けて見える(のれん)
const cloths = []; export function backlit(m, gain = 0.85) { m.emissiveMap = m.map; m.emissive = new THREE.Color(0, 0, 0); cloths.push({ m, gain }); return m; }
export function setNeon(v) { neonPower.value = v; for (const { m, gain } of cloths) m.emissive.setRGB(1, 0.8, 0.58).multiplyScalar(Math.max(0, v - 0.95) * gain); for (const { m, base, gain } of neons) m.color.copy(base).multiplyScalar(v * gain); }
// 透けるガラス板。正面からは向こうが見え、斜めから見るほど空が映り込む
export const glassMat = (color = 0xa9e2f2, opacity = 0.26) => misty(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...skyU, uColor: { value: new THREE.Color(color) }, uOp: { value: opacity } },
  vertexShader: 'varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `${SKYU} uniform vec3 uColor; uniform float uOp; varying vec3 vN, vW;
    ${OK}
    void main(){
      vec3 V = normalize(cameraPosition - vW), n = normalize(vN); n *= sign(dot(n, V) + 1e-4); float nv = clamp(dot(n, V), 0.0, 1.0), fr = pow(1.0 - nv, 3.0); vec3 Rf = reflect(-V, n);
      vec3 sky = fromOklab(skyLab(uLow, uMid, uTop, Rf.y)); float k = fract((vW.x + vW.z) * 0.22 + vW.y * 0.5 + Rf.x * 0.35), sheen = smoothstep(0.0, 0.06, k) * smoothstep(0.3, 0.12, k) * 0.6 + smoothstep(0.55, 0.58, k) * smoothstep(0.66, 0.62, k) * 0.35; // 斜めに走る光沢
      float lit = uLit * smoothstep(0.05, 0.75, abs(dot(n, uDir))); vec3 body = oklchLight(uColor * uLight, lit, uSun, uAmb, 1.0); // 日の当たる面は日の色へ、当たらない面は青紫へ
      gl_FragColor = vec4(mix(body, sky, 0.25 + 0.7 * fr) + sheen * uLight * 0.2, clamp(uOp * 0.45 + fr * 0.6 + sheen * 0.1, 0.0, 0.9));
      #include <colorspace_fragment>
    }`,
}));
