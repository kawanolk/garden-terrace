import * as THREE from 'three';
import { misty } from './haze.js';
import { OK, skyU, SKYU } from './oklch.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, nature, snow } from './garden.js';
import { FBM, TURF } from './grounds.js';
import { UNWEIGH } from './edges.js';
import { flock, rowsOf, toon, softRamp, shared, rng } from './toon.js';
import { ask, job } from './crew.js';

// 池と小川。地面を掘った底、深さで変わる水の色、まわりの木や空の映り込み、岸の石と水草
export const LEVEL = GROUND - 0.2;

// ---------- 映り込み。池の上から見た周囲を小さな立方体の絵に撮っておき、光が変わったときだけ撮り直す ----------
const probes = [];
export function probe(x, y, z, R) {
  const rt = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.3, 520, rt); cam.position.set(x, y, z);
  const p = { rt, cam, face: 0, left: 0, hide: [], u: { uEnv: { value: rt.texture }, uC: { value: new THREE.Vector4(x, y, z, R) } } }; probes.push(p); return p;
}
export const refresh = (n = 6) => { for (const p of probes) p.left = Math.max(p.left, n); };
export function tickProbes(renderer, scene, count = 1) { // 1コマに1面ずつ
  for (; count--;) {
    const p = probes.filter((q) => q.left > 0).sort((a, b) => b.left - a.left)[0]; if (!p) return;
    if (p.cam.coordinateSystem !== renderer.coordinateSystem) { p.cam.coordinateSystem = renderer.coordinateSystem; p.cam.updateCoordinateSystem(); }
    p.cam.updateMatrixWorld(); const auto = renderer.shadowMap.autoUpdate, was = p.hide.map((o) => o.visible); renderer.shadowMap.autoUpdate = false; p.hide.forEach((o) => { o.visible = false; });
    p.rt.texture.generateMipmaps = p.left === 1; renderer.setRenderTarget(p.rt, p.face); renderer.render(scene, p.cam.children[p.face]); renderer.setRenderTarget(null);
    p.hide.forEach((o, i) => { o.visible = was[i]; }); renderer.shadowMap.autoUpdate = auto; p.face = (p.face + 1) % 6; p.left--;
  }
}

