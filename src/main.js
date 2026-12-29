import { ask, fast, start, settled, dismiss, saved, save, untouched, finished, fell, BOOKS } from './crew.js';
import { ahead, greet, stop } from './ahead.js';
import { indoor } from './indoor.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { shared } from './toon.js';
import { buildGarden, TZ, winterSwap } from './garden.js';
import { Env } from './env.js';
import { buildFront } from './front.js';
import { buildBeds } from './beds.js';
import { loadMaids, callMaids, CAST } from './maids.js';
import { occlusion, cull, culled } from './occlude.js';
import { leafLod, thin, lod } from './lod.js';
import { lite, gather, setLite, lighten } from './lite.js';
import { loadProps, fetchAhead, arrived, have, showInner, roomParts, TREES } from './props.js';
import { bareHouse } from './barehouse.js';
import { mend, bundle, cluster } from './cluster.js';
import { weld } from './weld.js';
import { weigh, over } from './edges.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildHall, HALL } from './hall.js';
import { loadEstate, buildEstate } from './estate.js';
import { stuffed } from './stuff.js';
import { loadFuture } from './future.js';
import { buildTown } from './town.js';
import { buildLitter } from './litter.js';
import { buildStreet } from './street.js';
import { Finish } from './post.js';
import { order } from './order.js';
import { EYE, SPOTS, route, nearSpot, feetAt, stepTo, setWorld, AREAS } from './walk.js';
import { tickProbes, refresh } from './water.js';
import { turfField } from './grounds.js';
import { face, aim, turn, swing, drift, sweep, swivel, anew, placeAt, reach } from './play.js';
import { shoot, saved as kept, shooting } from './shot.js';
import { tell, listen, app, inside } from './embed.js';
import { thrifty, release } from './memory.js';
import './style.css';

const $ = (s) => document.querySelector(s), loader = thrifty(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
if (fast) { fetchAhead(loader); callMaids(); await start(); } // はやい読み込み(crew.js)。模型と形を、いちばん初めに裏へ頼む
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true }); // 奥行きを逆向きに記録し、遠くでも0.1mmまで見分ける。普通の向きだと100m先は6mm刻みで、窓や看板がちらつく
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

renderer.domElement.addEventListener('webglcontextrestored', () => location.reload()); // 送り終えた絵の控えは捨てているので(memory.js)、GPUの中身が消えたら読み込み直す

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 900);
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.1, 0.5, 0.95), composer = new Finish(renderer, scene, camera, bloom); order(renderer, scene);

if (!fast) fetchAhead(loader);
const garden = buildGarden(scene);
const hall = buildHall(scene), town = buildTown(scene, garden); town.fallen = buildLitter(scene, { garden: TREES.filter((t) => !t.skip), maple: town.put.maple }, town.put.treeedge.filter(({ at: [x, , z] }) => Math.abs(x) < 65 && z < 24 && z > -128)); if (hall.roomRoot) roomParts.push(hall.roomRoot);
let estate; const raiseEstate = (d) => { estate = buildEstate(scene, d); setWorld(d.areas, d.solids); }; if (fast) ask(loadEstate).use(raiseEstate); else raiseEstate(await loadEstate()); // 裏に建て増した東棟・西棟・回廊
buildStreet(scene, garden.windows.glow); // 門の外の市場と店の通り
const turf = new THREE.Group(); scene.add(turf); turfField(turf); turfField(turf, 30000, 62, 3.4, true);
const env = new Env(scene, garden, bloom, town, hall); env.camera = camera; buildFront(scene, garden.windows.glow); buildBeds(scene, garden.windows.glow); if (!have('mansion')) bareHouse(scene);

