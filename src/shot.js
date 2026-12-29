// 指摘用のスクリーンショット。いまの画面を撮り、赤い印とひとことを添えて残す。下の帯に、場所・向き・時間を書きこむので、あとから同じ所を同じ向きで見直せる
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const FONT = '"Yu Gothic UI", "Hiragino Sans", Meiryo, sans-serif', PEN = '#e8112d', fine = matchMedia('(pointer: fine)');
let box = null, on = {}, base = null, lines = [], line = null, tag = null, late = 0;
const size = () => Math.max(13, base.width * 0.01375); // 帯の字の大きさ
function draw(c) { // 絵と、付けた印。2つ以上あるときは番号も付ける
  const w = Math.max(3, base.width / 320), f = size(); c.drawImage(base, 0, 0); c.lineCap = c.lineJoin = 'round';
  for (const [col, k] of [['#fff', 2], [PEN, 1]]) { c.strokeStyle = col; c.lineWidth = w * k; for (const l of lines) { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } }
  if (lines.length < 2) return; c.font = `700 ${f}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, i) => { const r = f * 0.85, x = Math.min(base.width - r - 2, Math.max(...l.map((p) => p[0])) + r * 0.4), y = Math.max(r + 2, Math.min(...l.map((p) => p[1])) - r * 0.4); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = PEN; c.fill(); c.lineWidth = w * 0.6; c.strokeStyle = c.fillStyle = '#fff'; c.stroke(); c.fillText(i + 1, x, y + f * 0.06); });
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}
const wrap = (c, t, w) => t.split('\n').flatMap((s) => { const out = ['']; for (const ch of s) { if (c.measureText(out.at(-1) + ch).width > w) out.push(''); out[out.length - 1] += ch; } return out; }).filter((s) => s.trim());
function finish() { // 渡す1枚。絵の下に、ひとことと、撮った場面の帯を付ける
  const w = base.width, f = size(), cv = el('canvas'), c = cv.getContext('2d'), big = `600 ${f}px ${FONT}`, small = `${f * 0.8}px ${FONT}`; c.font = big; const memo = wrap(c, box.memo.value, w - f * 2); c.font = small; const info = tag.text.flatMap((t) => wrap(c, t, w - f * 2));
  cv.width = w; cv.height = Math.ceil(base.height + f * (1.1 + memo.length * 1.5 + info.length * 1.25)); draw(c); c.fillStyle = '#261c22'; c.fillRect(0, base.height, w, cv.height - base.height); let y = base.height + f * 0.4;
  c.font = big; c.fillStyle = '#fff'; for (const t of memo) c.fillText(t, f, y += f * 1.5); c.font = small; c.fillStyle = '#ecd2a0'; for (const t of info) c.fillText(t, f, y += f * 1.25);
  return cv.toDataURL('image/png'); // toBlobは、手が空くまで1秒ほど待たされる
}
const blob = async (url) => (await fetch(url)).blob(), beat = () => new Promise((ok) => setTimeout(ok, 30)); // beat: 先に、案内の文字を画面に出す
const show = () => { draw(box.cv.getContext('2d')); box.back.disabled = !lines.length; }, say = (t) => { box.note.textContent = t; };
async function copy() { say('コピーしています…'); await beat(); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob(finish()) })]); say('コピーしました。チャットなどに貼り付けられます。'); } catch { say('コピーできませんでした。「保存」を使ってください。'); } }
async function download(url) { const a = el('a', { href: URL.createObjectURL(await blob(url)), download: tag.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); say(`ダウンロードに保存しました(${tag.name})。`); }
async function keep() {
  say('保存しています…'); await beat(); const url = finish(); if (!on.save) return download(url);
  on.save(tag.name, url); if (!on.folder) late = setTimeout(download, 3000, url); // 組み込んだ先から返事がなければ、自分で保存する
}
export function saved(path) { clearTimeout(late); if (!base) return; say(path ? `保存しました: ${path}` : '保存できませんでした。「コピー」を使ってください。'); box.open.hidden = !path || !on.folder; }
function build() {
  const b = (t, f, k = '') => el('button', { type: 'button', textContent: t, className: k, onclick: f }), cv = el('canvas', { role: 'img' }), memo = el('textarea', { rows: 1, placeholder: '気になる点(書かなくてもかまいません)', ariaLabel: '気になる点' }), note = el('p', { role: 'status' });
  const back = b('1つ消す', () => { lines.pop(); show(); }), open = b('フォルダを開く', () => on.folder()), dlg = el('dialog', { id: 'shot', ariaLabel: 'スクリーンショット', tabIndex: -1 }, cv, memo, el('div', {}, note, open, back, b('コピー', copy), b('保存', keep, 'main'), b('閉じる', () => dlg.close())));
  box = { dlg, cv, memo, note, open, back }; document.body.append(dlg);
  for (const k of ['keydown', 'keyup', 'click', 'pointerdown']) dlg.addEventListener(k, (e) => e.stopPropagation()); // 文字を打っても歩き出さないように
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); }); dlg.addEventListener('keyup', (e) => { if (e.key === 'Escape' && !e.isComposing) dlg.close(); }); // Escは離したときに閉じる。押したときだと、そのEscでマウスの固定まで外れる
  dlg.addEventListener('close', () => { clearTimeout(late); base = line = null; lines = []; cv.width = cv.height = 1; on.closed?.(); });
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
  cv.addEventListener('pointerdown', (e) => { if (e.button || line) return; try { cv.setPointerCapture(e.pointerId); } catch { /* 離れたあと */ } line = [at(e)]; lines.push(line); }); cv.addEventListener('pointermove', (e) => { if (line) { line.push(at(e)); show(); } });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { // 押しただけなら、そこを囲む丸にする
    if (!line) return; const [x, y] = line[0], r = base.width * 0.035; if (line.every((p) => Math.hypot(p[0] - x, p[1] - y) < r * 0.3)) line.splice(0, line.length, ...Array.from({ length: 41 }, (_, i) => [x + r * Math.cos(i * Math.PI / 20), y + r * Math.sin(i * Math.PI / 20)])); line = null; show();
  });
}
export const shooting = () => !!base;
// from: 描いた直後の画面  info: 帯に書くことと、ファイルの名前  hooks: save(名前, 絵) folder() closed()  key: キーで撮ったとき
export function shoot(from, info, hooks, key) {
  if (base) return; if (!box) build(); on = hooks; tag = info; lines = [];
  base = el('canvas', { width: from.width, height: from.height }); base.getContext('2d').drawImage(from, 0, 0); box.cv.width = base.width; box.cv.height = base.height; box.memo.value = ''; box.open.hidden = true; box.cv.ariaLabel = `撮った絵。${tag.text.join('　')}`; show(); say('絵をクリックすると丸、なぞると線で、印を付けられます。'); box.dlg.showModal();
  if (key || !fine.matches) box.dlg.focus(); else box.memo.focus(); if (key) addEventListener('keyup', () => { if (base) box.memo.focus(); }, { once: true, capture: true }); // 押したままのPが、書く欄に入らないように。指で触る端末では、キーボードを勝手に出さない
}
