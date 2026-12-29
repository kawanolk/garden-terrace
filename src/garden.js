import { seat } from './seats.js';
import * as THREE from 'three';
import { misty } from './haze.js';
import { lay } from './edges.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOPS, FRONT, STALLS, STALLS2 } from './shops.js';
import { buildGazebos, vines } from './gazebo.js';
import { stuff } from './stuff.js';
import { orangery, raiseOrangery } from './orangery.js';
import { ask, early, job } from './crew.js';
import { gravelMat, flagMat, worn, wornSpot } from './grounds.js';
import { OK, skyU, SKYU } from './oklch.js';
import { Builder, flock, raise, toon, softRamp, shared, rng, glassMat } from './toon.js';

export const GROUND = -0.6;
export const snow = { value: 0 };
// 季節。x: 秋、y: 冬(どちらも0なら初夏)。緑の葉や草を、描くときに紅葉や冬枯れの色へ寄せる。fallは秋の色で作ってあるモデル(イチョウ・楓)で、秋以外は緑へ戻す
export const season = { value: new THREE.Vector2() };
export const GAZEBOS = [[26, 11], [0, -123.6]]; // あずまや [x, z]
// 屋根のある所(棟と廊下、裏の回廊、店と日よけ、屋台、あずまや、温室)。雨や雪を降らせず、床に雪も積もらせない。寸法は cpp/estate.cpp と shops.js に合わせる
const ROOFS = [[-2.5, 3.4, 119.55, 122.7, 3.5], /* 駅舎の庇 */ [19.75, 28, -106.6, -70.6, 10.1], [-28, -19.75, -94.6, -70.6, 10.1], [-19.75, 19.75, -72.85, -70.6, 10.1], [-50, -42, -33, -7, 4.5],
  ...SHOPS.map((q) => [Math.min(q.s * FRONT, q.s * (FRONT + q.d)), Math.max(q.s * FRONT, q.s * (FRONT + q.d)), q.z, q.z + q.w, 5.9]),
  ...SHOPS.filter((q) => q.awn).map((q) => [Math.min(q.s * FRONT, q.s * (FRONT - 1.7)), Math.max(q.s * FRONT, q.s * (FRONT - 1.7)), q.z, q.z + q.w, 1.9]), // 店先の日よけ
  ...STALLS.map(([x, z]) => [x - 1.35, x + 1.35, z - 0.9, z + 0.9, 2.0]), ...STALLS2.map(([x, z]) => { const c = x + Math.sign(x) * 0.25; return [c - 0.85, c + 0.85, z - 1.25, z + 1.25, 2.0]; })]; // 市場の屋台
export const ROOFED = `float roofed(vec3 p){ return ${[...ROOFS.map(([a, b, c, d, h]) => `step(abs(p.x - ${((a + b) / 2).toFixed(3)}), ${((b - a) / 2).toFixed(3)}) * step(abs(p.z - ${((c + d) / 2).toFixed(3)}), ${((d - c) / 2).toFixed(3)}) * step(p.y, ${h.toFixed(1)})`),
  ...GAZEBOS.map(([x, z]) => `step(length(p.xz - vec2(${x.toFixed(3)}, ${z.toFixed(3)})), 2.0) * step(p.y, 3.6)`)].join('\n  + ')}; }`;
export const winterSwap = { bare: [], leafed: [], cast: [], on: null }; // 冬だけ見せる枝と、冬は隠す輪郭と、冬だけ影を落とす枝(夏は葉の影に隠れる)
export const SEASON = `
uniform vec2 uSeason;
float sNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 k = vec2(12.9898, 78.233);
  float a = fract(sin(dot(i, k)) * 43758.5453), b = fract(sin(dot(i + vec2(1.0, 0.0), k)) * 43758.5453), c = fract(sin(dot(i + vec2(0.0, 1.0), k)) * 43758.5453), d = fract(sin(dot(i + vec2(1.0, 1.0), k)) * 43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float glassed(vec3 wp){ return step(abs(wp.x + 46.0), 4.0) * step(abs(wp.z + 20.0), 13.0) * step(wp.y, 4.5); } // 温室(GREENHOUSE)の中は季節も雪も入らない
float leafMask(vec3 c, float fall){ return max(step(max(c.r, c.b) * 1.08 + 0.004, c.g), fall * smoothstep(0.04, 0.16, c.r - c.b) * smoothstep(0.12, 0.3, c.r)); } // 暗い緑も葉として拾う
float leafCut(vec3 c, float bright){ return bright > 0.0 ? step(bright, c.r) * step(c.b * 1.8, c.r) : step(max(c.r, c.b) * 1.08 + 0.004, c.g); } // 落とす葉。色づいた木は明るい暖色だけを葉とみなし、幹は残す
float shed(vec3 wp){ return step(sNoise(wp.xz * 9.0 + wp.y * 7.0), uSeason.y * 1.5 - 0.12) * (1.0 - glassed(wp)); } // 冬に向けて葉がまばらに落ちる。幹が入れ替わる前(0.75)に落ちきる
float fadeNoise(vec3 wp){ return sNoise(wp.xz * 33.0 + wp.y * 27.0) * 0.999 + 0.0005; }
float fadeOut(vec3 wp){ return step(fadeNoise(wp), smoothstep(0.5, 0.96, uSeason.y) * (1.0 - glassed(wp))); } // 葉のある木の幹は、冬の後半に細かく溶けて消える
float fadeIn(vec3 wp){ return step(smoothstep(0.12, 0.6, uSeason.y) * (1.0 - glassed(wp)), fadeNoise(wp)); } // 裸木は、葉が落ちはじめるのに合わせて細かく現れる
float wilt(vec3 wp){ return step(sNoise(wp.xz * 9.0 + wp.y * 7.0), uSeason.y * 0.95 - 0.1) * (1.0 - glassed(wp)); } // 冬は花がほとんど落ち、残りは枯れ色になる
vec3 dried(vec3 c, vec3 wp, float k){ return mix(c, vec3(0.6, 0.47, 0.33) * (dot(c, vec3(0.3, 0.59, 0.11)) * 0.9 + 0.14), k * uSeason.y * 0.92 * (1.0 - glassed(wp))); }
vec3 seasonal(vec3 c, vec3 wp, float fall){
  if (glassed(wp) > 0.5) return c;
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  float wm = fall * smoothstep(0.04, 0.16, c.r - c.b) * smoothstep(0.12, 0.3, c.r);
  if (fall > 1.5) wm = 1.0; // 葉だけの板は、すべて葉として扱う
  c = mix(c, vec3(0.27, 0.52, 0.13) * (lum * 1.15 + 0.03), wm * clamp(1.0 - uSeason.x - uSeason.y, 0.0, 1.0));
  float gm = smoothstep(0.015, 0.09, c.g - max(c.r, c.b)), n = sNoise(wp.xz * 0.16 + 3.7), tall = smoothstep(0.2, 2.6, wp.y + 0.6);
  vec3 warm = mix(vec3(1.0, 0.7, 0.12), mix(vec3(0.95, 0.4, 0.08), vec3(0.72, 0.13, 0.07), smoothstep(0.55, 0.8, n)), smoothstep(0.3, 0.5, n));
  vec3 a = mix(c * vec3(1.3, 0.98, 0.55), warm * (lum * 2.0 + 0.06), tall * smoothstep(0.0, 0.42, n)); // 1本の木の中で緑と紅葉がくっきり分かれないよう、ゆるやかに移す
  c = mix(c, a, gm * uSeason.x);
  return mix(c, mix(vec3(lum), c, 0.35) * vec3(0.95, 0.92, 0.8), max(gm, wm) * uSeason.y * 0.85); }`;
const WHITE = 0xfafcfe, STONE = 0xdde4ec, GOLD = 0xd9b56a;
const PINKS = [0xff8fb0, 0xffb3c8, 0xf7617f, 0xfff0f2, 0xffd3a8];

// 葦や菖蒲の冬。属性reedは、株の中での葉の根もと(x, z)、葉ごとの乱数、根もとからの割合。乱数の小さい葉は水ぎわへ倒れて消え、残りは途中で折れて垂れる。乱数が2の所(がまの茎と穂)は立ったまま
const REED = `{ float w = smoothstep(0.0, 1.0, clamp(uSeason.y * 1.6 - reed.z * 0.6, 0.0, 1.0)), t = reed.w, k = 0.2 + 0.95 * fract(reed.z * 7.31); vReed = vec2(1.0 - step(1.5, reed.z), 0.5 * smoothstep(0.3, 0.55, t) * (1.0 - 0.6 * smoothstep(0.7, 1.0, t)));
          if (reed.z < 1.5) { float low = step(reed.z, 0.45), tall = transformed.y / max(t, 0.05); transformed.xz += (transformed.xz - reed.xy) * w * mix(0.5 * t, 0.8, low); transformed.y -= w * mix(k * 1.6 * tall * max(0.0, t - 0.5), transformed.y * 0.98, low); } }`;
