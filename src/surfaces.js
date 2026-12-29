// 棟の部屋と和の店の面に描く模様。estate.js の rooms() が TAG で呼び分ける。画像は使わず、面に沿った位置(m)だけで描く
// 遠くでは細かい線を消して、ちらつかせない(px は1画素の大きさ)
export const SURF = `
      float zH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float zN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(zH(i), zH(i + vec2(1, 0)), f.x), mix(zH(i + vec2(0, 1)), zH(i + 1.0), f.x), f.y); }
      vec3 planks(vec2 q, float w, float len, vec3 c, float px) { // qの横がw幅の板、縦が板の長さ
        float id = floor(q.x / w), x = fract(q.x / w) * w, off = zH(vec2(id, 7.0)) * len, seg = floor((q.y + off) / len), y = fract((q.y + off) / len) * len, t = zH(vec2(id, seg)), soft = smoothstep(0.05, 0.012, px);
        float grain = zN(vec2(q.x * 46.0 + t * 30.0, q.y * 1.6 + t * 9.0)) * 0.6 + zN(vec2(q.x * 120.0, q.y * 4.0 + t * 5.0)) * 0.4;
        vec3 o = c * mix(1.0, 0.84 + 0.3 * t, 0.9) * mix(1.0, 0.86 + 0.28 * grain, soft); float gap = min(min(x, w - x), min(y, len - y) * 1.4);
        return o * mix(1.0, mix(0.42, 1.0, smoothstep(0.0015, 0.006 + px, gap)), smoothstep(0.09, 0.02, px)); }
      vec3 surf(float tag, vec2 p, float h, vec3 c) {
        float px = max(fwidth(p.x), fwidth(p.y)) + 0.0005, fine = smoothstep(0.012, 0.003, px);
        if (tag < 6.5) { // 砂壁。こてのむらと、藁すさ
          float n = zN(p * 1.7) * 0.6 + zN(p * 5.3) * 0.4, g = zN(p * 150.0), k = 0.9 + 0.17 * n; vec2 q = p * vec2(16.0, 16.0), i = floor(q), f = fract(q) - 0.5; float a = zH(i) * 6.283, l = abs(f.x * sin(a) - f.y * cos(a)), m = abs(f.x * cos(a) + f.y * sin(a));
          float straw = step(0.72, zH(i + 9.0)) * smoothstep(0.045, 0.02, l) * smoothstep(0.34, 0.26, m); return c * k * mix(1.0, 0.94 + 0.12 * g, fine) * mix(1.0, 0.8, straw * smoothstep(0.02, 0.006, px)); }
        if (tag < 7.5) { // 竪板。0.45mごとに押さえの細い木
          vec3 o = planks(p, 0.15, 4.0, c, px); float b = abs(fract(p.x / 0.45) - 0.5) * 0.45, r = 0.225 - b; o = mix(o, c * 0.72 * (0.9 + 0.2 * zN(p * vec2(60.0, 2.0))), smoothstep(px, 0.0, r - 0.014)); o *= 1.0 - 0.35 * smoothstep(0.012 + px, 0.0, r - 0.014) * step(0.014, r);
          return o * mix(0.62, 1.0, smoothstep(0.0, 0.1, h)); }
        if (tag < 8.5) { // 畳。い草の細い目
          float w = zN(vec2(p.x * 4.0, p.y * 90.0)) * 0.5 + zN(vec2(p.x * 9.0, p.y * 260.0)) * 0.5, l = abs(fract(p.x / 0.018) - 0.5) * 2.0; return c * (0.94 + 0.1 * zN(p * 1.3)) * mix(1.0, (0.86 + 0.26 * w) * mix(0.84, 1.05, smoothstep(0.0, 0.5, l)), fine); }
        if (tag < 9.5) { // 石張り。大きさの違う切り石
          float row = floor(p.y / 0.3), wd = 0.42 + 0.24 * zH(vec2(row, 2.0)), x = p.x + zH(vec2(row, 5.0)) * 0.6; vec2 id = vec2(floor(x / wd), row), f = vec2(fract(x / wd) * wd, fract(p.y / 0.3) * 0.3), e = min(f, vec2(wd, 0.3) - f); float t = zH(id), n = zN(p * 7.0 + t * 20.0) * 0.6 + zN(p * 31.0) * 0.4;
          vec3 o = c * mix(vec3(0.84, 0.88, 0.94), vec3(1.12, 1.07, 1.0), t) * (0.82 + 0.34 * n); float j = min(e.x, e.y) + 0.006 * (n - 0.5); o = mix(vec3(0.17, 0.165, 0.155), o, smoothstep(0.004, 0.011 + px, j)); return o * (1.0 + 0.16 * smoothstep(0.03, 0.012, j) * smoothstep(0.004, 0.012, j)); }
        if (tag < 10.5) return planks(p.yx, 0.19, 2.6, c, px); // 長い床板
        if (tag < 11.5) { // 八角と小さな四角のタイル。まわりに帯を回す
          vec2 a = abs(p), H = vec2(2.9); float e = min(H.x - a.x, H.y - a.y), s = 0.2; vec2 f = abs(fract(p / s) - 0.5) * s; float dia = (0.5 * s - f.x) + (0.5 * s - f.y) - 0.04, gx = min(0.5 * s - f.x, 0.5 * s - f.y), soft = smoothstep(0.05, 0.012, px);
          vec3 deep = mix(vec3(dot(c, vec3(0.33))), c, 1.4) * vec3(0.3, 0.36, 0.46), white = vec3(0.83, 0.82, 0.78) * (0.95 + 0.08 * zH(floor(p / s + 0.5))), grout = vec3(0.56, 0.55, 0.52);
          vec3 o = mix(grout, white, smoothstep(0.0015, 0.004 + px, min(gx, dia * 0.7))); o = mix(o, deep, smoothstep(px, -px, dia + 0.004)); o = mix(mix(white, deep, 0.12), o, soft);
          float bx = (a.x > a.y ? p.y : p.x), k = abs(fract(bx / 0.24) - 0.5) * 0.24, dd = k + abs(e - 0.3) - 0.07; // 帯の菱形
          float band = step(0.17, e) * step(e, 0.43); vec3 bc = mix(white, c * 0.62, smoothstep(px, -px, dd)); o = mix(o, bc, band); o = mix(o, deep, smoothstep(px, -px, abs(abs(e - 0.3) - 0.13) - 0.016)); return o; }
        { // 白い横長タイルの腰壁。上に色の帯、下に幅木
          vec2 q = p / vec2(0.2, 0.1); q.x += mod(floor(h / 0.1), 2.0) * 0.5; q.y = h / 0.1; vec2 id = floor(q), e = min(fract(q), 1.0 - fract(q)) * vec2(0.2, 0.1); float j = min(e.x, e.y), soft = smoothstep(0.05, 0.012, px);
          vec3 o = c * (0.95 + 0.07 * zH(id)) * mix(1.0, mix(0.7, 1.0, smoothstep(0.0012, 0.004 + px, j)), soft) * (1.0 + 0.05 * smoothstep(0.012, 0.004, 0.1 - fract(q.y) * 0.1));
          vec3 blue = vec3(0.09, 0.2, 0.27); o = mix(o, blue, smoothstep(px, -px, abs(h - 0.84) - 0.025)); o = mix(o, blue, smoothstep(px, -px, abs(h - 0.775) - 0.006)); o = mix(o, c * 1.04, smoothstep(-px, px, h - 0.94)); o *= mix(1.0, 0.72, smoothstep(0.012, 0.0, abs(h - 0.935))); return mix(blue, o, smoothstep(0.1 - px, 0.1 + px, h)); } }
      vec3 trellis(vec2 p, vec2 H, vec3 c) { // 格子の敷物。斜めの格子の目ごとに花、縁は二重の帯
        vec2 a = abs(p), e2 = H - a; float e = min(e2.x, e2.y), px = max(fwidth(p.x), fwidth(p.y)) * 0.8 + 0.001, g = dot(c, vec3(0.3, 0.59, 0.11)); vec3 base = mix(vec3(g), c, 0.78) * 0.86, dark = base * 0.36, cream = mix(vec3(0.62, 0.52, 0.36), c, 0.12), gold = vec3(0.42, 0.27, 0.09);
        vec2 q = vec2(p.x + p.y, p.x - p.y) / 0.62, f = fract(q) - 0.5, id = floor(q); float m = mod(id.x + id.y, 2.0), d = min(0.5 - abs(f.x), 0.5 - abs(f.y)) * 0.44; vec2 r = vec2(f.x + f.y, f.x - f.y) * 0.31;
        vec3 o = mix(base, base * 1.13, m); o = mix(o, cream, sm(d - 0.007, px)); o = mix(o, dark, sm(abs(d - 0.026) - 0.004, px)); o = mix(o, m > 0.5 ? cream : dark * 1.3, sm(bloom(r, 0.105, 8.0), px)); o = mix(o, m > 0.5 ? dark * 1.4 : cream, sm(bloom(r, 0.062, 5.0), px)); o = mix(o, gold * 1.6, sm(length(r) - 0.018, px));
        vec2 k = 0.5 - abs(f); o = mix(o, gold * 1.5, sm(length(k) * 0.44 - 0.03, px)); bool sx = e2.x < e2.y; float t = sx ? p.y : p.x, L = sx ? H.y : H.x, n = floor(L * 2.0 / 0.2 + 0.5), st = L * 2.0 / n, u = (fract((t + L) / st) - 0.5) * st;
        vec3 band = dark; band = mix(band, cream, sm(abs(u) + abs(e - 0.2) - 0.062, px)); band = mix(band, base * 1.2, sm(abs(u) + abs(e - 0.2) - 0.032, px)); o = mix(o, band, sm(e - 0.31, px)); o = mix(o, cream, sm(abs(e - 0.32) - 0.012, px)); o = mix(o, cream, sm(abs(e - 0.085) - 0.01, px)); return mix(o, dark * 0.8, sm(e - 0.07, px)); }
      vec3 braid(vec2 p, vec2 H, vec3 c) { // 端切れを編んで渦に縫った円い敷物
        float r = length(p / H), e = (1.0 - r) * min(H.x, H.y), a = atan(p.y / H.y, p.x / H.x), px = max(fwidth(p.x), fwidth(p.y)) + 0.001, w = 0.062, k = floor(e / w), x = (fract(e / w) - 0.5) * w, g = dot(c, vec3(0.3, 0.59, 0.11)), z = mod(k, 7.0);
        vec3 base = mix(vec3(g), c, 0.85) * 0.92, cream = mix(vec3(0.66, 0.57, 0.42), c, 0.15), dark = base * 0.42, o = z < 1.0 ? dark : z < 3.0 ? base : z < 4.0 ? cream : z < 6.0 ? base * 1.22 : cream * 0.86;
        float n = max(6.0, floor(r * 6.283 * 1.72 / 0.075)), s = fract(a / 6.28319 * n + abs(x) / w * 0.9 + 0.5 * step(0.0, x)), soft = smoothstep(0.03, 0.006, px); o *= mix(1.0, 0.72 + 0.42 * smoothstep(0.0, 0.3, s) * smoothstep(1.0, 0.7, s), soft); o *= mix(1.0, mix(0.5, 1.0, smoothstep(0.0, 0.011, 0.5 * w - abs(x))), smoothstep(0.045, 0.015, px)); return o * (0.93 + 0.14 * zH(vec2(k, floor(a * 9.0)))); }
`;

