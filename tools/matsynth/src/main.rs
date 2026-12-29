//! Matsynth(https://github.com/xirtus/Matsynth、MPL-2.0)で、壁の切石・屋根の石板・床の寄木・テラスの床石の絵を作り、public/stuff/ に置く。
//! 使い方: cd tools/matsynth && cargo run --release
//! どの絵も、1つずつ別の石や木片を並べた物で、端がつながる。切石は平均が中間の灰色で、使う側で2倍して壁の色に掛ける。石板と寄木は、そのまま貼れる色。
use matsynth::field::par_rows;
use matsynth::material::to_srgb;
use matsynth::noise::{fbm, smooth};
use matsynth::solid::{At, Face, Matter, look};

type V = [f32; 3];
fn own(s: u32, k: u32) -> f32 { // 1個ごとの決まった乱数
    let mut h = s.wrapping_mul(0x8da6_b343) ^ k.wrapping_mul(0xd816_3841); h ^= h >> 15; h = h.wrapping_mul(0x2c1b_3c6d); h ^= h >> 12; h = h.wrapping_mul(0x297a_2d39); h ^= h >> 15; (h >> 8) as f32 / 16_777_216.0
}
/// 絵の関数は (色、どの1個か、その1個の濃さ) を返す。1個ごとに平均をそろえてから、濃さを掛ける
/// 1点の色と、面の傾き(右・上)
fn piece(m: Matter, seed: u32, p: [f32; 2], half: V, tint: V, px: f32) -> (V, [f32; 2]) {
    let l = look(m, &At { p: [p[0], p[1], half[2]], n: [0.0, 0.0, 1.0], half, seed, px, tint: Some(tint), face: if m == Matter::Stone { Face::Sawn } else { Face::Finished }, ..At::default() });
    let z = l.normal[2].max(0.3); (l.albedo, [l.normal[0] / z, l.normal[1] / z])
}
const fn md(a: i32, b: i32) -> i32 { ((a % b) + b) % b }

/// 切石16個(4×4)。1個が0.92×0.44m。切り出した滑らかな面。縞は0.4倍の寸法で測って大きくし、絵柄として読めるようにする
fn ashlar(u: f32, v: f32) -> (V, usize, f32) {
    let (x, y) = (u * 4.0, v * 4.0); let id = (y.floor() * 4.0 + x.floor()) as usize;
    let (c, _) = piece(Matter::Stone, 101 + id as u32 * 7, [(x.fract() - 0.5) * 0.37, (y.fract() - 0.5) * 0.176], [0.46, 0.22, 0.12], [0.55, 0.48, 0.37], 0.0018);
    (c, id, 1.0)
}
/// 石板8列×8段。1枚が0.3×0.35m。下の端に厚みの影を落とし、筋は雨の流れる向きに通す
fn slate(u: f32, v: f32) -> (V, usize, f32) {
    let r = (v * 8.0).floor(); let x = u * 8.0 + (r % 2.0) * 0.5; let s = 501 + (r as u32 * 8 + x.floor() as u32 % 8) * 11; let (fx, fy) = (x.fract(), (v * 8.0).fract());
    let (c, _) = piece(Matter::Stone, s, [(fy - 0.5) * 0.05, (fx - 0.5) * 0.11], [0.18, 0.15, 0.01], [0.4; 3], 0.002);
    let e = 0.055 + 0.03 * own(s, 21) + 0.02 * fbm(fx, 0.5, 4, 3, 0.8, s);
    let mut k = 0.9 + 0.2 * fy;
    k *= 0.3 + 0.7 * smooth(e, e + 0.03, fy); if fy > e + 0.03 { k *= 1.0 + 0.4 * (1.0 - smooth(0.0, 0.05, fy - e - 0.03)); } // 下の段へ落ちる影と、縁に当たる光
    k *= 0.42 + 0.58 * smooth(0.008, 0.03, fx.min(1.0 - fx)); let g = 0.25 * 0.25 + 0.75 * (0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]); ([g * k; 3], (r as usize) * 8 + x as usize % 8, 0.76 + 0.48 * own(s, 22))
}
/// 寄木。4:1の板を縦横に組む(src/hall.js の前の床と同じ組み方)。1枚ずつ別のオークから切り出す
fn herring(u: f32, v: f32) -> (V, usize, f32) {
    let (gx, gy) = (u * 16.0, v * 16.0); let (cx, cy) = (gx as i32, gy as i32); let (mut o, mut up) = ((cx, cy), false);
    for k in 0..4 { if md(cx - k - cy, 8) == 0 { o = (cx - k, cy); } if md(cx - cy + k, 8) == 7 { o = (cx, cy - k); up = true; } }
    let (mut fx, mut fy) = (gx - o.0 as f32, gy - o.1 as f32); if up { (fx, fy) = (fy, fx); }
    let s = 9001 + md(o.0, 16) as u32 * 131 + md(o.1, 16) as u32 * 17 + if up { 7 } else { 0 };
    let (c, _) = piece(Matter::Oak, s, [(fx / 4.0 - 0.5) * 0.425, (fy - 0.5) * 0.106], [0.2125, 0.053, 0.01], [0.5; 3], 0.0017);
    let e = fx.min(4.0 - fx).min(fy.min(1.0 - fy)); let k = (0.8 + 0.4 * own(s, 31)) * (0.38 + 0.62 * smooth(0.012, 0.045, e)); (c.map(|c| c * k), 0, 1.0)
}