// 株の葉や花の冬。画素で切ると切れ端が宙に浮くので、1つずつ縮めて落とす。乱数が k より小さい物は消え、残りは left の大きさに縮んで枯れ残る。rate が大きいほど早く落ちきる。温室の中では落とさない
const DROP = ([k, left, rate = 1.6]) => `{ vec3 ip = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float h = fract(sin(dot(ip.xz + ip.y * 3.1, vec2(12.9898, 78.233))) * 43758.5453), w = smoothstep(0.0, 1.0, clamp(uSeason.y * ${rate.toFixed(2)} - fract(h * 7.3) * 0.6, 0.0, 1.0)) * (1.0 - step(abs(ip.x + 46.0), 4.0) * step(abs(ip.z + 20.0), 13.0) * step(ip.y, 4.5)); transformed *= 1.0 - w * mix(${(1 - left).toFixed(2)}, 1.0, step(h, ${k.toFixed(2)})); }`;
export function dropDepth(drop) { // 影も同じ形で落とす
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uSeason = season; s.vertexShader = `uniform vec2 uSeason;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${DROP(drop)}`)}`; };
  m.customProgramCacheKey = () => `drop${drop}`; return m;
}
// 上を向いた面に雪を積もらせる。swayを指定すると風で揺れる
export function nature(mat, { sway = 0, snowy = true, tinted = true, fall = false, bare = false, bloom = false, drop = null, roof = false, early = false, reed = false } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time; s.uniforms.uWind = shared.wind; s.uniforms.uSnow = snow; s.uniforms.uSeason = season;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime, uWind;\nvarying vec3 vWN, vSP;${reed || drop ? '\nuniform vec2 uSeason;' : ''}${reed ? ' attribute vec4 reed; varying vec2 vReed;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${reed ? REED : ''}${drop ? DROP(drop) : ''}
        vWN = normal;
        vec3 wp0 = vec3(0.0);
        #ifdef USE_INSTANCING
          vWN = mat3(instanceMatrix) * vWN; wp0 = instanceMatrix[3].xyz;
        #endif
        vWN = normalize(mat3(modelMatrix) * vWN);`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        ${sway ? `float sw = sin(uTime * 1.7 + wp0.x * 0.7 + wp0.z * 0.5) + 0.4 * sin(uTime * 4.1 + wp0.x * 2.0);
        float amp = ${sway.toFixed(3)} * uWind * ${sway > 0.05 ? 'max(position.y, 0.0)' : '1.0'};
        mvPosition.x += sw * amp; mvPosition.z += sw * amp * 0.5;` : ''}
        vSP = (modelMatrix * mvPosition).xyz;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uSnow;\nvarying vec3 vWN, vSP;${reed ? ' varying vec2 vReed;' : ''}${tinted ? SEASON : ''}${roof ? `\n${ROOFED}` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${bare ? 'if (shed(vSP) > 0.5) discard;' : ''}
        ${bloom && !drop ? 'if (wilt(vSP) > 0.5) discard;' : ''}${bloom ? ' diffuseColor.rgb = dried(diffuseColor.rgb, vSP, 1.0);' : ''}
        ${early ? 'if (uSeason.x + uSeason.y > 0.06 + 0.85 * sNoise(vSP.xz * 5.0)) discard;' : ''}
        ${bloom === 'old' ? '{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); vec3 a = mix(vec3(l), c, 0.4) * mix(vec3(0.86, 0.9, 0.62), vec3(1.0, 0.68, 0.62), smoothstep(0.35, 0.65, sNoise(vSP.xz * 2.3))); diffuseColor.rgb = mix(c, a, uSeason.x * 0.9 * (1.0 - glassed(vSP))); } // 秋のアジサイは、くすんだ緑と葡萄色に色あせる' : ''}
        ${tinted ? `diffuseColor.rgb = seasonal(diffuseColor.rgb, vSP, ${Number(fall).toFixed(1)});` : ''}
        ${drop && !bloom ? 'diffuseColor.rgb = dried(diffuseColor.rgb, vSP, 0.7);' : ''}
        ${reed ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.41, 0.2) * (0.5 + dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), uSeason.y * max(vReed.x, step(diffuseColor.r, diffuseColor.g)));' : ''}
        ${snowy ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), uSnow * smoothstep(0.25, 0.6, vWN.y)${reed ? ' * mix(1.0, vReed.y, vReed.x)' : ''}${tinted ? ' * (1.0 - glassed(vSP))' : ''}${roof ? ' * (1.0 - min(roofed(vSP), 1.0))' : ''});` : ''}`);
  };
  mat.customProgramCacheKey = () => `nature${sway}${snowy}${tinted}${fall}${bare}${bloom}${drop}${roof}${early}${reed}`;
  return mat;
}

const stoneMat = () => nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function randDir(r) {
  const u = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - u * u);
  return new THREE.Vector3(k * Math.cos(a), u, k * Math.sin(a));
}

// 小枝1本。茎に大小の葉がついた絵を1枚の板に描き、少ない板で細かい葉のしげりに見せる
let leafTex = null;
export function leafTexture() {
  if (leafTex) return leafTex;
  const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d'), r = rng(4242);
  const leaf = (px, py, ang, len, tone) => { x.save(); x.translate(px, py); x.rotate(ang); const w = len * 0.31;
    const shape = () => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-w * 1.25, -len * 0.22, -w * 1.05, -len * 0.66, 0, -len); x.bezierCurveTo(w * 1.05, -len * 0.66, w * 1.25, -len * 0.22, 0, 0); x.closePath(); };
    shape(); const g = x.createLinearGradient(0, 0, 0, -len), v = (k) => `rgb(${k * 0.93 * tone | 0},${k * tone | 0},${k * 0.86 * tone | 0})`; g.addColorStop(0, v(168)); g.addColorStop(0.5, v(218)); g.addColorStop(1, v(248)); x.fillStyle = g; x.fill();
    x.clip(); x.fillStyle = 'rgba(30,55,25,.17)'; x.fillRect(-w * 2, -len, w * 2, len); x.strokeStyle = 'rgba(255,255,225,.32)'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -len); x.stroke();
    x.strokeStyle = 'rgba(60,85,45,.22)'; x.lineWidth = 1.5; for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, -len * i * 0.17); x.lineTo(s * w, -len * (i * 0.17 + 0.17)); x.stroke(); } x.restore(); };
  x.strokeStyle = '#7f8a66'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(256, 508); x.quadraticCurveTo(244, 300, 258, 120); x.stroke();
  for (let i = 0; i < 9; i++) { const t = i / 8, y = 470 - t * 330, s = i % 2 ? 1 : -1, len = 178 - Math.abs(t - 0.35) * 62; leaf(256 - Math.sin(t * 3) * 7, y, s * (1.12 - t * 0.42 + (r() - 0.5) * 0.22), len, 0.86 + r() * 0.16); leaf(256 - Math.sin(t * 3) * 7, y - 12, -s * (0.72 - t * 0.28 + (r() - 0.5) * 0.3), len * 0.78, 0.9 + r() * 0.12); }
  leaf(258, 150, 0.03, 142, 1.02);
  const im = x.getImageData(0, 0, W, W), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 0) { d[i] = 176; d[i + 1] = 190; d[i + 2] = 160; } x.putImageData(im, 0, 0); // 縁に黒がにじまないように
  leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4; return leafTex;
}
export function leafGeometry(len = 0.3, wid = 0.28, curl = 0.05) { // 1枚4面。中央の折れと先の反りだけ形で持ち、葉脈や縁は絵に任せる
  const P = [], N = [], C = [], U = [];
  for (const t of [0, 1]) for (const u of [-1, 0, 1]) {
    P.push((u * wid) / 2, (t - 0.42) * len, -curl * t * t + Math.abs(u) * wid * 0.17); const n = new THREE.Vector3(-u * 0.42, 0.25 * (t - 0.4), 1).normalize(); N.push(n.x, n.y, n.z);
    const k = 0.84 + 0.22 * t; C.push(k * 0.97, k, k * 0.92); U.push((u + 1) / 2, t);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]); return g;
}
const GLOW = `#if NUM_DIR_LIGHTS > 0
  { float th = pow(clamp(dot(normalize(vViewPosition), -directionalLights[0].direction) * 0.5 + 0.5, 0.0, 1.0), 3.0); outgoingLight += diffuseColor.rgb * vec3(1.15, 1.2, 0.45) * directionalLights[0].color * (0.045 + 0.2 * th); } // 葉を透ける日の光
  #endif
  #if NUM_HEMI_LIGHTS > 0
  outgoingLight += diffuseColor.rgb * hemisphereLights[0].skyColor * vec3(0.1, 0.13, 0.06); // 日陰の葉も空の光を透かし、黒くつぶれない
  #endif
  #include <opaque_fragment>`;
