import * as THREE from 'three';
import { shared, setNeon } from './toon.js';
import { OK, setSky, toLab, lerpOk } from './oklch.js';
import { setHaze } from './haze.js';
import { lay } from './edges.js';
import { snow, season, winterSwap, GROUND, ROOFED, TZ } from './garden.js';
import { indoor } from './indoor.js';
import { refresh } from './water.js';

// 時間帯ごとの色と光
const TIMES = {
  morning: { sun: [-7, 5.2, 8], sunC: 0xffe6c4, sunI: 1.75, sky: 0xdcebff, gnd: 0xd9cfc4, hemi: 1.5, top: 0x6fb2e8, mid: 0xbfe0f4, low: 0xffeed8, fog: 0xe6eef2, cl: 0xfffaf2, cs: 0xd9dced, glass: 0x9cc7e6, win: 0, lamp: 0, star: 0, bloom: 0.12 },
  day: { sun: [-5, 9, 8], sunC: 0xfff6e2, sunI: 1.95, sky: 0xd6e8ff, gnd: 0xd5d8c4, hemi: 1.42, top: 0x3478c4, mid: 0x86bce6, low: 0xe2eff3, fog: 0xcfe1ea, cl: 0xffffff, cs: 0xa9bfd8, glass: 0x86bfe8, win: 0, lamp: 0, star: 0, bloom: 0.1 },
  evening: { sun: [-9, 3.6, 5], sunC: 0xffac6e, sunI: 2.1, sky: 0xd6bfe6, gnd: 0xc9a08e, hemi: 1.25, top: 0x5a6cb8, mid: 0xf2a08e, low: 0xffd89a, fog: 0xf3bd9f, cl: 0xffd9b8, cs: 0xd3a4bd, glass: 0xffc596, win: 0.55, lamp: 5, star: 0.12, bloom: 0.26 },
  night: { sun: [5, 8, 7], sunC: 0xa9c2ff, sunI: 0.75, sky: 0x8095d6, gnd: 0x4a5078, hemi: 0.95, top: 0x0d1740, mid: 0x24356e, low: 0x50609c, fog: 0x44548e, cl: 0x6474ab, cs: 0x3a4880, glass: 0x56648e, win: 1.5, lamp: 13, star: 1, bloom: 0.45 },
};
const COLORS = ['sunC', 'sky', 'gnd', 'top', 'mid', 'low', 'fog', 'cl', 'cs', 'glass'];
const NUMS = ['sunI', 'hemi', 'win', 'lamp', 'star', 'bloom'];
const SEASONS = { summer: { aut: 0, frost: 0 }, autumn: { aut: 1, frost: 0 }, winter: { aut: 0, frost: 1 } }; // 初夏・秋・冬
const WEATHER = {
  clear: { sun: 1, amb: 1, grey: 0, rain: 0, snow: 0, petal: 0, cover: 0, wind: 1, lay: 0 },
  petal: { sun: 1, amb: 1, grey: 0, rain: 0, snow: 0, petal: 1, cover: 0, wind: 1.9, lay: 0 },
  rain: { sun: 0.28, amb: 1.08, grey: 0.72, rain: 1, snow: 0, petal: 0, cover: 1, wind: 1.4, lay: 0 },
  snow: { sun: 0.5, amb: 1.12, grey: 0.5, rain: 0, snow: 1, petal: 0, cover: 1, wind: 0.5, lay: 1 },
};

