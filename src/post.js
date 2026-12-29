import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { UNWEIGH, LOOK, over } from './edges.js';

// 画面全体の仕上げ。物を描いたあと、接地の陰 → 前のコマとの混ぜ合わせ → 光のにじみ → 色味の順に掛ける。
// 縁をなめらかにする重い画面(1画素4点)は、物を描くときだけ使う。陰とにじみは半分の細かさで作っておき、最後の1回でまとめて重ねる
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const flat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false });
const half = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false }), full = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
// 1画素の中で、コマごとに少しずつ見る位置をずらす。8コマで画素の中をまんべんなく拾う
const SHIFT = [...Array(8).keys()].map((i) => [2, 3].map((b) => { let f = 1, r = 0; for (let k = i + 1; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b); } return r - 0.5; }));

export class Finish {
  constructor(renderer, scene, camera, bloom) {
    Object.assign(this, { renderer, scene, camera, bloom, ratio: 1, w: 4, h: 4, quad: new FullScreenQuad() });
    this.view = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.past = [full(), full()]; this.turn = 0; this.cut = true; this.calm = true; this.amp = 0.25; this.go = 0; this.edge = 0.12; this.seen = Array(16).fill(0); this.was = new THREE.Matrix4(); this.now = new THREE.Matrix4(); // past: 前のコマまでを混ぜた絵。cut: 次の1コマは混ぜない
    this.raw = half(); this.soft = half(); // 接地の陰。rが陰の濃さ、gが視点からの奥行き
    const rev = renderer.capabilities.reversedDepthBuffer; // 奥行きを逆向き(近くが1、遠くが0)に記録しているか
    const px = this.px = { value: new THREE.Vector2() }, tDepth = { value: this.view.depthTexture };
    this.ao = flat({ tDepth, inv: { value: camera.projectionMatrixInverse }, px, scale: { value: 1 } }, `uniform sampler2D tDepth; uniform mat4 inv; uniform vec2 px; uniform float scale; varying vec2 vUv;
        vec3 at(vec2 uv){ vec2 h = px * 0.5; uv = (floor(uv / h + 0.25) + 0.5) * h; vec4 p = inv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).r${rev ? '' : ' * 2.0 - 1.0'}, 1.0); return p.xyz / p.w; }
        void main(){ // 物のすき間や接地面に、やわらかい影を足す
          vec3 p = at(vUv); float d = -p.z;
          if (d > 60.0) { gl_FragColor = vec4(1.0, min(d, 6e4), 0.0, 1.0); return; }
          vec3 r = at(vUv + vec2(px.x, 0.0)) - p, l = p - at(vUv - vec2(px.x, 0.0)), t = at(vUv + vec2(0.0, px.y)) - p, b = p - at(vUv - vec2(0.0, px.y));
          vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
          vec2 c = mod(floor(gl_FragCoord.xy), 4.0); float a0 = (c.x * 4.0 + c.y) * 0.3927, sum = 0.0;
          float R = 0.55, rad = min(R * scale / d, 0.16);
          for (int i = 0; i < 14; i++) {
            float k = (float(i) + fract((c.x + c.y * 2.0) * 0.3125) + 0.2) / 14.0, a = a0 + float(i) * 2.399;
            vec3 v = at(vUv + vec2(cos(a) * px.x / px.y, sin(a)) * rad * k) - p; float q = length(v);
            sum += max(0.0, dot(v, n) / (q + 1e-4) - 0.12) * smoothstep(R * 1.6, R * 0.3, q);
          }
          gl_FragColor = vec4(mix(clamp(1.0 - sum / 14.0 * 2.1, 0.0, 1.0), 1.0, smoothstep(35.0, 60.0, d)), d, 0.0, 1.0);
        }`);
    this.blur = flat({ tRaw: { value: this.raw.texture } }, `uniform highp sampler2D tRaw; void main(){ // 4×4の粒をちょうど1回ずつ拾ってならす。奥行きの離れた所は混ぜない
          ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(tRaw, 0) - 1; float d = texelFetch(tRaw, q, 0).g, s = 0.0, w = 0.0;
          for (int i = -1; i < 3; i++) for (int j = -1; j < 3; j++) { vec2 t = texelFetch(tRaw, clamp(q + ivec2(i, j), ivec2(0), top), 0).rg; float k = step(abs(t.g - d), 0.06 * d + 0.03); s += t.r * k; w += k; }
          gl_FragColor = vec4(s / max(w, 1.0), d, 0.0, 1.0); }`);
    const tint = 'vec3 shade(float a){ return mix(vec3(0.42, 0.36, 0.46), vec3(1.0), a); }', hp = bloom.materialHighPassFilter; // にじみは、陰を掛けたあとの明るさで拾う
    hp.fragmentShader = hp.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'texture2D( tDiffuse, vUv ); texel = vec4( texel.rgb * texel.rgb, 1.0 );'); hp.needsUpdate = true;
    // 前のコマまでの絵を、奥行きをたよりに今の画面の位置へ運んで混ぜる。細い線や葉が、コマごとに別の点で拾われてまたたくのを防ぐ。色は明るさの平方根で持つ
    this.still = flat({ tColor: { value: this.view.texture }, tSoft: { value: this.soft.texture }, tPast: { value: null }, tDepth, px, nf: { value: new THREE.Vector2(0.1, 900) }, back: { value: new THREE.Matrix4() }, fresh: { value: 1 }, most: { value: 0.85 } }, `uniform sampler2D tColor, tPast; uniform highp sampler2D tSoft, tDepth; uniform vec2 px, nf; uniform mat4 back; uniform float fresh, most; varying vec2 vUv; ${tint} ${UNWEIGH}
        vec3 toY(vec3 c){ return vec3(dot(c, vec3(0.25, 0.5, 0.25)), (c.r - c.b) * 0.5, c.g * 0.5 - (c.r + c.b) * 0.25); } vec3 fromY(vec3 y){ float t = y.x - y.z; return vec3(t + y.y, y.x + y.z, t - y.y); } // 明るさと色味に分ける
        vec4 past(vec2 uv, vec2 size){ // 輪郭がぼけにくい拾い方(5点)
          vec2 p = uv * size, c = floor(p - 0.5) + 0.5, f = p - c, w0 = 0.6 * f * (f * (2.0 - f) - 1.0), w1 = 1.0 + f * f * (1.4 * f - 2.4), w2 = f * (0.6 + f * (1.8 - 1.4 * f)), w3 = 0.6 * f * f * (f - 1.0), w = w1 + w2, a = (c - 1.0) / size, b = (c + 2.0) / size, m = (c + w2 / w) / size;
          vec4 o = texture2D(tPast, m), s = o * w.x * w.y + texture2D(tPast, vec2(m.x, a.y)) * w.x * w0.y + texture2D(tPast, vec2(a.x, m.y)) * w0.x * w.y + texture2D(tPast, vec2(b.x, m.y)) * w3.x * w.y + texture2D(tPast, vec2(m.x, b.y)) * w.x * w3.y;
          return vec4(max(s.rgb / (w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y), 0.0), o.a); }
        void main(){
          ivec2 q = ivec2(gl_FragCoord.xy), lim = textureSize(tColor, 0) - 1; vec2 size = vec2(lim + 1);
          float d = nf.x * nf.y / (${rev ? 'nf.x +' : 'nf.y -'} texture2D(tDepth, vUv).r * (nf.y - nf.x)), s = 0.0, w = 0.0; vec2 f = vUv / px - 1.0, g = fract(f); ivec2 e = ivec2(floor(f)), top = textureSize(tSoft, 0) - 1; // ならした陰は、画素の右上の角を中心にしている
          for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 t = texelFetch(tSoft, clamp(e + ivec2(i, j), ivec2(0), top), 0).rg; float k = (i == 0 ? 1.0 - g.x : g.x) * (j == 0 ? 1.0 - g.y : g.y) * step(abs(t.g - d), 0.06 * d + 0.03) + 1e-5 * step(abs(t.g - d), 0.12 * d + 0.06); s += t.r * k; w += k; }
          vec3 dim = sqrt(shade(w > 0.0 ? s / w : 1.0)), c, m = vec3(0.0), v = vec3(0.0), lo = vec3(9e9), hi = vec3(-9e9); vec3 z = vec3(vUv, texelFetch(tDepth, q, 0).r);
          for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { ivec2 k = clamp(q + ivec2(i, j), ivec2(0), lim); vec3 t = toY(sqrt(max(unweigh(texelFetch(tColor, k, 0)), 0.0)) * dim); if (i == 0 && j == 0) c = t; m += t; v += t * t; lo = min(lo, t); hi = max(hi, t);
            if (i * j != 0) { float r = texelFetch(tDepth, k, 0).r; if (r ${rev ? '>' : '<'} z.z) z = vec3((vec2(k) + 0.5) / size, r); } } // 縁の画素は、手前にある物の動きに合わせる
          vec4 b = back * vec4(z.xy * 2.0 - 1.0, z.z${rev ? '' : ' * 2.0 - 1.0'}, 1.0); vec2 at = vUv - z.xy + b.xy / b.w * 0.5 + 0.5; vec4 o = past(at, size); float n = fresh > 0.5 || at != clamp(at, 0.0, 1.0) ? 0.0 : o.a;
          m /= 9.0; v = sqrt(max(v / 9.0 - m * m, 0.0)) * 1.25; lo = max(lo, m - v); hi = min(hi, m + v); vec3 h = toY(o.rgb), k = clamp(h, lo, hi); // まわりの今の色から外れた古い色は、残像になるので範囲へ収める
          float same = 1.0 - abs(c.x - k.x) / max(max(c.x, k.x), 0.2); same *= same; same *= same; float go = most * smoothstep(0.25, 1.4, length((at - vUv) * size)), a = max(max(1.0 / (n + 1.0), mix(0.05, 0.35, same * same)), go); // またたいている所ほど、前のコマを多く残す。画面の中で動いている所は、ずらして重ねるほどぼけるので、今のコマを主に使う
          gl_FragColor = vec4(max(fromY(mix(k, c, a)), 0.0), min(min(n + 1.0, 20.0), 1.0 / max(go, 0.05))); }`); // 止まったら数え直して、なめらかに落ち着かせる
    this.last = flat({ tColor: { value: null }, tGlow: { value: bloom.renderTargetsHorizontal[0].texture }, crisp: { value: 0 } }, `uniform sampler2D tColor, tGlow; uniform float crisp; varying vec2 vUv; ${LOOK}
        void main(){
          vec4 o = texture2D(tColor, vUv); vec3 c = o.rgb; float k = crisp * smoothstep(2.0, 10.0, o.a); if (k > 0.004) { ivec2 q = ivec2(gl_FragCoord.xy), t = textureSize(tColor, 0) - 1; vec3 n = texelFetch(tColor, min(q + ivec2(0, 1), t), 0).rgb, s = texelFetch(tColor, max(q - ivec2(0, 1), 0), 0).rgb, e = texelFetch(tColor, min(q + ivec2(1, 0), t), 0).rgb, w = texelFetch(tColor, max(q - ivec2(1, 0), 0), 0).rgb, lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))), d = c + (c * 4.0 - n - s - e - w) * k; c = clamp(d, max(lo - (hi - lo) * 0.12, 0.0), hi + (hi - lo) * 0.12); } // 動いているあいだだけ、何コマも混ぜてやわらかくなった所を引き締める
          c = look(c * c + texture2D(tGlow, vUv).rgb); vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.22;
          c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; // 霞や空のなだらかな色に、段の縞が出ないようにする
          gl_FragColor = vec4(c, 1.0); }`);
  }
  // 1画素で見る点の数。減らしたぶんは、コマごとにずらす幅を広げて補う
  set dots(n) { if (this.view.samples === n) return; this.view.samples = n; this.view.dispose(); this.cut = true; this.amp = n > 2 ? 0.25 : n ? 0.5 : 0.9; this.still.uniforms.most.value = n > 2 ? 0.85 : n ? 0.65 : 0.45; }
  setPixelRatio(r) { this.ratio = r; this.setSize(this.w, this.h); }
  setSize(w, h) {
    this.w = w; this.h = h; const W = Math.floor(w * this.ratio), H = Math.floor(h * this.ratio), a = Math.ceil(W / 2), b = Math.ceil(H / 2);
    this.view.setSize(W, H); this.past.forEach((t) => t.setSize(W, H)); this.cut = true; this.raw.setSize(a, b); this.soft.setSize(a, b); this.bloom.setSize(W, H); this.px.value.set(2 / W, 2 / H);
  }
  pass(material, target) { this.quad.material = material; this.renderer.setRenderTarget(target); this.quad.render(this.renderer); }
  render() {
    const R = this.renderer, B = this.bloom, c = this.camera, auto = R.autoClear, H = B.renderTargetsHorizontal, V = B.renderTargetsVertical; R.autoClear = false;
    const e = c.projectionMatrix.elements, x = e[8], y = e[9], s = SHIFT[this.turn = (this.turn + 1) % SHIFT.length], u0 = this.still.uniforms; if (this.calm) { const k = this.amp * (1 - 0.35 * this.go); e[8] -= s[0] * k * this.px.value.x; e[9] -= s[1] * k * this.px.value.y; }
    R.setRenderTarget(this.view); R.clear(); R.render(this.scene, c); e[8] = x; e[9] = y;
    const p = c.matrixWorld.elements, o = this.seen; if (Math.hypot(p[12] - o[12], p[13] - o[13], p[14] - o[14]) > 1.5 || p[8] * o[8] + p[9] * o[9] + p[10] * o[10] < 0.9) this.cut = true; const go = Math.hypot(p[8] - o[8], p[9] - o[9], p[10] - o[10], p[4] - o[4], p[5] - o[5], p[6] - o[6]) * 1200 + Math.hypot(p[12] - o[12], p[13] - o[13], p[14] - o[14]) * 200; this.go += (Math.min(1, go / 0.4) - this.go) * 0.25; this.last.uniforms.crisp.value = this.calm ? this.go * this.edge : 0; o.splice(0, 16, ...p); // 場面が切り替わったときは、前の絵を使わない
    this.now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u0.back.value.copy(this.now).invert().premultiply(this.was); this.was.copy(this.now); u0.fresh.value = this.cut || !this.calm ? 1 : 0; this.cut = false;
    this.ao.uniforms.scale.value = 0.5 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2)); u0.nf.value.set(c.near, c.far); this.pass(this.ao, this.raw); this.pass(this.blur, this.soft);
    u0.tPast.value = this.past[0].texture; this.pass(this.still, this.past[1]); this.past.reverse(); const done = this.last.uniforms.tColor.value = this.past[0].texture;
    B.highPassUniforms.tDiffuse.value = done; B.highPassUniforms.luminosityThreshold.value = B.threshold; this.pass(B.materialHighPassFilter, B.renderTargetBright);
    let from = B.renderTargetBright; B.separableBlurMaterials.forEach((m, i) => { const u = m.uniforms; u.colorTexture.value = from.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; this.pass(m, H[i]); u.colorTexture.value = H[i].texture; u.direction.value = UnrealBloomPass.BlurDirectionY; this.pass(m, V[i]); from = V[i]; });
    const u = B.compositeMaterial.uniforms; u.bloomStrength.value = B.strength; u.bloomRadius.value = B.radius; u.bloomTintColors.value = B.bloomTintColors; this.pass(B.compositeMaterial, H[0]);
    this.pass(this.last, null); over.u.tDeep.value = this.view.depthTexture; over.u.uTall.value = R.domElement.height; if (over.scene.children.some((o) => o.visible)) R.render(over.scene, c); R.autoClear = auto;
  }
}
