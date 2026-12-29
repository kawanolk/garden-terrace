import * as THREE from 'three';
import createModule from './wasm/estate.mjs';
import { SHOPS, FRONT } from './shops.js';
import { early, job } from './crew.js';

// 建物の形と歩ける範囲はC++(cpp/estate.cpp)が作る。ここでは受け取ってthree.jsの形に直すだけ
export const PART = { ext: 0, int: 1, glass: 2, roof: 3 };
export const loadEstate = job('estate', 250, async () => {
  const m = await createModule();
  for (const q of SHOPS) m._add_shop(q.s * FRONT, q.z, 0, 1, q.s, 0, q.w, q.d, q.split, q.e0, q.e1, q.wall, q.front, q.awn, q.floor, q.int, q.wain, q.roof, q.noren); // 門の外の店
  m._build();
  const read = (ptr, n) => m.HEAPF32.slice(ptr >> 2, (ptr >> 2) + n);
  const geo = Object.values(PART).map((i) => {
    const n = m._mesh_n(i), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(read(m._mesh_p(i), n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(read(m._mesh_nm(i), n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(read(m._mesh_c(i), n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(read(m._mesh_uv(i), n * 2), 2)); return g;
  });
  const rows = (a, k) => Array.from({ length: a.length / k }, (_, i) => Array.from(a.subarray(i * k, i * k + k)));
  return { geo, areas: rows(read(m._areas(), m._area_n() * 8), 8), solids: rows(read(m._solids(), m._solid_n() * 6), 6) };
});

early(loadEstate);

// 受け取った形に素材をつけて置く。外まわりは日が当たり雪も積もる。室内は空の明るさと灯りだけで照らす
import { toon, softRamp, glassMat } from './toon.js';
import { nature } from './garden.js';
import { indoor, keepIndoor } from './indoor.js';
import { damask, parquet } from './hall.js';
import { RUG } from './rug.js';
import { stuff } from './stuff.js';
import { GALLERY, SURF } from './surfaces.js';
function rooms() { // 棟の部屋の面。uの千の位で壁紙(1)・床(2)・腰板(3)を読み分けて模様をつける。店の面は0のまま
  const m = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), paper = { value: damask('#ffffff', '#e6e0da') }, wood = { value: parquet() };
  m.onBeforeCompile = (s) => {
    s.uniforms.uPaper = paper; s.uniforms.uWood = wood;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPU; varying float vTag, vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = position.z > 30.0 ? -0.44 : uv.y > 5.4 ? 5.5 : 0.46; vTag = floor((uv.x + 500.0) / 1000.0); vPU = vec2(uv.x - vTag * 1000.0, uv.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#define HAS_PANE\nfloat gPaneMask = 0.0;\n#include <common>\nuniform sampler2D uPaper, uWood; varying vec2 vPU; varying float vTag, vFl;' + RUG + SURF).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 tp = texture2D(uPaper, vPU / vec2(0.52, 0.78)).rgb, tw = texture2D(uWood, vPU / 1.7).rgb; float h = vPU.y - (vPU.y < 5.4 && vFl > 5.0 ? 0.46 : vFl);
        if (vTag > 0.5 && vTag < 1.5) { // 壁紙は部屋の色で3種を使い分ける。暖色は唐草、青や紫は縦縞、緑は小さな散らし
          float warm = vColor.r - vColor.b, px = fwidth(vPU.x) + 0.004, s = abs(fract(vPU.x / 0.3) - 0.5) * 0.3, stripe = mix(1.0, 0.93, smoothstep(px, -px, s - 0.075)) * mix(1.0, 0.86, smoothstep(px, 0.0, abs(s - 0.098) - 0.002));
          vec2 q = vPU / 0.26; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = fract(q) - 0.5; float a = atan(f.y, f.x), sprig = mix(1.0, 0.86, smoothstep(0.03, -0.03, length(f) - 0.12 * (0.55 + 0.45 * abs(cos(a * 2.5)))));
          diffuseColor.rgb *= warm < 0.04 ? vec3(stripe) : vColor.g > vColor.r ? vec3(sprig) : tp; }
        else if (vTag > 1.5 && vTag < 2.5) diffuseColor.rgb = tw;
        else if (vTag > 5.5 && vTag < 11.5 || vTag > 14.5) diffuseColor.rgb = surf(vTag, vPU, h, diffuseColor.rgb); // 砂壁・板・畳・石・タイル
        else if (vTag > 13.5) diffuseColor.rgb = braid(vPU, vec2(1.85, 1.6), diffuseColor.rgb); // 編んだ円い敷物
        else if (vTag > 12.5) diffuseColor.rgb = trellis(vPU, vec2(1.9, 1.8), diffuseColor.rgb);
        else if (vTag > 4.5) diffuseColor.rgb = rug(vPU, vec2(1.9, 1.8), diffuseColor.rgb, step(11.5, vTag)); // 敷物
        else if (vTag > 2.5 && vTag < 3.5) { // 腰板。四角い枠を並べ、上の線に光、下の線に陰を置く
          float px = max(fwidth(vPU.x), fwidth(vPU.y)) + 0.004, c = (fract(vPU.x / 0.92) - 0.5) * 0.92; vec2 q = abs(vec2(c, h - 0.52)) - vec2(0.36, 0.28); float d = max(q.x, q.y);
          float line = smoothstep(px + 0.008, 0.004, abs(d)), up = step(0.0, h - 0.52); diffuseColor.rgb *= 1.35 * mix(1.0, 0.86, smoothstep(px, 0.0, d)) * mix(1.0, mix(0.55, 1.7, up), line * 0.7);
          diffuseColor.rgb *= mix(1.0, 1.35, smoothstep(0.92, 0.93, h)) * mix(0.75, 1.0, smoothstep(0.12, 0.13, h)); } }`)
      .replace('gold *= 1.0 - pane;', 'gold *= 1.0 - pane; if (vTag > 0.5) gold = glaze = 0.0; // 黄色い壁紙や布を金と取り違えない');
  };
  // HAS_PANEは、青い布をガラスと取り違えて艶を付けないため
  m.customProgramCacheKey = () => 'wingrooms3'; return m;
}
// 外壁。漆喰色の面に切り石の目地と石ごとの色むら、軒下と足もとの汚れを描く。屋根は石板を葺いた絵を世界の座標でずらす
let lining = null; // 店と廊下の壁紙と床。棟・塀・あずまやで同じ物を使う
export function masonry(m) {
  const { paper, wood, ashlar } = (lining ??= { paper: { value: damask('#ffffff', '#e0dcd3') }, wood: { value: parquet() }, ashlar: { value: stuff('ashlar', true, 2) } });
  const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uPaper = paper; s.uniforms.uWood = wood; s.uniforms.uAshlar = ashlar; s.uniforms.uInWarm = indoor.warm; s.uniforms.uLamp = indoor.lamp; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPU; varying float vTag;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag = floor((uv.x + 500.0) / 1000.0); vPU = vec2(uv.x - vTag * 1000.0, uv.y);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uPaper, uWood, uAshlar; uniform vec3 uInWarm; uniform float uLamp; varying vec2 vPU; varying float vTag; ${GALLERY}
    float within(vec3 p) { float a = abs(p.x), y = step(0.4, p.y) * step(p.y, 10.14); return y * max(smoothstep(19.58, 19.86, a) * step(a, 22.25) * step(p.z, -70.55) * step(p.x > 0.0 ? -106.52 : -94.52, p.z), step(a, 19.8) * smoothstep(-73.02, -72.74, p.z) * step(p.z, -70.58)); } // 棟の廊下と裏の回廊の中。中庭側の壁は、厚みの中で外の明るさへなだらかに移す
    vec3 lampAt(vec3 p, vec3 nn) { // 吊り灯の光。いちばん近い灯りと両隣だけ足す(位置はcpp/estate.cppと同じ)
      bool up = p.y > 5.4, wing = abs(p.x) > (p.z < -73.02 ? 19.0 : 19.72); float yf = up ? 5.5 : 0.46, t = wing ? floor((-70.6 - p.z) / 6.0) : floor(p.x / 6.2 + 0.5), n0 = wing ? 0.0 : up ? -2.0 : -1.0, n1 = wing ? (p.x > 0.0 ? 5.0 : 3.0) : 2.0, sum = 0.0;
      for (int i = -1; i <= 1; i++) { float k = t + float(i); if (k < n0 - 0.5 || k > n1 + 0.5) continue; vec3 l = (wing ? vec3(sign(p.x) * 20.8, yf + 3.86, -73.6 - 6.0 * k) : vec3(6.2 * k, yf + (up ? 3.86 : 4.0), -71.8)) - p; float d = length(l), f = smoothstep(8.5, 0.0, d); sum += f * f * (0.3 + 0.9 * max(dot(nn, l / d), 0.0)) * 1.35 / (0.75 + 0.12 * d * d); }
      return vec3(1.0, 0.74, 0.45) * min(sum, 1.6); }
    float mH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float mN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mH(i), mH(i + vec2(1, 0)), f.x), mix(mH(i + vec2(0, 1)), mH(i + 1.0), f.x), f.y); }
    void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 k = vColor.rgb; float side = 1.0 - smoothstep(0.3, 0.6, abs(vWN.y)), plain = (1.0 - smoothstep(0.012, 0.03, distance(k, vec3(0.716, 0.610, 0.434)))) * side; vec2 q = vec2(abs(vWN.x) > abs(vWN.z) ? vSP.z : vSP.x, vSP.y + 0.6);
        float row = floor(q.y / 0.44), off = mod(row, 2.0) * 0.46 + mH(vec2(row, 3.0)) * 0.14; vec2 id = vec2(floor((q.x + off) / 0.92), row), f = vec2(fract((q.x + off) / 0.92) * 0.92, fract(q.y / 0.44) * 0.44); vec2 e = min(f, vec2(0.92, 0.44) - f); float w = max(fwidth(q.x), fwidth(q.y)), joint = smoothstep(0.006, 0.016 + w, min(e.x, e.y)), soft = smoothstep(0.22, 0.05, w);
        float t = mH(id), n = mN(q * 1.3) * 0.6 + mN(q * 5.0) * 0.4;
        vec3 st = k * mix(vec3(1.0), mix(vec3(0.94, 0.93, 0.92), vec3(1.07, 1.04, 0.99), t), 0.85 * soft) * (0.9 + 0.2 * n);
        /* 16個の切石の絵から、石ごとに1個を選ぶ。遠くて見分けられない壁と、切石でない面では読まない */ vec2 gx = dFdx(q), gy = dFdy(q); if (plain > 0.01 && soft > 0.01 && vTag < 19.5) { vec2 cell = vec2(floor(mH(id + 7.0) * 4.0), floor(mH(id + 19.0) * 4.0)), g = vec2(3.68, 1.76); st *= mix(vec3(1.0), 2.0 * textureGrad(uAshlar, cell * 0.25 + clamp(f / g, 0.003, 0.247), gx / g, gy / g).rgb, 0.6 * soft); } st *= mix(1.0, mix(0.79, 1.0, joint), soft); st *= 1.0 + soft * 0.1 * smoothstep(0.05, 0.015, 0.44 - f.y);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.93 + 0.14 * n), st, plain); diffuseColor.rgb *= mix(1.0, 0.8 + 0.2 * smoothstep(-0.6, 0.9, vSP.y + 0.35 * mN(q * 2.0)), side * step(vSP.y, 2.0));
        if (vTag > 19.5) diffuseColor.rgb = gallery(vTag, vPU, vSP.y > 5.4 ? vSP.y - 5.5 : vSP.y - 0.46, vColor.rgb, texture2D(uPaper, vPU / vec2(0.62, 0.93)).rgb, texture2D(uWood, vPU / 1.7).rgb); }`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
 float ins = within(vSP); if (ins > 0.004) irradiance += PI * ins * (uInWarm * (vSP.y > 5.4 ? 0.95 : 0.7) + lampAt(vSP, normalize(vWN)) * uLamp * 0.85); // 壁や天井からの照り返しと吊り灯
 #if NUM_DIR_LIGHTS > 0
 if (vSP.z > 27.0 && vSP.z < 120.0) irradiance += directionalLights[0].color * vec3(1.0, 0.92, 0.8) * max(inverseTransformDirection(directionalLights[0].direction, viewMatrix).y, 0.0) * 0.3 * (1.0 - abs(vWN.y)) * mix(1.0, 0.65, clamp(vSP.y / 9.0, 0.0, 1.0)); // 日の当たる石畳からの照り返し
 #endif`); };
  const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'masonry7'; return m;
}
export function buildEstate(scene, data) {
  const tex = stuff('slate'); tex.repeat.set(1 / 2.4, 1 / 2.8); // 0.3×0.35mの石板を、1枚ずつ別の石から
  // 壁の質感: 漆喰や石のむらと、雨だれのような淡い縦すじ
  const wc = document.createElement('canvas'); wc.width = wc.height = 256; const w = wc.getContext('2d'); w.fillStyle = '#f4f4f4'; w.fillRect(0, 0, 256, 256); let q = 5; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { const v = 222 + r() * 33; w.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.4})`; w.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, g = w.createRadialGradient(x, y, 0, x, y, 14 + r() * 26), d = r() < 0.5 ? 255 : 196; g.addColorStop(0, `rgba(${d},${d},${d},0.16)`); g.addColorStop(1, `rgba(${d},${d},${d},0)`); w.fillStyle = g; w.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 26; i++) { w.fillStyle = `rgba(150,152,158,${0.03 + r() * 0.05})`; w.fillRect(r() * 256, 0, 1 + r() * 2, 256); }
  const wall = new THREE.CanvasTexture(wc); wall.wrapS = wall.wrapT = THREE.RepeatWrapping; wall.repeat.set(1 / 3.2, 1 / 3.2); wall.colorSpace = THREE.SRGBColorSpace; wall.anisotropy = 8;
  const mats = [masonry(nature(new THREE.MeshToonMaterial({ vertexColors: true, map: wall, gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false, roof: true })), keepIndoor(rooms()), glassMat(0xbfe0ea, 0.2),
    nature(new THREE.MeshToonMaterial({ vertexColors: true, map: tex, gradientMap: softRamp, side: THREE.DoubleSide }), { tinted: false })];
  const group = new THREE.Group();
  data.geo.forEach((g, i) => { const m = new THREE.Mesh(g, mats[i]); m.castShadow = i !== PART.glass; m.receiveShadow = i !== PART.glass && i !== PART.int; if (i === PART.glass) m.renderOrder = 2; g.computeBoundingSphere(); m.userData.split = 14; group.add(m); }); // split: 棟も店も1つの固まりなので、区画ごとに分けて、見えない区画を省き、近い順に描けるようにする
  scene.add(group); return { group };
}
