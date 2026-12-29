// 模型に付いている絵を開く。スマホなどメモリの少ない機械では、縦横半分にする(memory.js、haul.worker.js)
const opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let line = Promise.resolve();
export const whole = (blob) => createImageBitmap(blob, opt);
export const half = (get) => { // 1枚ずつ順に開き、途中でメモリがふくらまないようにする
  const p = line.then(async () => { let a = await whole(await get()); const { width: w, height: h } = a; if (Math.max(w, h) > 512) { const b = await createImageBitmap(a, { ...opt, resizeWidth: w >> 1, resizeHeight: h >> 1, resizeQuality: 'high' }); a.close(); a = b; } return a; }); line = p.catch(() => {}); return p;
};