// ---------- カメラ ----------
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, minDistance: 1.3, maxDistance: 13, maxPolarAngle: 1.62, minPolarAngle: 0.7, enablePan: false, rotateSpeed: 0.5 });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (d, dist = 2.5) => {
  const [x, , z] = d.pos, a = d.yaw + 0.12;
  return { pos: V(x + Math.sin(a) * dist, d.height * 0.9, z + Math.cos(a) * dist), at: V(x, d.height * 0.78, z) };
};
const VIEWS = {
  lobby: () => (CAST.length ? { pos: V(0.3, 1.5, 8.2 + TZ), at: V(-0.2, 1.5, TZ) } : { pos: V(0.3, 2, 8.8 + TZ), at: V(0, 2.42, TZ) }), // 人がいないときは、床を減らして屋敷を広く見せる
  ...Object.fromEntries(CAST.map((c) => [c.id, () => near(c)])),
  // 館内の視点: spotまで歩いていき、atのほうを見る
  hall: () => ({ spot: 'hall', at: V(0, 3.5, -63) }), upper: () => ({ spot: 'upper', at: V(-2.5, 4.9, -66) }), balcony: () => ({ spot: 'balcony', at: V(0, 5.9, -20) }),
  library: () => ({ spot: 'library', at: V(12, 6.5, -64.2) }), bedroom: () => ({ spot: 'bedroom', at: V(-12, 6.5, -64) }),
  market: () => (innerWidth < innerHeight ? { pos: V(-1, 1.7, 29), at: V(9, 1.2, 41) } : { pos: V(-3, 1.7, 27.5), at: V(2, 1.6, 44) }), street: () => ({ pos: V(0, 1.6, 57), at: V(0, 3.2, 100) }),
  mansion: () => ({ pos: V(0, 1.6, 4), at: V(0, 4.2, -13) }), court: () => ({ pos: V(11.5, 1.8, -92), at: V(3, 4.4, -84.4) }), river: () => ({ pos: V(13.2, 1.4, -113.6), at: V(-6, 2.6, -92) }), park: () => ({ pos: V(-27.6, 1.9, -103.4), at: V(-38, 1.0, -106.6) }), greenhouse: () => ({ pos: V(-45.6, 1.7, -30.5), at: V(-46.2, 1.3, -20) }), town: () => ({ pos: V(0.4, 2.2, 9.4), at: V(0, 3, 20) }),
};
// 自動巡回: 始点から終点へゆっくり動くカットを順に流す。最後にtrueがあるのは人を見るカットで、人がいないときは飛ばす
const TOUR = [
  [V(-1.3, 1.5, 8 + TZ), V(1.3, 2.2, 8.2 + TZ), V(0.4, 1.7, TZ), V(0.2, 2.4, TZ), 14], // 手すりの切れ目の中だけを動く。外へ出ると、丸い飾りが画面をふさぐ
  [V(0.6, 1.3, 3.9 + TZ), V(-1.5, 1.55, 3.7 + TZ), V(-0.55, 1.25, 1.35 + TZ), V(-0.55, 1.35, 1.35 + TZ), 10, true],
  [V(5.4, 1.25, 1.6 + TZ), V(3.6, 1.6, 2.6 + TZ), V(3.0, 0.9, -0.8 + TZ), V(2.4, 1.2, -0.2 + TZ), 11],
  [V(-1.4, 1.4, 2.0 + TZ), V(-3.6, 1.6, 2.5 + TZ), V(-3.15, 1.2, -0.35 + TZ), V(-3.15, 1.3, -0.35 + TZ), 10, true],
  [V(-1.9, 1.2, 1.5), V(1.9, 2.6, -1), V(0, 1.8, -13), V(0, 3.2, -16), 14], // 両脇の街灯が噴水に重ならない幅で動く
  [V(-14, 9, -100), V(12, 7, -96), V(0, 5, -74), V(0, 5, -74), 14],
  [V(-6, 3, -100), V(8, 3.4, -104), V(8, 2, -118), V(12, 2.5, -118), 12], // 池と柳
  [V(20.8, 2.0, -72), V(20.8, 2.0, -88), V(20.9, 1.9, -98), V(20.9, 1.9, -106), 12], // 東棟の廊下
  [V(23, 2.0, -90), V(24.4, 2.0, -91.4), V(27, 1.3, -93.2), V(26.6, 1.2, -93.6), 10], // 個室
  [V(-27.7, 7.35, -77.9), V(-26.7, 7.15, -78.4), V(-23.4, 6.2, -82.4), V(-24.9, 6.05, -82.8), 10], // 屋根裏。星の箱へ寄る
  [V(-46, 2, -9), V(-46, 2, -16), V(-46, 1.2, -24), V(-46, 1.4, -30), 11], // 温室の中
  [V(0, 1.7, -42), V(0, 2.4, -58), V(0, 2.4, -56), V(0, 4, -66), 13],
  [V(0, 2.2, -61), V(0, 5, -67.2), V(0, 4.4, -70), V(0, 7.4, -78), 10],
  [V(6, 7.3, -66.5), V(5.9, 7.3, -56), V(-2, 4.6, -62), V(-3, 4.2, -63), 12],
  [V(8.4, 7.1, -60.4), V(9.2, 7, -64.6), V(12.6, 6.5, -62.8), V(13, 6.7, -62), 11],
  [V(-8.4, 7.1, -60.6), V(-9, 7.1, -65.4), V(-12.6, 6.5, -63.4), V(-12.4, 6.5, -62.4), 11],
  [V(0, 7.1, -51), V(0, 7.6, -47.8), V(0, 6.4, -20), V(0, 5.6, 0), 14],
  [V(-9, 7, 14), V(6, 12, 17), V(0, 4, 45), V(0, 8, 70), 14],
  [V(0, 1.8, 56), V(0, 2.2, 74), V(0, 2.2, 90), V(0, 3, 110), 13], // 店の通り
  [V(6.4, 1.6, 70), V(7.3, 1.65, 68.9), V(12, 1.0, 64.5), V(11.3, 0.95, 64), 11], // カフェの中。お茶の席とケーキの棚
  [V(-6.1, 1.3, 71.8), V(-7.8, 1.3, 73), V(-12.5, 0.8, 78.4), V(-13, 0.9, 77.6), 10], // アロマ工房の中
].filter((c) => CAST.length || !c[5]);
let fly = null, tour = null, aspectPull = 1, baseFov = 34;
const eye = new THREE.Vector3(), dir = new THREE.Vector3(), feet = { x: 0, y: 0, z: 0 }; let walking = false, push = 0, free = false, speed = 1;
let play = false, playK = 0, runK = 0, lowK = 0, hop = 0, lift = 0, low = false, sit = null, target = null, place = null, bob = 0, zoom = false, ground = 0, padRun = false; const vel = new THREE.Vector3(), slip = new THREE.Vector3(), calm = matchMedia('(prefers-reduced-motion: reduce)');
// 歩くときは、その場に立って見回す。それ以外は対象のまわりを回って眺める
function setWalk(on, air = false) { // airは自由視点。床や壁に縛られず、見ている向きへ飛ぶ
  walking = on; push = 0; free = on && air; sit = null; hop = lift = 0; vel.set(0, 0, 0); controls.enabled = !on; if (!on) setPlay(false); document.body.classList.toggle('walking', on); document.body.classList.toggle('free', free); $('#free').setAttribute('aria-pressed', String(free));
  if (!on) return;
  camera.getWorldDirection(dir); aim(dir); if (free) eye.copy(camera.position); else { Object.assign(feet, feetAt(camera.position)); ground = feet.y; eye.set(feet.x, feet.y + EYE, feet.z); }
  slip.copy(camera.position).sub(eye); if (slip.length() > 4) { slip.set(0, 0, 0); veil = 1; } // 立つ所まで、なめらかに寄せる
}
// ゲームのように歩く。マウスを画面に固定して見回す(Escで外れる)。使えない端末では、なぞって見回す
function setPlay(on, lock = false) {
  if (on && (!walking || free)) setWalk(true);
  if (on !== play) { play = on; document.body.classList.toggle('play', on); $('#walk').setAttribute('aria-pressed', String(on)); place = null; $('#place').classList.remove('in'); if (on) { closePops(); document.activeElement?.blur(); tips(); } else { loose = false; if (locked()) document.exitPointerLock(); } }
  if (on && lock && matchMedia('(pointer: fine)').matches) seize();
  grip();
}
// Escで外した直後は、ブラウザが1秒あまり固定を断る。押し直さなくてよいように、受け付けるまで頼み直す
// raw: カーソルの位置からではなく、マウスから直に動きを読む(play.js)。受け付けないブラウザと、固定してから3秒たっても動きが1つも届かない機械では、ふつうの読み方に戻す
// gain: Windowsの「ポインターの速度」。直に読むと効かなくなるので、アプリ(exe)が教えてくれる
let raw = true, felt = false, since = 0; const gain = +window.mouseGain || 1, doubt = () => { if (raw && !felt && locked() && performance.now() - since > 3000) { raw = false; cv.requestPointerLock()?.catch?.(() => {}); } };
let again = 0; function seize(n = 0) {
  clearTimeout(again); if (!play || held() || document.querySelector('.pop:not([hidden])')) return;
  try { cv.requestPointerLock(raw ? { unadjustedMovement: true } : undefined)?.catch?.((e) => { if (!play) return; if (raw && /NotSupported/.test(e.name)) { raw = false; return seize(n); } if (/WrongDocument|NotSupported/.test(e.name)) loose = true; else if (n < 9 && document.hasFocus()) again = setTimeout(seize, 200, n + 1); grip(); }); } catch { loose = true; grip(); }
}
// マウスの固定を受け付けないブラウザでは、カーソルを隠して動きだけを読む。端まで行ったら、そのまま回り続ける
let loose = false; const edge = { x: 0, y: 0, arm: false }, held = () => loose || locked(), grip = () => { const on = held(); if (document.body.classList.contains('locked') !== on) { document.body.classList.toggle('locked', on); if (play) tips(); } edge.x = edge.y = 0; edge.arm = false; };
const brink = (v, n) => { const a = n * 0.12, u = v < a ? v / a - 1 : v > n - a ? 1 - (n - v) / a : 0; return u * Math.abs(u); };
const locked = () => document.pointerLockElement === renderer.domElement;
let tipTimer = 0; function tips() { $('#keys').classList.add('in'); clearTimeout(tipTimer); tipTimer = setTimeout(() => $('#keys').classList.remove('in'), 9000); }
document.addEventListener('pointerlockchange', () => { anew(); since = performance.now(); grip(); keys.clear(); zoom = false; });
document.addEventListener('pointerleave', () => { edge.x = edge.y = 0; }); document.addEventListener('mouseleave', () => { edge.x = edge.y = 0; }); for (const [o, k] of [[document.documentElement, 'pointerenter'], [window, 'focus'], [window, 'resize']]) o.addEventListener(k, anew); // 外から戻った1回目には、離れていた分が混じる
const indoors = (p) => p.z < -46;
function goTo(view, quick = false) {
  const t = VIEWS[view](); if (view === 'lobby') t.pos.sub(t.at).multiplyScalar(aspectPull).add(t.at); if (t.spot) t.pos = V(...SPOTS[t.spot].p);
  const from = camera.position.clone(), look0 = walking ? from.clone().add(camera.getWorldDirection(dir)) : controls.target.clone(), far = t.spot || indoors(from);
  stopTour(); setWalk(false); fly = { p0: from, a0: look0, pos: t.pos, at: t.at, walk: !!t.spot, t: 0, d: quick ? 0.001 : 1.8 };
  // 館内との行き来は、小道・玄関・階段を実際に通る
  if (!quick && far) {
    const a = indoors(from) ? nearSpot(from) : 'fountain', b = t.spot || 'fountain', way = route(a, b).map((k) => V(...SPOTS[k].p)).filter((q) => q.distanceTo(t.pos) > 0.6 && q.distanceTo(from) > 0.6);
    while (way.length && a === 'fountain' && from.z < way[0].z) way.shift(); // 通り過ぎた場所へは戻らない
    fly.path = new THREE.CatmullRomCurve3([from, ...way, t.pos], false, 'centripetal', 0.5); fly.path.arcLengthDivisions = 600; fly.d = 2.5 + fly.path.getLength() / 8.5;
  }
}
function startTour() { setWalk(false); tour = { i: 0, t: 0 }; fly = null; controls.enabled = false; $('#tour').setAttribute('aria-pressed', 'true'); }
function stopTour() { if (!tour) return; tour = null; controls.enabled = !walking; $('#fade').style.opacity = 0; $('#tour').setAttribute('aria-pressed', 'false'); }
const keys = new Set(), look = new THREE.Vector3(), step = new THREE.Vector3();
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const plain = (e) => !e.ctrlKey && !e.metaKey && !e.altKey;
const RISE = { Space: 1, KeyE: 1, KeyQ: -1, ShiftLeft: -1, ShiftRight: -1 };
addEventListener('keydown', (e) => {
  if (!plain(e)) return; tool('key'); if (e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) snap(true); return; } if (e.code === 'KeyF' && !e.repeat) return toggleFree();
  if (MOVE[e.code] || (free && RISE[e.code])) { doubt(); keys.add(e.code); stopTour(); fly = null; if (!free) setPlay(true); e.preventDefault(); return; }
  if (e.code === 'Escape' && loose) { loose = false; grip(); return; } if (!play || free) return;
  if (/^Shift/.test(e.code)) keys.add(e.code); else if (e.code === 'Space') { jump(); e.preventDefault(); } else if (e.repeat) return; else if (e.code === 'KeyC') low = !low; else if (e.code === 'KeyE') act();
});
function stand() { sit = face.to = null; ground = feet.y; slip.copy(eye); eye.set(feet.x, feet.y + EYE, feet.z); slip.sub(eye); } // 座る前にいた所へ、なめらかに戻る
function jump() { if (sit) stand(); else if (!hop) { lift = 3.5; hop = 1e-4; low = false; } }
function act() { if (sit) return stand(); if (target?.maid) speak(target.maid); else if (target?.seat) { sit = target.seat; low = false; vel.set(0, 0, 0); swing(sit.yaw + Math.PI, -0.06); } }
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); edge.x = edge.y = 0; });
const stick = { x: 0, y: 0 };
function toggleFree() { stopTour(); fly = null; speed = 1; const was = held(), to = !free; setWalk(true, to); if (to) { setPlay(false); if (was) loose = false; } else setPlay(true, was); }
function soar(dt) { // 自由視点の移動
  let x = stick.x, f = stick.y, u = 0; for (const k of keys) { if (MOVE[k]) { x += MOVE[k][0]; f += MOVE[k][1]; } u += RISE[k] || 0; }
  camera.getWorldDirection(look); step.set(look.x * f - look.z * x, look.y * f + u, look.z * f + look.x * x); const l = step.length();
  if (l > 0.01) eye.addScaledVector(step, (Math.min(1, l) / l) * dt * 9 * speed);
  eye.x = THREE.MathUtils.clamp(eye.x, -240, 240); eye.z = THREE.MathUtils.clamp(eye.z, -300, 230); eye.y = THREE.MathUtils.clamp(eye.y, -0.25, 140);
}
function walk(dt) {
  if (free) return soar(dt);
  let x = stick.x, f = stick.y; for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; f += MOVE[k][1]; }
  if (play) { if (loose) turn(edge.x * dt * 2.6, edge.y * dt * 1.6); return stroll(dt, x, f); }
  if (push) { const q = push * Math.min(1, dt * 7); push = Math.abs(push - q) < 0.01 ? 0 : push - q; f += q / (dt * 3.3); }
  camera.getWorldDirection(look).setY(0).normalize(); step.set(look.x * f - look.z * x, 0, look.z * f + look.x * x); const l = step.length();
  if (l > 0.01) { if (!push) step.multiplyScalar(Math.min(1, l) / l); step.multiplyScalar(dt * 3.3); const n = Math.ceil(step.length() / 0.1); for (let i = 0; i < n; i++) if (!stepTo(feet, step.x / n, step.z / n)) break; }
  eye.x = feet.x; eye.z = feet.z; eye.y += (feet.y + EYE - eye.y) * (1 - Math.exp(-dt * 12));
}
// 1人称の歩き。動き出しと止まりをなめらかにし、走る・跳ぶ・しゃがむ・座るを足す
function stroll(dt, x, f) {
  const l = Math.hypot(x, f), run = l > 0.01 && (keys.has('ShiftLeft') || keys.has('ShiftRight') || padRun) && f > 0; if (l > 0.3 && sit) stand(); if (run) low = false;
  const pace = (low ? 1.5 : run ? 6.2 : 3.0) * Math.min(1, l) / (l || 1), s = Math.sin(face.yaw), c = Math.cos(face.yaw);
  step.set((c * x - s * f) * pace, 0, (-s * x - c * f) * pace); if (sit) step.set(0, 0, 0); vel.lerp(step, 1 - Math.exp(-dt * (hop ? 3 : 11)));
  const far = vel.length() * dt; if (far > 1e-4) { const n = Math.ceil(far / 0.1), x0 = feet.x, z0 = feet.z; for (let i = 0; i < n; i++) if (!stepTo(feet, vel.x * dt / n, vel.z * dt / n)) break; const went = Math.hypot(feet.x - x0, feet.z - z0); if (went < far * 0.5) vel.multiplyScalar(0.8); if (!hop) bob += went * 3.6; }
  if (hop) { hop += lift * dt; lift -= 11 * dt; if (hop <= 0) { hop = 0; lift = 0; } }
  lowK += ((low ? 1 : 0) - lowK) * (1 - Math.exp(-dt * 10)); runK += ((run ? 1 : 0) - runK) * (1 - Math.exp(-dt * 6));
  if (sit) { drift(dt); step.set(sit.x, sit.y + sit.h + 0.7, sit.z); eye.lerp(step, 1 - Math.exp(-dt * 5)); return; }
  ground += (feet.y - ground) * (1 - Math.exp(-dt * 12)); eye.set(feet.x, ground + EYE - lowK * 0.62 + hop, feet.z);
}
// ゲームパッド。左(か十字)で歩き、右で見回す。Aで跳ぶ、Bでしゃがむ、Xで話す・座る、L1か左の押しこみで走る、L2で寄って見る、STARTで歩く・やめる
const pads = new Map(), pad = { cur: null, move: false }; // 棒は、いちど真ん中へ戻るまで信じない。引き金や故障で倒れっぱなしの軸に、引きずられないように
const tilt = (x, y) => { const l = Math.hypot(x, y), k = l < 0.18 ? 0 : Math.min(1, (l - 0.18) / 0.76) / l; return [x * k, y * k]; };
const tool = (t, sony) => { const n = t + (sony ? '+' : ''); if (tool.now === n) return; tool.now = n; document.body.dataset.tool = t; $('#act kbd').textContent = t === 'pad' ? (sony ? '□' : 'X') : 'E'; document.querySelectorAll('#keys [data-ps]').forEach((k) => { k.textContent = sony ? k.dataset.ps : k.dataset.x; }); if (play) tips(); }; // 案内の文字を、いま使っている物に合わせる
function gamepad(dt) {
  let g = null; for (const q of navigator.getGamepads?.() || []) { if (!q?.connected || q.axes.length < 2) continue; let s = pads.get(q.index); if (!s || s.id !== q.id) pads.set(q.index, s = { id: q.id, rest: [], was: [], hit: [] });
    s.hit = q.buttons.map((b, i) => b.pressed && s.was[i] === false); s.was = q.buttons.map((b) => b.pressed); q.axes.forEach((v, i) => { if (Math.abs(v) < 0.3) s.rest[i] = true; });
    if (s.hit.some(Boolean) || q.axes.some((v, i) => i < 4 && s.rest[i] && Math.abs(v) > 0.5 && Math.abs(v) <= 1)) pad.cur = q.index; if (q.index === pad.cur) g = q; }
  if (!g) { if (pad.move) { stick.x = stick.y = 0; pad.move = false; } if (padRun) padRun = false; pad.cur = null; return; } // 途中で切れても、歩き続けない
  const s = pads.get(g.index), std = g.mapping === 'standard', v = (i) => (s.rest[i] ? THREE.MathUtils.clamp(g.axes[i] || 0, -1, 1) : 0), on = (i) => !!g.buttons[i]?.pressed, hit = (i) => !!s.hit[i];
  let [x, y] = tilt(v(0), v(1)); const [rx, ry] = tilt(v(2), v(std || g.axes.length < 6 ? 3 : 5)); if (std) { x = THREE.MathUtils.clamp(x + on(15) - on(14), -1, 1); y = THREE.MathUtils.clamp(y + on(13) - on(12), -1, 1); }
  const move = !!(x || y); if (move || rx || ry || s.hit.some(Boolean)) tool('pad', /054c|dualshock|dualsense|playstation/i.test(g.id));
  if (hit(9)) { stopTour(); fly = null; setPlay(!play); } else if (!play && !free && move) { stopTour(); fly = null; setPlay(true); }
  if (play || free) { if (move || pad.move) { stick.x = x; stick.y = -y; } const q = camera.fov / 56; turn(rx * Math.abs(rx) * dt * 2.9 * q, ry * Math.abs(ry) * dt * 2.1 * q); padRun = on(4) || on(10); if (on(6) !== !!pad.zoom) zoom = pad.zoom = on(6); if (play) { if (hit(0)) jump(); if (hit(1)) { if (sit) stand(); else low = !low; } if (hit(2)) act(); } }
  pad.move = move; // 触っていないあいだは、画面のつまみの邪魔をしない
}
function hud(now) { // 手の届く相手と、場所の名前
  let t = play && !sit ? reach(camera, maids, feet.y) : null; if (t?.maid && t.maid === talk?.maid) t = null; target = t; const text = sit ? '立つ' : t?.text, b = $('#act'); if (b.dataset.t !== (text || '')) { b.dataset.t = text || ''; b.hidden = !text; $('#act span').textContent = text || ''; document.body.classList.toggle('rest', !!sit); }
  if (!play) return; const n = placeAt(feet); if (n && n !== place) { if (now - (hud.at || 0) < 700 && place) return; place = n; hud.at = now; const el = $('#place'); el.textContent = n; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
}
const ease = (x) => x * x * (3 - 2 * x);

let veil = 0; // 立つ所が遠いときは、いきなり切り替えず、白く包んでから見せる
function moveCamera(dt, gap = dt) {
  if (veil && !tour) { veil = Math.max(0, veil - dt * 2.4); $('#fade').style.opacity = ease(veil); }
  if (tour) {
    tour.t += dt; const [p0, p1, a0, a1, d] = TOUR[tour.i], k = Math.min(1, tour.t / d);
    camera.position.lerpVectors(p0, p1, ease(k)); controls.target.lerpVectors(a0, a1, ease(k)); camera.lookAt(controls.target);
    $('#fade').style.opacity = Math.max(0, 1 - tour.t / 0.7, 1 - (d - tour.t) / 0.7) * (tour.t < 0.7 && tour.first !== false && tour.i === 0 ? 0.6 : 1);
    if (k >= 1) { tour.i = (tour.i + 1) % TOUR.length; tour.t = 0; tour.first = false; }
    return;
  }
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / fly.d); const k = ease(fly.t);
    if (fly.path) {
      fly.path.getPointAt(k, camera.position); fly.path.getPointAt(Math.min(1, k + 0.04), look);
      if (k > 0.9) look.lerp(fly.at, (k - 0.9) / 0.1); if (look.distanceTo(camera.position) > 0.2) controls.target.lerp(look, 1 - Math.exp(-dt * 5));
    } else { camera.position.lerpVectors(fly.p0, fly.pos, k); controls.target.lerpVectors(fly.a0, fly.at, k); }
    const end = fly.t >= 1, w = fly.walk; if (fly.path || end) camera.lookAt(fly.path || end ? controls.target : fly.at);
    if (end) { controls.target.copy(fly.at); camera.lookAt(fly.at); fly = null; if (w) setWalk(true); } else if (fly.path) return;
  }
  if (walking) {
    swivel(gap); walk(dt); slip.multiplyScalar(Math.exp(-dt * 6)); camera.position.copy(eye).add(slip); camera.rotation.set(face.pitch, face.yaw, 0, 'YXZ'); camera.updateMatrixWorld(); camera.getWorldDirection(dir);
    if (play && !calm.matches && !sit) { const a = Math.min(1, vel.length() / 3) * (0.55 + runK * 0.45) * (hop ? 0 : 1); camera.position.y += Math.sin(bob) * 0.022 * a; const w = Math.sin(bob / 2) * 0.014 * a; camera.position.x += Math.cos(face.yaw) * w; camera.position.z -= Math.sin(face.yaw) * w; } // 歩みのわずかな上下
    controls.target.copy(eye).addScaledVector(dir, 0.1); return;
  }
  controls.update(); camera.position.y = Math.max(camera.position.y, 0.35); if (controls.target.z > -60) camera.position.z = Math.max(camera.position.z, -44); // 前庭から回したときは屋敷にめりこませない。裏の中庭では止めない
}

