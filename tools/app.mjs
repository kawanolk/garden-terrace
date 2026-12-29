// できたアプリ(release/庭園テラス)を、人が使うように動かして確かめる。見えない別のデスクトップで動かすので、使っている人の画面やマウスには触れない。1分ほど
// 使い方: sh app/build.sh のあとで  node tools/app.mjs
import { spawn, spawnSync, execFileSync } from 'node:child_process'; import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const HERE = import.meta.dirname, EXE = join(HERE, '../release/庭園テラス/庭園テラス.exe'), PORT = 9391, nap = (t) => new Promise((r) => setTimeout(r, t));
if (process.argv[2] !== 'inside') process.exit(spawnSync('python', [join(HERE, 'hidden.py'), '110', 'node', import.meta.filename, 'inside'], { stdio: 'inherit' }).status);
let bad = 0; const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? '○' : '×', name, more); }, env = { ...process.env, PYTHONIOENCODING: 'utf8', WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + PORT };

async function link() { // アプリの中の画面に、開発用の口からつなぐ
  let t; for (let i = 0; i < 150 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((q) => q.url.includes('garden.localhost')); } catch { /* まだ */ } if (!t) await nap(200); } if (!t) throw new Error('アプリが開かない');
  const ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(), errors = [], now = [0, 0]; let id = 0; await new Promise((r) => { ws.onopen = r; }); ws.onmessage = ({ data }) => { const d = JSON.parse(data); wait.get(d.id)?.(d.result); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  const cdp = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async (expression) => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value; await cdp('Runtime.enable');
  const mouse = (type, x, y) => { now[0] = x; now[1] = y; return cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: +(type === 'mousePressed'), clickCount: +(type !== 'mouseMoved') }); }, glide = async (x, y, n = 6) => { const [a, b] = now; for (let i = 1; i <= n; i++) { await mouse('mouseMoved', a + (x - a) * i / n, b + (y - b) * i / n); await nap(8); } };
  const click = async (sel, text) => { const p = await ev(`(()=>{const r=[...document.querySelectorAll(${JSON.stringify(sel)})].find(b=>b.textContent.includes(${JSON.stringify(text)})).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); await glide(...p); await mouse('mousePressed', ...p); await mouse('mouseReleased', ...p); };
  const key = async (code, key, vk) => { for (const type of ['rawKeyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); }, opened = async () => { for (let i = 0; i < 200 && !(await ev("document.querySelector('#load')?.classList.contains('done')")); i++) await nap(200); await nap(900); };
  const look = async () => { await key('KeyP', 'p', 80); await nap(280); const m = (await ev("document.querySelector('#shot canvas').ariaLabel")).match(/向き ([-\d.]+)°, ([-\d.]+)°/); await key('Escape', 'Escape', 27); await nap(380); const [x, y] = now; await glide(x + 1, y, 1); return [+m[1], +m[2]]; }; // 向きは、撮る画面の説明から読む。固定し直した直後の1回目は使われないので、1だけ動かしておく
  return { cdp, ev, mouse, glide, now, click, key, opened, look, errors };
}
const fps = (T) => T.ev('new Promise(r=>{let n=0;const t=performance.now(),f=()=>{n++;performance.now()-t<900?requestAnimationFrame(f):r(n)};requestAnimationFrame(f);setTimeout(()=>r(n),1500)})');
// 窓を操る: win(pid, 'min' | 'restore' | 'close' | 'size 900 600' | 'press 夜')
const PY = `import ctypes as C,ctypes.wintypes as W,sys
u=C.WinDLL('user32');pid=int(sys.argv[1]);a=sys.argv[2].split();P=C.WINFUNCTYPE(W.BOOL,W.HWND,W.LPARAM);L=[];K=[]
def own(h): p=W.DWORD();u.GetWindowThreadProcessId(h,C.byref(p));return p.value
def name(h): b=C.create_unicode_buffer(99);u.GetWindowTextW(h,b,99);return b.value
u.EnumWindows(P(lambda h,_:L.append(h) or True if own(h)==pid and u.IsWindowVisible(h) and name(h) else True),0);h=L[0]
u.EnumChildWindows(h,P(lambda c,_:K.append(c) or True),0)
if a[0]=='press': u.SendMessageW([c for c in K if name(c)==a[1]][0],0xF5,0,0)
elif a[0]=='size': u.SetWindowPos(h,0,0,0,int(a[1]),int(a[2]),0x16)
elif a[0]=='close': u.PostMessageW(h,0x10,0,0)
else: u.ShowWindow(h,6 if a[0]=='min' else 9)`, win = (pid, what) => execFileSync('python', ['-c', PY, String(pid), what], { env });
const turned = ([a, b], [c, d]) => [((c - a) % 360 + 540) % 360 - 180, d - b];

{ // 1. 1人で開く
  const shots = mkdtempSync(join(tmpdir(), 'garden-')), p = spawn(EXE, ['--shots', shots], { env, stdio: 'ignore' }); let code = null; p.on('exit', (c) => { code = c; }); const t0 = Date.now(), T = await link(); await T.opened(); ok('開く', true, `${((Date.now() - t0) / 1000).toFixed(0)}秒 ${await T.ev("innerWidth+'x'+innerHeight")}`); const f = await fps(T); ok('描く速さ', f > 40, `${(f / 0.9).toFixed(0)}コマ/秒`);
  await T.ev("(()=>{const c=document.querySelector('#view'),o=c.requestPointerLock;window.__how=[];c.requestPointerLock=function(a){__how.push(!!a?.unadjustedMovement);return o.call(this,a)}})()"); await T.click('#walk', '歩く'); await nap(700); ok('歩くとマウスが固定される', await T.ev("document.pointerLockElement?.id==='view'")); await T.glide(T.now[0] + 1, T.now[1], 1);
  let a = await T.look(), [x, y] = T.now; await T.glide(x - 300, y - 100, 30); await nap(150); let b = await T.look(), d = turned(a, b); ok('動かした分だけ向く', Math.abs(d[0] - 36.1) < 0.6 && Math.abs(d[1] - 12) < 0.6, d.map((v) => v.toFixed(1)).join(' ')); a = b;
  [x, y] = T.now; await T.mouse('mouseMoved', x - 1400, y); await nap(120); await T.glide(x - 1394, y, 3); await nap(120); b = await T.look(); d = turned(a, b); ok('飛んだ値で向きが飛ばない', Math.abs(d[0]) < 2, d[0].toFixed(1)); a = b;
  [x, y] = T.now; await T.glide(x + 900, y, 4); await nap(200); b = await T.look(); d = turned(a, b); ok('すばやく振っても動いた分だけ向く', Math.abs(d[0] + 108.3) < 1, d[0].toFixed(1)); ok('撮って閉じても固定が続く', await T.ev('!!document.pointerLockElement')); ok('直に読む方式で固定している', await T.ev('__how.every(Boolean)'));
  await T.key('KeyP', 'p', 80); await nap(250); ok('Pの字が書く欄に入らない', await T.ev("document.querySelector('#shot textarea').value===''")); await T.cdp('Input.insertText', { text: '確かめ' }); await T.click('#shot button', '保存'); await nap(1200); ok('絵が保存される', readdirSync(shots).length === 1, readdirSync(shots).join()); await T.key('Escape', 'Escape', 27); await nap(300);
  win(p.pid, 'min'); await nap(400); ok('最小化すると描くのが止まる', (await fps(T)) === 0); win(p.pid, 'restore'); await nap(500); ok('戻すと描く', (await fps(T)) > 20); ok('エラーがない', !T.errors.length, T.errors.join().slice(0, 200)); win(p.pid, 'close'); await nap(1000); ok('閉じると終わる', code === 0);
}
{ // 2. 見本のアプリの中に入れる
  const dir = mkdtempSync(join(tmpdir(), 'host-')), host = join(dir, 'host.exe'); writeFileSync(join(dir, 'x'), ''); execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', '/target:winexe', '/codepage:65001', '/out:' + host, join(HERE, '../app/sample/host.cs')]);
  const p = spawn(host, [EXE], { env, stdio: 'ignore' }), T = await link(); win(p.pid, 'press 館内'); await T.opened(); const size = () => T.ev("innerWidth+'x'+innerHeight"), one = await size(); await nap(6500); ok('開く前に送った言葉が、開いてから効く', await T.ev("document.body.classList.contains('walking')")); win(p.pid, 'size 900 600'); await nap(500); const two = await size(); ok('親の窓に広さが合う', one !== two && two.startsWith('88'), `${one} → ${two}`);
  win(p.pid, 'press 夜'); await nap(300); ok('言葉で動く', await T.ev("document.querySelector('[data-time=night]').getAttribute('aria-pressed')==='true'")); win(p.pid, 'min'); await nap(500); ok('親を最小化すると止まる', (await fps(T)) === 0); win(p.pid, 'restore'); await nap(400); win(p.pid, 'close'); await nap(1200); let left = true; try { await fetch(`http://127.0.0.1:${PORT}/json`); } catch { left = false; } ok('親を閉じると屋敷も終わる', !left);
}
console.log(bad ? `${bad}件だめでした。` : 'アプリは全部動きました。'); process.exit(bad ? 1 : 0);
