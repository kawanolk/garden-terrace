// 壁や建物に隠れて見えない物を描かない。物の組を箱で囲み、描き終えた画面の奥行きに箱を当てて、1画素でも見えるかをGPUに聞く。
// 答えは数コマあとに届く。隠れていると分かった組だけを省き、分からない物・画面に入ったばかりの物は必ず描く。影は省かない
import * as THREE from 'three';
const LAYER = 6, cells = [], cube = new THREE.BoxGeometry(1, 1, 1), blank = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
const tris = (o) => ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : 1);
const area = (b) => { const x = b.max.x - b.min.x, y = b.max.y - b.min.y, z = b.max.z - b.min.z; return x * y + y * z + z * x; };
const last = new THREE.Vector3(), look = new THREE.Vector3(), was = new THREE.Vector3(), u = new THREE.Box3();
let gl = null, tick = 0, epoch = 0, pad = 0, on = true;
export const culled = { get on() { return on; }, set on(v) { on = v; for (const c of cells) free(c); }, peek: false, cells }; // peek: 省き方の状態を変えずに、全部描いて見比べる(確認用)
const free = (c) => { c.hidden = false; c.miss = 0; };

export function occlusion(renderer, scene, camera, least = 3000) {
  gl = renderer.getContext(); if (!gl.createQuery) return; const list = [], small = [], put = (box, size, inside, items) => cells.push({ box, size, inside, items, n: cells.length, hidden: false, miss: 0, wait: false, ask: false, drawn: false, epoch: 0, q: gl.createQuery() });
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.layers.mask || !o.frustumCulled || Array.isArray(o.material) || o.material.transparent || o.geometry.isInstancedBufferGeometry || !tris(o)) return;
    const b = new THREE.Box3(); if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); }
    if (b.isEmpty() || !Number.isFinite(b.min.x)) return; const inside = (o.layers.mask & 2) !== 0; // 館内の物(映り込みの層にいる)は揺れない。庭の草木は風で動く分だけ広げる
    const up = []; for (let p = o; p; p = p.parent) up.push(p); const e = o.matrixWorld.elements; (tris(o) < least ? small : list).push({ o, up, mask: o.layers.mask, inside, at: [e[12], e[13], e[14]], box: b.applyMatrix4(o.matrixWorld).expandByScalar(inside ? 0.04 : 0.45) });
  });
  list.sort((a, b) => area(b.box) - area(a.box));
  for (const m of list) { // 同じ場所にある物(葉と幹と小枝など)は1つの箱にまとめて、聞く回数を減らす
    const s = area(m.box), c = cells.find((q) => q.inside === m.inside && s > q.size * 0.3 && area(u.copy(q.box).union(m.box)) < q.size * 1.25 + 1);
    if (c) { c.box.union(m.box); c.size = area(c.box); c.items.push(m); } else put(m.box.clone(), s, m.inside, [m]);
  }
  const rest = new Map(); // 額縁や敷物のような小さな物は、近くの組に加えて一緒に省く。入る組がない物は、近所どうしで3つ以上あれば組にする
  for (const m of small) {
    let to = null, best = 1e9; for (const q of cells) { if (q.inside !== m.inside) continue; const a = area(u.copy(q.box).union(m.box)); if (a < q.size * 1.12 + 0.6 && a < best) { best = a; to = q; } }
    if (to) { to.box.union(m.box); to.size = best; to.items.push(m); continue; }
    const c = m.box.getCenter(new THREE.Vector3()), g = m.inside ? 5 : 12; if (area(m.box) > (m.inside ? 400 : 2000)) continue; const k = [m.inside, Math.floor(c.x / g), Math.floor((c.y - 0.4) / 5), Math.floor(c.z / g)].join(); (rest.get(k) || rest.set(k, []).get(k)).push(m);
  }
  for (const items of rest.values()) if (items.length > 2) { const b = items[0].box.clone(); items.forEach((m) => b.union(m.box)); put(b, area(b), items[0].inside, items); }
  const root = new THREE.Group(); scene.add(root); camera.layers.enable(LAYER);
  for (const c of cells) {
    const p = c.proxy = new THREE.Mesh(cube, blank); c.box.getCenter(p.position); c.span = c.box.getSize(new THREE.Vector3()); p.layers.set(LAYER); p.renderOrder = 1e4; p.matrixAutoUpdate = false; p.raycast = () => {}; root.add(p); fit(c);
    p.onBeforeRender = (r, s, cam) => { if (cam !== camera) return; c.drawn = true; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, c.q); };
    p.onAfterRender = (r, s, cam) => { if (cam !== camera) return; gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); c.wait = true; c.epoch = epoch; };
  }
  // 画面に出す物を選び終えたあと、影を描く前に、省いた物を元へ戻す
  const draw = renderer.shadowMap.render; renderer.shadowMap.render = (...a) => { show(); draw.apply(renderer.shadowMap, a); };
  return cells;
}
const fit = (c) => { c.proxy.scale.copy(c.span).addScalar(pad * 2); c.proxy.updateMatrix(); c.proxy.matrixWorldNeedsUpdate = true; };
let taken = false;
function show() { if (!taken) return; taken = false; for (const c of cells) if (c.hidden) for (const m of c.items) m.o.layers.mask = m.mask; }

// 画面を描く直前に呼ぶ。戻り値は、視点が飛んだかどうか
export function cull(camera, dt) {
  if (culled.peek) { for (const c of cells) c.proxy.visible = false; return false; }
  tick++; camera.getWorldDirection(look); const d = last.distanceTo(camera.position), jump = d > 1.2 || look.dot(was) < 0.8, still = d < 4e-4 && look.distanceToSquared(was) < 1e-8; last.copy(camera.position); was.copy(look);
  if (!gl || !cells.length) return jump; if (jump) { epoch++; for (const c of cells) free(c); }
  const want = jump ? 0 : Math.min(0.5, (d / Math.max(dt, 0.004)) * 0.07); if (Math.abs(want - pad) > 0.03) { pad = want; cells.forEach(fit); } // 動いているあいだは箱を広げ、角を曲がる前に描き始める
  for (const c of cells) {
    if (c.wait && gl.getQueryParameter(c.q, gl.QUERY_RESULT_AVAILABLE)) { const seen = gl.getQueryParameter(c.q, gl.QUERY_RESULT); c.wait = false; if (c.epoch === epoch) { if (seen) free(c); else if (++c.miss > 1) c.hidden = true; } }
    if (c.ask && !c.drawn) free(c); // 画面の外へ出た。次に入ってきたときは、まず描く
    c.drawn = false; const near = u.copy(c.box).expandByScalar(0.5 + pad).containsPoint(camera.position); if (near) free(c);
    const turn = (tick + c.n) % (still ? 8 : c.hidden ? 1 : 4) === 0 || (c.miss > 0 && !c.hidden); // 視点が止まっているあいだは、たまにだけ聞く。動いているあいだ、省いた物は毎コマ聞いて、遅れて現れないようにする
    c.ask = c.proxy.visible = on && !near && !c.wait && turn && c.items.some((m) => m.up.every((p) => p.visible));
    if (c.ask) for (let i = c.items.length; i--;) { const m = c.items[i], e = m.o.matrixWorld.elements; if (Math.abs(e[12] - m.at[0]) + Math.abs(e[13] - m.at[1]) + Math.abs(e[14] - m.at[2]) > 0.02) { m.o.layers.mask = m.mask; c.items.splice(i, 1); } } // 動きだした物は、組から外して必ず描く
    if (on && c.hidden) { taken = true; for (const m of c.items) m.o.layers.mask = 0; }
  }
  return jump;
}
