// ほかのアプリに組み込むときの受け渡し。組み込んだ先は、決まった言葉を送って屋敷を動かし、起きたことを受け取る。言葉の一覧は app/README.md
//   送る:  { garden: 'view', value: 'hall' }   受け取る:  { garden: 'ready' }
const framed = parent !== window; // ほかのページの枠(iframe)の中
export const app = !!window.ipc?.postMessage, inside = framed || app; // app: 庭園テラス.exe の中
export function tell(garden, more = {}) { const m = { garden, ...more }; if (framed) parent.postMessage(m, '*'); if (app) window.ipc.postMessage(JSON.stringify(m)); }
export function listen(orders) {
  const run = (m) => { if (m && typeof m === 'object' && typeof m.garden === 'string' && Object.hasOwn(orders, m.garden)) orders[m.garden](m.value); };
  if (framed) addEventListener('message', (e) => { if (e.source === parent) run(e.data); });
  window.garden = (garden, value) => run({ garden, value }); // 枠を使わない組み込み先(WebView)は、これを直接呼ぶ
}
