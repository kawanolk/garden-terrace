// はやい読み込み(crew.js)で、裏の仕事を待つあいだの、画面の側の使い道。もう場面に置けた物の描き方と絵を、先にGPUへ送っておく。
// 送り残しは、このあといつもどおりに送る。できあがりは変わらない
import { lean } from './memory.js';
let over = false; const breathe = () => new Promise((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r(); }; port2.postMessage(0); }); // 裏から届いた物を、先に受け取る
export async function ahead(renderer, scene, ready, prime) {
  await ready; if (over) return; let t = performance.now(); const pause = async () => { if (performance.now() - t > 10) { await breathe(); t = performance.now(); } return over; };
  prime(); if (await pause()) return;
  // 描き方が先、絵があと。絵を送り始めてから描き方の中身を聞くと、送り終わるまで画面の側が止まる
  for (let left = [...renderer.info.programs]; left.length;) { const wait = []; for (const p of left) { if (p.isReady()) p.getUniforms(); else wait.push(p); if (await pause()) return; } if ((left = wait).length) await new Promise((r) => setTimeout(r, 40)); if (over) return; }
  if (lean) return; // スマホなどでは、絵の控えとGPUの絵が両方たまるとメモリが足りなくなるので、いつもどおり描くときに送る
  const all = new Set(), add = (q) => { if (q?.isTexture && !q.isRenderTargetTexture && !q.isCubeTexture && q.version > 0 && q.image?.width) all.add(q); };
  scene.traverse((o) => { for (const m of [o.material].flat()) if (m) { for (const k in m) add(m[k]); for (const u of Object.values(renderer.properties.get(m).uniforms || {})) add(u?.value); } });
  for (const q of all) { renderer.initTexture(q); if (await pause()) return; }
}
export const stop = () => { over = true; };
export const greet = (renderer) => { for (const p of renderer.info.programs) p.getUniforms(); };