// ---------- 会話の吹き出し ----------
let maids = [], talk = null, up = false; // up: 開き終わった
const bubble = $('#bubble'), pt = new THREE.Vector3();
function speak(maid) {
  talk = { maid, until: performance.now() + 5200 };
  $('#who').textContent = `${maid.def.role}　${maid.def.name}`; $('#line').textContent = maid.react(env);
  bubble.hidden = false; bubble.classList.remove('in'); void bubble.offsetWidth; bubble.classList.add('in');
}
function placeBubble() {
  if (!talk) return;
  if (performance.now() > talk.until) { talk = null; bubble.hidden = true; return; }
  const behind = talk.maid.headPos(pt).applyMatrix4(camera.matrixWorldInverse).z > -camera.near; pt.applyMatrix4(camera.projectionMatrix);
  const off = behind || Math.abs(pt.x) > 1.15 || Math.abs(pt.y) > 1.5; bubble.style.visibility = off ? 'hidden' : 'visible';
  const w = innerWidth, h = innerHeight, hw = bubble.offsetWidth / 2 + 12;
  const x = THREE.MathUtils.clamp((pt.x * 0.5 + 0.5) * w, hw, w - hw), y = Math.max((0.5 - pt.y * 0.5) * h, bubble.offsetHeight + 16);
  bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}

