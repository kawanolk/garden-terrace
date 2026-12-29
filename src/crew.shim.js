// 裏には画面がないので、絵を描く紙の代わりを置く。何を描いても何も起きない(絵は画面の側で描く)
const pen = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
self.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => pen }), createElementNS: () => ({ style: {} }) };
self.matchMedia ??= () => ({ matches: false });
