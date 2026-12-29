// はやい読み込み(crew.js)で、模型を運ぶ人。取り寄せて、縮めてある形を戻し、絵を開くところまでを裏で済ませる。画面の側は、届いた物を組み立てるだけになる
import * as THREE from 'three';
import { fast, hire } from './crew.js';
import { lean } from './memory.js';
const ua = navigator.userAgent, old = /^((?!chrome|android).)*safari/i.test(ua) && +(ua.match(/Version\/(\d+)/)?.[1] || 99) < 17; // 古いSafariは、開いた絵をうまく扱えない
const calls = new Map(), loads = new Map(); let hand = null;
if (fast && !old) try {
  hand = hire(new Worker(new URL('./haul.worker.js', import.meta.url), { type: 'module' }));
  hand.onmessage = ({ data }) => { const c = calls.get(data.url); calls.delete(data.url); if (data.error) c?.bad(data.error); else c?.ok(data); };
  hand.onerror = (e) => { hand = null; for (const c of calls.values()) c.bad(e.message); calls.clear(); };
} catch { hand = null; }
// 先に頼んでおく。同じ物を何度頼んでも、運ぶのは1回だけ
export const haul = (url) => { if (!loads.has(url)) loads.set(url, new Promise((ok, bad) => { if (!hand) return bad('運ぶ人がいない'); calls.set(url, { ok, bad }); hand.postMessage({ url, from: new URL(url, location.href).href, lean }); })); return loads.get(url); };
// 運んできた中身を、GLTFLoader がファイルを読む所の代わりに渡す
const porter = (parser) => {
  const { load } = parser.json; if (load) {
    parser.loadBufferView = (i) => Promise.resolve(load.views[i]);
    parser.loadImageSource = (i) => { const c = parser.sourceCache, def = parser.json.images[i]; if (c[i]) return c[i].then((t) => t.clone()); const t = new THREE.Texture(load.images[i]); t.needsUpdate = true; Object.assign(t.userData, def.extras, { mimeType: def.mimeType }); return (c[i] = Promise.resolve(t)); };
  }
  return { name: 'haul' };
};
export async function bring(loader, url) {
  if (!hand) return loader.loadAsync(url); let load; try { load = await haul(url); } catch (e) { console.warn('裏で運べなかったので、こちらで読みます:', url, e); return loader.loadAsync(url); } finally { loads.delete(url); }
  if (!loader.porter) { loader.porter = true; loader.register(porter); } return loader.parseAsync(Object.assign(load.json, { load }), THREE.LoaderUtils.extractUrlBase(url));
}