function sky() {
  const lab = () => ({ value: new THREE.Vector3() }), u = { top: lab(), mid: lab(), low: lab(), haze: lab(), amb: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, star: { value: 0 }, clear: { value: 1 }, cl: lab(), cs: lab(), grey: { value: 0 }, drift: { value: 0 } };
  u.uTime = shared.time;
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); // いちばん遠くに置く
      #ifdef USE_REVERSED_DEPTH_BUFFER
        gl_Position = vec4(p.xy, 0.0, p.w);
      #else
        gl_Position = p.xyww;
      #endif
      }`,
    fragmentShader: `uniform vec3 top, mid, low, haze, sunDir, sunC, amb; uniform vec3 cl, cs; /* top・mid・low・haze・cl・csはOKLabの値 */ uniform float star, clear, uTime, grey, drift; varying vec3 vD;
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 q = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(q.x, q.y, f.x), mix(q.z, q.w, f.x), f.y); }
      ${OK}
      vec3 cloudC(float l){ return fromOklab(oklabLight(labMix(cs, cl, l), l, sunC, amb, 0.5)); } // 雲の影は青紫へ、日の当たる所は日の色へ
      const mat2 RM = mat2(0.8, 0.6, -0.6, 0.8);
      float puff(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { float q = n2(p); s += a * (i < 2 ? q : 1.0 - abs(q * 2.0 - 1.0)); p = RM * p * 2.07 + 3.1; a *= 0.48; } return s; } // 上はもこもこした縁になる雑音
      vec4 cumulus(vec3 d, vec3 L, float raw){ // 平らな底と盛り上がる頭をもつ積雲を、方位と高さの面に描く
        float az = raw * 2.6 + drift, el = d.y; vec4 o = vec4(0.0);
        for (int k = 0; k < 2; k++) { float K = float(k), base = 0.085 + K * 0.15, sc = 1.0 + K * -0.3; vec2 p = vec2(az * (1.9 - K * 0.5) + K * 17.3 + drift * K * 0.4, (el - base) * (5.4 - K * 1.3));
          float pf = puff(p * vec2(1.7, 2.3) + 9.0), cell = n2(vec2(p.x * 0.8 + K * 5.0, 3.0 + K)) + (pf - 0.5) * 0.4, top = smoothstep(0.38 - grey * 0.3, 0.8, cell) * (1.0 - K * 0.1); // 雲のある方角と高さ
          float h = p.y / max(top, 0.05), dens = pf - 0.27 - 0.6 * smoothstep(0.25, 1.1, h) - 0.85 * smoothstep(0.1, -0.16, p.y) - (1.0 - smoothstep(0.1, 0.5, top)) * 0.75;
          float a = smoothstep(0.0, 0.13, dens); if (a < 0.01) continue; vec2 off = normalize(vec2(L.x * 1.0, 0.9)) * 0.16; float up = puff((p + off) * vec2(1.7, 2.3) + 9.0) - 0.27 - 0.6 * smoothstep(0.25, 1.1, (p.y + off.y) / max(top, 0.05)) - 0.85 * smoothstep(0.1, -0.16, p.y + off.y);
          float lit = smoothstep(0.34, -0.12, up); lit = mix(lit, smoothstep(0.0, 0.9, h), 0.35); float bump = puff(p * vec2(3.4, 4.6) + 4.0); vec3 c = cloudC(0.34 * (1.0 - grey) + (0.66 + 0.34 * grey) * smoothstep(0.05, 0.85, lit + (bump - 0.5) * 0.6)); /* 陰にも空の照り返しが入り、中の凹凸が見える */ c += sunC * pow(max(dot(d, L), 0.0), 8.0) * (1.0 - a) * 0.4;
          o.rgb = mix(o.rgb, c, a * (1.0 - o.a)); o.rgb = o.a > 0.0 ? o.rgb : c; o.a += a * (1.0 - o.a) * (K < 0.5 ? 0.97 : 0.86); }
        return o; }
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vD);
        vec3 sL = normalize(sunDir), q3 = mix(haze, skyLab(low, mid, top, d.y), smoothstep(-0.004, 0.04, d.y)); // 地平線は霞の色にして、遠くの街と地面を空へつなぐ
        float s = dot(d, sL); q3 = oklabLight(q3, 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(sL.xz)), sunC, amb, 0.28 * clear * smoothstep(0.05, 0.4, d.y)); // 日のある側は日の色へ、反対側は青紫へ少し寄せる
        q3 = labMix(q3, toOklab(sunC), pow(max(s, 0.0), 60.0) * 0.3 * clear); vec3 c = fromOklab(q3);
        c += sunC * smoothstep(mix(0.9985, 0.9995, star), mix(0.999, 0.99965, star), s) * 0.9 * clear;
        vec3 g = d * 130.0, id = floor(g); float r = h(id);
        float tw = 0.65 + 0.35 * sin(uTime * 2.0 + r * 90.0);
        c += vec3(0.9, 0.95, 1.0) * step(0.992, r) * smoothstep(0.42, 0.1, length(fract(g) - 0.5)) * star * clear * tw * smoothstep(0.05, 0.25, d.y);
        if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.18); float w = smoothstep(0.48, 0.95, puff(vec2(q.x * 0.55 + drift * 0.5, q.y * 1.9) + n2(q * 0.8) * 0.9)) * smoothstep(0.16, 0.45, d.y) * (0.34 + grey * 0.4); c = mix(c, cloudC(0.8), w); float raw = atan(d.x, -d.z), sm = 0.5 * smoothstep(2.72, 3.14159, abs(raw)); vec4 k = cumulus(d, sL, raw); if (sm > 0.0) { vec4 k2 = cumulus(d, sL, raw - sign(raw) * 6.28319); float A = mix(k.a, k2.a, sm); k = vec4(mix(k.rgb * k.a, k2.rgb * k2.a, sm) / max(A, 0.001), A); } /* 方角が一周する門の真上で、雲が縦に切れないよう左右の絵を混ぜる */ c = mix(c, mix(k.rgb, fromOklab(labMix(low, mid, 0.4)), smoothstep(0.17, 0.02, d.y) * 0.55), k.a * smoothstep(0.0, 0.05, d.y) * (1.0 - min(grey * 1.7, 0.92) * smoothstep(0.62, 0.3, d.y))); /* 雨や雪の空では、低い所の白い雲を消す。霞に溶けたビルの形に雲が切れて見えるため */ }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 100; m.frustumCulled = false; // 木や建物を描いたあと、空いている所だけに描く。雲の計算が重いので
  return { mesh: m, u };
}