const NOISE = `float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 vnd(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0); float a = h1(i), b = h1(i + vec2(1, 0)), c = h1(i + vec2(0, 1)), d = h1(i + 1.0); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }`;
// depthは「水深(m)をdに、岸からの近さをsに入れる」GLSL。flowは流れる向きと速さ
export function pondMat(pr, depth, { flow = 'vec2(0.0)', deep = [0.018, 0.062, 0.052], shallow = [0.13, 0.215, 0.135], clear = 1.0, rough = 1.0, vary = '', vertex = '' } = {}) {
  return misty(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...pr.u, ...skyU, uTime: shared.time, uWind: shared.wind, uSnow: snow },
    vertexShader: `varying vec3 vW; ${vary} void main(){ ${vertex} vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform samplerCube uEnv; uniform vec4 uC; uniform float uTime, uWind, uSnow; ${SKYU} varying vec3 vW; ${vary}
      ${OK}
      ${UNWEIGH}
      ${NOISE}
      void main(){
        float d = 1.0, s = 0.0; { ${depth} }
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz, fl = ${flow};
        float px = max(length(dFdx(p)), length(dFdy(p))); // 遠くでは細かい波を消し、ちらつかせない
        vec2 g = vnd(p * 0.55 + vec2(uTime * 0.12, -uTime * 0.09) - fl * uTime * 0.5).yz * 0.55 * smoothstep(1.2, 0.3, px)
          + vnd(p * 1.7 + vec2(-uTime * 0.22, uTime * 0.17) - fl * uTime * 1.6).yz * 0.42 * smoothstep(0.42, 0.1, px)
          + vnd(p * 4.6 + vec2(uTime * 0.35, uTime * 0.41) - fl * uTime * 4.4).yz * 0.3 * smoothstep(0.16, 0.035, px);
        vec3 n = normalize(vec3(-g.x * 0.055 * ${rough.toFixed(2)} * uWind, 1.0, -g.y * 0.055 * ${rough.toFixed(2)} * uWind));
        vec3 R = reflect(-V, n); R.y = max(R.y, 0.015); R = normalize(R);
        vec3 o = vW - uC.xyz; float b = dot(o, R), q = b * b - dot(o, o) + uC.w * uC.w; vec3 E = o + R * (-b + sqrt(max(q, 0.0))); // 木立の距離にある球へ当てて、映る位置を合わせる
        vec3 sky = unweigh(textureLod(uEnv, E, clamp(px * 14.0, 0.0, 2.5)));
        float nv = clamp(dot(n, V), 0.0, 1.0), F = 0.035 + 0.965 * pow(1.0 - nv, 4.2); F = min(F, 0.88);
        float path = d / max(nv * 0.6 + 0.4, 0.4), ab = 1.0 - exp(-path * 2.1 / ${clear.toFixed(2)});
        vec3 light = uLight; float dp = 1.0 - exp(-d * 1.7 / ${clear.toFixed(2)}), lit = uLit * clamp((1.0 - 0.75 * dp) * (0.75 + (dot(n, uDir) - uDir.y) * 5.0), 0.0, 1.0); // 浅い所と日に向いた波は日なた、深い所は影として色を決める
        vec3 body = oklchLight(okMix(vec3(${shallow.map((v) => v.toFixed(3))}), vec3(${deep.map((v) => v.toFixed(3))}), dp) * light, lit, uSun, uAmb, 1.0);
        float sp = pow(max(dot(reflect(-V, normalize(n + vec3(g.x, 0.0, g.y) * -0.02)), normalize(uDir)), 0.0), 420.0); vec3 spark = uSun * sp * 2.2;
        float lap = smoothstep(0.055, 0.0, abs(d - 0.05 - 0.022 * sin(uTime * 0.9 + p.x * 1.3 + p.y * 0.9))) * smoothstep(0.35, 0.65, vnd(p * 3.1 + uTime * 0.1).x) * 0.22 * smoothstep(0.1, 0.02, px); // 岸に寄せる細い波
        float A = 1.0 - (1.0 - ab) * (1.0 - F); vec3 col = (body * ab * (1.0 - F) + sky * F) / max(A, 0.001); vec3 foamC = oklchLight(light * 0.62, 0.5 + 0.5 * lit, uSun, uAmb, 1.0); col = mix(col, foamC, lap); A = max(A, lap);
        #ifdef FOAM
          { vec2 fq = vL + (vnd(p * 1.3).yz) * 0.12; // 流れに沿った長さと幅で測る
             float f = smoothstep(0.66, 0.86, vnd(vec2(fq.x * 1.5 - uTime * 1.3, fq.y * 5.0)).x * 0.55 + vnd(vec2(fq.x * 4.2 - uTime * 3.2, fq.y * 11.0)).x * 0.5) * smoothstep(0.1, 0.02, px) * smoothstep(0.35, 0.8, vnd(vec2(vL.x * 0.35, 3.0)).x) * 0.8; col = mix(col, foamC * 1.13, f * 0.6); A = max(A, f * 0.6); }
        #endif
        gl_FragColor = vec4(col + spark, clamp(A + sp, 0.0, 1.0) * smoothstep(0.0, 0.035, d));
        #include <colorspace_fragment>
      }`,
  }));
}

