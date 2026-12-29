import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
const git = (a) => execSync('git ' + a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); let version = '不明'; try { version = git('rev-parse --short=7 HEAD'); try { git('diff --quiet HEAD -- src public index.html'); } catch { version += '+'; } } catch { /* Gitのない所で組み立てるとき */ } // +は、まだ記録していない直しが入っている印

const home = new URL('public/models/', import.meta.url), models = existsSync(home) ? readdirSync(home).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)) : [];

export default {
  base: './', // どのフォルダに置いても、アプリの中に入れても開けるように、場所を決め打ちしない
  define: {
    __VERSION__: JSON.stringify(version), // スクリーンショットに書く、どの版かの印
    __MODELS__: JSON.stringify(models), // 入っている模型の名前。入っていない物は飛ばして開く
  },
  plugins: [{ name: 'models', configureServer(s) { const again = (f) => { if (/[\\/]public[\\/]models[\\/][^\\/]+\.glb$/.test(f)) s.restart(); }; s.watcher.on('add', again).on('unlink', again); } }], // 模型を足したり外したりしたら、上の一覧を作り直す
  worker: { format: 'es' }, // 裏で動く人(crew.worker.js)が、部品をあとから読めるようにする
  // 画面と関係のない道具まで見張ると、起動してから何分も返事が遅くなる
  server: { watch: { ignored: ['**/.tools/**', '**/dist/**', '**/release/**'] } },
};
