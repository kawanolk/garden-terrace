// 模型を運ぶ人(haul.js から頼まれる)。.glb は、説明書き(JSON)と中身の2つでできている
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { half, whole } from './picture.js';
function unfold(all) { // 中身を、説明書きにある区切りごとに切り出す。縮めてある形は元へ戻す
  const at = new DataView(all); if (at.getUint32(0, true) !== 0x46546C67) throw new Error('glbではない'); const n = at.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 20, n))), bin = 28 + n, pictures = new Set((json.images || []).map((i) => i.bufferView));
  const views = (json.bufferViews || []).map((v, i) => {
    if (pictures.has(i)) return null; const x = v.extensions?.EXT_meshopt_compression; if (!x) return all.slice(bin + (v.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength);
    const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, new Uint8Array(all, bin + (x.byteOffset || 0), x.byteLength), x.mode, x.filter); delete v.extensions; return out.buffer;
  });
  return { json, views, blobs: (json.images || []).map(({ bufferView: i, mimeType: type }) => { const v = json.bufferViews[i]; return new Blob([new Uint8Array(all, bin + (v.byteOffset || 0), v.byteLength)], { type }); }) };
}
onmessage = async ({ data: { url, from, lean } }) => {
  try {
    const r = await fetch(from); if (!r.ok) throw new Error(r.status); const all = await r.arrayBuffer(); await MeshoptDecoder.ready;
    const { json, views, blobs } = unfold(all), images = await Promise.all(blobs.map((b) => (lean ? half(() => b) : whole(b)))); postMessage({ url, json, views, images }, [...views.filter(Boolean), ...images]);
  } catch (e) { postMessage({ url, error: String(e?.message || e) }); }
};
