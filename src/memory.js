// メモリの使いすぎを防ぐ。読み込んだ絵と形は、GPUへ送ったあとも手もとに同じ量の控えが残る。もう使わない控えを捨てる。
// スマホと、メモリの少ない機械では、絵も縦横半分で読み込む。そのままだと絵だけで約1GBになり、スマホではページごと落とされる
import { lite } from './lite.js';
import { half } from './picture.js';
export const lean = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 4;
const small = { isImageBitmapLoader: true, load(url, ok, _, bad) { half(async () => (await fetch(url)).blob()).then(ok, bad); } };
export const thrifty = (loader) => loader.register((parser) => { if (lean && parser.textureLoader.isImageBitmapLoader) parser.textureLoader = small; return { name: 'half' }; });
// 場面が組み上がったあと、最初に描く前に1回だけ呼ぶ
export function release(scene, renderer) {
  const by = new Map(), shapes = new Set(); let strip = false;
  scene.traverse((o) => {
    for (const m of [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat()) if (m) for (const k in m) { const t = m[k]; if (t?.isTexture && t.source?.data?.close) (by.get(t.source) || by.set(t.source, new Set()).get(t.source)).add(t); }
    if (lean && o.geometry && !o.isSkinnedMesh && !o.userData.maid) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) if (a) shapes.add(a.data || a); }
  });
  for (const [s, all] of by) { const done = () => { for (const t of all) if (renderer.properties.get(t).__version !== t.version) return; s.data.close(); }; for (const t of all) t.onUpdate = () => queueMicrotask(done); done(); } // 先に送ってあった絵(ahead.js)は、ここで捨てる
  // 形の控えは、軽い形を作り終えるまでは使う(lite.js)。メイドを指した判定に使う筒(userData.maid)は、ずっと残す
  const drop = (a) => { a.array = new a.array.constructor(0); }; for (const a of shapes) a.onUpload(function () { this.sent = true; if (strip) drop(this); });
  if (lean) lite.done = () => { strip = true; for (const a of shapes) if (a.sent) drop(a); for (const { lods } of lite.shapes.values()) for (const g of lods || []) if (g) for (const a of [...Object.values(g.attributes), g.index]) if (a && !shapes.has(a.data || a)) (a.data || a).onUpload(function () { drop(this); }); };
}