/// mean: 仕上がりの平均の色(リニア)。なければ中間の灰色
/// 乱張りの床石。1枚の絵が6.2m四方。大きさの違う石に割り、1枚ずつ別の石から切り出す。角は少し欠けて丸く、目地には砂と苔
fn slabs() -> Vec<[f32; 4]> {
    let (mut out, mut todo, mut n) = (Vec::new(), vec![[0.0f32, 0.0, 6.2, 6.2]], 0u32);
    while let Some([x, y, a, b]) = todo.pop() { n += 1; let (r, k) = (own(77, n), 0.36 + 0.28 * own(78, n));
        if (a > 1.75 || b > 1.75 || r < 0.5) && a.max(b) > 1.05 { if a > b { todo.push([x, y, a * k, b]); todo.push([x + a * k, y, a * (1.0 - k), b]); } else { todo.push([x, y, a, b * k]); todo.push([x, y + b * k, a, b * (1.0 - k)]); } } else { out.push([x, y, a, b]); } }
    out
}
fn paving(list: &[[f32; 4]], u: f32, v: f32) -> (V, usize, f32) {
    let (x, y) = (u * 6.2, v * 6.2); let i = list.iter().position(|q| x >= q[0] && x < q[0] + q[2] && y >= q[1] && y < q[1] + q[3]).unwrap_or(0); let q = list[i]; let s = 7001 + i as u32 * 13;
    let (fx, fy) = (x - q[0], y - q[1]); let (ex, ey) = (fx.min(q[2] - fx), fy.min(q[3] - fy));
    let r = 0.045; let e = if ex < r && ey < r { r - ((r - ex).powi(2) + (r - ey).powi(2)).sqrt() } else { ex.min(ey) } - 0.004 * fbm(u, v, 40, 3, 0.7, 5) - 0.012 * smooth(0.25, 0.6, fbm(u, v, 13, 3, 0.7, 6)); // 角の丸みと、縁の欠け
    let t = match (own(s, 41) * 5.0) as i32 { 0 => [0.61, 0.565, 0.485], 1 => [0.62, 0.558, 0.462], 2 => [0.65, 0.594, 0.496], 3 => [0.60, 0.553, 0.468], _ => [0.67, 0.616, 0.518] };
    let (c, _) = piece(Matter::Stone, s, [(fx - q[2] / 2.0) * 0.36, (fy - q[3] / 2.0) * 0.36], [q[2] / 2.0, q[3] / 2.0, 0.05], t, 0.003);
    let l = (c[0] + c[1] + c[2]) / (t[0] + t[1] + t[2]); let c = [0, 1, 2].map(|n| t[n] * (0.55 + 0.45 * l)); // 石の縞は明るさだけ使い、薄くする
    let mut k = (0.93 + 0.14 * own(s, 42)) * (1.0 + 0.07 * fbm(u, v, 5, 4, 0.8, 9)); k *= 1.0 + 0.1 * smooth(0.012, 0.02, e) * (1.0 - smooth(0.02, 0.05, e)); // 踏まれて明るむ縁
    let g = smooth(-0.1, 0.35, fbm(u, v, 7, 4, 0.8, 21)); let j = [0.27 - 0.1 * g, 0.235 - 0.02 * g, 0.165 - 0.1 * g]; let m = smooth(0.006, 0.013, e); // 目地
    ([0, 1, 2].map(|n| j[n] * (1.0 - m) + c[n] * k * m), 0, 1.0)
}

fn bake(name: &str, w: usize, h: usize, q: u8, mean: Option<V>, f: impl Fn(f32, f32) -> (V, usize, f32) + Sync) {
    let mut a = vec![([0.0f32; 3], 0usize, 1.0f32); w * h];
    par_rows(&mut a, w, |y, row| for (x, t) in row.iter_mut().enumerate() { // 1点を4つに分けて測り、細かい線のがたつきを消す
        for k in 0..4 { let (c, id, g) = f((x as f32 + 0.25 + 0.5 * (k & 1) as f32) / w as f32, ((h - 1 - y) as f32 + 0.25 + 0.5 * (k >> 1) as f32) / h as f32); for i in 0..3 { t.0[i] += c[i] * 0.25; } t.1 = id; t.2 = g; }
    });
    let mut sum = [[0.0f64; 4]; 64]; for (c, id, _) in &a { for i in 0..3 { sum[*id][i] += c[i] as f64; } sum[*id][3] += 1.0; }
    let px: Vec<u8> = a.iter().flat_map(|(c, id, g)| [0, 1, 2].map(|i| { let r = (c[i] as f64 * sum[*id][3] / sum[*id][i]) as f32 * g; (255.0 * mean.map_or(0.5 * r, |m| to_srgb((m[i] * r).min(1.0)))).round().min(255.0) as u8 })).collect();
    std::fs::create_dir_all("../../public/stuff").unwrap(); let p = format!("../../public/stuff/{name}.jpg");
    let mut out = std::io::BufWriter::new(std::fs::File::create(&p).unwrap()); image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, q).encode(&px, w as u32, h as u32, image::ExtendedColorType::Rgb8).unwrap(); drop(out);
    println!("{name} {}KB", std::fs::metadata(&p).unwrap().len() / 1024);
}
fn main() { let list = slabs(); bake("paving", 2048, 2048, 84, Some([0.60, 0.545, 0.455]), |u, v| paving(&list, u, v)); bake("ashlar", 2048, 1024, 86, None, ashlar); bake("slate", 1024, 1024, 86, Some([0.62, 0.60, 0.57]), slate); bake("herring", 1024, 1024, 88, Some([0.30, 0.122, 0.045]), herring); }
