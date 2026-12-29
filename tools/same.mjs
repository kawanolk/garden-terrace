// 標準とはやい読み込み(画面の「設定」で選ぶ)で、できあがる場面が同じかを照合する。形や置き物を足したり、乱数で描く絵を変えたりしたときに流す。
// 使い方: 開発サーバーを動かしたまま  node tools/same.mjs      画面を出さないChromeを2つ使い、20秒ほどで終わる
import { spawn } from 'node:child_process'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const SITE = process.env.SITE || 'http://localhost:5183/', CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', nap = (ms) => new Promise((r) => setTimeout(r, ms));

// ページの中で動く分。main.js が場面をまとめ終えたところで、__built を呼ぶ
function look() {
  const real = Math.random; Math.random = () => (/generateUUID/.test(new Error().stack) ? real() : 0.37); // 2つのページで、違う数が出ないようにする。three.js が物ごとに付ける番号だけは、本当の乱数のまま(同じ番号だと、別の物が同じ物として扱われる)
  const mix = (h, v) => { h = Math.imul(h ^ v, 0x01000193); return h ^ (h >>> 13); }, str = (h) => (h >>> 0).toString(36), text = (s) => str([...String(s)].reduce((h, c) => mix(h, c.charCodeAt(0)), 7)), num = (a, k = 4) => [...a].map((v) => (+v).toFixed(k)).join();
  const bytes = (a) => { if (!a) return '-'; let h = 7 ^ a.byteLength; const n = a.byteLength, u = new Uint8Array(a.buffer, a.byteOffset, n); if (a.byteOffset % 4 === 0) { const w = new Int32Array(a.buffer, a.byteOffset, n >> 2); for (let i = 0; i < w.length; i++) h = mix(h, w[i]); for (let i = n & ~3; i < n; i++) h = mix(h, u[i]); } else for (let i = 0; i < n; i++) h = mix(h, u[i]); return str(h); };
  const sorted = (g) => Object.entries(g.attributes).sort(([a], [b]) => (a < b ? -1 : 1));
  const whole = (g) => sorted(g).map(([k, a]) => k + bytes(a.isInterleavedBufferAttribute ? a.data.array : a.array)).join() + '/' + bytes(g.index?.array);
  // 三角形ごとの数を足し合わせる。小さい形は届いた順にまとめるので、並び順の違いは問わない
  const loose = (g, n) => { const A = sorted(g).map(([, a]) => a), I = g.index?.array, f = new Float32Array(1), u = new Int32Array(f.buffer); let sum = 0;
    const at = (i) => { let h = 7; for (const a of A) for (let c = 0; c < a.itemSize; c++) { f[0] = a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + c] : a.array[i * a.itemSize + c]; h = mix(h, u[0] === -2147483648 ? 0 : u[0]); } return h; };
    for (let t = 0; t < n; t += 3) { const [x, y, z] = [0, 1, 2].map((c) => at(I ? I[t + c] : t + c)), m = Math.min(x, y, z), [p, q, r] = m === x ? [x, y, z] : m === y ? [y, z, x] : [z, x, y]; sum = (sum + (mix(mix(mix(p, q), r), 0x85ebca6b) >>> 0)) % 9007199254740991; } return sum.toString(36); };
  const cloth = (m) => (m ? [m.type, m.side, +m.transparent, m.color?.getHexString() || '', JSON.stringify(m.defines || {}), text(m.customProgramCacheKey()), m.map ? m.map.image?.width + 'x' + m.map.image?.height : '', +m.vertexColors, m.alphaTest, +m.depthWrite].join('~') : '-');
  // 画面で描いた絵は、縦横16マスずつの平均の色で比べる(縁の丸め方は、描く順番で1段だけ変わることがある)
  const cells = (im) => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }), k = im.getContext('2d'); if (!k) return null; const { width: w, height: h } = im, d = k.getImageData(0, 0, w, h).data, s = new Float64Array(1024), n = new Float64Array(256); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const b = ((j * 16 / h) | 0) * 16 + ((i * 16 / w) | 0); n[b]++; for (let q = 0; q < 4; q++) s[b * 4 + q] += d[(j * w + i) * 4 + q]; } return [...s].map((v, i) => +(v / n[i >> 2]).toFixed(2)); };
  window.__built = (scene, renderer, books, floors) => {
    scene.updateMatrixWorld(true); const things = [], art = [], seen = new Set(), shapes = new Map(), shadows = [];
    const picture = (k, t) => { if (!t?.isTexture || seen.has(t)) return; seen.add(t); const im = t.image; if (im?.getContext) art.push([`${im.width}x${im.height} ${num(t.repeat.toArray())}`, cells(im), k]); else if (im?.data && im.width) art.push([`${im.width}x${im.height} ${bytes(im.data)}`, null, k]); };
    scene.traverse((o) => {
      if (!o.isMesh && !o.isPoints && !o.isLight && !o.isLine) return; const mats = [o.material].flat();
      if (o.name === 'contact') { const { data: d, width: W } = o.material.map.image, a = o.geometry.attributes.aCell; for (let i = 0; i < o.count; i++) { const x = Math.round(a.getX(i) * W), y = Math.round(a.getY(i) * W); let h = 7; for (let j = 0; j < 64; j++) for (let k = 0; k < 64; k++) h = mix(h, d[((y + j) * W + x + k) * 4 + 3]); shadows.push(str(h) + ' ' + num(o.instanceMatrix.array.subarray(i * 16, i * 16 + 16))); } return; } // 足もとの陰は、1台ぶんの絵と置き場所の組で比べる
      for (const m of mats) if (m) { for (const k in m) picture(k, m[k]); const u = renderer.properties.get(m).uniforms || m.uniforms; for (const k in u) picture(k, u[k]?.value); }
      const g = o.geometry, n = g ? (g.index ? g.index.count : g.attributes.position?.count || 0) : 0; let s = shapes.get(g); if (g && !s) shapes.set(g, s = o.isMesh && !o.isInstancedMesh && n <= 60000 ? loose(g, n) : whole(g));
      things.push([o.type, o.name, +o.visible, o.layers.mask, +o.castShadow, +o.receiveShadow, o.renderOrder, num(o.matrixWorld.elements), o.isInstancedMesh ? o.count + bytes(o.instanceMatrix.array) + bytes(o.instanceColor?.array) : '', mats.map(cloth).join('+'), o.customDepthMaterial ? text(o.customDepthMaterial.customProgramCacheKey()) : '', n, s].join('|'));
    });
    window.__same = { 物: things, 足もとの陰: shadows, 床: floors.map(([x0, x1, z0, z1, f]) => num([x0, x1, z0, z1, f(x0, z0), f(x1, z1)])), ...Object.fromEntries([...books].filter(([, b]) => Array.isArray(b)).map(([k, b]) => [{ solid: '通れない所', seats: '椅子', pendants: '灯り' }[k] || k, b.map((r) => num(Object.values(r)))])), art };
  };
}

