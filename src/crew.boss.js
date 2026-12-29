// 頼まれごとの受付。手の空いた人へ、重い物から順に渡す。画面の側は読み込み中ずっとふさがっているので、受付も裏に置く
const hands = [], jobs = [];
const next = () => { for (const h of hands) if (h.free && jobs.length) { h.free = false; h.port.postMessage(jobs.shift()); } };
onmessage = ({ data, ports }) => {
  for (const port of ports) { const h = { port, free: false }; port.onmessage = () => { h.free = true; next(); }; hands.push(h); }
  if (data) { let i = jobs.length; while (i && jobs[i - 1].heft < data.heft) i--; jobs.splice(i, 0, data); next(); }
};