// 雨・雪・花びら。日よけの下には降らせない
const BOX = [34, 13, 40];
function fall(kind, count) {
  const quad = kind === 'rain' ? new THREE.PlaneGeometry(0.012, 0.55) : kind === 'snow' ? new THREE.CircleGeometry(0.028, 8) : (() => {
    const g = new THREE.CircleGeometry(0.05, 8); g.scale(0.7, 1, 1); return g;
  })();
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
  const s = new Float32Array(count * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  const mode = { rain: 0, snow: 1, petal: 2 }[kind];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: shared.time, uSeason: season, amt: { value: 0 }, cover: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `attribute vec4 seed; uniform float uTime, amt, cover, uTall; uniform vec2 uSeason; varying float vA; varying vec3 vC, vE; // vE: 中心からの画素数、縁までの画素数、薄め方
      ${ROOFED}
      void main(){
        vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(',')});
        float sp = ${['11.0 + seed.w * 4.0', '0.75 + seed.w * 0.5', '0.55 + seed.w * 0.45'][mode]};
        float lo = ${mode === 2 ? GROUND.toFixed(1) : `max(${GROUND.toFixed(1)}, cameraPosition.y - box.y * 0.5)`}, y = mod(seed.y * box.y - uTime * sp - lo, box.y) + lo; // 雨と雪は、空へ上がってもまわりに降る
        vec3 c = vec3(mod(seed.x * box.x + ${['0.0', 'sin(uTime * 0.6 + seed.w * 6.3) * 0.7', 'uTime * 0.7 + sin(uTime + seed.w * 6.3) * 0.6'][mode]}, box.x), y, seed.z * box.z);
        c.xz = mod(c.xz - cameraPosition.xz, box.xz) - box.xz * 0.5 + cameraPosition.xz; // カメラのまわりだけに降らせる
        vec3 p = position; vec4 mv; float s = projectionMatrix[1][1] * uTall * 0.5 / max(-(viewMatrix * vec4(c, 1.0)).z, 0.1), w, k; // s: 1mが何画素か。1画素より細い物は、太さを保って薄くする
        ${['w = 0.006 * s; k = max(w, 0.35) + 0.5; p.x = sign(position.x) * k / s; vE = vec3(sign(position.x) * k, k, w / max(w, 0.35));', 'w = 0.028 * s; k = max(w, 0.5) + 0.5; p = position / 0.028 * k / s; vE = vec3(length(position) / 0.028 * k, k, pow(w / max(w, 0.5), 2.0));', 'vE = vec3(length(position.xy / vec2(0.035, 0.05)), 1.0, 1.0);'][mode]}
        ${mode === 2 ? `float a = uTime * (1.2 + seed.w * 2.0) + seed.x * 6.3; float ca = cos(a), sa = sin(a);
          p.yz = mat2(ca, -sa, sa, ca) * p.yz; a *= 0.7; ca = cos(a); sa = sin(a); p.xz = mat2(ca, -sa, sa, ca) * p.xz;
          mv = viewMatrix * vec4(c + p, 1.0);` : mode === 0 ? `vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); mv = viewMatrix * vec4(c + right * (p.x + p.y * 0.05) + vec3(0.0, p.y, 0.0), 1.0);`
          : 'mv = viewMatrix * vec4(c, 1.0); mv.xyz += p;'}
        bool under = cover > 0.5 && abs(c.x) < 6.6 && c.z > ${(TZ - 3.6).toFixed(1)} && c.z < ${(TZ + 5.2).toFixed(1)} && c.y < 3.9;
        vA = (under || roofed(c) > 0.5 || seed.w * 0.999 + 0.0 > amt * 1.001 || -(viewMatrix * vec4(c, 1.0)).z < 2.3 || (c.y < 14.0 && c.z > -70.6 && (abs(c.x) < 7.2 && c.z < -52.4 || abs(c.x) < 19.0 && c.z < -53.0))) ? 0.0 : 1.0; // 目の前と、屋敷・棟・回廊・店・温室の中と、日よけ・屋台・あずまやの下には降らせない
        vC = mix(vec3(1.0, 0.62, 0.74), vec3(1.0, 0.86, 0.9), seed.z); // 秋は色づいた葉、冬は白い風花になる
        vC = mix(vC, mix(vec3(1.0, 0.74, 0.16), vec3(0.92, 0.34, 0.12), step(0.6, seed.z)), uSeason.x); vC = mix(vC, vec3(0.95, 0.97, 1.0), uSeason.y);
        gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform vec3 tint; varying float vA; varying vec3 vC, vE; void main(){ float e = clamp((vE.y - abs(vE.x))${mode === 2 ? ' / max(fwidth(vE.x), 1e-4)' : ''}, 0.0, 1.0) * vE.z;
      gl_FragColor = ${['vec4(vec3(0.8, 0.9, 1.0) * tint, 0.42 * e)', 'vec4(vec3(0.97, 0.99, 1.0) * tint, 0.92 * e)', 'vec4(vC * tint, e)'][mode]};
      #include <colorspace_fragment>
    }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5;
  return m;
}

export class Env {
  constructor(scene, garden, bloom, town, hall) {
    Object.assign(this, { scene, garden, bloom, town, hall });
    this.sky = sky(); this.sky.mesh.frustumCulled = false; scene.add(this.sky.mesh); // 空はいつもカメラのまわりにある
    scene.fog = new THREE.Fog(0xffffff, 30, 190);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    const c = this.sun.shadow.camera; c.left = -44; c.right = 44; c.top = 60; c.bottom = -60; c.near = 1; c.far = 190;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 2.5;
    this.sun.target.position.set(0, 0, -52);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.rain = fall('rain', 2600); this.snowfall = fall('snow', 2600); this.petals = fall('petal', 620);
    for (const o of [this.rain, this.snowfall, this.petals]) lay(o);
    this.time = 'day'; this.weather = 'clear'; this.season = 'summer';
    this.cur = this.target(); this.apply();
  }
  target() {
    const t = TIMES[this.time], w = WEATHER[this.weather], o = { ...w, ...SEASONS[this.season], dir: new THREE.Vector3(...t.sun) };
    for (const k of COLORS) o[k] = new THREE.Color(t[k]);
    for (const k of NUMS) o[k] = t[k];
    for (const k of ['top', 'mid', 'low', 'fog', 'cl', 'cs']) { // 雨や雪では空の色を灰色に寄せる
      const c = o[k], l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * (k === 'top' ? 1.15 : 0.86);
      lerpOk(c, new THREE.Color(l * 0.95, l, l * 1.07), w.grey);
    }
    if (w.cover) { o.win = Math.max(o.win, 0.4); o.lamp = Math.max(o.lamp, 2.5); }
    return o;
  }
  set(time, weather, when) { if (time) this.time = time; if (weather) this.weather = weather; if (when) this.season = when; this.goal = this.target(); }
  // 影を落とす範囲をカメラについて動かす。影のちらつきを防ぐため、影の絵の1マスごとに動かす
  follow() {
    const cz = this.camera?.position.z ?? 0, ease = (q) => { const t = Math.min(1, Math.max(0, q)); return t * t * (3 - 2 * t); }, dir = this.cur.dir.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right), p = new THREE.Vector3(0, 0, -52 + 100 * ease((cz + 6) / 40) + 48 * ease((cz - 58) / 36)), a = 88 / this.sun.shadow.mapSize.x, b = 120 / this.sun.shadow.mapSize.y;
    const x = Math.round(p.dot(right) / a) * a, y = Math.round(p.dot(up) / b) * b;
    this.sun.target.position.copy(right.multiplyScalar(x)).addScaledVector(up, y).addScaledVector(dir, p.dot(dir)); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 90);
  }
  // 霞は地面の近くに濃くたまる。高く上がるほど薄くして、雨や雪の日も見下ろした街が見えるようにする。街の外れは霞に隠れたままにする
  mist() {
    if (this.camera && this.town.fallen?.visible) this.town.fallen.cull(this.camera.position);
    const f = this.scene.fog, g = this.cur.grey, p = this.camera?.position, t = p ? Math.min(1, Math.max(0, (p.y - 4) / 36)) : 0, up = t * t * (3 - 2 * t), edge = p ? 560 - 0.9 * Math.hypot(p.x, (p.z + 45) * 0.9) : 999;
    f.near = 62 - g * 20 + up * (40 + g * 20); f.far = Math.min(330 - g * 115 + up * (130 - g * 45), Math.max(330, edge));
  }
  update(dt) {
    this.mist();
    if (this.goal) { refresh();
      const k = 1 - Math.exp(-dt * 2.2), c = this.cur; let rest = 0;
      for (const n in c) {
        const g = this.goal[n];
        if (n === 'frost' || n === 'aut') { const d = g - c[n]; c[n] += Math.sign(d) * Math.min(Math.abs(d), dt * 0.28); rest = Math.max(rest, Math.abs(g - c[n])); } // 季節はゆっくり一定の速さで移る
        else if (typeof g === 'number') { c[n] += (g - c[n]) * k; rest = Math.max(rest, Math.abs(g - c[n])); if (Math.abs(g - c[n]) < 0.002) c[n] = g; }
        else if (g.isColor) lerpOk(c[n], g, k); // 時間帯の色の移り変わりもOKLCHで混ぜる
        else c[n].lerp(g, k);
      }
      this.settle = rest < 0.002 ? (this.settle || 0) + dt : 0;
      if (this.settle > 3) { this.cur = this.goal; this.goal = null; this.settle = 0; }
      this.apply();
    }
    this.inside(); this.follow(); shared.wind.value = this.cur.wind;
    this.sky.u.drift.value += dt * 0.0035 * this.cur.wind;
  }
  // 館内: 昼は空の明るさ、夜は灯りの色が勝つ。店や棟へ出入りすると変わるので、毎コマ決め直す
  inside() {
    const c = this.cur, night = c.star;
    indoor.lamp.value = Math.min(1, c.win / 1.5 + c.grey * 0.12); indoor.sky.value = 0.62 - night * 0.12; indoor.warm.value.setRGB(0.27, 0.235, 0.19).multiplyScalar(0.85 + night * 0.25 + c.grey * 0.15); { const w = (1 - night) * Math.max(indoor.wing, indoor.shops); /* 店も大きな飾り窓の明るさを足す */ indoor.sky.value += 0.3 * w; indoor.warm.value.r += 0.13 * w; indoor.warm.value.g += 0.12 * w; indoor.warm.value.b += 0.1 * w; } indoor.win.value.setRGB(1, 0.985, 0.95).lerp(c.sunC, 0.35).multiplyScalar(0.62 * (1 - night) * (1 - c.grey * 0.45)); { const k = night * indoor.shops; indoor.warm.value.r += 0.05 * k; indoor.warm.value.g += 0.035 * k; indoor.warm.value.b += 0.02 * k; /* 残りはつり灯りが照らす */ }
  }
  apply() {
    const c = this.cur, g = this.garden, S = this.sky.u, night = c.star;
    this.sun.position.copy(c.dir).normalize().multiplyScalar(90).add(this.sun.target.position);
    this.sun.color.copy(c.sunC); this.sun.intensity = c.sunI * c.sun; this.sun.shadow.intensity = 1 - 0.6 * c.grey;
    this.hemi.color.copy(c.sky); this.hemi.groundColor.copy(c.gnd); this.hemi.intensity = c.hemi * c.amb;
    for (const n of ['top', 'mid', 'low', 'cl', 'cs']) S[n].value.set(...toLab(c[n])); S.sunC.value.copy(c.sunC); S.amb.value.copy(c.sky); S.star.value = night; S.clear.value = 1 - c.grey;
    // 空に見える太陽と月は、光源と別に洋館側へ置く
    S.sunDir.value.set(night > 0.5 ? 0.42 : -0.62, night > 0.5 ? 0.5 : 0.12 + c.dir.y * 0.05, -1);
    S.grey.value = c.grey;
    this.scene.fog.color.copy(c.fog); S.haze.value.set(...toLab(c.fog)); setHaze(c.fog, c.low, c.mid, c.top, 0.45 + c.grey * 0.45); setSky(c);
    g.windows.glow.value = c.win;
    g.lampMat.color.setHex(0xfff3dc).multiplyScalar(0.9 + c.lamp * 0.07); for (const l of g.lampLights) l.intensity = c.lamp * (l === g.lampLights.at(-1) ? 0.5 - 0.15 * c.cover : 0.55);
    g.lampGlow.value = 0.08 + c.lamp * 0.085; this.town.lights.set(Math.min(1, c.lamp / 9));
    this.hall.rayMat.uniforms.tint.value.copy(c.sunC).multiplyScalar(0.075 * (1 - c.grey * 0.75) * (1 - night * 0.6));
    snow.value = Math.max(c.lay, c.frost * 0.66); season.value.set(c.aut, c.frost); for (const m of winterSwap.bare) m.visible = c.frost > 0.1; for (const m of winterSwap.leafed) m.visible = c.frost < (m.userData.fade ? 0.97 : 0.12); { const on = c.frost > 0.1; if (on !== winterSwap.on) { winterSwap.on = on; for (const m of winterSwap.cast) for (const o of [m, ...m.children]) o.castShadow = on; } } // 木は溶けるように入れ替わる。輪郭は葉が落ちはじめる前に消す。冬は晴れていても雪が残る
    if (this.town.fallen) this.town.fallen.visible = c.aut > 0.1;
    setNeon(0.92 + c.lamp * 0.055 + c.grey * 0.15);
    for (const [m, v] of [[this.rain, c.rain], [this.snowfall, c.snow], [this.petals, c.petal]]) {
      m.visible = v > 0.01; m.material.uniforms.amt.value = v; m.material.uniforms.cover.value = c.cover;
      m.material.uniforms.tint.value.setScalar(1 - night * 0.45);
    }
    g.canopy.visible = c.cover > 0.01; g.canopy.scale.z = Math.max(0.001, c.cover); g.lampLights.at(-1).position.y = 3.1 - c.cover; // 布のすぐ下に灯りが来て、真っ白に飛ばないように下げる
    this.bloom.strength = c.bloom;
  }
}