// ---------- 操作 ----------
const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let down = null;
const pick = (e) => { m2.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(m2, camera); return ray.intersectObjects(maids.map((m) => m.hit))[0]?.object.userData.maid; };
const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; tool('key'); if (play && e.pointerType === 'mouse') { if (!held()) { if (e.button === 0) setPlay(true, true); } else if (e.button === 2) zoom = true; } }); // 座るのはEだけ。クリックで座ると、思わぬときに向きが変わる
addEventListener('pointerup', (e) => { if (e.button === 2) zoom = false; }); cv.addEventListener('contextmenu', (e) => { if (play) e.preventDefault(); });
let drag = null; // 固定していないときは、なぞって見回す
cv.addEventListener('pointerdown', (e) => { if (walking && !drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; anew(); } });
addEventListener('pointermove', (e) => {
  const z = camera.fov / 56; if (loose && e.pointerType === 'mouse') { const x = brink(e.clientX, innerWidth), y = brink(e.clientY, innerHeight) * 0.6; if (!edge.arm) { edge.arm = Math.abs(e.clientX / innerWidth - 0.5) < 0.3 && Math.abs(e.clientY / innerHeight - 0.5) < 0.3; return; } edge.x = x; edge.y = y; } // ボタンを押した所から中央へ来るまでは回さない
  if (held()) { const own = raw && !loose; felt ||= own; sweep(e.movementX, e.movementY, 0.0021 * z * (own ? gain : 1), !own ? 0 : performance.now() - fine.last > 70 ? Infinity : 900); return; }
  if (!drag || drag.id !== e.pointerId || !walking) return; const k = (play ? 1 : -1) * (play ? 0.0042 : 0.0026) * z; sweep(e.clientX - drag.x, e.clientY - drag.y, k); drag.x = e.clientX; drag.y = e.clientY;
}); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (drag?.id === e.pointerId) drag = null; });
cv.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && !held()) { const m = pick(e); if (m) speak(m); } down = null; });
cv.addEventListener('pointermove', (e) => { if (held()) { cv.style.cursor = 'none'; return; } if (!e.buttons) cv.style.cursor = pick(e) ? 'pointer' : 'grab'; else if (tour && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) stopTour(); });
cv.addEventListener('wheel', (e) => { if (tour) stopTour(); if (free) speed = THREE.MathUtils.clamp(speed * (e.deltaY < 0 ? 1.2 : 1 / 1.2), 0.2, 6); else if (play) return; else if (walking) push = THREE.MathUtils.clamp(push - e.deltaY * 0.008, -3, 3); else if (!fly?.walk) fly = null; }, { passive: true });
controls.addEventListener('start', () => { if (!fly) return; const w = fly.walk || fly.path; fly = null; if (w) setWalk(true); });
// タッチ操作用の移動パッド
{ const pad = $('#pad'), knob = $('#pad i'); let id = null; const set = (x, y) => { stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * 30}px, ${y * 30}px)`; };
  const mv = (e) => { if (e.pointerId !== id) return; const b = pad.getBoundingClientRect(); let x = (e.clientX - b.left - b.width / 2) / 42, y = (e.clientY - b.top - b.height / 2) / 42; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); };
  pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); stopTour(); fly = null; if (!free) setPlay(true); mv(e); }); pad.addEventListener('pointermove', mv); for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, () => { id = null; set(0, 0); }); }

// 描くのを休む。撮った絵に印を付けているあいだと、組み込んだ先が隠しているあいだ
const holds = new Set(), hold = (why, on) => { if (!up || holds.has(why) === on) return; if (on) holds.add(why); else holds.delete(why); fine.last = fine.since = performance.now(); renderer.setAnimationLoop(holds.size ? null : frame); };
// 指摘用のスクリーンショット(shot.js)。撮る瞬間に描き直し、同じ場面へ戻れるだけの情報を帯に書く
const word = (key) => $(`[data-${key}][aria-pressed="true"]`)?.textContent ?? '', two = (n) => String(n).padStart(2, '0');
function snap(key = false) {
  if (shooting() || !up) return; const was = play && held(), d = new Date(), p = camera.position; camera.getWorldDirection(dir); const deg = (v) => (v * 180 / Math.PI).toFixed(1);
  const where = placeAt({ x: p.x, y: p.y - EYE, z: p.z }) || '庭園', day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, now = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  composer.render(); keys.clear(); vel.set(0, 0, 0); zoom = false;
  shoot(cv, { name: `${day}_${now.replaceAll(':', '')}_${where.replaceAll(' ', '')}.png`, text: [`${where}　${word('time')}・${word('season')}・${word('weather')}　${day} ${now}　版 ${__VERSION__}`, `位置 ${p.toArray().map((v) => v.toFixed(2)).join(', ')}　向き ${deg(Math.atan2(-dir.x, -dir.z))}°, ${deg(Math.asin(dir.y))}°　画角 ${camera.fov.toFixed(0)}　${play ? '歩く' : free ? '自由視点' : tour ? '巡回' : '眺める'}`] },
    { save: inside ? (name, data) => tell('shot', { name, data }) : null, folder: app ? () => tell('folder') : null, closed: () => { hold('shot', false); if (was) setPlay(true, true); } }, key); hold('shot', true);
  loose = false; if (locked()) document.exitPointerLock(); grip();
}
const SENS = { slow: 0.6, normal: 1, quick: 1.6 }; function setSens(v) { if (!SENS[v]) v = 'normal'; face.sens = SENS[v]; mark('sens', v); try { localStorage.setItem('look-speed', v); } catch { /* 記録できないときは、その回だけ */ } }
if (CAST.length) { const row = Object.assign(document.createElement('div'), { className: 'row', innerHTML: `<span>メイド</span><div>${CAST.map((c) => `<button data-view="${c.id}">${c.name}</button>`).join('')}</div>` }); $('#pop-view').append(row); }
const mark = (key, v) => document.querySelectorAll(`[data-${key}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[key] === v)));
function setTime(v) { env.set(v); mark('time', v); }
function setWeather(v) { env.set(null, v); mark('weather', v); }
function setSeason(v) { env.set(null, null, v); mark('season', v); }
// 設定の「読み込み」。選んだ方は、次に開いたときから使う(crew.js)
function setLoad(v) { save(v === 'fast'); mark('load', v); const same = fast === (v === 'fast'); $('#took').hidden = !same; $('#again').hidden = same; }
function reopen() { const u = new URL(location.href), on = $('[data-load="fast"]').getAttribute('aria-pressed') === 'true'; if (saved() === on) u.searchParams.delete('load'); else u.searchParams.set('load', on ? 'fast' : 'normal'); if (u.href === location.href) location.reload(); else location.replace(u); } // 設定を記録できないブラウザでは、URLで伝える
// 開き終わったら、かかった時間を設定に書く。標準で20秒を超えた人には、一度だけ設定を開いて見せ、はやい方があると知らせる
let away = document.hidden; document.addEventListener('visibilitychange', () => { away ||= document.hidden; });
function opened() { finished(); const s = Math.round(performance.now() / 1000); $('#took').textContent = fell ? `前の2回は最後まで開けなかったので、今回は標準で開きました(${s}秒)。` : `今回は${s}秒で開きました。`; if (!fast && s > 20 && !away && untouched()) { save(false); pop('set'); } }
const closePops = () => document.querySelectorAll('[data-pop]').forEach((q) => { q.setAttribute('aria-expanded', 'false'); $(`#pop-${q.dataset.pop}`).hidden = true; });
const pop = (k) => { const p = $(`#pop-${k}`), open = p.hidden; closePops(); p.hidden = !open; $(`[data-pop="${k}"]`).setAttribute('aria-expanded', String(open)); };
cv.addEventListener('pointerdown', closePops); addEventListener('keydown', (e) => { if (e.key === 'Escape') closePops(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.time) setTime(b.dataset.time);
  if (b.dataset.weather) setWeather(b.dataset.weather);
  if (b.dataset.season) setSeason(b.dataset.season);
  if (b.dataset.pop) { pop(b.dataset.pop); return; }
  if (b.dataset.load) setLoad(b.dataset.load);
  if (b.dataset.sens) setSens(b.dataset.sens);
  if (b.id === 'snap') { closePops(); snap(); }
  if (b.closest('#again')) reopen();
  if (b.dataset.view) { closePops(); goTo(b.dataset.view); const m = maids.find((q) => q.def.id === b.dataset.view); if (m) speak(m); }
  if (b.id === 'free') toggleFree();
  if (b.id === 'walk') { stopTour(); fly = null; if (play) setPlay(false); else setPlay(true, true); }
  if (b.id === 'act') act();
  if (b.id === 'tour') (tour ? stopTour : startTour)();
  if (b.id === 'hide') toggleUI(true);
  if (b.id === 'show') toggleUI(false);
});
function toggleUI(h, focus = true) { document.body.classList.toggle('bare', h); if (focus) (h ? $('#show') : $('#hide')).focus({ preventScroll: true }); }
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) toggleUI(!document.body.classList.contains('bare')); });

