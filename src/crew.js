// はやい読み込み(設定で切り替える)。形を作る重い計算を、裏で動く数人(Worker)に手分けさせる。
// 標準では何も変えず、これまでどおりその場で順に計算する。どちらでも、できあがる形は同じ。何も省かない
import * as THREE from 'three';
import { mendOne } from './cluster.js';
import { weldOne } from './weld.js';

export const inside = typeof WorkerGlobalScope !== 'undefined'; // 裏で動いている側か
const KEY = 'fast-load', once = inside ? '' : new URLSearchParams(location.search).get('load') || ''; // ?load=fast と ?load=normal は、その回だけ設定より優先する
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 記録できないブラウザでは、開くたびに標準へ戻る */ } };
export const saved = () => read(KEY) === '1', untouched = () => read(KEY) === null, save = (on) => write(KEY, on ? '1' : '0');
// 途中で止まったときの用心。はやい読み込みが2回続けて最後まで終わらなければ、次の回だけ標準で開く。設定の画面まで行けないと、戻しようがないため
const TRY = KEY + '-try', tries = inside ? 0 : Number(read(TRY)) || 0; export const finished = () => write(TRY, null);
export const fast = !inside && typeof Worker !== 'undefined' && (once ? once === 'fast' : saved() && tries < 2), fell = !once && saved() && !fast; if (fast) write(TRY, tries + 1);

// ---------- 仕事と帳面 ----------
// 仕事: 引数だけから形を作る関数。heft は重さの目安(ミリ秒)で、重い物から先に渡す。出来を待って次の仕事を頼む物は、NEXT を足して何よりも先に回す
export const NEXT = 1000;
const JOBS = new Map(); export const BOOKS = new Map();
export const job = (name, heft, make) => { JOBS.set(name, make); return Object.assign(make, { job: name, heft }); };
// 引数が初めから分かっている仕事は、読み込みのいちばん初めに頼んでおく。画面の側が庭などを作っているあいだに、裏で進む
const FIRST = [], ahead = new Map(); export const early = (make, args = () => []) => { if (fast) FIRST.push([make, args]); };
// 帳面: 形を作りながら書き足していく表(通れない物、椅子、灯り、足もとの陰)。裏で書き足した分は、形と一緒に持ち帰って写す
export const book = (name, list) => { BOOKS.set(name, list); return list; };
const mark = (b) => (Array.isArray(b) ? b.length : b.mark()), since = (b, m) => (Array.isArray(b) ? b.slice(m) : b.since(m)), copy = (b, rows) => { if (Array.isArray(b)) b.push(...rows); else b.add(rows); };

