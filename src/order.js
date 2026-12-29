// 描く順。手前の物から描いて、あとで隠れる所の色を計算しないようにする。
// 距離はおおまかな段(2倍ごと)に分け、同じ段の中では、同じ描き方(シェーダー)・同じ材質を続けて描く。替えるたびに設定を全部渡し直すので、CPUの時間の多くがここで決まる。
// 館内にいるときは館内の物を先に、外にいるときは外の物を先に描く。壁の向こうの物は、ほとんど見えないため
import * as THREE from 'three';
const c = new THREE.Vector3(), eye = new THREE.Vector3(); let stamp = 0, home = false, props = null;
export const roofed = ({ x, z }) => { const a = Math.abs(x); return (a < 19.7 && z < -50 && z > -73.2) || (a > 19.7 && a < 28.4 && z < -70.6 && z > -107) || (a > 5.4 && a < 13.2 && z > 61.5 && z < 107); }; // 本館と回廊・棟・店の中
function key(it) {
  if (it.stamp === stamp) return it.key; it.stamp = stamp;
  const o = it.object, s = o.boundingSphere || it.geometry.boundingSphere, r = s.radius * o.matrixWorld.getMaxScaleOnAxis(), d = c.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(eye);
  return it.key = ((it.material.userData.indoor === true) === home ? 0 : 1e12) + Math.floor(Math.log2(1 + Math.max(d, r))) * 1e10 + (props.get(it.material).currentProgram?.id ?? 0) * 65536 + it.material.id; // 視点を包むほど大きい物(床や地面)は、大きさのぶん後に回す
}
export function order(renderer, scene) {
  props = renderer.properties;
  scene.onBeforeRender = (r, s, camera) => { stamp++; eye.setFromMatrixPosition(camera.matrixWorld); home = roofed(eye); };
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || key(a) - key(b) || a.z - b.z || a.id - b.id);
}

// 動いていない物の位置を、毎コマ計算し直さない。位置・向き・大きさ・入れ物が前と同じなら、前の結果をそのまま使う
const make = THREE.Object3D.prototype.updateMatrix;
THREE.Object3D.prototype.updateMatrix = function () {
  const p = this.position, q = this.quaternion, s = this.scale, l = this._was ||= new Float64Array(10).fill(NaN);
  if (this._in === this.parent && l[0] === p.x && l[1] === p.y && l[2] === p.z && l[3] === q.x && l[4] === q.y && l[5] === q.z && l[6] === q.w && l[7] === s.x && l[8] === s.y && l[9] === s.z) return;
  this._in = this.parent; l[0] = p.x; l[1] = p.y; l[2] = p.z; l[3] = q.x; l[4] = q.y; l[5] = q.z; l[6] = q.w; l[7] = s.x; l[8] = s.y; l[9] = s.z; make.call(this);
};