// 見えている面が上を向いているか。雪は葉の上だけに積もり、下から見た葉の裏は白くしない
export const TOPSIDE = (p) => `topside(${p})`, TOPSIDE_FN = 'float topside(vec3 p) { vec3 g = cross(dFdx(p), dFdy(p)); g *= sign(dot(g, cameraPosition - p)); return smoothstep(-0.12, 0.12, g.y / max(length(g), 1e-9)); }';
export const leafMat = (sway = 0.012, fall = false, bare = false, drop = null) => cardMat(leafTexture(), { sway, fall: fall ? 2 : 0, bare, drop });
export const cardMat = (map, opt) => { const m = nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), opt); m.map = map; m.alphaTest = 0.34; m.alphaToCoverage = true; m.defines.NO_GLOSS = 1; const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', GLOW).replace('void main() {', TOPSIDE_FN + '\nvoid main() {').replace('uSnow * smoothstep(0.25, 0.6, vWN.y)', `uSnow * smoothstep(0.25, 0.6, vWN.y) * ${TOPSIDE('vSP')}`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'leaf'; return m; };

// 生け垣や玉の芯。葉の絵を向きと大きさを変えて重ね、奥まで葉が詰まって見せる
export const LEAFLAYER = `uniform sampler2D uLeaf;
      vec4 lf(vec2 p, float a, float k, vec2 o){ float c = cos(a), n = sin(a); p = mat2(c, n, -n, c) * p * k + o; vec2 i = floor(p); float h = fract(sin(dot(i, vec2(12.7, 78.3))) * 4375.5) * 6.28; vec2 f = fract(p) - 0.5, q = mat2(cos(h), -sin(h), sin(h), cos(h)) * f * 1.12 + 0.5; vec4 t = textureGrad(uLeaf, clamp(q, 0.0, 1.0), dFdx(p), dFdy(p)); return vec4(t.rgb * (0.8 + 0.4 * fract(h * 3.1)), t.a * step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5)); }
      vec4 lfs(vec2 p, float a, float k, vec2 o, float px){ float c = cos(a), n = sin(a); p = mat2(c, n, -n, c) * p * k + o; vec2 i = floor(p); float h = fract(sin(dot(i, vec2(12.7, 78.3))) * 4375.5) * 6.28; vec2 f = fract(p) - 0.5, q = mat2(cos(h), -sin(h), sin(h), cos(h)) * f * 1.12 + 0.5; vec4 t = textureGrad(uLeaf, clamp(q, 0.0, 1.0), vec2(px * k, 0.0), vec2(0.0, px * k)); return vec4(t.rgb * (0.8 + 0.4 * fract(h * 3.1)), t.a * step(max(abs(q.x - 0.5), abs(q.y - 0.5)), 0.5)); }`; // 葉の絵を、升目ごとに向きを変えて敷く
function thicket() {
  const m = stoneMat(), base = m.onBeforeCompile; m.defines = { ...m.defines, NO_GLOSS: 1 };
  m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uLeaf = { value: leafTexture() };
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${LEAFLAYER}
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = abs(vWN), k = diffuseColor.rgb; vec2 p = a.y > max(a.x, a.z) ? vSP.xz : a.x > a.z ? vSP.zy : vSP.xy; vec3 c = k * 0.55;
        for (int i = 0; i < 4; i++) { float fi = float(i); vec4 t = lf(p, fi * 1.3 + 0.4, 4.4 - fi * 0.3, vec2(fi * 0.37, fi * 0.61)); c = mix(c, k * t.rgb * (1.1 + fi * 0.62), smoothstep(0.3, 0.5, t.a)); } diffuseColor.rgb = c; }`); };
  const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'thicket'; return m;
}
// 木の座面と鋳鉄の脚のベンチ。原点は座面の中央の真下、yawの向きに座る
export function bench(b, x, y, z, yaw) {
  seat(x, y, z, yaw);
  const put = (g, c, outline = false) => b.add(g, c, { p: [x, y, z], r: [0, yaw, 0], outline }), WOODS = [0x8a5f3d, 0x7d5435, 0x94683f], IRON2 = 0x23292a;
  const slat = (w, h, d, tx, ty, tz, rx, i) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(tx, ty, tz); put(g, WOODS[i % 3], true); };
  for (let i = 0; i < 5; i++) slat(1.72, 0.032, 0.076, 0, 0.445 + [0.012, 0.004, 0, 0.003, 0.012][i], 0.2 - i * 0.094, 0, i);
  for (let i = 0; i < 4; i++) slat(1.72, 0.08, 0.028, 0, 0.555 + i * 0.105, -0.245 - i * 0.027, -0.25, i + 1);
  const tube = (pts, r = 0.017) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))); put(new THREE.TubeGeometry(c, 20, r, 8), IRON2); };
  for (const s of [-0.72, 0.72]) {
    for (const [qy, qz, r] of [[0.425, 0.24, 0.0225], [0.425, -0.22, 0.021], [0.665, -0.28, 0.021], [0.93, -0.36, 0.0215]]) { const g = new THREE.SphereGeometry(r, 10, 8); g.translate(s, qy, qz); put(g, IRON2); } // 管の継ぎ目
    tube([[s, 0, 0.27], [s, 0.12, 0.2], [s, 0.3, 0.2], [s, 0.425, 0.24]], 0.021); tube([[s, 0, -0.33], [s, 0.14, -0.24], [s, 0.32, -0.21], [s, 0.45, -0.235], [s, 0.7, -0.3], [s, 0.93, -0.36]], 0.021);
    tube([[s, 0.425, 0.24], [s, 0.42, 0.0], [s, 0.425, -0.22]], 0.018); tube([[s, 0.425, 0.24], [s, 0.56, 0.27], [s, 0.665, 0.2], [s, 0.67, 0.0], [s, 0.665, -0.28]], 0.017); // 前脚と後ろ脚、座面の受け、ひじ掛け
    tube([[s, 0.12, 0.2], [s, 0.24, 0.06], [s, 0.27, -0.06], [s, 0.14, -0.24]], 0.013); tube([[s, 0.44, 0.12], [s, 0.55, 0.13], [s, 0.6, 0.05], [s, 0.55, -0.02], [s, 0.5, 0.03], [s, 0.53, 0.07]], 0.011); // 渦巻きの飾り
    for (const q of [0.27, -0.33]) { const g = new THREE.CylinderGeometry(0.03, 0.04, 0.03, 10); g.translate(s, 0.015, q); put(g, IRON2); } }
}
// ---------- 葉のかたまり ----------
export class Foliage {
  constructor() { this.items = []; this.roses = []; this.core = new Builder(); }
  ball(x, y, z, r, color, { density = 1, squash = 1, roses = 0, rand, core = true, leaf = 1, flowers = PINKS, bloom = 1 } = {}) {
    const c = new THREE.Color(color);
    if (core) this.core.add(new THREE.IcosahedronGeometry(r * 0.86, 3), c.clone().multiplyScalar(0.3), { p: [x, y, z], s: [1, squash, 1], outline: false });
    const n = Math.round(330 * r * r * density) + 18;
    for (let i = 0; i < n; i++) this.leaf(x, y, z, r, c, squash, rand, leaf);
    for (let i = 0; i < roses; i++) {
      const d = randDir(rand); d.y = Math.abs(d.y) * 0.9;
      this.roses.push({ p: new THREE.Vector3(x + d.x * r, y + d.y * r * squash, z + d.z * r), d: d.clone().normalize(), s: (0.8 + rand() * 0.5) * bloom, c: flowers[Math.floor(rand() * flowers.length)] });
    }
  }
  leaf(x, y, z, r, c, squash, rand, size = 1) {
    const d = randDir(rand);
    const k = r * (0.86 + rand() * 0.2);
    const n = d.clone().add(randDir(rand).multiplyScalar(0.45)).normalize();
    this.items.push({ p: [x + d.x * k, y + d.y * k * squash, z + d.z * k], n, rot: rand() * 6.28, s: size * (0.6 + rand() * 0.45), c: c.clone().offsetHSL((rand() - 0.5) * 0.035, 0, (rand() - 0.5) * 0.07 + d.y * 0.05) });
  }
  hedge(x, z, w, d, h, color, rand, baseY = GROUND, dense = 1) {
    const c = new THREE.Color(color);
    this.core.box(w, h, d, c.clone().multiplyScalar(0.3), x, baseY + h / 2, z, { outline: false });
    const faces = [
      [w * d, () => [(rand() - 0.5) * w, h, (rand() - 0.5) * d], [0, 1, 0]],
      [w * h, () => [(rand() - 0.5) * w, rand() * h, d / 2], [0, 0, 1]],
      [w * h, () => [(rand() - 0.5) * w, rand() * h, -d / 2], [0, 0, -1]],
      [d * h, () => [w / 2, rand() * h, (rand() - 0.5) * d], [1, 0, 0]],
      [d * h, () => [-w / 2, rand() * h, (rand() - 0.5) * d], [-1, 0, 0]],
    ];
    for (const [area, f, nn] of faces) for (let i = 0; i < area * 105 * dense; i++) {
      const p = f();
      const n = new THREE.Vector3(...nn).add(randDir(rand).multiplyScalar(0.5)).normalize();
      this.items.push({ p: [x + p[0], baseY + p[1], z + p[2]], n, rot: rand() * 6.28, s: 0.62 + rand() * 0.36, c: c.clone().offsetHSL((rand() - 0.5) * 0.03, -0.05, (rand() - 0.5) * 0.09) });
    }
  }
  shape() { // 葉と花は、置き方と色の表にする。裏(crew.js)でも作れる
    const n = this.items.length, M = new Float32Array(n * 16), C = new Float32Array(n * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
    this.items.forEach((it, i) => { q.setFromUnitVectors(zAxis, it.n); q2.setFromAxisAngle(zAxis, it.rot); q.multiply(q2); m.compose(new THREE.Vector3(...it.p), q, new THREE.Vector3(it.s, it.s, it.s)).toArray(M, i * 16); it.c.toArray(C, i * 3); });
    return { leaves: { n, M, C }, core: this.core.parts.length ? this.core.shape() : null, roses: this.roses.length ? roseRows(this.roses) : null };
  }
  build() { return raiseFoliage(this.shape()); }
}
const spread = (geo, mat, table) => { const im = flock(geo, mat, table); im.frustumCulled = false; return im; };
export function raiseFoliage({ leaves, core, roses }) {
  const g = new THREE.Group(), im = spread(leafGeometry(), leafMat(), leaves); im.receiveShadow = true; g.add(im);
  if (core) g.add(raise(core, { outline: 0, material: thicket() }));
  if (roses) g.add(spread(roseGeometry(), nature(toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), { sway: 0.012, bloom: true, drop: [0.85, 0.75] }), roses)); // 小さな花なので影は落とさない(株の葉と模型が落とす)
  return g;
}

function roseGeometry() {
  const gs = [];
  const petal = (r, h, tilt, n, off) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(r, 3, 2, 0, Math.PI * 0.95, 0.3, 1.5);
      g.scale(1, h, 0.55); g.rotateX(tilt); g.translate(0, 0, r * 0.28);
      g.rotateY((i / n) * Math.PI * 2 + off); gs.push(g.toNonIndexed());
    }
  };
  petal(0.055, 1.1, 0.1, 3, 0); petal(0.075, 1.0, 0.35, 4, 0.5); petal(0.09, 0.8, 0.7, 5, 0.2);
  { const g = new THREE.SphereGeometry(0.036, 6, 3); g.scale(1, 0.8, 1); g.translate(0, 0.016, 0); gs.push(g.toNonIndexed()); } // 芯。正面から見たときに、奥が抜けないように
  const g = mergeGeometries(gs);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + 0.28 * Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / 0.09);
    col[i * 3] = Math.min(1, k + 0.1); col[i * 3 + 1] = k; col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function roseRows(list) {
  const n = list.length, M = new Float32Array(n * 16), C = new Float32Array(n * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((r, i) => { q.setFromUnitVectors(up, r.d); m.compose(r.p, q, new THREE.Vector3(r.s, r.s, r.s)).toArray(M, i * 16); new THREE.Color(r.c).toArray(C, i * 3); });
  return { n, M, C };
}

// ---------- テラス ----------
const flatO = { outline: false }, LIME = 0xe4dac6, LIME2 = 0xd3c7af; // 石灰岩の欄干
const BALUSTER = [[0.0, 0], [0.075, 0], [0.075, 0.05], [0.045, 0.075], [0.05, 0.11], [0.082, 0.2], [0.078, 0.27], [0.045, 0.39], [0.036, 0.47], [0.055, 0.5], [0.05, 0.53], [0.072, 0.55], [0.072, 0.6], [0, 0.6]];
export function balustrade(b, x0, z0, x1, z1, y = 0) { // 土台、つぼ形の小柱、笠石
  const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = { r: [0, ry, 0] };
  b.box(len, 0.16, 0.34, LIME2, cx, y + 0.08, cz, r); b.box(len, 0.05, 0.28, LIME, cx, y + 0.185, cz, { ...r, ...flatO });
  b.box(len, 0.05, 0.26, LIME, cx, y + 0.825, cz, { ...r, ...flatO }); b.box(len, 0.085, 0.36, LIME, cx, y + 0.89, cz, r); b.box(len, 0.035, 0.29, LIME, cx, y + 0.95, cz, { ...r, ...flatO });
  const n = Math.max(1, Math.round(len / 0.235)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.lathe(BALUSTER, LIME, x0 + (x1 - x0) * t, y + 0.205, z0 + (z1 - z0) * t, 10, flatO); }
}
export function pillar(b, x, z, y = 0, top = 'ball') { // 鏡板のある石の親柱。上に玉飾りか、花の鉢を載せる
  b.box(0.6, 0.18, 0.6, LIME2, x, y + 0.09, z); b.box(0.46, 0.84, 0.46, LIME, x, y + 0.56, z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { b.box(dx ? 0.03 : 0.32, 0.56, dx ? 0.32 : 0.03, LIME2, x + dx * 0.225, y + 0.55, z + dz * 0.225, flatO); b.box(dx ? 0.03 : 0.22, 0.46, dx ? 0.22 : 0.03, LIME, x + dx * 0.235, y + 0.55, z + dz * 0.235, flatO); }
  b.box(0.52, 0.05, 0.52, LIME, x, y + 0.985, z, flatO); b.box(0.62, 0.09, 0.62, LIME, x, y + 1.05, z); if (top !== 'ball') return;
  b.box(0.36, 0.05, 0.36, LIME2, x, y + 1.12, z); b.lathe([[0, 0], [0.15, 0], [0.15, 0.025], [0.1, 0.045], [0.07, 0.085], [0.075, 0.11], [0.115, 0.125], [0.115, 0.145], [0.08, 0.16], [0, 0.16]], LIME2, x, y + 1.145, z, 20, flatO);
  b.lathe(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return [Math.max(0, Math.sin(a) * 0.175), 0.175 - Math.cos(a) * 0.175]; }), LIME, x, y + 1.27, z, 24); // 台座と首のある石の玉
}
export const TZ = -37; // テラスの中心のz。門の前(z 0)にあったものを本館の前へ移した
const SEED = 20261218, SLABS = 1024, MUTE = new Proxy({}, { get: () => () => {}, set: () => true }); // MUTE: 描くふりだけをする筆
const rubble = (rand) => (c, w) => { // 大きさの違う石を組んだ乱張りの床。庭はひと続きの乱数の列で作るので、形だけを作る側も、描くふりをして列を進める
    c.fillStyle = '#8f8573'; c.fillRect(0, 0, w, w);
    const slab = (x, y, a, b) => {
      if ((a > 330 || b > 330 || rand() < 0.55) && Math.max(a, b) > 190) { if (a > b) { const k = Math.round(a * (0.36 + rand() * 0.28)); slab(x, y, k, b); slab(x + k, y, a - k, b); } else { const k = Math.round(b * (0.36 + rand() * 0.28)); slab(x, y, a, k); slab(x, y + k, a, b - k); } return; }
      c.fillStyle = `hsl(${34 + rand() * 12},${16 + rand() * 9}%,${73 + rand() * 9}%)`; c.fillRect(x + 2, y + 2, a - 4, b - 4);
      c.save(); c.beginPath(); c.rect(x + 2, y + 2, a - 4, b - 4); c.clip(); c.strokeStyle = 'rgba(120,105,85,.16)'; for (let k = 0; k < 3; k++) { c.lineWidth = 1 + rand() * 2; let px = x + rand() * a, py = y + rand() * b, an = rand() * 6; c.beginPath(); c.moveTo(px, py); for (let j = 0; j < 7; j++) { an += (rand() - 0.5) * 0.9; px += Math.cos(an) * 34; py += Math.sin(an) * 34; c.lineTo(px, py); } c.stroke(); } c.restore();
    };
    slab(0, 0, w, w);
};
const terraceShape = job('terrace', 90, () => { // 石の壇と手すり。clothとpostsは、雨と雪の日に広がる布の屋根と鉄の支柱
  const b = new Builder();
  b.box(14.4, 0.52, 11.4, LIME, 0, -0.342, 1.5); b.box(14.7, 0.1, 11.7, LIME, 0, -0.056, 1.5); b.box(14.7, 0.12, 11.7, LIME2, 0, -0.54, 1.5, flatO); // 蛇腹のある石の壇
  for (const [z, q] of [[-4.4, -1], [7.4, 1]]) for (let i = 0; i < 3; i++) { b.box(4.6 + i * 0.5, 0.15, 0.45, LIME, 0, -0.225 - i * 0.15, z + q * i * 0.4); b.box(4.66 + i * 0.5, 0.04, 0.5, LIME, 0, -0.165 - i * 0.15, z + q * (i * 0.4 + 0.01), flatO); }
  balustrade(b, -6.65, 7.0, -2.65, 7.0); balustrade(b, 2.65, 7.0, 6.65, 7.0); for (const x of [-6.9, 6.9, -2.4, 2.4]) pillar(b, x, 7.0);
  balustrade(b, -6.65, -3.9, -2.65, -3.9); balustrade(b, 2.65, -3.9, 6.65, -3.9);
  for (const s of [-1, 1]) { balustrade(b, s * 6.9, -3.65, s * 6.9, 1.3); balustrade(b, s * 6.9, 1.8, s * 6.9, 6.75); pillar(b, s * 6.9, 1.55); pillar(b, s * 6.9, -3.9); pillar(b, s * 2.4, -3.9, 0, 'urn'); }
  const cg = new THREE.PlaneGeometry(13, 8.5, 52, 28); cg.rotateX(-Math.PI / 2);
  const cp = cg.attributes.position, cc = new Float32Array(cp.count * 3);
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i);
    cp.setY(i, 0.5 * (1 - (z / 4.25) ** 2) + 0.06 * Math.cos(x * Math.PI * 2 / 1.3));
    const k = Math.floor((x + 6.5) / 1.3) % 2 ? new THREE.Color(0xffffff) : new THREE.Color(0xd5ebf3);
    cc.set([k.r, k.g, k.b], i * 3);
  }
  cg.computeVertexNormals(); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const f = new Builder(), I = 0x3b3a3d; for (const x of [-6.35, 6.35]) for (const z of [0.05, 8.45]) { f.cyl(0.035, 0.045, 3.5, I, x, -1.8, z, 10, flatO); f.cyl(0.09, 0.12, 0.08, I, x, -3.5, z, 12, flatO); f.ball(0.06, I, x, 0.02, z, flatO); } for (const z of [0.05, 8.45]) f.box(12.8, 0.05, 0.05, I, 0, -0.03, z, flatO); for (const x of [-6.35, 6.35]) f.box(0.05, 0.05, 8.4, I, x, -0.03, 4.25, flatO);
  return { stone: b.shape(0.006), cloth: cg, posts: f.shape() };
});
function terrace(scene) {
  const root = new THREE.Group(); root.position.z = TZ; scene.add(root); // テラスは本館の玄関前に置く
  const tile = stuff('paving'); tile.repeat.set(14 / 6.2, 11 / 6.2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.MeshToonMaterial({ map: tile, gradientMap: softRamp }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.004, 1.5); floor.receiveShadow = true; root.add(floor);
  const holder = new THREE.Group(); holder.position.set(0, 3.55, -3.45); holder.scale.z = 0.001; holder.visible = false;
  ask(terraceShape).use(({ stone, cloth, posts }) => {
    root.add(raise(stone, { outline: 0.006, material: stoneMat() })); const canopy = new THREE.Mesh(cloth, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); canopy.position.z = 4.25; holder.add(canopy, raise(posts, { outline: 0 })); root.add(holder);
  });
  return { canopy: holder };
}

// ---------- 水 ----------
// 水面。さざ波で空の映り込みがゆがみ、底には光の網がゆらぎ、水際と水の落ちる所に泡が立つ
const WU = { uTime: shared.time, ...skyU };
const NOISE = `float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.0), f.x), f.y); }`;
export function waterMat(radius, ring = 0, hole = 0) {
  return misty(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...WU, uR: { value: radius }, uRing: { value: ring }, uHole: { value: hole } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uR, uRing, uHole; ${SKYU} varying vec2 vP; varying vec3 vW;
      ${OK}
      ${NOISE}
      float cell(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = 0.5 + 0.42 * sin(uTime * 1.2 + 6.2831 * h2(i + g)); d = min(d, length(g + o - f)); } return d; }
      float wave(vec2 p){ float r = length(p); return sin(p.x * 2.3 + uTime * 1.1 + sin(p.y * 1.9 + uTime * 0.7)) * 0.4 + sin(p.y * 3.1 - uTime * 0.9 + sin(p.x * 1.4 - uTime * 0.5)) * 0.4 + vn(p * 4.0 + uTime * 0.6) * 0.5
        + (uRing > 0.0 ? sin((r - uRing) * 16.0 - uTime * 5.0) * 0.55 * exp(-abs(r - uRing) * 1.6) : 0.0); }
      void main(){
        float r = length(vP), e = 0.04; vec2 g = vec2(wave(vP + vec2(e, 0.0)) - wave(vP - vec2(e, 0.0)), wave(vP + vec2(0.0, e)) - wave(vP - vec2(0.0, e))) / (2.0 * e);
        vec3 n = normalize(vec3(-g.x * 0.11, 1.0, g.y * 0.11)), V = normalize(cameraPosition - vW), Rf = reflect(-V, n);
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 4.0), deep = smoothstep(uR, uR * 0.3, r);
        float lit = uLit * clamp(0.7 - deep * 0.4 + (dot(n, uDir) - uDir.y) * 3.5, 0.0, 1.0); vec3 col = okMix(vec3(0.46, 0.64, 0.61), vec3(0.09, 0.27, 0.32), deep * 0.85); // 石の底が透ける澄んだ水
        vec2 cp = vP * 2.1 + n.xz * 1.4; float net = smoothstep(0.36, 0.6, cell(cp)) * smoothstep(0.3, 0.55, cell(cp * 1.3 + 7.0)); // 底にゆらぐ光の網
        col += vec3(0.8, 0.95, 0.9) * net * (0.26 - deep * 0.12);
        col = oklchLight(col * uLight, lit, uSun, uAmb, 1.0 - 0.8 * lit); // 深い所と裏側は青紫へ。日に向いた波は控えめに(緑がかった水を夕日の色まで回すと、途中の黄色になる)
        vec3 sky = fromOklab(skyLab(uLow, uMid, uTop, max(Rf.y, 0.17))); col = mix(col, sky, fr * 0.8); // 地平線ぎわの空は木と屋敷に隠れるので映さない。映り込みは光の足し合わせなので、色相は回さない
        float s = max(dot(Rf, uDir), 0.0); col += uSun * (smoothstep(0.35, 0.7, pow(s, 260.0)) * 1.6 + pow(s, 24.0) * 0.12);
        float nz = vn(vP * 9.0 + uTime * vec2(0.4, -0.3)), a = atan(vP.y, vP.x);
        float foam = smoothstep(uR - 0.2, uR - 0.03, r + 0.07 * nz + 0.03 * sin(a * 9.0 + uTime * 1.7));
        if (uRing > 0.0) foam += 0.6 * smoothstep(0.3, 0.0, abs(r - uRing)) * smoothstep(0.35, 0.85, nz + 0.25 * sin(a * 14.0 - uTime * 3.0)) + smoothstep(0.75, 0.2, abs(r - uRing)) * smoothstep(0.6, 0.85, vn(mat2(0.8, 0.6, -0.6, 0.8) * vP * 13.0 - uTime) * 0.62 + vn(vP * 29.0 + uTime * 1.3) * 0.38) * 0.45;
        if (uHole > 0.0) foam += smoothstep(uHole + 0.16, uHole + 0.02, r - 0.06 * nz);
        col = mix(col, oklchLight(vec3(0.94, 0.98, 1.0) * uLight, lit, uSun, uAmb, 1.0), clamp(foam, 0.0, 1.0) * 0.9);
        float fm = clamp(foam, 0.0, 1.0); gl_FragColor = vec4(col, clamp(0.32 + deep * 0.3 + fr * 0.55 + fm * 0.6 + net * 0.25, 0.0, 1.0)); // 浅い所ほど底が透ける
        #include <colorspace_fragment>
      }`,
  }));
}
// 落ちる水の幕。縁からあふれた水が筋になって流れ落ちる
function fallMat() {
  return misty(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...WU, uSpeed: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uSpeed; ${SKYU} varying vec2 vUv; varying vec3 vN, vV;
      ${OK}
      ${NOISE}
      float vnp(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, n), b = mod(i.x + 1.0, n); return mix(mix(h1(vec2(a, i.y)), h1(vec2(b, i.y)), f.x), mix(h1(vec2(a, i.y + 1.0)), h1(vec2(b, i.y + 1.0)), f.x), f.y); } // 横に一周してつながる雑音
      void main(){
        float v = vUv.y, t = uTime * uSpeed, u = vUv.x * 6.2831;
        float st = vnp(vec2(vUv.x * 46.0, v * v * 2.4 - t * 1.5), 46.0) * 0.6 + vnp(vec2(vUv.x * 120.0, v * v * 5.0 - t * 2.6), 120.0) * 0.4; // 下ほど速く、細く伸びる筋
        float thick = mix(0.2, 0.52, v), body = smoothstep(thick, thick + 0.22, st), lace = smoothstep(0.62, 0.8, st);
        float edge = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 1.5);
        float hi = min(1.0, lace * 0.8 + edge * 0.3), lit = uLit * mix(0.25, 1.0, hi) * smoothstep(-0.5, 0.4, dot(normalize(vN), uDir)); // 筋の明るい所は日なた、薄い幕は影
        vec3 col = oklchLight(okMix(vec3(0.7, 0.85, 0.89), vec3(1.0), hi) * uLight * 1.06, lit, uSun, uAmb, 1.0);
        float al = (0.3 + 0.5 * lace + 0.25 * edge) * body * smoothstep(0.0, 0.05, v) * (1.0 - smoothstep(0.9, 1.0, v) * 0.6) + smoothstep(0.86, 1.0, v) * smoothstep(0.35, 0.65, vnp(vec2(vUv.x * 60.0, t * 4.0), 60.0)) * 0.45;
        gl_FragColor = vec4(col, clamp(al, 0.0, 0.92));
        #include <colorspace_fragment>
      }`,
  }));
}
// 縁(r0, y0)から外へ出て(r1, y1)に落ちる放物線の面。upを指定すると一度噴き上がる
function curtain(r0, y0, r1, y1, up = 0) {
  const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(new THREE.Vector2(r0 + (r1 - r0) * (up ? t : Math.pow(t, 0.75)), y0 + up * 4 * t * (1 - t) + (y1 - y0) * t * t)); }
  return new THREE.LatheGeometry(pts, 96);
}

// ---------- 噴水 ----------
const POOLS = [[2.12, 0.8, 1.62, 0.42], [1.06, 2.64, 0.92, 0.2], [0.72, 3.8, 0.3, 0]]; // 水面の半径、高さ、水が落ちてくる位置、中央の柱の半径
function fountain(scene) {
  const g = new THREE.Group(); g.position.set(0, GROUND, -13);
  for (const [r, y, ring, hole] of POOLS) { const w = new THREE.Mesh(new THREE.CircleGeometry(r, 72), waterMat(r, ring, hole)); w.rotation.x = -Math.PI / 2; w.position.y = y; w.renderOrder = 2; g.add(w); }
  const fm = fallMat(), jm = fallMat(); jm.uniforms.uSpeed.value = 1.5;
  for (const [geo, mat] of [[curtain(1.2, 2.72, 1.62, 0.82), fm], [curtain(0.82, 3.86, 0.94, 2.66), fm], [curtain(0.03, 3.81, 0.34, 3.81, 0.85), jm], [curtain(0.02, 3.81, 0.18, 3.81, 1.1), jm]]) { const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; g.add(m); }
  // 噴き上がる水の先で散るしぶき
  const N = 260, seed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) seed.set([Math.random(), Math.random() * Math.PI * 2, Math.random(), i % 4], i * 4);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: shared.time, uLight: WU.uLight, uSun: WU.uSun, uAmb: WU.uAmb, uPx: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uPx; varying float vA;
      void main(){
        float life = fract(seed.x + uTime * (0.55 + seed.z * 0.15)), y, r;
        if (seed.w < 1.5) { y = 3.81 + (3.2 + seed.z * 1.4) * life * (1.0 - life) * 1.35; r = (0.1 + seed.z * 0.34) * life; } // 噴き上がり
        else { float k = seed.w < 2.5 ? 0.0 : 1.0; r = mix(0.94, 1.62, k) + (seed.z - 0.5) * 0.16 + 0.25 * life; y = mix(2.66, 0.82, k) + 0.5 * life * (1.0 - life) * (0.6 + seed.z); } // 落ちた先ではねる
        vec4 mv = modelViewMatrix * vec4(cos(seed.y) * r, y, sin(seed.y) * r, 1.0);
        vA = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.7, 1.0, life));
        gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (0.022 + seed.z * 0.03) / -mv.z;
      }`,
    fragmentShader: `${OK} uniform vec3 uLight, uSun, uAmb; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float e = smoothstep(0.1, 0.5, d); gl_FragColor = vec4(oklchLight(okMix(vec3(1.0), vec3(0.6, 0.86, 0.97), e) * uLight, 1.0 - e, uSun, uAmb, 1.0), 0.8 * vA * smoothstep(0.5, 0.3, d));
      #include <colorspace_fragment>
    }`,
  });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 4; pts.position.copy(g.position); lay(pts);
  scene.add(g);
  return { spray: pm };
}

