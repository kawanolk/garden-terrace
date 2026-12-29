// 屋敷にいる人。この公開版には入れていない。
// 足すときは CAST に { id, name, role, height, pos: [x, y, z], yaw } を並べ、loadMaids で1人ずつの姿を返す。姿には update(dt, camera)、headPos(out)、react(env)、hit(指した判定に使う形)が要る(main.js と play.js の reach が使う)
export const CAST = [];
export const callMaids = () => {};
export async function loadMaids(scene, onProgress) { onProgress(1); return []; }