// 廊下と回廊の面。20 壁紙(2階)、21と25 塗り壁に描いた縁取り(1階。広い/狭い)、22 石の市松、23 寄木、24 長い敷物。estate.js の masonry() が呼ぶ
export const GALLERY = `
      float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + 1.0), f.x), f.y); }
      float gM(float d, float px) { return smoothstep(px, -px, d); }
      float gB(vec2 p, float r, float n) { float a = atan(p.y, p.x); return length(p) - r * (0.68 + 0.32 * abs(cos(a * n * 0.5))); }
      vec3 gallery(float tag, vec2 p, float h, vec3 c, vec3 paper, vec3 wood) {
        float px = max(fwidth(p.x), fwidth(p.y)) * 0.8 + 0.0006; vec3 gold = vec3(0.6, 0.4, 0.13), cream = vec3(0.86, 0.8, 0.68);
        if (tag > 25.5) return c * (0.97 + 0.05 * gN(p * 2.0)); // 白い塗り
        if (tag < 20.5) { // 壁紙。上に帯の飾り
          vec3 o = c * paper; float y = h - 3.98; vec2 q = vec2((fract(p.x / 0.34) - 0.5) * 0.34, y); vec3 b = mix(c * 0.62, cream, gM(gB(q, 0.095, 6.0), px)); b = mix(b, c * 0.5, gM(gB(q, 0.05, 6.0), px)); b = mix(b, gold * 1.3, gM(length(q) - 0.018, px)); vec2 e = vec2(0.17 - abs(q.x), q.y); b = mix(b, cream, gM(abs(e.x) + abs(e.y) - 0.035, px));
          b = mix(b, gold * 1.35, gM(abs(abs(y) - 0.13) - 0.011, px)); return mix(o, b, gM(abs(y) - 0.142, px)); }
        if (tag < 21.5 || tag > 24.5) { // 塗り壁の縁取り。角を丸く欠いた枠と、内側の淡い地、四隅と上下の花
          vec2 H = vec2(tag > 24.5 ? 0.95 : 2.15, 1.3), a = abs(p); float m = gN(p * 1.6) * 0.6 + gN(p * 6.0) * 0.4; vec3 o = c * (0.93 + 0.13 * m), sage = vec3(0.33, 0.42, 0.33), rose = vec3(0.62, 0.27, 0.22);
          vec2 k = H - a; float box = min(k.x, k.y), cut = length(k) - 0.34, d = min(box, cut); o = mix(o, mix(c * vec3(1.05, 1.06, 1.08), vec3(0.88, 0.82, 0.7), 0.5) * (0.95 + 0.09 * m), gM(0.16 - d, px)); o = mix(o, sage, gM(abs(d - 0.07) - 0.026, px) * 0.85); o = mix(o, gold, gM(abs(d - 0.12) - 0.006, px)); o = mix(o, sage * 0.9, gM(abs(d - 0.19) - 0.004, px) * 0.7);
          vec2 w = k - 0.13; o = mix(o, sage, gM(gB(w, 0.12, 8.0), px)); o = mix(o, rose, gM(gB(w, 0.082, 5.0), px)); o = mix(o, gold * 1.3, gM(length(w) - 0.022, px));
          for (int i = 0; i < 2; i++) { vec2 v = i == 0 ? vec2(a.x, k.y - 0.3) : vec2(a.y, k.x - 0.3); if (tag > 24.5 && i == 1) break; float t = v.x, s = v.y + 0.05 * cos(t * 7.0) - 0.05 + 0.12 * t; float len = tag > 24.5 ? 0.42 : i == 0 ? 0.9 : 0.55; // 中央から左右へ伸びる葉のつる
            o = mix(o, sage, gM(abs(s) - 0.004, px) * step(t, len)); float st = 0.075, j = floor(t / st), f = (fract(t / st) - 0.5) * st, sd = mod(j, 2.0) * 2.0 - 1.0; vec2 l = vec2(f, s - sd * 0.026); l = mat2(0.8, -0.6 * sd, 0.6 * sd, 0.8) * l; o = mix(o, sage * 1.12, gM(length(l / vec2(0.034, 0.014)) - 1.0, px * 40.0) * step(t, len) * step(0.06, t));
            vec2 z = vec2(v.x, v.y); o = mix(o, rose, gM(gB(z, 0.062, 5.0), px)); o = mix(o, gold * 1.3, gM(length(z) - 0.017, px)); }
          return o; }
        if (tag < 22.5) { // 石の市松。45度に敷き、両わきに帯を回す
          float e = 1.2 - abs(p.y), s = 0.44; vec2 q = vec2(p.x + p.y, p.x - p.y) / (s * 1.41421), id = floor(q), f = fract(q); float k = mod(id.x + id.y, 2.0), g = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * s; if (e < 0.36) { id = vec2(floor(p.x / 0.6), sign(p.y) * 9.0); k = 0.0; g = min(fract(p.x / 0.6), 1.0 - fract(p.x / 0.6)) * 0.6; }
          float t = gH(id + 3.0), n = gN(p * 4.0 + t * 30.0) * 0.6 + gN(p * 13.0 + t * 11.0) * 0.4, vein = smoothstep(0.035, 0.0, abs(gN(p * 2.6 + t * 50.0) + 0.35 * gN(p * 9.0) - 0.68)) * smoothstep(0.03, 0.006, px); vec3 lt = c * vec3(1.0, 0.98, 0.95), dk = vec3(0.21, 0.235, 0.25);
          vec3 o = mix(lt * (0.9 + 0.14 * n), dk * (0.85 + 0.4 * n), k) * (0.95 + 0.1 * t); o = mix(o, k > 0.5 ? vec3(0.5, 0.5, 0.47) : lt * 0.74, vein * 0.55); o = mix(o, dk * 1.05, gM(abs(e - 0.335) - 0.026, px)); o *= mix(1.0, mix(0.55, 1.0, smoothstep(0.0012, 0.004 + px, min(g, abs(e - 0.36)))), smoothstep(0.05, 0.012, px)); return o; }
        if (tag < 23.5) { float e = 1.16 - abs(p.y); vec3 o = wood; o = mix(o, wood * vec3(0.5, 0.44, 0.4), gM(abs(e - 0.3) - 0.022, px)); return mix(o, wood * vec3(0.5, 0.44, 0.4), gM(abs(e - 0.36) - 0.007, px)); }
        { // 長い敷物。二重の縁と、中央に並ぶ花の菱形
          float L = 100.0; vec2 a = abs(p); float e = 0.596 - a.y; vec3 dark = c * 0.34, lite = mix(cream, c, 0.1), o = c * 0.86; float s = 1.1, u = (fract(p.x / s) - 0.5) * s, d = abs(u) / 0.5 + a.y / 0.33 - 1.0;
          o = mix(o, c * 1.12, gM(d * 0.27, px)); o = mix(o, gold * 1.25, gM(abs(d * 0.27) - 0.008, px)); vec2 q = vec2(u, p.y); o = mix(o, dark, gM(gB(q, 0.17, 8.0), px)); o = mix(o, lite, gM(gB(q, 0.135, 8.0), px)); o = mix(o, c * 0.9, gM(gB(q, 0.082, 5.0), px)); o = mix(o, gold * 1.4, gM(length(q) - 0.024, px));
          vec2 r = vec2(0.5 * s - abs(u), p.y); o = mix(o, lite, gM(gB(r, 0.07, 4.0), px)); o = mix(o, dark, gM(length(r) - 0.022, px)); vec2 v = vec2(r.x, a.y - 0.27); o = mix(o, gold * 1.2, gM(gB(v, 0.045, 5.0), px));
          float bu = (fract(p.x / 0.22) - 0.5) * 0.22, be = e - 0.105; vec3 b = dark; b = mix(b, lite, gM(abs(bu) + abs(be) - 0.046, px)); b = mix(b, c, gM(abs(bu) + abs(be) - 0.024, px)); b = mix(b, gold * 1.2, gM(length(vec2(0.11 - abs(bu), be)) - 0.014, px)); o = mix(o, b, gM(e - 0.19, px)); o = mix(o, gold * 1.35, gM(abs(e - 0.195) - 0.009, px)); o = mix(o, gold * 1.35, gM(abs(e - 0.03) - 0.007, px));
          return o * (0.96 + 0.07 * gN(p * 90.0) * smoothstep(0.012, 0.003, px)); } }
`;