// ---------- 庭の区画: 温室、バラ園、刈り込みの花壇 ----------
export const GREENHOUSE = { x: -46, z: -20, hx: 4, hz: 13 }, ROSES = { x: 46, z: -20 }, PARTERRES = [[-44, -72], [44, -72]];
function sections(fol, rand) { // 形だけを作る。床は buildGarden で敷く
  const b = new Builder(), gl = new Builder(), o = { outline: false }, IRON = 0xf2f0e8, BASE = 0xd9cfbd; let inside;
  // 小道: 屋敷前の横道から左右へ延ばし、各区画へつなぐ

  { // 温室。白い鉄骨にガラス、切妻屋根。中は北から レモンの木・モンステラ・休憩小屋・苗の箱・カモミール
    const { x: X, z: Z, hx, hz } = GREENHOUSE, H = 3.2, RISE = 2.1, ang = Math.atan2(RISE, hx), len = Math.hypot(hx, RISE), Y = GROUND, N = Math.round(hz);
    for (const s of [-1, 1]) {
      b.box(0.3, 0.7, hz * 2 + 0.3, BASE, X + s * hx, Y + 0.35, Z); b.box(0.12, 0.12, hz * 2 + 0.2, IRON, X + s * hx, Y + H, Z, o); b.box(0.08, 0.08, hz * 2, IRON, X + s * hx, Y + 1.95, Z, o);
      if (s < 0) gl.box(0.03, H - 0.68, hz * 2, 0xffffff, X + s * hx, Y + 0.68 + (H - 0.68) / 2, Z, o); else for (const q of [-1, 1]) gl.box(0.03, H - 0.68, hz - 0.9, 0xffffff, X + s * hx, Y + 0.68 + (H - 0.68) / 2, Z + q * (hz / 2 + 0.45), o); // 東側の中央は扉。ガラスの下の端は石の中に入れる
      for (let i = 0; i <= N; i++) { const z = Z - hz + i * 2; b.box(0.1, H, 0.1, IRON, X + s * hx, Y + H / 2, z, o); b.box(len + 0.3, 0.09, 0.09, IRON, X + s * hx / 2, Y + H + RISE / 2, z, { r: [0, 0, -s * ang], ...o }); }
      for (const q of [0.33, 0.66]) b.box(0.06, 0.06, hz * 2, IRON, X + s * hx * q, Y + H + RISE * (1 - q), Z, o);
      gl.box(len, 0.03, hz * 2, 0xffffff, X + s * hx / 2, Y + H + RISE / 2, Z, { r: [0, 0, -s * ang], ...o });
      b.box(hx * 2 + 0.3, 0.7, 0.3, BASE, X, Y + 0.35, Z + s * hz); b.box(hx * 2, 0.12, 0.12, IRON, X, Y + H, Z + s * hz, o); b.box(0.1, H + RISE, 0.1, IRON, X, Y + (H + RISE) / 2, Z + s * hz, o); for (const q of [-0.5, 0.5]) b.box(0.08, H + RISE / 2, 0.08, IRON, X + q * hx, Y + (H + RISE / 2) / 2, Z + s * hz, o);
      gl.box(hx * 2, H - 0.68, 0.03, 0xffffff, X, Y + 0.68 + (H - 0.68) / 2, Z + s * hz, o); const tri = new THREE.Shape(); tri.moveTo(-hx, 0); tri.lineTo(hx, 0); tri.lineTo(0, RISE); gl.add(new THREE.ShapeGeometry(tri), 0xffffff, { p: [X, Y + H, Z + s * hz], ...o });
    }
    b.box(0.16, 0.16, hz * 2 + 0.5, IRON, X, Y + H + RISE, Z, o); for (let i = 0; i < N; i++) b.add(new THREE.ConeGeometry(0.07, 0.4, 6), IRON, { p: [X, Y + H + RISE + 0.25, Z - hz + 1 + i * 2], ...o });
    for (const q of [-1, 1]) { b.box(0.1, 2.5, 0.1, IRON, X + hx, Y + 1.25, Z + q * 0.9, o); gl.box(0.04, 2.3, 0.85, 0xffffff, X + hx + 0.45, Y + 1.25, Z + q * 0.9, { r: [0, q * 0.25, 0], ...o }); } b.box(0.1, 0.1, 1.9, IRON, X + hx, Y + 2.5, Z, o); // 開いた扉
    inside = orangery(fol, rand, { X, Z, Y, N, top: H + RISE }); // 中の家具と植物
  }
  { // バラ園。円い石畳を囲む花壇と生け垣
    const { x: X, z: Z } = ROSES; b.lathe([[1.42, -0.02], [1.42, 0.09], [1.39, 0.115], [1.3, 0.13], [1.27, 0.16], [1.24, 0.19], [1.16, 0.205], [1.13, 0.23], [1.12, 0.345], [1.14, 0.365], [1.19, 0.38], [1.23, 0.41], [1.24, 0.44], [1.25, 0.445], [1.25, 0.485], [1.235, 0.5], [0, 0.5]], 0xe6dcc6, X, GROUND, Z, 72, o); for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * 6.28319; b.add(new THREE.TorusGeometry(0.047, 0.012, 8, 20), 0xd9cdb4, { p: [X + Math.sin(a) * 1.122, GROUND + 0.288, Z + Math.cos(a) * 1.122], r: [0, a, 0], ...o }); b.add(new THREE.SphereGeometry(0.02, 10, 8), 0xefe6d2, { p: [X + Math.sin(a) * 1.122, GROUND + 0.288, Z + Math.cos(a) * 1.122], ...o }); } // 天使の像の台。繰形と小さな丸飾り
    for (const [r, n, sz] of [[4.3, 18, 0.52], [6.1, 26, 0.6], [7.8, 32, 0.56]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, gap = Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); if (gap * r < 1.5) continue; fol.ball(X + Math.cos(a) * r, GROUND + 0.4, Z + Math.sin(a) * r, sz + rand() * 0.1, r > 5 && r < 7 ? 0x62a24e : 0x6cad56, { roses: 14, rand, density: 1.2 }); }
    for (const s of [-1, 1]) for (const q of [-1, 1]) { fol.hedge(X + s * 5.6, Z + q * 9.6, 8, 0.8, 1.1, 0x57964a, rand); fol.hedge(X + s * 9.6, Z + q * 5.6, 0.8, 8.8, 1.1, 0x57964a, rand); }
    for (const [dx, dz] of CROSS) { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const q = 2.62 + (i + 0.5) * 7.38 / 9; b.box(dz ? 0.14 : 0.81, 0.1, dz ? 0.81 : 0.14, i % 2 ? 0xe0d6c2 : 0xd9cfbd, X + dx * q + dz * s * 0.92, GROUND + 0.035, Z + dz * q + dx * s * 0.92, o); } } // 四方の道は、縁石を添えて円い石畳からひと続きに
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const e = (Math.PI / 2 - 0.72) / 5; b.add(new THREE.LatheGeometry([[2.56, -0.02], [2.56, 0.07], [2.575, 0.085], [2.685, 0.085], [2.7, 0.07], [2.7, -0.02]].map((q) => new THREE.Vector2(...q)), 5, i * Math.PI / 2 + 0.36 + j * e + 0.002, e - 0.004), j % 2 ? 0xe0d6c2 : 0xd9cfbd, { p: [X, GROUND, Z], ...o }); }
    for (const s of [-1, 1]) { b.box(0.14, 2.6, 0.14, IRON, X - 9.6, GROUND + 1.3, Z + s * 0.95, o); for (let k = 0; k < 5; k++) fol.ball(X - 9.6, GROUND + 0.5 + k * 0.5, Z + s * 0.95, 0.3, 0x62a24e, { roses: 7, rand }); } // バラのアーチ
    b.add(new THREE.TorusGeometry(0.95, 0.07, 6, 20, Math.PI).rotateY(Math.PI / 2), IRON, { p: [X - 9.6, GROUND + 2.6, Z], ...o }); for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI; fol.ball(X - 9.6, GROUND + 2.6 + Math.sin(a) * 0.95, Z + Math.cos(a) * 0.95, 0.3, 0x62a24e, { roses: 8, rand }); }
  }
  for (const [X, Z] of PARTERRES) { // 刈り込みの花壇。低い生け垣を幾何学模様に組む
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const cx = X + s * 4.9, cz = Z + q * 4.9;
      fol.hedge(cx, cz - 3.1, 6.6, 0.5, 0.55, 0x57964a, rand); fol.hedge(cx, cz + 3.1, 6.6, 0.5, 0.55, 0x57964a, rand); fol.hedge(cx - 3.1, cz, 0.5, 6.6, 0.55, 0x57964a, rand); fol.hedge(cx + 3.1, cz, 0.5, 6.6, 0.55, 0x57964a, rand);
      fol.hedge(cx, cz, 2.6, 0.45, 0.45, 0x68ab52, rand); fol.hedge(cx, cz, 0.45, 2.6, 0.45, 0x68ab52, rand);
      for (const [dx, dz] of [[1.7, 1.7], [-1.7, 1.7], [1.7, -1.7], [-1.7, -1.7]]) fol.ball(cx + dx, GROUND + 0.35, cz + dz, 0.5, 0x6cad56, { roses: 12, rand, density: 1.2 });
      for (let k = 0; k < 3; k++) fol.ball(X + s * 8.6, GROUND + 0.5 + k * 0.62, Z + q * 8.6, 0.7 - k * 0.17, 0x569a4d, { rand, density: 0.9 }); }
  }
  return { frame: b.shape(0.007), glass: gl.shape(), inside };
}

