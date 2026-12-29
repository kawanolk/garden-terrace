// 座れる場所。椅子や長椅子を置く所から登録する。yawは座った人の向き(0で+z)、hは座面の高さ
import { book } from './crew.js';
export const SEATS = book('seats', []);
export const seat = (x, y, z, yaw, h = 0.45, fwd = 0.1) => SEATS.push({ x: x + Math.sin(yaw) * fwd, y, z: z + Math.cos(yaw) * fwd, yaw, h });