// 遅いときに手を抜く段。見た目への響きが小さい物から順に並べてある。k: 描く細かさ  lite: 離れた物を軽い形にする強さ  sun: 日の影を何コマごとに描き直すか  map: 影の絵の細かさ  dots: 縁をならすために1画素で見る点の数
const LADDER = [[1, 0, 2, 4096, 4], [0.85, 0, 2, 4096, 4], [0.85, 1, 3, 4096, 4], [0.75, 2, 4, 2048, 2], [0.68, 2, 6, 2048, 0], [0.6, 3, 8, 2048, 0], [0.5, 3, 10, 2048, 0]].map(([k, lite, sun, map, dots]) => ({ k, lite, sun, map, dots }));
// 最初の段は、GPUの名前と画面の種類から見当をつける。合わなければ pace() がすぐに動かす
const guess = () => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; return /SwiftShader|llvmpipe|Basic Render/i.test(n) ? 6 : /Intel(?!.*\bArc\b)|Mali|Adreno|PowerVR|Xclipse/i.test(n) || matchMedia('(pointer: coarse)').matches ? 4 : 0; };
const fine = { k: 1, step: 0, rest: 0, avg: 16, busy: 4, last: 0, since: 0, wait: 4000, up: 0 }; // k: 描く細かさ(1が普通)  step: 今の段。rest: CPUが遅いとき、日の影を描き直す間を何倍あけるか。どれも pace() が変える  busy: 1コマのうち、CPUが命令を出すのにかかる時間(ms)
function setStep(n) {
  const q = LADDER[fine.step = THREE.MathUtils.clamp(n, 0, LADDER.length - 1)], s = env.sun.shadow; fine.k = q.k; setLite(q.lite);
  if (s.mapSize.x !== q.map) { s.mapSize.set(q.map, q.map); s.map?.dispose(); s.map = null; s.needsUpdate = true; }
  composer.dots = q.dots; resize();
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * fine.k); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h; baseFov = w / h < 1 ? 44 : 34; camera.fov = baseFov; camera.updateProjectionMatrix();
  aspectPull = THREE.MathUtils.clamp(1.35 / camera.aspect, 1, 1.45);
  garden.spray.uniforms.uPx.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