// ---------- 庭全体 ----------
const PATHS = [[4.6, 33.4, 0, 8.6, 0.03], [4.6, 9.9, 0, -23.3, 0.03], // 砂利の園路 [幅, 奥行き, x, z, 高さ]。門から噴水、噴水からテラスへ
  [17.2, 2.6, -10.85, -43.4, 0.028], [17.2, 2.6, 10.85, -43.4, 0.028], [4.7, 3.5, 0, -43.85, 0.03]]; // 屋敷の前の横道
const CROSS = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // バラ園の四方の道
// 園路の縁石、生け垣と花壇、温室、バラ園、芝に散る小花。ひと続きの乱数の列で並べるので、まとめて1つの仕事にする
const gardenShape = job('garden', 700, () => {
  const rand = rng(SEED), fol = new Foliage(), b = new Builder(); rubble(rand)(MUTE, SLABS);
  for (const [w, d, x, z] of PATHS) { const along = d > w; for (const s of [-1, 1]) b.box(along ? 0.2 : w, 0.1, along ? d : 0.2, LIME, along ? x + s * (w / 2 + 0.08) : x, GROUND + 0.03, along ? z : z + s * (d / 2 + 0.08), flatO); }
  for (const [r, t] of [[5.5, 0.1], [3.5, 0.035]]) b.add(new THREE.TorusGeometry(r, t, 8, 96).rotateX(Math.PI / 2), r > 5 ? LIME : LIME2, { p: [0, GROUND + 0.04, -13], ...flatO });
  // 生け垣、丸い刈り込み、花壇
  const trunkless = (f, x, z, rd) => { for (let k = 0; k < 4; k++) f.ball(x, GROUND + 0.5 + k * 0.62, z, 0.72 - k * 0.15, 0x569a4d, { rand: rd, density: 0.9 }); };
  for (const s of [-1, 1]) {
    fol.hedge(s * 9.6, -7.2, 10, 0.8, 0.9, 0x5f9f4e, rand); fol.hedge(s * 9.4, -19.4, 10.4, 0.8, 0.9, 0x5f9f4e, rand);
    fol.hedge(s * 14.6, -13.3, 0.8, 12.8, 1.3, 0x57964a, rand); fol.hedge(s * 3.4, -24.4, 0.6, 6.4, 0.5, 0x5f9f4e, rand);
    for (let i = 0; i < 1; i++) { const z = -24.5 - i * 5; trunkless(fol, s * 6.2, z, rand); }
    for (const [x, z] of [[4.0, -7.2], [4.2, -19.0]]) { fol.ball(s * x, GROUND + 0.62, z, 0.62, 0x68ab52, { rand, density: 1.3 }); fol.ball(s * x, GROUND + 1.5, z, 0.4, 0x72b55a, { rand, density: 1.5 }); }
    for (let i = 0; i < 8; i++) fol.ball(s * (6.4 + i * 1.02), GROUND + 0.35, -8.4 - rand() * 0.3, 0.45 + rand() * 0.14, 0x6cad56, { roses: 12, rand, density: 1.2 });
    for (let i = 0; i < 7; i++) fol.ball(s * (7.2 + i * 1.02), GROUND + 0.35, -18.2, 0.48, 0x6cad56, { roses: 10, rand });
    for (let i = 0; i < 6; i++) fol.ball(s * (6.2 + i * 2.1), GROUND + 0.4, -45.4, 0.6, 0x62a24e, { roses: 8, rand, density: 0.8 });
    for (let i = 0; i < 5; i++) fol.ball(s * (8.1 + (i % 2) * 0.5), GROUND + 0.38, -2.4 + i * 1.35, 0.6, 0x6cad56, { roses: 12, rand });
  }
  const { frame, glass, inside } = sections(fol, rand), vine = vines(fol, rand);
  for (const [x, z, w, d] of [[0, -127.3, 126, 1], [-64.1, -52, 1, 148], [64.1, -52, 1, 148]]) { const n = Math.ceil(Math.max(w, d) / 14); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * Math.max(w, d), l = Math.max(w, d) / n; fol.hedge(x + (w > d ? t : 0), z + (w > d ? 0 : t), w > d ? l : w, w > d ? d : l, 2.1 + (i % 3) * 0.05, 0x4c8440, rand, GROUND, 0.13); } } // 塀の内側をふちどる高い生け垣
  const green = fol.shape();

  const spots = []; // 芝に散る小花
  while (spots.length < 1100) { const x = (rand() - 0.5) * 44, z = 4 - rand() * 45; if ((Math.abs(x) < 7.9 && z > TZ - 5.8 && z < TZ + 9) || Math.abs(x) < 2.9 || Math.hypot(x, z + 13) < 6.2 || (z < -41 && Math.abs(x) < 24)) continue; if (Math.sin(x * 0.7 + 1) * Math.sin(z * 0.6) > 0.1) spots.push([x, z]); }
  const n = spots.length, M = new Float32Array(n * 16), C = new Float32Array(n * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), cols = [0xffffff, 0xfff0a0, 0xffc4d8, 0xcdbcff].map((c) => new THREE.Color(c));
  spots.forEach(([x, z], i) => { const s = 0.7 + rand() * 0.8; q.setFromAxisAngle(up, rand() * 6.28); m.compose(new THREE.Vector3(x, GROUND, z), q, new THREE.Vector3(s, s, s)).toArray(M, i * 16); cols[i % 4].toArray(C, i * 3); });
  return { paths: b.shape(0.009), frame, glass, inside, vine, green, flowers: { n, M, C } };
});
early(gardenShape); early(terraceShape);
export function buildGarden(scene) {
  const { canopy } = terrace(scene), made = ask(gardenShape), fnt = fountain(scene);

  // 砂利の園路と、切り石の広場
  const gravel = gravelMat(), flags = flagMat();
  const pave = (geo, x, z, w, d, y, mat = flags) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, GROUND + y, z); m.receiveShadow = true; scene.add(m); wornSpot(x, z, Math.min(w, d) * 0.5); };
  for (const [w, d, x, z, y] of PATHS) { pave(new THREE.PlaneGeometry(w, d), x, z, w, d, y, gravel); worn(d > w ? [[x, z - d / 2], [x, z + d / 2]] : [[x - w / 2, z], [x + w / 2, z]], Math.min(w, d) + 0.35); }
  pave(new THREE.CircleGeometry(5.5, 72), 0, -13, 11, 11, 0.05);
  // 街灯
  const lampPos = [[-2.9, -6], [2.9, -6], [-6.2, -13], [6.2, -13], [-2.9, -20], [2.9, -20], [-2.9, -27.6], [2.9, -27.6], [-7.4, -41.6], [7.4, -41.6], [-2.9, 2], [2.9, 2]];
  const lampMat = { color: new THREE.Color() }, lampGlow = { value: 0 }; // 街灯の本体は模型
  const lampLights = lampPos.slice(0, 4).map(([x, z]) => { const l = new THREE.PointLight(0xffd6a4, 0, 12, 1.5); l.position.set(x, GROUND + 2.8, z); scene.add(l); return l; });
  const terraceLight = new THREE.PointLight(0xffd2a0, 0, 14, 1.3); terraceLight.position.set(1.2, 3.1, 3.6 + TZ); scene.add(terraceLight); lampLights.push(terraceLight);
  made.use(({ paths }) => scene.add(raise(paths, { outline: 0.009, material: stoneMat() })));

  { const { x, z, hx, hz } = GREENHOUSE, w = hx * 2 + 0.6, d = hz * 2 + 0.6; pave(new THREE.PlaneGeometry(w, d), x, z, w, d, 0.05); made.use(({ inside }) => raiseOrangery(scene, GREENHOUSE, inside)); }
  { const { x: X, z: Z } = ROSES, L = 7.7, c = 2.3 + L / 2; pave(new THREE.CircleGeometry(2.6, 48), X, Z, 5.2, 5.2, 0.04); for (const [dx, dz] of CROSS) { pave(new THREE.PlaneGeometry(dz ? 1.7 : L, dz ? L : 1.7), X + dx * c, Z + dz * c, dz ? 1.7 : L, dz ? L : 1.7, 0.035); worn([[X + dx * 2.3, Z + dz * 2.3], [X + dx * 10, Z + dz * 10]], 2.2); } }
  for (const [X, Z] of PARTERRES) { pave(new THREE.PlaneGeometry(17, 1.6), X, Z, 17, 1.6, 0.03); pave(new THREE.PlaneGeometry(1.6, 17), X, Z, 1.6, 17, 0.031); pave(new THREE.CircleGeometry(2.2, 40), X, Z, 4.4, 4.4, 0.04); }
  made.use(({ frame, glass }) => scene.add(raise(frame, { outline: 0.007, material: stoneMat() }), raise(glass, { outline: 0, cast: false, receive: false, material: glassMat(0xcfeee6, 0.22) })));
  buildGazebos(scene, made);
  made.use(({ green, flowers }) => {
    scene.add(raiseFoliage(green));
    const fs = [];
    for (let i = 0; i < 5; i++) { const p = new THREE.CircleGeometry(0.02, 6); p.scale(1, 0.7, 1); p.translate(0.022, 0, 0); p.rotateZ(i * 1.2566); p.rotateX(-Math.PI / 2); p.translate(0, 0.075, 0); fs.push(p); }
    const mat = nature(toon(0xffffff, { side: THREE.DoubleSide, gradientMap: softRamp }), { sway: 0.25, bloom: true }), im = spread(mergeGeometries(fs), mat, flowers); mat.defines.NO_GLOSS = 1; im.receiveShadow = true; scene.add(im); // 芝に散る小花
  });

  return { canopy, windows: { color: new THREE.Color(), glow: { value: 0 } }, spray: fnt.spray, lampMat, lampLights, lampGlow, lampPos };
}