// 形を、受け渡しできる中身だけにする。move に入れた分は、写さずに渡す。材質や関数は渡せないので null になる
function pack(v, move) {
  const buf = (a) => { move?.add(a.buffer); return a; };
  if (v?.isBufferGeometry) return { shape: Object.entries(v.attributes).map(([k, a]) => { if (!a.isInterleavedBufferAttribute) return [k, buf(a.array), a.itemSize, a.normalized]; const s = a.data.stride, o = new a.data.array.constructor(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = a.data.array[i * s + a.offset + c]; return [k, buf(o), a.itemSize, a.normalized]; }), index: v.index && buf(v.index.array), ball: v.boundingSphere && [...v.boundingSphere.center, v.boundingSphere.radius], done: !!v.userData.done };
  if (ArrayBuffer.isView(v)) return buf(v); if (Array.isArray(v)) return v.map((q) => pack(q, move));
  if (v && typeof v === 'object') return Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, pack(q, move)])) : null;
  return typeof v === 'function' ? null : v;
}
function unpack(v) {
  if (Array.isArray(v)) return v.map(unpack); if (!v || typeof v !== 'object' || ArrayBuffer.isView(v)) return v;
  if (!v.shape) return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, unpack(q)]));
  const g = new THREE.BufferGeometry(); for (const [k, a, n, unit] of v.shape) g.setAttribute(k, new THREE.BufferAttribute(a, n, unit)); if (v.index) g.setIndex(new THREE.BufferAttribute(v.index, 1));
  if (v.ball) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...v.ball), v.ball[3]); if (v.done) g.userData.done = true; return g;
}
// 頂点のまとめ(weld.js)も裏で済ませる。小さい形は、あとで同じ材質の物どうしをまとめる(cluster.js の bundle)ので触らない
function finish(v) {
  if (v?.isBufferGeometry) { const { position: p, normal: n } = v.attributes; if (!v.index && p && n && p.count > 12000) { mendOne(n); weldOne(v, !!v.attributes.smoothNormal); v.computeBoundingSphere(); v.userData.done = true; } }
  else if (Array.isArray(v)) v.forEach(finish); else if (v && typeof v === 'object' && !ArrayBuffer.isView(v) && Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach(finish);
}
// 裏の側: 頼まれた仕事をして、渡せる形にする
export async function serve({ id, name, args }) {
  const at = new Map([...BOOKS].map(([k, b]) => [k, mark(b)])), r = await JOBS.get(name)(...unpack(args)), move = new Set(); finish(r);
  return [{ id, body: pack(r, move), notes: [...BOOKS].filter(([k, b]) => mark(b) > at.get(k)).map(([k, b]) => [k, since(b, at.get(k))]) }, [...move]];
}

// ---------- 画面の側 ----------
let boss = null, serial = 0, up = null; const calls = new Map(), left = [], hands = [];
const here = ({ make, args, done }) => done(Promise.resolve().then(() => make(...args))); // 裏で作れなかった分は、ここで作る
function quit(why) { if (!boss) return; console.warn('裏での読み込みをやめて、ふつうに読み込みます:', why); boss = null; for (const c of calls.values()) here(c); calls.clear(); }
if (fast) try {
  const cores = navigator.hardwareConcurrency || 4, n = Math.max(1, Math.min((navigator.deviceMemory || 8) <= 4 ? 2 : 6, 1 + (cores >> 1), cores - 1)), ports = []; // 半分ほどの手で足りる。1人ごとに部品を読むぶんメモリを使うので、メモリの少ない機械では2人まで
  let ok, count = 0; const ready = new Promise((r) => { ok = r; });
  boss = new Worker(new URL('./crew.boss.js', import.meta.url), { type: 'module' }); boss.onerror = (e) => quit(e.message);
  for (let i = 0; i < n; i++) {
    const w = new Worker(new URL('./crew.worker.js', import.meta.url), { type: 'module' }), c = new MessageChannel(); hands.push(w); w.postMessage(0, [c.port1]); ports.push(c.port2); w.onerror = (e) => { quit(e.message); ok(); };
    w.onmessage = ({ data }) => { if (data === 'up') { if (++count === n) ok(); return; } if (data.broken) { quit(data.broken); return; } const { id, body, notes, error } = data; const c2 = calls.get(id); if (!c2) return; calls.delete(id); if (error) { console.warn('裏で作れなかったので、こちらで作ります:', c2.make.job, error); here(c2); return; } for (const [k, rows] of notes) copy(BOOKS.get(k), rows); c2.done(unpack(body)); };
  }
  boss.postMessage(0, ports); up = Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]);
} catch (e) { quit(e); }

// 形を頼む。標準ではその場で作り、use にもすぐ渡す。はやい読み込みでは裏へ頼み、届いた物から use に渡す
const send = (make, args) => { const id = ++serial; return new Promise((done) => { calls.set(id, { make, args, done }); boss.postMessage({ id, name: make.job, heft: make.heft, args: pack(args) }); }); };
// 仕事を先に頼み、裏の全員が立ち上がるのを待つ(0.1秒ほど)。画面の側がふさがっていると、立ち上がれない
export async function start() { if (!boss) return; for (const [make, args] of FIRST) { const a = args(); ahead.set(make.job + JSON.stringify(a), send(make, a)); make.early = true; } await up; }
export function ask(make, ...args) {
  const k = make.early && make.job + JSON.stringify(args), p = (k && ahead.get(k)) || (boss && send(make, args)); // 先に頼んだ分は、途中で裏をやめていても必ずそれを使う
  if (!p) { const r = make(...args), s = { got: r, use(f) { if (r?.then) left.push(r.then(f)); else f(r); return s; } }; return s; } // 答えがあとから届く物(屋敷の棟)は、届いてから渡す
  const s = { got: p, use(f) { left.push(p.then(f)); return s; } }; ahead.delete(k); return s;
}
export async function settled() { for (let i = 0; i < left.length; i++) await left[i]; } // 待つあいだに増えた分も待つ
export const hire = (w) => { hands.push(w); return w; }; // 模型を運ぶ人(haul.js)も、一緒に帰す
export function dismiss() { if (import.meta.env.DEV && ahead.size) console.warn('先に頼んだのに、使われなかった形:', [...ahead.keys()]); for (const w of hands) w.terminate(); boss?.terminate(); boss = null; hands.length = 0; } // 読み込みが済んだら帰す