addEventListener('resize', resize); resize(); goTo('lobby', true); mark('time', 'day'); mark('weather', 'clear'); mark('season', 'summer'); mark('load', saved() ? 'fast' : 'normal'); { let v = null; try { v = localStorage.getItem('look-speed'); } catch { /* 標準のまま */ } setSens(v); }

const clock = new THREE.Timer(); clock.connect(document);
// 室内は近くまで見渡せるよう、玄関をくぐるあいだに画角を広げる
function widen() {
  const p = camera.position; let f = baseFov + 18 * (1 - THREE.MathUtils.smoothstep(p.z, -53.5, -46)) * (p.y > 6 && p.z > -53 ? 0.6 : 1);
  if (playK > 0.001) f += (basePlay() + runK * 5 - f) * playK; if (zoomK > 0.001) f += (22 - f) * zoomK;
  showInner(p); turf.visible = p.y < 7 && p.z < 32; hall.mirror.visible = p.z < -50 && p.z > HALL.z1 && Math.abs(p.x) < HALL.x;
  const near = 0.1 + 0.7 * THREE.MathUtils.smoothstep(p.y, 30, 60); // 奥行きを逆向きに記録できない機械では、高い所から見るとき手前を少し切って、遠くのちらつきを抑える
  if (Math.abs(f - camera.fov) > 0.01 || Math.abs(near - camera.near) > 0.002) { camera.fov = f; camera.near = near; camera.updateProjectionMatrix(); }
}
// 遅いとき(毎秒45コマを切るとき)だけ描く細かさを少しずつ下げ、動きのなめらかさを保つ。余裕が戻れば元へ戻し、戻してまた遅くなるなら次は長く待つ
function pace() {
  const t = performance.now(), ms = t - fine.last; fine.last = t; if (ms > 1500 || document.hidden) { fine.since = t; return; }
  fine.avg += (Math.min(ms, 80) - fine.avg) * 0.06; const slow = fine.avg > 22, held = t - fine.since, n = fine.step; // 1回だけの引っかかりでは動かさない
  if (slow && held > 1500 && fine.busy > fine.avg * 0.6) { fine.rest = Math.min(2, fine.rest + 1); fine.since = t; } // 遅い原因がCPUのときは、絵の細かさを下げても速くならないので下げない
  else if (slow && n < LADDER.length - 1 && held > 1500) { if (t - fine.up < 6000) fine.wait = Math.min(120000, fine.wait * 3); setStep(n + (fine.avg > 45 ? 2 : 1)); fine.since = t; }
  else if (!slow && fine.avg < 18 && (n || fine.rest) && held > fine.wait) { if (n) setStep(n - (fine.avg < 13 ? 2 : 1)); else fine.rest--; fine.since = fine.up = t; }
}
let beat = 0, zoomK = 0; const basePlay = () => (camera.aspect < 1 ? 66 : 56); // 1人称は、まわりが見える広い画角にする
function frame(now) {
  pace(); clock.update(now); const gap = clock.getDelta(), dt = THREE.MathUtils.clamp(gap, 0, 0.05);
  indoor.wing += ((Math.abs(camera.position.x) > 22.2 && camera.position.z < -70 ? 1 : 0) - indoor.wing) * Math.min(1, dt * 3); indoor.shops += ((camera.position.z > 14 ? 1 : (Math.abs(camera.position.x) > 22.2 && camera.position.z < -70 ? 0.55 : 0)) - indoor.shops) * Math.min(1, dt * 3); shared.time.value += dt; env.update(dt); gamepad(dt); moveCamera(dt, gap); const e8 = 1 - Math.exp(-dt * 7); playK += ((play ? 1 : 0) - playK) * e8; zoomK += ((play && zoom ? 1 : 0) - zoomK) * e8; widen(); hud(now);
  for (const m of maids) m.update(dt, camera); future?.update();
  tickProbes(renderer, scene); hall.mirror.reflect(renderer, scene, camera); const jump = cull(camera, dt); thin(camera, jump); lighten(camera, renderer.domElement.height, jump); env.sun.shadow.autoUpdate = false; hall.mirror.beat = beat += jump ? 9 : 1; if (jump || beat % (LADDER[fine.step].sun * (1 + fine.rest)) === 1) env.sun.shadow.needsUpdate = true; composer.render(); placeBubble(); fine.busy += (Math.min(80, performance.now() - fine.last) - fine.busy) * 0.06; // 日の影と床の映り込みは、交代で1コマおきに描き直す
}

