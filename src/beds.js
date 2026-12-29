// 個室8室の並び。ベッド・布団・持ち物・ドアの名札は、この公開版には入れていない
import { buildLaundry } from './laundry.js';

// f: 階  b: 南から数えた部屋  a: ベッドを置く所(廊下側の壁からの距離)  mir: 南北を裏返して並べる
export const ROOMS = [{ f: 0, b: 3, a: 4.4 }, { f: 0, b: 4, a: 4.4, mir: 1 }, { f: 0, b: 5, a: 4.5 }, { f: 1, b: 1, a: 4.4, mir: 1 }, { f: 1, b: 2, a: 2.1 }, { f: 1, b: 3, a: 4.4, mir: 1 }, { f: 1, b: 4, a: 4.4 }, { f: 1, b: 5, a: 2.1, mir: 1 }];
export function buildBeds(scene) { buildLaundry(scene); }
