import * as THREE from 'three';
import { OK, toLab } from './oklch.js';
// 霞。遠い物ほど、見る向きにある空の色へ溶かす。1色の霞だと、雨空の前で遠くのビルが白い切り抜きに見えるため
const H = { fog: new Float32Array(4), low: new Float32Array(4), mid: new Float32Array(4), top: new Float32Array(4) }; // 配列はコピーされずに全部の素材で共有される
const U = { uHazeFog: { value: H.fog }, uHazeLow: { value: H.low }, uHazeMid: { value: H.mid }, uHazeTop: { value: H.top } };
export function setHaze(fog, low, mid, top, amount) { H.fog.set(toLab(fog)); H.low.set(toLab(low)); H.mid.set(toLab(mid)); H.top.set(toLab(top)); H.mid[3] = amount; } // OKLabの値で渡す
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n  varying float vFogDepth; varying vec3 vFogDir;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n  vFogDepth = -mvPosition.z; vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n  uniform vec3 fogColor; uniform float fogNear, fogFar; uniform vec4 uHazeFog, uHazeLow, uHazeMid, uHazeTop; varying float vFogDepth; varying vec3 vFogDir;\n' + OK + '\n#endif';
C.fog_fragment = `#ifdef USE_FOG
  if (vFogDepth > fogNear) { float hzY = normalize(vFogDir).y; vec3 hzC = skyLab(uHazeLow.rgb, uHazeMid.rgb, uHazeTop.rgb, hzY); // 空と同じ色の段
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fromOklab(mix(uHazeFog.rgb, hzC, uHazeMid.a * smoothstep(0.0, 0.1, hzY))), smoothstep(fogNear, fogFar, vFogDepth)); }
#endif`;
Object.assign(THREE.UniformsLib.fog, U); for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.fogColor) Object.assign(THREE.ShaderLib[k].uniforms, U);
// 自作の素材(水やガラス)にも霞をかける
export function misty(m) {
  const at = 'gl_Position = projectionMatrix * viewMatrix * w;'; if (!m.vertexShader.includes(at)) throw new Error('misty: 頂点の式が違います');
  m.vertexShader = '#include <fog_pars_vertex>\n' + m.vertexShader.replace(at, 'vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n');
  m.fragmentShader = '#include <fog_pars_fragment>\n' + m.fragmentShader.replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n#include <fog_fragment>\n');
  Object.assign(m.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.fog)); m.fog = true; return m;
}