const part = [0, 0, 0], bar = (i) => (p) => { part[i] = p; $('#bar').style.transform = `scaleX(${0.05 + part[0] * 0.1 + part[1] * 0.35 + part[2] * 0.5})`; };
// 描き方の計算を、最初の1コマの前にいっぺんに準備させる。描きながら1つずつ待つと、初めて開いたときに30秒ほど固まる
async function warm(tell) {
  const all = () => renderer.info.programs, wait = async (from, to) => { const end = performance.now() + 60000; for (;;) { const n = all().length, ok = all().filter((p) => p.isReady()).length; tell(from + (to - from) * (ok / n)); if (ok === n || performance.now() > end) return; await new Promise((r) => setTimeout(r, 30)); } };
  prime(); await wait(0, 1);
}
function prime() { renderer.setRenderTarget(composer.view); renderer.compile(scene, camera); renderer.setRenderTarget(null); renderer.compile(over.scene, camera); renderer.getContext().flush(); }
const props = loadProps(loader, scene, garden, town, bar(1));
let future = null, welded = null;
const people = loadMaids(scene, bar(0)), rides = loadFuture(loader, scene, garden); if (fast) ahead(renderer, scene, Promise.all([arrived(), people, rides]), () => { weigh(scene); prime(); }).catch((e) => console.warn('先回りを途中でやめました:', e));
Promise.all([people, props, rides, stuffed()]).then(async ([list, , fut]) => { await settled(); await stuffed(); /* はやい読み込みでは、形ができてから頼む絵(床石など)がある */ dismiss(); stop(); maids = list; future = fut; hall.prepare(camera); mend(scene); weigh(scene); prime(); bundle(scene); /* GPUが描き方を準備しているあいだに、形をまとめておく */ welded = weld(scene); cluster(scene); if (import.meta.env.DEV) window.__built?.(scene, renderer, BOOKS, AREAS); /* 照合用(tools/same.mjs) */ leafLod(occlusion(renderer, scene, camera) || []); gather(scene, renderer, camera, env.sun); release(scene, renderer); setStep(guess()); winterSwap.on = null; await warm(bar(2)); if (fast) greet(renderer); refresh(12); tickProbes(renderer, scene, 12); /* 池の映り込みは、1周ぶんを先に撮る。2周目は表示しながら1面ずつ */ fine.last = performance.now(); fine.since = fine.last + 2500; renderer.setAnimationLoop(frame); /* 始めの2.5秒は、絵を初めてGPUへ送る引っかかりが混じるので、段を動かさない */ setTimeout(() => { $('#load').classList.add('done'); up = true; if (maids[0]) speak(maids[0]); opened(); tell('ready'); }, 500); })
  .catch((err) => { console.error(err); $('#load p').textContent = 'モデルを読み込めませんでした。ページを再読み込みしてください。'; });

