import * as THREE from 'three';
// 物の縁のならし方。1画素を4点に分けて描いた色を、光の量のまま平均すると、明るい所と暗い所の境目では最初の1点だけで明るさが大きく変わり、門の格子や窓の桟のような細い線が、動くたびにまたたく。
// 目で見た明るさの段がそろうように、暗い色ほど重く数えて平均する。色に重みを掛けて描き、アルファに重みを入れておいて、ならしたあとで割り戻す。面の内側の色は変わらない
const TAIL = `
#ifdef OPAQUE
  { float edL = dot(max(gl_FragColor.rgb, vec3(0.0)), vec3(0.3, 0.59, 0.11)); gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * (0.603 / (sqrt(sqrt(min(edL, 1.0) + 0.0123)) * max(edL, 1.0))); }
#else
  gl_FragColor.rgb *= gl_FragColor.a;
#endif
`;
THREE.ShaderChunk.premultiplied_alpha_fragment = TAIL; // three.jsの素材は、どれも最後にこの1行を通る
export const UNWEIGH = 'vec3 unweigh(vec4 t){ return t.rgb / max(t.a, 1e-4); }'; // 描いた絵を読むときに、重みを割り戻す
// 自作の素材にも同じ後始末を付ける。透ける物は、下にある物の重みをそのまま使って重ねる(光の足し算としては、これまでと同じ結果になる)
const seen = new WeakSet(); // 何度呼んでも、1つの素材に付けるのは1回だけ
export function weigh(scene) {
  scene.traverse((o) => { for (const m of [o.material].flat()) {
    if (!m || seen.has(m)) continue; seen.add(m);
    if (m.isShaderMaterial) m.fragmentShader = m.fragmentShader.replace(/void\s+main\s*\(\s*\)/, 'void drawn()') + `\nvoid main(){ drawn();\n${TAIL}\n}`;
    if (m.transparent) Object.assign(m, { blendDst: m.blending === THREE.AdditiveBlending ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blending: THREE.CustomBlending, blendSrc: THREE.DstAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  } });
}
// 仕上げの色味。暗部を青く、明部をわずかに暖かくし、コントラストと彩度を少し上げる
export const LOOK = 'vec3 look(vec3 c){ c = clamp(sRGBTransferOETF(vec4(c, 1.0)).rgb, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.32); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.08); return c + mix(vec3(-0.008, 0.0, 0.028), vec3(0.012, 0.004, -0.012), smoothstep(0.1, 0.8, l)); }';
// 雨・雪・花びら・しぶきのように速く動く小さな物は、前のコマと混ぜると薄れて消える。混ぜ終えた絵の上へ、あとから直接描く
export const over = { scene: new THREE.Scene(), u: { tDeep: { value: null }, uTall: { value: 800 } } }; // tDeep: 画面の奥行き  uTall: 画面の縦の画素数
export function lay(o) {
  const m = o.material; Object.assign(m.uniforms, over.u); m.depthTest = false;
  m.fragmentShader = `uniform highp sampler2D tDeep; ${LOOK}\n${m.fragmentShader.replace('#include <colorspace_fragment>', '').replace(/void\s+main\s*\(\s*\)/, 'void drawn()')}
    void main(){ float z = texelFetch(tDeep, ivec2(gl_FragCoord.xy), 0).r; // 手前に物がある所には描かない
    #ifdef USE_REVERSED_DEPTH_BUFFER
      if (gl_FragCoord.z < z) discard;
    #else
      if (gl_FragCoord.z > z) discard;
    #endif
      drawn(); gl_FragColor.rgb = look(gl_FragColor.rgb); }`;
  over.scene.add(o); return o;
}
