import * as THREE from 'three';
import { book } from './crew.js';

// 室内だけの明るさ。屋根の下なので日光は当てず、空の明るさと灯りだけで照らす
export const indoor = { sky: { value: 0.6 }, warm: { value: new THREE.Color(0.3, 0.26, 0.2) }, shops: 0, wing: 0, lamp: { value: 0 }, win: { value: new THREE.Color(0, 0, 0) } }; // lamp: 廊下の吊り灯の強さ(夜に1)
// wing: 棟の部屋の中にいるとき1。昼は大きな窓からの明るさを足す
// shops: 店の通りにいるとき1、棟の部屋の中は0.55。夜は電灯のぶん明るくする
// win: 窓から入る光の色と強さ。棟の部屋は外側の窓、店は通りに面した飾り窓と、外に出ている横の壁と裏の窓から入る
const WINDOW = `
float winPart(vec3 n, vec3 l, float d, float reach) { return (0.38 + 0.62 * max(dot(n, l), 0.0)) * exp(-max(d, 0.0) / reach); }
float winLight(vec3 p, vec3 n) {
  float a = abs(p.x), s = sign(p.x);
  if (p.z > 61.0 && p.z < 107.0 && a > 5.4) { float b = p.z < 84.0 ? 62.0 : 88.0; // 店。2軒ずつの並びが2つ
    return winPart(n, vec3(-s, 0.35, 0.0) * 0.944, a - 5.5, 4.6) + 0.4 * winPart(n, vec3(0.0, 0.35, -1.0) * 0.944, p.z - b, 2.6) + 0.4 * winPart(n, vec3(0.0, 0.35, 1.0) * 0.944, b + 18.0 - p.z, 2.6) + 0.3 * winPart(n, vec3(s, 0.35, 0.0) * 0.944, 13.0 - a, 2.4) * step(a, 13.0); }
  if (p.z < -70.62 && a > 21.9 && a < 28.2) return winPart(n, vec3(s, 0.35, 0.0) * 0.944, 28.0 - a, 4.2); // 棟の部屋。境は壁の面(-70.7)から離しておく。ぴったりだと、その壁の明るさが点ごとにちらつく
  return 0.0; }`;
// 夜のつり灯り。店は笠つきの電灯と紙の提灯(street.jsが置いた位置を書き出す)、棟の部屋は天井の灯り1つ。真下ほど明るく、離れるほど暗くなる
export const pendants = book('pendants', []); // [x, y, z, 紙の提灯なら1]
const f1 = (v) => Number(v).toFixed(3), LAMPS = () => `
const vec4 PEND[${pendants.length || 1}] = vec4[${pendants.length || 1}](${(pendants.length ? pendants : [[0, 0, 0, 0]]).map((p) => `vec4(${p.map(f1).join(', ')})`).join(', ')});
float roomLamp(vec3 p, vec3 n) {
  float a = abs(p.x), sum = 0.0;
  if (p.z > 61.0 && p.z < 107.0 && a > 5.4) { for (int i = 0; i < ${pendants.length || 1}; i++) { vec4 q = PEND[i]; vec3 l = q.xyz - p; if (abs(l.z) > 5.5 || q.x * p.x < 0.0) continue; float d = length(l), f = smoothstep(6.0, 0.5, d); l /= max(d, 0.001);
      sum += f * mix(mix(0.22, 1.0, smoothstep(-0.05, 0.4, l.y)), 0.85, q.w) * (0.3 + 0.7 * max(dot(n, l), 0.0)) / (0.55 + 0.3 * d * d) + q.w * 1.3 * smoothstep(0.34, 0.24, d); } return min(sum, 1.7); }
  if (p.z < -70.62 && a > 21.9 && a < 28.2) { vec3 l = vec3(sign(p.x) * 25.0, (p.y > 5.3 ? 5.5 : 0.46) + 3.72, -70.6 - (floor((-70.6 - p.z) / 6.0) + 0.5) * 6.0) - p; float d = length(l); return 1.15 * (0.32 + 0.68 * max(dot(n, l / d), 0.0)) / (0.8 + 0.1 * d * d); }
  return 0.0; }`;
export const INDOOR = 1; // 床の映り込みに写すもののレイヤー
export function keepIndoor(mat, key = '') {
  mat.userData.indoor = true; const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    prev?.call(mat, s, r); s.uniforms.uInSky = indoor.sky; s.uniforms.uInWarm = indoor.warm; s.uniforms.uWin = indoor.win; s.uniforms.uLampOn = indoor.lamp;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#define INDOOR_ROOM\n#include <common>\nuniform float uInSky; uniform vec3 uInWarm, uWin; uniform float uLampOn;').replace('void main() {', `${WINDOW}${LAMPS()}\nvoid main() {`)
      .replace('#include <lights_fragment_begin>', `${THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_DIR_LIGHTS > 0/g, '0 > 1')}\nirradiance = irradiance * uInSky + uInWarm * PI ;\n{ vec3 iwp = cameraPosition - vViewPosition * mat3(viewMatrix), iwn = geometryNormal * mat3(viewMatrix); irradiance += uWin * (PI * winLight(iwp, iwn)); if (uLampOn > 0.02) irradiance += vec3(1.0, 0.76, 0.47) * (PI * uLampOn * roomLamp(iwp, iwn)); }`);
  };
  const k = mat.customProgramCacheKey?.bind(mat); mat.customProgramCacheKey = () => `in${key}${k ? k() : ''}`;
  return mat;
}
export function tagIndoor(o) { o.traverse((q) => q.layers.enable(INDOOR)); return o; }