async function see(mode) {
  const home = mkdtempSync(join(tmpdir(), 'same-')), b = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + home, '--window-size=1280,800', '--no-first-run', '--no-default-browser-check', '--ignore-gpu-blocklist', 'about:blank']);
  try {
    let log = ''; const at = await new Promise((ok, bad) => { b.stderr.on('data', (d) => { const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(log += d); if (m) ok(m[1]); }); setTimeout(() => bad(new Error('Chromeが起きない')), 15000); });
    const page = (await (await fetch(`http://127.0.0.1:${at}/json`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(), said = []; let id = 0; await new Promise((r) => { ws.onopen = r; });
    ws.onmessage = ({ data }) => { const d = JSON.parse(data); wait.get(d.id)?.(d.result); if (d.method === 'Runtime.exceptionThrown') said.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
    const ask = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), run = async (expression) => (await ask('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    await ask('Page.enable'); await ask('Runtime.enable'); await ask('Page.addScriptToEvaluateOnNewDocument', { source: `(${look})()` }); await ask('Page.navigate', { url: `${SITE}?load=${mode}` });
    for (const end = Date.now() + 90000; ; await nap(300)) { const r = await run('window.__same && JSON.stringify(window.__same)'); if (r) return JSON.parse(r); if (said.length || Date.now() > end) throw new Error(`${mode}: ${said[0] || '読み込みが終わらない'}`); }
  } finally { b.kill(); await nap(600); try { rmSync(home, { recursive: true, force: true }); } catch { /* まだ閉じきっていないときは、一時フォルダの掃除に任せる */ } }
}

const [a, b] = await Promise.all(['normal', 'fast'].map(see)); let bad = 0;
for (const k of Object.keys(a)) {
  const rest = [...b[k]], only = a[k].filter((p) => { const i = rest.findIndex((q) => (k !== 'art' ? p === q : p[0] === q[0] && (!p[1] || !q[1] || p[1].every((v, j) => Math.abs(v - q[1][j]) < 0.5)))); if (i >= 0) rest.splice(i, 1); return i < 0; });
  const name = k === 'art' ? '描いた絵' : k, show = (l) => l.slice(0, 5).map((p) => '\n    ' + (k === 'art' ? p[2] + ' ' + p[0] : p).slice(0, 240)).join(''); if (!only.length && !rest.length) { console.log(`${name}: 同じ (${a[k].length})`); continue; }
  bad++; console.log(`${name}: 違う\n  標準だけ ${only.length}${show(only)}\n  はやいだけ ${rest.length}${show(rest)}`);
}
console.log(bad ? '違いがあります。' : '標準とはやいで、場面は同じです。'); process.exit(bad ? 1 : 0);