// ---------- 掘った底と岸 ----------
// ringsは中心から外への[半径の割合, 高さ]。outlineは角度から半径
export function basin(outline, cx, cz, rings, seg = 128, cap = null) { // cap: その場所の高さの上限。小川の口で岸を低くする
  const P = [], I = []; rings.forEach(([k, y, add = 0], i) => { for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, r = outline(a) * k + add; const X = cx + Math.cos(a) * r, Z = cz + Math.sin(a) * r; P.push(X, cap ? Math.min(y, cap(X, Z)) : y, Z); if (i && j) { const q = i * (seg + 1) + j; I.push(q - seg - 2, q - 1, q - seg - 1, q - 1, q, q - seg - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I.reverse()); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } return g;
}
export function bankMat() { // 草の縁から湿った土、小石、沈んだ泥へ
  const m = nature(new THREE.MeshToonMaterial({ gradientMap: softRamp, side: THREE.DoubleSide })), base = m.onBeforeCompile; m.defines.NO_GLOSS = 1;
  m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('uSnow * smoothstep(0.25, 0.6, vWN.y)', `uSnow * smoothstep(${LEVEL.toFixed(3)}, ${(LEVEL + 0.06).toFixed(3)}, vSP.y) * smoothstep(0.25, 0.6, vWN.y)`).replace('void main() {', `${FBM}\n${TURF}\nvoid main() {`).replace('#include <color_fragment>', `{
      vec2 p = vSP.xz; float h = vSP.y - (${LEVEL.toFixed(3)}), n = sNoise(p * 2.3) * 0.6 + sNoise(p * 6.1) * 0.4, st = sNoise(p * 9.0), st2 = sNoise(p * 15.0 + 4.0);
      vec3 grass = turf(p, 0.05) / 1.3 * (0.85 + 0.3 * n), soil = mix(vec3(0.17, 0.115, 0.065), vec3(0.3, 0.225, 0.14), n), peb = mix(vec3(0.22, 0.2, 0.165), vec3(0.5, 0.46, 0.39), st) * (0.75 + 0.4 * st2), mud = vec3(0.12, 0.13, 0.08);
      vec3 c = mix(peb, mud, smoothstep(-0.1, -0.75, h)); c = mix(c, soil, smoothstep(-0.02, 0.05, h + (n - 0.5) * 0.08)); c = mix(c, grass, smoothstep(0.09, 0.15, h + (n - 0.5) * 0.12)); c *= mix(0.62, 1.0, smoothstep(0.0, 0.07, h)); // 水に濡れた所は暗い
      diffuseColor.rgb = c * mix(1.25, 1.06, smoothstep(0.1, 0.17, h)); }
      #include <color_fragment>`); };
  const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'bank'; return m;
}
export const disc = (outline, cx, cz, y, seg = 128) => { const P = [cx, y, cz], I = []; for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, r = outline(a); P.push(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r); if (j) I.push(0, j + 1, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };

// ---------- 岸の石 ----------
function stone(seed) {
  let g = new THREE.IcosahedronGeometry(1, 4); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position, v = new THREE.Vector3(), r = rng(seed), cuts = Array.from({ length: 13 }, () => { const u = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - u * u); return [new THREE.Vector3(k * Math.cos(a), u, k * Math.sin(a)), 0.52 + r() * 0.34]; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const q = v.dot(n) - d; if (q > 0) v.addScaledVector(n, -q * 0.97); } const k = 1 + 0.035 * Math.sin(v.x * 7 + seed) * Math.sin(v.z * 8 + seed) + 0.02 * Math.sin(v.y * 15 + v.x * 11); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } // 平らな割れ面のある丸石
  g.computeVertexNormals(); return g;
}
function stoneSkin() {
  const m = nature(toon(0xffffff, { gradientMap: softRamp })), base = m.onBeforeCompile; m.defines.NO_GLOSS = 1;
  m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('uSnow * smoothstep(0.25, 0.6, vWN.y)', `uSnow * smoothstep(${LEVEL.toFixed(3)}, ${(LEVEL + 0.05).toFixed(3)}, vSP.y) * smoothstep(0.25, 0.6, vWN.y)`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vSP; float n = sNoise(q.xz * 3.7 + q.y * 5.1), f = sNoise(q.xz * 17.0 + q.y * 13.0), wet = smoothstep(0.1, 0.0, q.y - (${LEVEL.toFixed(3)}));
        diffuseColor.rgb *= 0.74 + 0.3 * n + 0.2 * f; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.22, 0.07) * (0.7 + 0.6 * f), smoothstep(0.55, 0.9, vWN.y) * smoothstep(0.45, 0.7, n) * 0.75); diffuseColor.rgb *= 1.0 - 0.45 * wet; }`); };
  const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'stone'; return m;
}
const rockShape = job('rocks', 60, (list) => {
  const r = rng(91), kinds = [3, 17, 29, 41].map(stone), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), c = new THREE.Color();
  return kinds.map((g, k) => { const l = list.filter((_, i) => i % 4 === k); if (!l.length) return null; const im = new THREE.InstancedMesh(g, undefined, l.length);
    l.forEach(([x, y, z, s, f = 0.6], i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4)), new THREE.Vector3(s * (0.9 + r() * 0.5), s * f, s * (0.8 + r() * 0.4)))); im.setColorAt(i, c.setHSL(0.085 + r() * 0.05, 0.05 + r() * 0.09, 0.4 + r() * 0.15)); });
    im.computeBoundingSphere(); return { g, rows: rowsOf(im) }; });
});
export function rocks(scene, list) { // [x, y, z, 大きさ, つぶれ具合]
  ask(rockShape, list).use((kinds) => { const mat = stoneSkin(); for (const q of kinds) { if (!q) continue; const im = flock(q.g, mat, q.rows); im.castShadow = im.receiveShadow = true; scene.add(im); } });
}

// ---------- 水草 ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function paint(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(q, p.getX(i), p.getY(i), p.getZ(i)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function reedClump(seed, h, n, flower) { const petals = [], D = [], mark = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set(f(p.getY(i)), i * 4); g.setAttribute('reed', new THREE.BufferAttribute(a, 4)); return g; }; // 細長い葉を株にする。がまの穂か、菖蒲の花をつける
  const r = rng(seed), P = [], N = [], C = [], c = new THREE.Color(), a0 = new THREE.Color(0x3f6b2c), a1 = new THREE.Color(0xa7bf62);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.22, H = h * (0.6 + r() * 0.45), lean = 0.12 + r() * 0.4, w = 0.013 + r() * 0.008, x0 = Math.cos(a) * d, z0 = Math.sin(a) * d, dx = Math.cos(a + (r() - 0.5)), dz = Math.sin(a + (r() - 0.5)), S = 6, pts = [], kind = (i * 0.618 + 0.31) % 1;
    for (let k = 0; k <= S; k++) { const t = k / S; pts.push([x0 + dx * lean * t * t * H, H * t * (1 - 0.16 * lean * t * t), z0 + dz * lean * t * t * H, w * (1 - t * t) + 0.0015, t]); }
    for (let k = 0; k < S; k++) { const A = pts[k], B = pts[k + 1], q = [[A, -1], [A, 1], [B, 1], [A, -1], [B, 1], [B, -1]]; for (const [p, s] of q) { P.push(p[0] - dz * p[3] * s, p[1], p[2] + dx * p[3] * s); N.push(dx * 0.4, 0.8, dz * 0.4); c.copy(a0).lerp(a1, p[4]); C.push(c.r, c.g, c.b); D.push(x0, z0, kind, p[4]); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('reed', new THREE.Float32BufferAttribute(D, 4)); const parts = [g];
  const add = (q, f, k = () => [0, 0, 2, 0]) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); parts.push(mark(paint(q, f), k)); };
  if (flower === 'cattail') for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(), d = 0.12, y = h * (0.86 + r() * 0.2); add(new THREE.CylinderGeometry(0.004, 0.006, y, 4).translate(Math.cos(a) * d, y / 2, Math.sin(a) * d), (c) => c.set(0x6f8a3f)); add(new THREE.CapsuleGeometry(0.018, 0.13, 3, 7).translate(Math.cos(a) * d, y, Math.sin(a) * d), (c) => c.set(0x6a4428)); }
  if (flower === 'iris') for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), d = 0.1 + r() * 0.1, y = h * (0.75 + r() * 0.25), x = Math.cos(a) * d, z = Math.sin(a) * d; add(new THREE.CylinderGeometry(0.004, 0.005, y, 4).translate(x, y / 2, z), (c) => c.set(0x5c8436), (Y) => [x, z, i % 2 ? 0.2 : 0.75, Y / y]);
    for (let k = 0; k < 6; k++) { const up = k % 2, q = new THREE.SphereGeometry(0.05, 6, 4); q.scale(0.55, 0.16, 1); q.translate(0, 0, 0.045); q.rotateX(up ? -1.05 : 0.5); q.rotateY(k * 1.047); q.translate(x, y + 0.02, z); add(q, (c, X, Y, Z) => c.set(up ? 0x8f7fd6 : 0x6f5cc4).lerp(new THREE.Color(0xf6e08a), Math.max(0, 1 - Math.hypot(X - x, Z - z) / 0.035) * 0.8)); petals.push(parts.pop()); } }
  return { leaf: mergeGeometries(parts), petal: petals.length ? mergeGeometries(petals) : null };
}
function lilyPad(seed) { const r = rng(seed), S = 26, P = [0, 0, 0], I = [], C = [0.3, 0.42, 0.13]; for (let i = 0; i <= S; i++) { const a = 0.16 + (i / S) * (6.283 - 0.32), k = 1 + 0.025 * Math.sin(a * 7 + seed); P.push(Math.cos(a) * k, 0.022 + 0.012 * Math.sin(a * 5 + seed), Math.sin(a) * k); const v = i % 2 ? 0.9 : 1.06; C.push(0.14 * v, 0.27 * v, 0.075 * v); if (i) I.push(0, i + 1, i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); void r; return g; }
function lilyFlower() { const gs = []; for (const [n, tilt, len, col] of [[9, 0.32, 1, 0xf3a9c0], [8, 0.75, 0.86, 0xfbd3de], [6, 1.15, 0.66, 0xfff2f2]]) for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(0.5, 6, 5).toNonIndexed(); g.scale(0.36, 0.1, 1); g.translate(0, 0, 0.5); g.scale(len, len, len); g.rotateX(-tilt); g.rotateY((i / n) * 6.283 + tilt); g.deleteAttribute('uv'); gs.push(paint(g, (c, x, y, z) => c.set(col).lerp(new THREE.Color(0xffffff), Math.min(0.5, Math.hypot(x, z) * 0.45)))); }
  const s = new THREE.SphereGeometry(0.17, 8, 6).toNonIndexed(); s.translate(0, 0.14, 0); s.deleteAttribute('uv'); gs.push(paint(s, (c) => c.set(0xf3bf3c))); return mergeGeometries(gs); }

const reedShape = job('reeds', 80, (reeds, lilies, level) => {
  const r = rng(57), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V3(0, 1, 0), inst = (g, list, tint) => { if (!list.length) return null; const im = new THREE.InstancedMesh(g, undefined, list.length), c = new THREE.Color(); list.forEach(([x, y, z, s], i) => { im.setMatrixAt(i, M.compose(V3(x, y, z), Q.setFromAxisAngle(up, r() * 6.283), V3(s, s, s))); im.setColorAt(i, tint(c)); }); im.computeBoundingSphere(); im.boundingSphere.radius += 1; return { g, rows: rowsOf(im) }; };
  const green = (c) => c.setHSL(0, 0, 0.8 + r() * 0.35);
  const clumps = [[0, 1.5, 34, 'cattail'], [1, 0.85, 26, 'iris'], [2, 1.15, 30, null], [3, 0.4, 34, null], [4, 0.42, 30, 'iris']].map(([k, h, n, fl]) => { const l = reeds.filter((q) => q[4] === k); if (!l.length) return null; const { leaf, petal } = reedClump(11 + k * 7, h, n, fl); return { ...inst(leaf, l, green), petal }; });
  const pads = [], fl = []; for (const [x, z, n, spread] of lilies) for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, s = 0.13 + r() * 0.17, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (pads.some((q) => Math.hypot(q[0] - X, q[2] - Z) < (q[3] + s) * 0.86)) continue; pads.push([X, level + 0.004 + r() * 0.006, Z, s]); if (r() < 0.16) fl.push([X + s * 0.5, level + 0.03, Z, 0.1 + r() * 0.05]); }
  return { clumps, pads: inst(lilyPad(3), pads, green), blooms: inst(lilyFlower(), fl, (c) => c.setHSL(r() < 0.5 ? 0.94 : 0.12, 0.3, 0.93)) };
});
export function plants(scene, { reeds = [], lilies = [], level = LEVEL }) { ask(reedShape, reeds, lilies, level).use(({ clumps, pads, blooms }) => {
  const skin = (o) => nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, gradientMap: softRamp }), o), dull = (m) => { m.defines.NO_GLOSS = 1; return m; }, put = (g, m, rows) => { const im = flock(g, m, rows); im.receiveShadow = true; scene.add(im); return im; };
  for (const q of clumps) { if (!q) continue; const im = put(q.g, dull(skin({ sway: 0.06, reed: true })), q.rows); im.castShadow = true;
    if (q.petal) { const f = put(q.petal, dull(skin({ sway: 0.06, early: true })), { ...q.rows, C: null }); f.instanceMatrix = im.instanceMatrix; f.boundingSphere = im.boundingSphere; } } // 菖蒲の花は初夏だけ
  const float = { bloom: true, snowy: false, drop: [1.01, 0] }; if (pads) put(pads.g, skin(float), pads.rows).renderOrder = 3; if (blooms) put(blooms.g, dull(skin(float)), blooms.rows).renderOrder = 3;
}); }
