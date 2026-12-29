// 裏で形を作る人。立ち上がったらすぐ合図を返し、そのあとで部品(crew.shapes.js)を読む。立ち上がるまでは画面の側の手が空いていないと進まないが、読むのは自分だけでできる
postMessage('up');
onmessage = async ({ ports: [port] }) => {
  let serve; try { ({ serve } = await import('./crew.shapes.js')); } catch (e) { postMessage({ broken: String(e?.message || e) }); return; }
  port.onmessage = async ({ data }) => { try { postMessage(...await serve(data)); } catch (e) { postMessage({ id: data.id, error: String(e?.stack || e).slice(0, 400) }); } port.postMessage(0); };
  port.postMessage(0); // 手が空いた合図
};
