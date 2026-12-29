// 壁の切石・屋根の石板・床の寄木の絵。Matsynth(石や木のでき方を計算で作る道具)で焼いた物を public/stuff/ から読む。作り直し方は tools/matsynth/src/main.rs
import * as THREE from 'three';
import { half, whole } from './picture.js';
import { lean } from './memory.js';
const kept = new Map();
// 同じ絵は1回だけ読み、張り方(repeat)だけが違う物を何枚でも渡す。読み終わる前でも場面は組める
export function stuff(name, plain = false, sharp = 8) {
  let k = kept.get(name);
  if (!k) { const src = new THREE.TextureSource(null), get = async () => (await fetch(`${import.meta.env.BASE_URL}stuff/${name}.jpg`)).blob(); kept.set(name, k = { src, all: [] }); k.done = (lean ? half(get) : get().then(whole)).then((im) => { src.data = im; src.needsUpdate = true; k.all.forEach((t) => (t.needsUpdate = true)); }); }
  const t = new THREE.Texture(); t.source = k.src; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp; t.colorSpace = plain ? THREE.NoColorSpace : THREE.SRGBColorSpace; k.all.push(t); if (k.src.data) t.needsUpdate = true; return t;
}
export const stuffed = () => Promise.all([...kept.values()].map((k) => k.done)); // 描き始める前に待つ