// ほかのアプリから動かすときの言葉(embed.js)
const has = (key, v) => [...document.querySelectorAll(`[data-${key}]`)].some((b) => b.dataset[key] === v), always = (f) => (v) => { if (up) f(v); }; // always: 開き終わってから効く言葉
listen({
  view: always((v) => { if (has('view', v)) goTo(v); }), time: (v) => { if (has('time', v)) setTime(v); }, weather: (v) => { if (has('weather', v)) setWeather(v); }, season: (v) => { if (has('season', v)) setSeason(v); },
  walk: always((v) => { stopTour(); fly = null; setPlay(v !== false); }), tour: always((v) => (v === false ? stopTour : startTour)()), ui: (v) => toggleUI(v === false, false), shot: always(() => snap()), saved: (v) => kept(v),
  pause: (v) => hold('host', v !== false),
});
{ const q = new URLSearchParams(location.search); for (const [k, f] of [['time', setTime], ['weather', setWeather], ['season', setSeason]]) if (has(k, q.get(k))) f(q.get(k)); if (q.get('ui') === '0') toggleUI(true, false); }

if (import.meta.env.DEV) window.__lobby = { move: moveCamera, snap, fast, lite, setLite, setStep, LADDER, get welded() { return welded; }, culled, order, lod, fine, composer, get free() { return free; }, toggleFree, eye, env, camera, controls, scene, renderer, estate, feetAt, stepTo, goTo, setTime, setWeather, setSeason, frame, feet, hall, VIEWS, get walking() { return walking; }, get play() { return play; }, get sit() { return sit; }, get target() { return target; }, setPlay, act, aim, face, vel, keys, placeAt, get place() { return place; }, get fly() { return fly; }, stopTour, startTour, get maids() { return maids; } };
