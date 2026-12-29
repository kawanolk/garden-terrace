// 屋敷の建物を間取りから組む。壁・床・窓・階段・屋根の三角形と、歩ける範囲を作ってthree.js側へ渡す。
// 本館は今の洋館のモデルで、ここでは裏に建て増す東棟・西棟・回廊を作る。座標は世界座標(m)。
#include <vector>
#include <cmath>
#include <algorithm>
#include <emscripten/emscripten.h>
using std::vector;

struct V3 { float x, y, z; };
static V3 sub(V3 a, V3 b) { return { a.x - b.x, a.y - b.y, a.z - b.z }; }
static V3 cross(V3 a, V3 b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
static float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

enum { EXT, INT, GLASS, ROOF, NM }; // 日の当たる外まわり、室内、ガラス、屋根
struct Mesh { vector<float> p, n, c, uv; };
static Mesh M[NM];
static vector<float> AR, SO; // 歩ける範囲 [x0,x1,z0,z1,低い側の高さ,高い側の高さ,傾く軸(0なし 1=x 2=z),0]、通れない物 [x,z,半幅x,半幅z,床の高さ,0]

const float OX = 0, OZ = 0, GROUND = -0.6f, F0 = 0.46f, SH = 5.04f, CH = 4.6f, D = 8.4f, C = 2.4f;
const unsigned PLASTER = 0xdccdb0, TIMBER = 0x4a3426, STONE = 0xb8a98c, TRIM = 0xf1e7d0, IRON = 0x34383e, FLOOR = 0x9a6238, RUNNER = 0xa23a40, CREAM = 0xf2e3c4, WOOD = 0x5a3a26, CEIL = 0xf4ead6, ROOFC = 0x52648c, PANE = 0xa9c3cf, SHUT = 0x56705c, LEAF = 0x5d9a4c, BRICK = 0xcbbd9f, DOOR = 0x2f3d4a, DARK = 0x2b2622;
static unsigned WALLC = PLASTER, INTC = CREAM, WAINC = WOOD, FRAMEC = WOOD; // 壁・室内の壁・腰板・開口の枠の色。店ごとに変える
const unsigned BLOOM[3] = { 0xe8798f, 0xf2d36b, 0xf4f0ea };

static float lin(unsigned v) { float c = v / 255.0f; return c < 0.04045f ? c / 12.92f : powf((c + 0.055f) / 1.055f, 2.4f); }
static unsigned tone(unsigned c, float k) { auto ch = [&](int sh) { return (unsigned)std::min(255.0f, ((c >> sh) & 255) * k); }; return ch(16) << 16 | ch(8) << 8 | ch(0); }
static float hsh(int i) { float v = sinf(i * 12.9898f + 4.1f) * 43758.5453f; return v - floorf(v); }
static float TAG = 0; // 室内の面の模様。1 壁紙、2 板張りの床、3 腰板、4 布(艶なし)、5 敷物、6 砂壁、7 竪板の腰壁、8 畳、9 石張り、10 長い床板、11 白いタイルの床、12 星の敷物、13 格子の敷物、14 編んだ円い敷物、15 白いタイルの腰壁。uに1000ずつ足して渡し、estate.jsが読み分ける
static float TW = 3, TP = 1; // 腰と壁の模様。和の店だけ変える
static int CORR = 0; // 廊下に面した壁の模様。1階は塗り壁(0のまま)、2階は壁紙(20)
static unsigned WET = 0; static bool WETN = false, WETP = false; // 水まわりの部屋(柱間ごとのビット)と、仕切りの両側
struct Face { int m, s, box; unsigned col; float tag; }; // 四角形の控え。sは最初の頂点、boxは箱の面なら箱の最初の頂点(箱でなければ-1)
static vector<Face> FC; static int BOX = -1;
static void vert(int m, V3 p, V3 n, unsigned col, float u = 0, float v = 0) {
  if (m == INT || TAG > 19) u += TAG * 1000.0f;
  if (m == EXT && col == TIMBER) col = TRIM; // 外まわりの枠・柱・帯は白い石。濃い木は室内だけ
  Mesh& q = M[m]; q.p.insert(q.p.end(), { p.x, p.y, p.z }); q.n.insert(q.n.end(), { n.x, n.y, n.z });
  q.c.insert(q.c.end(), { lin(col >> 16 & 255), lin(col >> 8 & 255), lin(col & 255) }); q.uv.insert(q.uv.end(), { u, v });
}
// 四角形。hintの向きを表にする
static void quad(int m, V3 a, V3 b, V3 c, V3 d, unsigned col, V3 hint, const float* uv = nullptr) {
  V3 n = cross(sub(b, a), sub(d, a)); float l = sqrtf(dot(n, n)); if (l < 1e-9f) return; n = { n.x / l, n.y / l, n.z / l };
  V3 P[4] = { a, b, c, d }; float U[8] = { 0, 0, 0, 0, 0, 0, 0, 0 }; if (uv) for (int i = 0; i < 8; i++) U[i] = uv[i];
  int o[6] = { 0, 1, 2, 0, 2, 3 }; if (dot(n, hint) < 0) { n = { -n.x, -n.y, -n.z }; int r[6] = { 0, 2, 1, 0, 3, 2 }; for (int i = 0; i < 6; i++) o[i] = r[i]; }
  if (m != GLASS) FC.push_back({ m, (int)M[m].p.size() / 3, BOX, m == EXT && col == TIMBER ? TRIM : col, m == INT || TAG > 19 ? TAG : 0 });
  for (int i = 0; i < 6; i++) vert(m, P[o[i]], n, col, U[o[i] * 2], U[o[i] * 2 + 1]);
}
static void tri(int m, V3 a, V3 b, V3 c, unsigned col, V3 hint, const float* uv = nullptr) {
  V3 n = cross(sub(b, a), sub(c, a)); float l = sqrtf(dot(n, n)); if (l < 1e-9f) return; n = { n.x / l, n.y / l, n.z / l };
  V3 P[3] = { a, b, c }; int o[3] = { 0, 1, 2 }; if (dot(n, hint) < 0) { n = { -n.x, -n.y, -n.z }; o[1] = 2; o[2] = 1; }
  for (int i = 0; i < 3; i++) vert(m, P[o[i]], n, col, uv ? uv[o[i] * 2] : 0, uv ? uv[o[i] * 2 + 1] : 0);
}
static void box(int m, float x0, float x1, float y0, float y1, float z0, float z1, unsigned col) {
  if (x1 - x0 < 1e-4f || y1 - y0 < 1e-4f || z1 - z0 < 1e-4f) return;
  float a[8] = { x0, y0, x1, y0, x1, y1, x0, y1 }, b[8] = { z0, y0, z1, y0, z1, y1, z0, y1 }, c[8] = { x0, z0, x1, z0, x1, z1, x0, z1 }; // 面に沿った位置(m)をそのままuvにする
  bool pane = m == GLASS, thinX = x1 - x0 < z1 - z0; BOX = (int)M[m].p.size() / 3; // ガラスは表と裏の2枚だけ。小口は枠の面と重なってちらつくので作らない
  if (!pane || !thinX) { quad(m, { x0, y0, z1 }, { x1, y0, z1 }, { x1, y1, z1 }, { x0, y1, z1 }, col, { 0, 0, 1 }, a); quad(m, { x0, y0, z0 }, { x1, y0, z0 }, { x1, y1, z0 }, { x0, y1, z0 }, col, { 0, 0, -1 }, a); }
  if (!pane || thinX) { quad(m, { x1, y0, z0 }, { x1, y0, z1 }, { x1, y1, z1 }, { x1, y1, z0 }, col, { 1, 0, 0 }, b); quad(m, { x0, y0, z0 }, { x0, y0, z1 }, { x0, y1, z1 }, { x0, y1, z0 }, col, { -1, 0, 0 }, b); }
  if (!pane) { quad(m, { x0, y1, z0 }, { x1, y1, z0 }, { x1, y1, z1 }, { x0, y1, z1 }, col, { 0, 1, 0 }, c); quad(m, { x0, y0, z0 }, { x1, y0, z0 }, { x1, y0, z1 }, { x0, y0, z1 }, col, { 0, -1, 0 }, c); }
  BOX = -1;
}
// 同じ平面に同じ向きで重なる、色や模様の違う面を探し、小さい方を1.5mmずつ手前へ出す。ぴったり重なったままだと、動いたときにちらつく。
// 箱の面なら、その面にある頂点を全部動かして箱ごと延ばす(すき間はできない)。動かした面の数を返す
static int untie() {
  struct Q { int i, ax; float pos, a0, a1, b0, b1, area; int rank; }; int moved = 0;
  for (int pass = 0; pass < 4; pass++) {
    vector<Q> q; q.reserve(FC.size());
    for (int i = 0; i < (int)FC.size(); i++) { const Face& f = FC[i]; const float *n = &M[f.m].n[f.s * 3], *p = &M[f.m].p[f.s * 3]; int k = -1; for (int j = 0; j < 3; j++) if (fabsf(n[j]) > 0.9999f) k = j; if (k < 0) continue;
      int a = (k + 1) % 3, b = (k + 2) % 3; Q t = { i, k * 2 + (n[k] > 0), p[k], 1e9f, -1e9f, 1e9f, -1e9f, 0, 0 }; for (int j = 0; j < 6; j++) { t.a0 = std::min(t.a0, p[j * 3 + a]); t.a1 = std::max(t.a1, p[j * 3 + a]); t.b0 = std::min(t.b0, p[j * 3 + b]); t.b1 = std::max(t.b1, p[j * 3 + b]); }
      t.area = (t.a1 - t.a0) * (t.b1 - t.b0); q.push_back(t); }
    std::sort(q.begin(), q.end(), [](const Q& x, const Q& y) { return x.ax != y.ax ? x.ax < y.ax : x.pos < y.pos; }); int found = 0;
    for (size_t g0 = 0, g1; g0 < q.size(); g0 = g1) { g1 = g0 + 1; while (g1 < q.size() && q[g1].ax == q[g0].ax && q[g1].pos - q[g1 - 1].pos < 0.0006f) g1++; if (g1 - g0 < 2) continue;
      std::sort(q.begin() + g0, q.begin() + g1, [](const Q& x, const Q& y) { return x.a0 < y.a0; }); vector<vector<int>> near(g1 - g0); const float E = 0.002f;
      for (size_t i = g0; i < g1; i++) for (size_t j = i + 1; j < g1 && q[j].a0 < q[i].a1 - E; j++) { if (std::min(q[i].b1, q[j].b1) - std::max(q[i].b0, q[j].b0) < E || std::min(q[i].a1, q[j].a1) - q[j].a0 < E) continue; const Face &x = FC[q[i].i], &y = FC[q[j].i]; if (x.m == y.m && x.col == y.col && x.tag == y.tag) continue; near[i - g0].push_back((int)(j - g0)); near[j - g0].push_back((int)(i - g0)); }
      vector<int> ord; for (int i = 0; i < (int)near.size(); i++) if (!near[i].empty()) ord.push_back(i); if (ord.empty()) continue;
      std::sort(ord.begin(), ord.end(), [&](int x, int y) { const Q &a = q[g0 + x], &b = q[g0 + y]; return fabsf(a.area - b.area) > 1e-5f ? a.area > b.area : a.i < b.i; }); vector<char> done(near.size(), 0);
      for (int i : ord) { Q& t = q[g0 + i]; for (int j : near[i]) if (done[j]) t.rank = std::max(t.rank, q[g0 + j].rank + 1); done[i] = 1; if (!t.rank) continue; found++;
        const Face& f = FC[t.i]; int k = t.ax / 2; float d = (t.ax & 1 ? 1 : -1) * 0.0015f * std::min(t.rank, 4); int s = f.box < 0 ? f.s : f.box, n = f.box < 0 ? 6 : 36; float* p = &M[f.m].p[s * 3]; for (int v = 0; v < n; v++) if (fabsf(p[v * 3 + k] - t.pos) < 1e-5f) p[v * 3 + k] += d; } }
    moved += found; if (!found) break;
  }
  FC = {}; return moved;
}

// 棟ごとの向き。uは棟の長手、vは廊下側から外壁へ向かう向き
struct Fr { float ox, oz, ux, uz, vx, vz; };
static Fr swapped(const Fr& f) { return { f.ox, f.oz, f.vx, f.vz, f.ux, f.uz }; }
static Fr moved(const Fr& f, float u, float v) { return { f.ox + u * f.ux + v * f.vx, f.oz + u * f.uz + v * f.vz, f.ux, f.uz, f.vx, f.vz }; }
static V3 W(const Fr& f, float u, float v, float y) { return { OX + f.ox + u * f.ux + v * f.vx, y, OZ + f.oz + u * f.uz + v * f.vz }; }
static void fbox(int m, const Fr& f, float u0, float u1, float v0, float v1, float y0, float y1, unsigned col) {
  V3 a = W(f, u0, v0, y0), b = W(f, u1, v1, y1); box(m, std::min(a.x, b.x), std::max(a.x, b.x), y0, y1, std::min(a.z, b.z), std::max(a.z, b.z), col);
}
static void area(const Fr& f, float u0, float u1, float v0, float v1, float ya, float yb = 1e9f, int along = 0) {
  V3 a = W(f, u0, v0, 0), b = W(f, u1, v1, 0); float axis = 0, lo = ya, hi = ya;
  if (along) { float dx = along == 1 ? f.ux : f.vx, dz = along == 1 ? f.uz : f.vz; axis = dx != 0 ? 1 : 2; bool up = (dx != 0 ? dx : dz) > 0; lo = up ? ya : yb; hi = up ? yb : ya; }
  AR.insert(AR.end(), { std::min(a.x, b.x), std::max(a.x, b.x), std::min(a.z, b.z), std::max(a.z, b.z), lo, hi, axis, 0 });
}
static void solid(const Fr& f, float u0, float u1, float v0, float v1, float y) {
  V3 a = W(f, u0, v0, 0), b = W(f, u1, v1, 0); SO.insert(SO.end(), { (a.x + b.x) / 2, (a.z + b.z) / 2, fabsf(a.x - b.x) / 2, fabsf(a.z - b.z) / 2, y, 0 });
}

// 石積み。v0が壁の面、v1が表。1個ずつ大きさ・色・出を少し変える
static void stones(const Fr& f, float u0, float u1, float v0, float v1, float y0, float y1, int rows, int seed) {
  float h = (y1 - y0) / rows, sg = v1 > v0 ? 1.0f : -1.0f;
  for (int r = 0; r < rows; r++) { float u = u0 - (r % 2) * 0.35f; int i = 0;
    while (u < u1) { float w = 0.55f + 0.3f * hsh(seed + r * 57 + i), a = std::max(u, u0), b = std::min(u + w, u1), k = hsh(seed * 3 + r * 31 + i * 7);
      if (b - a > 0.05f) fbox(EXT, f, a + 0.012f, b - 0.012f, v0, v1 + sg * 0.03f * k, y0 + r * h + 0.012f, y0 + (r + 1) * h - 0.012f, tone(STONE, 0.86f + 0.2f * k));
      u += w; i++; } }
  fbox(EXT, f, u0, u1, v0, v1 - sg * 0.02f, y0, y1, tone(STONE, 0.6f)); // 目地
  fbox(EXT, f, u0, u1, v0, v1 + sg * 0.06f, y1, y1 + 0.07f, tone(STONE, 1.06f)); // 上の笠石
}
static Fr mirrored(const Fr& f, float L) { return { f.ox + L * f.ux + D * f.vx, f.oz + L * f.uz + D * f.vz, -f.ux, -f.uz, -f.vx, -f.vz }; }
// 屋根窓。外壁の上端(v=D)での屋根の高さe、傾きk の斜面に、中心ucで載せる
static void dormer(const Fr& f, float uc, float e, float k) {
  float w = 0.85f, vf = D - 0.45f, yb = e + (D - vf) * k, yE = yb + 1.25f, pk = 0.75f, vE = D - (yE - e) / k, o2 = 0.22f, yo = yE - o2 * pk / w, vo = vf + 0.3f; V3 out = { f.vx, 0, f.vz };
  quad(EXT, W(f, uc - w, vf, yb - 0.3f), W(f, uc + w, vf, yb - 0.3f), W(f, uc + w, vf, yE), W(f, uc - w, vf, yE), PLASTER, out); tri(EXT, W(f, uc - w, vf, yE), W(f, uc + w, vf, yE), W(f, uc, vf, yE + pk), PLASTER, out);
  for (int q = -1; q <= 1; q += 2) {
    tri(EXT, W(f, uc + q * w, vf, yb - 0.3f), W(f, uc + q * w, vf, yE), W(f, uc + q * w, vE, yE), PLASTER, { f.ux * q, 0, f.uz * q });
    fbox(EXT, f, uc + q * w - 0.07f, uc + q * w + 0.07f, vf - 0.05f, vf + 0.07f, yb - 0.25f, yE, TIMBER);
    float sl = sqrtf((w + o2) * (w + o2) + pk * pk), len = vo - (D - (yo - e) / k), uv[8] = { 0, 0, len, 0, len, sl, 0, sl };
    quad(ROOF, W(f, uc + q * (w + o2), vo, yo), W(f, uc + q * (w + o2), D - (yo - e) / k, yo), W(f, uc, D - (yE + pk - e) / k, yE + pk), W(f, uc, vo, yE + pk), ROOFC, { 0, 1, 0 }, uv);
    V3 a = W(f, uc + q * (w + o2), vo, yo), b = W(f, uc, vo, yE + pk); quad(EXT, a, b, { b.x, b.y - 0.13f, b.z }, { a.x, a.y - 0.13f, a.z }, TIMBER, out); // 破風板
  }
  fbox(EXT, f, uc - w, uc + w, vf, vf + 0.07f, yE - 0.1f, yE + 0.02f, TIMBER); fbox(EXT, f, uc - w, uc + w, vf, vf + 0.07f, yb + 0.1f, yb + 0.22f, TIMBER);
  float a0 = uc - 0.5f, a1 = uc + 0.5f, y0 = yb + 0.3f, y1 = yE - 0.16f; // 小さな格子窓
  fbox(EXT, f, a0, a1, vf, vf + 0.012f, y0, y1, DARK); fbox(GLASS, f, a0, a1, vf + 0.02f, vf + 0.03f, y0, y1, PANE);
  fbox(EXT, f, a0 - 0.07f, a0, vf, vf + 0.08f, y0 - 0.07f, y1 + 0.07f, TIMBER); fbox(EXT, f, a1, a1 + 0.07f, vf, vf + 0.08f, y0 - 0.07f, y1 + 0.07f, TIMBER); fbox(EXT, f, a0, a1, vf, vf + 0.08f, y1, y1 + 0.07f, TIMBER); fbox(EXT, f, a0 - 0.12f, a1 + 0.12f, vf, vf + 0.14f, y0 - 0.07f, y0, TIMBER);
  fbox(EXT, f, uc - 0.02f, uc + 0.02f, vf + 0.01f, vf + 0.05f, y0, y1, TIMBER); fbox(EXT, f, a0, a1, vf + 0.01f, vf + 0.05f, (y0 + y1) / 2 - 0.02f, (y0 + y1) / 2 + 0.02f, TIMBER);
}

// 妻の丸窓。gのuが壁に沿う向き、面はv=w0、外はsgの向き
static void oculus(const Fr& g, float uc, float yc, float r, float w0, float sg) {
  const int N = 28; auto P = [&](float rr, int i, float d) { float a = 6.28318f * i / N; return W(g, uc + rr * cosf(a), w0 + sg * d, yc + rr * sinf(a)); }; V3 o = { g.vx * sg, 0, g.vz * sg };
  for (int i = 0; i < N; i++) {
    tri(EXT, W(g, uc, w0 + sg * 0.012f, yc), P(r, i, 0.012f), P(r, i + 1, 0.012f), DARK, o); tri(GLASS, W(g, uc, w0 + sg * 0.05f, yc), P(r, i, 0.05f), P(r, i + 1, 0.05f), PANE, o);
    float a = 6.28318f * (i + 0.5f) / N; V3 rd = { g.ux * cosf(a), sinf(a), g.uz * cosf(a) }, in = { -rd.x, -rd.y, -rd.z };
    quad(EXT, P(r, i, 0.0f), P(r, i + 1, 0.0f), P(r, i + 1, 0.15f), P(r, i, 0.15f), TRIM, in); quad(EXT, P(r, i, 0.15f), P(r, i + 1, 0.15f), P(r * 1.16f, i + 1, 0.17f), P(r * 1.16f, i, 0.17f), TRIM, o);
    quad(EXT, P(r * 1.16f, i, 0.17f), P(r * 1.16f, i + 1, 0.17f), P(r * 1.34f, i + 1, 0.1f), P(r * 1.34f, i, 0.1f), TRIM, o); quad(EXT, P(r * 1.34f, i, 0.1f), P(r * 1.34f, i + 1, 0.1f), P(r * 1.34f, i + 1, 0), P(r * 1.34f, i, 0), TRIM, rd); }
  for (int q = 0; q < 2; q++) { V3 a = W(g, uc, w0 + sg * 0.06f, yc), b = W(g, uc, w0 + sg * 0.1f, yc); float hu = q ? r : 0.025f, hy = q ? 0.025f : r; box(EXT, std::min(a.x, b.x) - hu * fabsf(g.ux), std::max(a.x, b.x) + hu * fabsf(g.ux), yc - hy, yc + hy, std::min(a.z, b.z) - hu * fabsf(g.uz), std::max(a.z, b.z) + hu * fabsf(g.uz), TRIM); }
  for (int q = 0; q < 4; q++) { float du = q == 0 ? 1.0f : q == 1 ? -1.0f : 0.0f, dy = q == 2 ? 1.0f : q == 3 ? -1.0f : 0.0f; float a0 = w0, a1 = w0 + sg * 0.21f; fbox(EXT, g, uc + du * r * 1.25f - 0.09f, uc + du * r * 1.25f + 0.09f, std::min(a0, a1), std::max(a0, a1), yc + dy * r * 1.25f - 0.09f, yc + dy * r * 1.25f + 0.09f, TRIM); } // 四方の要石
}
// 飾り窓。室内の壁はそのままに、外からは枠と破風のついた窓に見せる
static void blindWindow(const Fr& g, float uc, float hw, float y0, float y1, float w0, float sg, bool ped) {
  auto b = [&](int m, float a, float c, float d0, float d1, float lo, float hi, unsigned col) { float p = w0 + sg * d0, q = w0 + sg * d1; fbox(m, g, a, c, std::min(p, q), std::max(p, q), lo, hi, col); }; V3 o = { g.vx * sg, 0, g.vz * sg };
  b(EXT, uc - hw, uc + hw, 0, 0.012f, y0, y1, DARK); b(GLASS, uc - hw, uc + hw, 0.035f, 0.045f, y0, y1, PANE);
  for (int q = -1; q <= 1; q += 2) { b(EXT, uc + q * (hw + 0.1f) - 0.1f, uc + q * (hw + 0.1f) + 0.1f, 0, 0.13f, y0 - 0.1f, y1 + 0.12f, TRIM); b(EXT, uc + q * (hw - 0.04f) - 0.04f, uc + q * (hw - 0.04f) + 0.04f, 0.01f, 0.07f, y0, y1, TRIM); b(EXT, uc + q * (hw + 0.12f) - 0.07f, uc + q * (hw + 0.12f) + 0.07f, 0, 0.2f, y1 + 0.08f, y1 + 0.3f, TRIM); }
  b(EXT, uc - hw, uc + hw, 0.01f, 0.07f, y1 - 0.08f, y1, TRIM); b(EXT, uc - hw, uc + hw, 0.01f, 0.07f, y0, y0 + 0.08f, TRIM); b(EXT, uc - 0.035f, uc + 0.035f, 0.01f, 0.07f, y0, y1, TRIM); for (float t : { 0.34f, 0.67f }) b(EXT, uc - hw, uc + hw, 0.01f, 0.06f, y0 + (y1 - y0) * t - 0.02f, y0 + (y1 - y0) * t + 0.02f, TRIM);
  b(EXT, uc - hw - 0.2f, uc + hw + 0.2f, 0, 0.13f, y1, y1 + 0.2f, TRIM); b(EXT, uc - 0.11f, uc + 0.11f, 0, 0.19f, y1 - 0.02f, y1 + 0.3f, TRIM); b(EXT, uc - hw - 0.32f, uc + hw + 0.32f, 0, 0.27f, y1 + 0.3f, y1 + 0.4f, TRIM); b(EXT, uc - hw - 0.25f, uc + hw + 0.25f, 0, 0.24f, y0 - 0.12f, y0, TRIM); b(EXT, uc - hw - 0.08f, uc + hw + 0.08f, 0, 0.05f, y0 - 0.64f, y0 - 0.18f, TRIM);
  if (ped) { float e = w0 + sg * 0.24f, Y = y1 + 0.4f; V3 a = W(g, uc - hw - 0.32f, e, Y), c = W(g, uc + hw + 0.32f, e, Y), t = W(g, uc, e, Y + 0.44f), a2 = W(g, uc - hw - 0.32f, w0, Y), c2 = W(g, uc + hw + 0.32f, w0, Y), t2 = W(g, uc, w0, Y + 0.44f); tri(EXT, a, c, t, TRIM, o); quad(EXT, a, t, t2, a2, TRIM, { 0, 1, 0 }); quad(EXT, c, t, t2, c2, TRIM, { 0, 1, 0 }); }
}

struct Op { float a0, a1, y0, y1; int kind; }; // kind: 0 開口、1 格子窓、2 扉の枠、3 開口(歩ける範囲もつなぐ)
// uに沿った壁。v=vcの線の両側に厚さ0.1ずつ。mNegは-v側、mPosは+v側に見える面。腰板は室内側だけ
// 部屋ごとの壁紙。PAPROWがあれば壁に沿って柱間ごとに色を変え、なければ壁の手前側と奥側の色(0なら既定)を使う
static const unsigned* PAPROW = nullptr; static float PAPBW = 1; static int PAPN_ = 0; static unsigned PAPNEG = 0, PAPPOS = 0;
static unsigned blend(unsigned a, unsigned b, float t) { unsigned o = 0; for (int i = 0; i < 3; i++) { float x = (float)((a >> (i * 8)) & 255), y = (float)((b >> (i * 8)) & 255); o |= ((unsigned)(x + (y - x) * t) & 255) << (i * 8); } return o; }
static bool NOPED = false; // 軒が低い所は、2階の窓に三角の破風をつけない
static void wall(const Fr& f, float a0, float a1, float vc, float yf, float h, int mNeg, bool wNeg, int mPos, bool wPos, vector<Op> ops) {
  std::sort(ops.begin(), ops.end(), [](const Op& a, const Op& b) { return a.a0 < b.a0; });
  auto piece = [&](float u0, float u1, float y0, float y1) {
    if (u1 - u0 < 1e-3f || y1 - y0 < 1e-3f) return;
    for (int s = 0; s < 2; s++) {
      int m = s ? mPos : mNeg; bool w = s ? wPos : wNeg; float v0 = s ? vc : vc - 0.1f, v1 = s ? vc + 0.1f : vc, k = yf + 1.0f;
      if (m == EXT) { if (CORR && !s) TAG = CORR; fbox(m, f, u0, u1, v0, v1, y0, y1, WALLC); TAG = 0; }
      else if (w && PAPROW) { for (float p = u0; p < u1 - 1e-3f;) { int ix = std::min(PAPN_ - 1, std::max(0, (int)floorf((p + 1e-3f) / PAPBW))); float e = ix == PAPN_ - 1 ? u1 : std::min(u1, (ix + 1) * PAPBW); unsigned ic = PAPROW[ix];
          if (y0 < k) { bool wet = WET >> ix & 1; TAG = wet ? 15 : 3; fbox(m, f, p, e, v0, v1, y0, std::min(y1, k), wet ? 0xf3f1ea : WAINC); } if (y1 > k) { TAG = 1; fbox(m, f, p, e, v0, v1, std::max(y0, k), y1, ic); } TAG = 0; p = e; } }
      else if (w && y0 < k) { bool pat = (s ? PAPPOS : PAPNEG) != 0; unsigned ic = pat ? (s ? PAPPOS : PAPNEG) : INTC; bool wet = s ? WETP : WETN; TAG = wet ? 15 : pat ? TW : 0; fbox(m, f, u0, u1, v0, v1, y0, std::min(y1, k), wet ? 0xf3f1ea : WAINC); TAG = pat ? TP : 0; if (y1 > k) fbox(m, f, u0, u1, v0, v1, k, y1, ic); TAG = 0; }
      else if (w && (s ? PAPPOS : PAPNEG)) { TAG = TP; fbox(m, f, u0, u1, v0, v1, y0, y1, s ? PAPPOS : PAPNEG); TAG = 0; }
      else fbox(m, f, u0, u1, v0, v1, y0, y1, w ? INTC : PLASTER);
    }
  };
  float cur = a0;
  for (const Op& o : ops) {
    piece(cur, o.a0, yf, yf + h); piece(o.a0, o.a1, yf, o.y0); piece(o.a0, o.a1, o.y1, yf + h); cur = o.a1;
    int fm = (mNeg == EXT || mPos == EXT) ? EXT : INT; float t0 = vc - 0.13f, t1 = vc + 0.15f;
    if (o.kind == 1) { // 格子窓: 枠、桟、ガラス、外の窓台
      fbox(fm, f, o.a0, o.a0 + 0.1f, t0, t1, o.y0, o.y1, TIMBER); fbox(fm, f, o.a1 - 0.1f, o.a1, t0, t1, o.y0, o.y1, TIMBER);
      fbox(fm, f, o.a0, o.a1, t0, t1, o.y0, o.y0 + 0.1f, TIMBER); fbox(fm, f, o.a0, o.a1, t0, t1, o.y1 - 0.1f, o.y1, TIMBER);
      int nx = (int)roundf((o.a1 - o.a0) / 0.65f), ny = (int)roundf((o.y1 - o.y0) / 0.6f);
      for (int i = 1; i < nx; i++) { float u = o.a0 + (o.a1 - o.a0) * i / nx; fbox(fm, f, u - 0.025f, u + 0.025f, vc - 0.04f, vc + 0.04f, o.y0, o.y1, TIMBER); }
      for (int j = 1; j < ny; j++) { float y = o.y0 + (o.y1 - o.y0) * j / ny; fbox(fm, f, o.a0, o.a1, vc - 0.04f, vc + 0.04f, y - 0.025f, y + 0.025f, TIMBER); }
      fbox(GLASS, f, o.a0 + 0.1f, o.a1 - 0.1f, vc - 0.01f, vc + 0.01f, o.y0 + 0.1f, o.y1 - 0.1f, PANE);
      float so = mPos == EXT ? vc + 0.1f : vc - 0.28f; fbox(fm, f, o.a0 - 0.15f, o.a1 + 0.15f, so, so + 0.18f, o.y0 - 0.1f, o.y0, TIMBER);
      if (fm == EXT) { // 外から見える窓: 白い石の枠、要石、1階は水平のひさし、2階は三角の破風、窓下の飾り板
        float sg = mPos == EXT ? 1.0f : -1.0f, of = vc + sg * 0.1f, cu = (o.a0 + o.a1) / 2; auto ov = [&](float d) { return of + sg * d; }; V3 nh = { f.vx * sg, 0, f.vz * sg };
        fbox(EXT, f, o.a0 - 0.2f, o.a0 - 0.02f, ov(0), ov(0.07f), o.y0 - 0.1f, o.y1 + 0.12f, TIMBER); fbox(EXT, f, o.a1 + 0.02f, o.a1 + 0.2f, ov(0), ov(0.07f), o.y0 - 0.1f, o.y1 + 0.12f, TIMBER);
        fbox(EXT, f, o.a0 - 0.2f, o.a1 + 0.2f, ov(0), ov(0.07f), o.y1, o.y1 + 0.2f, TIMBER); fbox(EXT, f, cu - 0.11f, cu + 0.11f, ov(0), ov(0.13f), o.y1 - 0.02f, o.y1 + 0.3f, TIMBER);
        fbox(EXT, f, o.a0 - 0.32f, o.a1 + 0.32f, ov(0), ov(0.24f), o.y1 + 0.3f, o.y1 + 0.4f, TIMBER);
        for (int q = -1; q <= 1; q += 2) fbox(EXT, f, cu + q * (o.a1 - cu + 0.12f) - 0.07f, cu + q * (o.a1 - cu + 0.12f) + 0.07f, ov(0), ov(0.18f), o.y1 + 0.08f, o.y1 + 0.3f, TIMBER);
        if (yf > 1 && !NOPED) { V3 a = W(f, o.a0 - 0.32f, ov(0.2f), o.y1 + 0.4f), b = W(f, o.a1 + 0.32f, ov(0.2f), o.y1 + 0.4f), t = W(f, cu, ov(0.2f), o.y1 + 0.82f), a2 = W(f, o.a0 - 0.32f, ov(0), o.y1 + 0.4f), b2 = W(f, o.a1 + 0.32f, ov(0), o.y1 + 0.4f), t2 = W(f, cu, ov(0), o.y1 + 0.82f);
          tri(EXT, a, b, t, TIMBER, nh); quad(EXT, a, t, t2, a2, TIMBER, { 0, 1, 0 }); quad(EXT, b, t, t2, b2, TIMBER, { 0, 1, 0 }); }
        fbox(EXT, f, o.a0 - 0.1f, o.a1 + 0.1f, ov(0), ov(0.05f), o.y0 - 0.62f, o.y0 - 0.16f, TIMBER); fbox(EXT, f, o.a0 + 0.06f, o.a1 - 0.06f, ov(0.05f), ov(0.07f), o.y0 - 0.54f, o.y0 - 0.24f, PLASTER);
      }
    } else { // 開口や扉のまわりの木枠
      fbox(fm, f, o.a0 - 0.08f, o.a0 + 0.02f, t0, t1, o.y0, o.y1, FRAMEC); fbox(fm, f, o.a1 - 0.02f, o.a1 + 0.08f, t0, t1, o.y0, o.y1, FRAMEC); fbox(fm, f, o.a0 - 0.08f, o.a1 + 0.08f, t0, t1, o.y1 - 0.02f, o.y1 + 0.1f, FRAMEC);
      if (o.kind == 3) area(f, o.a0 + 0.12f, o.a1 - 0.12f, vc - 0.5f, vc + 0.5f, yf);
    }
  }
  piece(cur, a1, yf, yf + h);
}


// ---- 廊下と回廊の内装 ---- vcが壁の面、sgが廊下の内側への向き
const unsigned PANEL = 0xf3ebdc, GILT = 0xd9ab50;
static void fb(const Fr& f, float u0, float u1, float p, float q, float y0, float y1, unsigned col) { float k = TAG; TAG = 26; fbox(EXT, f, u0, u1, std::min(p, q), std::max(p, q), y0, y1, col); TAG = k; }
static void wains(const Fr& f, float u0, float u1, float vc, float sg, float yf, float h, unsigned col, float want = 0.74f) { // 腰壁。幅木、鏡板、笠木
  if (u1 - u0 < 0.04f) return; auto o = [&](float d) { return vc + sg * d; };
  fb(f, u0, u1, o(0), o(0.02f), yf, yf + h, tone(col, 0.95f)); fb(f, u0, u1, o(0), o(0.045f), yf, yf + 0.15f, tone(col, 0.9f)); fb(f, u0, u1, o(0), o(0.032f), yf + 0.15f, yf + 0.175f, col);
  fb(f, u0, u1, o(0), o(0.034f), yf + h - 0.09f, yf + h - 0.045f, col); fb(f, u0, u1, o(0), o(0.066f), yf + h - 0.045f, yf + h, col); fb(f, u0, u1, o(0), o(0.05f), yf + h, yf + h + 0.012f, GILT);
  int n = std::max(1, (int)roundf((u1 - u0) / want)); float w = (u1 - u0) / n, y0 = yf + 0.235f, y1 = yf + h - 0.145f; if (w < 0.24f) return;
  for (int i = 0; i < n; i++) { float a = u0 + i * w + 0.055f, b = u0 + (i + 1) * w - 0.055f;
    fb(f, a, b, o(0.018f), o(0.034f), y0, y0 + 0.026f, col); fb(f, a, b, o(0.018f), o(0.034f), y1 - 0.026f, y1, col); fb(f, a, a + 0.026f, o(0.018f), o(0.034f), y0, y1, col); fb(f, b - 0.026f, b, o(0.018f), o(0.034f), y0, y1, col);
    fb(f, a + 0.026f, b - 0.026f, o(0.018f), o(0.0215f), y0 + 0.026f, y1 - 0.026f, tone(col, 0.68f)); fb(f, a + 0.04f, b - 0.04f, o(0.018f), o(0.026f), y0 + 0.04f, y1 - 0.04f, col); }
}
static void crown(const Fr& f, float u0, float u1, float vc, float sg, float yt, unsigned col) { // 天井ぎわの繰形
  auto o = [&](float d) { return vc + sg * d; }; if (u1 - u0 < 0.04f) return;
  fb(f, u0, u1, o(0), o(0.035f), yt - 0.34f, yt - 0.3f, col); fb(f, u0, u1, o(0), o(0.022f), yt - 0.3f, yt - 0.285f, GILT); fb(f, u0, u1, o(0), o(0.07f), yt - 0.18f, yt - 0.12f, tone(col, 0.95f)); fb(f, u0, u1, o(0), o(0.12f), yt - 0.12f, yt - 0.055f, col); fb(f, u0, u1, o(0), o(0.17f), yt - 0.055f, yt, col);
}
static void casing(const Fr& f, float c, float vc, float sg, float yf, unsigned col) { // 部屋の入口の枠飾り
  auto o = [&](float d) { return vc + sg * d; };
  for (int q = -1; q <= 1; q += 2) { auto x = [&](float a, float b, float d, float y0, float y1, unsigned k) { fb(f, c + (q > 0 ? a : -b), c + (q > 0 ? b : -a), o(0), o(d), y0, y1, k); };
    x(0.48f, 0.68f, 0.06f, yf, yf + 2.12f, col); x(0.47f, 0.7f, 0.082f, yf, yf + 0.24f, tone(col, 0.94f)); x(0.525f, 0.545f, 0.07f, yf + 0.24f, yf + 2.12f, GILT); x(0.615f, 0.68f, 0.074f, yf + 0.24f, yf + 2.12f, col); }
  fb(f, c - 0.7f, c + 0.7f, o(0), o(0.066f), yf + 2.08f, yf + 2.34f, col); fb(f, c - 0.545f, c + 0.545f, o(0), o(0.072f), yf + 2.125f, yf + 2.145f, GILT); fb(f, c - 0.5f, c + 0.5f, o(0), o(0.074f), yf + 2.19f, yf + 2.29f, tone(col, 0.9f));
  fb(f, c - 0.76f, c + 0.76f, o(0), o(0.12f), yf + 2.34f, yf + 2.385f, col); fb(f, c - 0.8f, c + 0.8f, o(0), o(0.155f), yf + 2.385f, yf + 2.42f, col);
}
static void disc(const Fr& f, float u, float v, float y0, float y1, float r0, float r1, unsigned col) { // 低い円い台(天井の飾り)。下の面がr0、上がr1
  const int N = 28; float kt = TAG; TAG = 26; V3 c = W(f, u, v, y0); for (int i = 0; i < N; i++) { float a = 6.2831853f * i / N, b = 6.2831853f * (i + 1) / N; V3 p = W(f, u + r0 * cosf(a), v + r0 * sinf(a), y0), q = W(f, u + r0 * cosf(b), v + r0 * sinf(b), y0), P = W(f, u + r1 * cosf(a), v + r1 * sinf(a), y1), Q = W(f, u + r1 * cosf(b), v + r1 * sinf(b), y1);
    tri(EXT, c, p, q, col, { 0, -1, 0 }); V3 m = W(f, u + cosf((a + b) / 2), v + sinf((a + b) / 2), 0), k = W(f, u, v, 0); quad(EXT, p, q, Q, P, col, { m.x - k.x, -0.3f, m.z - k.z }); }
  TAG = kt;
}
static void lamp(const Fr& f, float u, float v, float yc) { // 吊り灯。光る球と光はstreet.jsが足す
  disc(f, u, v, yc - 0.03f, yc, 0.34f, 0.38f, PANEL); disc(f, u, v, yc - 0.055f, yc - 0.03f, 0.2f, 0.25f, PANEL); disc(f, u, v, yc - 0.075f, yc - 0.055f, 0.09f, 0.11f, 0xcaa24a);
  fb(f, u - 0.011f, u + 0.011f, v - 0.011f, v + 0.011f, yc - 0.5f, yc, 0xb08a3a); disc(f, u, v, yc - 0.56f, yc - 0.49f, 0.17f, 0.05f, 0xcaa24a); disc(f, u, v, yc - 0.6f, yc - 0.56f, 0.18f, 0.2f, 0xb08a3a);
}
static void gallery(const Fr& f, float u0, float u1, float v0, float v1, float yf, bool up, float ra, float rb, float r0, float r1, unsigned run) { // 床の仕上げと敷物。[ra,rb]×[r0,r1]が敷物(ra<rbのとき)
  auto flat = [&](int tag, float a, float b, float p, float q, float h, unsigned col) { float hu = (b - a) / 2, hv = (q - p) / 2, uv[8] = { a, -hv, b, -hv, b, hv, a, hv }; if (tag == 24) { uv[0] = uv[6] = -hu; uv[2] = uv[4] = hu; } TAG = tag; quad(EXT, W(f, a, p, yf + h), W(f, b, p, yf + h), W(f, b, q, yf + h), W(f, a, q, yf + h), col, { 0, 1, 0 }, uv); TAG = 0; };
  flat(up ? 23 : 22, u0, u1, v0, v1, 0.004f, up ? FLOOR : 0xe6dcc8);
  if (rb > ra) { fbox(EXT, f, ra, rb, r0, r1, yf, yf + 0.011f, tone(run, 0.4f)); flat(24, ra + 0.004f, rb - 0.004f, r0 + 0.004f, r1 - 0.004f, 0.0125f, run); }
}
static void ribs(const Fr& f, float u0, float u1, float a, float step, float v0, float v1, float yc) { // 天井の梁と、梁の間の縁取り
  float last = u0; auto pan = [&](float p, float q) { if (q - p < 0.7f) return; float e = 0.16f, g = 0.025f; p += e; q -= e; float y = yc - 0.018f; fb(f, p, q, v0 + e, v0 + e + g, y, yc, GILT); fb(f, p, q, v1 - e - g, v1 - e, y, yc, GILT); fb(f, p, p + g, v0 + e, v1 - e, y, yc, GILT); fb(f, q - g, q, v0 + e, v1 - e, y, yc, GILT); };
  for (float u = a; u < u1 - 0.1f; u += step) { if (u < u0 + 0.1f) continue; fb(f, u - 0.13f, u + 0.13f, v0, v1, yc - 0.13f, yc, PANEL); fb(f, u - 0.17f, u + 0.17f, v0, v1, yc - 0.035f, yc, PANEL); pan(last, u - 0.17f); last = u + 0.17f; } pan(last, u1);
}
static void fresco(const Fr& f, float c, float hw, float vc, float sg, float yf) { // 1階の塗り壁に描いた縁取り。大きさは決まった2種(21 広い、25 狭い)
  bool big = hw > 1.5f; float w = big ? 2.15f : 0.95f, h = 1.3f, y = yf + 2.58f, uv[8] = { -w, -h, w, -h, w, h, -w, h }; V3 n = { f.vx * sg, 0, f.vz * sg }; TAG = big ? 21 : 25;
  quad(EXT, W(f, c - w, vc + sg * 0.004f, y - h), W(f, c + w, vc + sg * 0.004f, y - h), W(f, c + w, vc + sg * 0.004f, y + h), W(f, c - w, vc + sg * 0.004f, y + h), 0xe7d0a4, n, uv); TAG = 0;
}
static void lining(const Fr& f, float u0, float u1, float v, float sg, float yf) { // 2階の窓側の内張り。facade()と同じ柱間で、窓のまわりを白い板で包む。sgは内側への向き
  int nb = std::max(1, (int)roundf((u1 - u0) / 3.0f)); float bw = (u1 - u0) / nb, w0 = yf + 0.95f, w1 = yf + 3.5f, yc = yf + CH; auto o = [&](float d) { return v + sg * d; };
  for (int k = 0; k <= nb; k++) { float u = u0 + k * bw, a = std::max(u0, u - 0.27f), b = std::min(u1, u + 0.27f); fb(f, a, b, o(0.1f), o(0.182f), yf, yc, PANEL); fb(f, a, b, o(0.18f), o(0.21f), yf, yf + 0.3f, tone(PANEL, 0.94f)); fb(f, a, b, o(0.18f), o(0.215f), yc - 0.62f, yc - 0.56f, PANEL); fb(f, a, b, o(0.18f), o(0.2f), yc - 0.66f, yc - 0.645f, GILT);
    if (b - a > 0.5f) { fb(f, u - 0.17f, u + 0.17f, o(0.18f), o(0.186f), yf + 0.42f, yc - 0.78f, tone(PANEL, 0.72f)); fb(f, u - 0.155f, u + 0.155f, o(0.18f), o(0.19f), yf + 0.435f, yc - 0.795f, PANEL); } }
  for (int k = 0; k < nb; k++) { float a = u0 + k * bw + 0.26f, b = u0 + (k + 1) * bw - 0.26f, c = (a + b) / 2, hw = (b - a) / 2 - 0.28f;
    wains(f, a, b, o(0.1f), sg, yf, 0.84f, PANEL); fb(f, a, c - hw - 0.06f, o(0.1f), o(0.112f), yf + 0.84f, yc, PANEL); fb(f, c + hw + 0.06f, b, o(0.1f), o(0.112f), yf + 0.84f, yc, PANEL); fb(f, c - hw - 0.07f, c + hw + 0.07f, o(0.1f), o(0.112f), w1 + 0.1f, yc, PANEL); }
}
// 階段。fの原点が上り口、uへ上る。幅w、手すりはrail側(0ならv=0、1ならv=w)
static void stairs(const Fr& f, float run, float w, float y0, float rise, int rail) {
  const int n = (int)roundf(rise / 0.18f); float r = run / n, h = rise / n, vs = rail ? w : 0, sg = rail ? 1.0f : -1.0f; const unsigned OAK = 0x7a4a30; TAG = 26; auto o = [&](float d) { return vs + sg * d; }; auto top = [&](float u) { return y0 + rise * u / run; };
  for (int i = 0; i < n; i++) { float yt = y0 + (i + 1) * h;
    fbox(EXT, f, i * r, (i + 1) * r, 0, w, y0, yt - 0.035f, PANEL); fb(f, i * r - 0.03f, (i + 1) * r, 0, o(0.035f), yt - 0.035f, yt, OAK); fbox(EXT, f, i * r - 0.034f, (i + 1) * r, 0.24f, w - 0.24f, yt, yt + 0.012f, RUNNER); fbox(EXT, f, i * r - 0.012f, i * r, 0.24f, w - 0.24f, yt - h, yt - 0.035f, RUNNER); fbox(EXT, f, i * r - 0.026f, i * r - 0.01f, 0.2f, w - 0.2f, yt - h + 0.012f, yt - h + 0.028f, GILT);
    for (float t : { 0.28f, 0.78f }) { float u = (i + t) * r, d0 = -0.05f, y1 = top(u) + 0.9f; fb(f, u - 0.024f, u + 0.024f, o(d0 - 0.024f), o(d0 + 0.024f), yt, yt + 0.1f, PANEL); disc(f, u, o(d0), yt + 0.1f, yt + 0.24f, 0.014f, 0.026f, PANEL); disc(f, u, o(d0), yt + 0.24f, yt + 0.42f, 0.026f, 0.015f, PANEL); fb(f, u - 0.012f, u + 0.012f, o(d0 - 0.012f), o(d0 + 0.012f), yt + 0.42f, y1, PANEL); } }
  auto slope = [&](float a, float b, float d0, float d1, float lo, float hi, unsigned col) { V3 up = { 0, 1, 0 }, dn = { 0, -1, 0 }, nn = { f.vx * sg, 0, f.vz * sg }, nb = { -nn.x, 0, -nn.z }; // 傾いた角材
    for (int q = 0; q < 2; q++) quad(EXT, W(f, a, o(q ? d1 : d0), top(a) + lo), W(f, b, o(q ? d1 : d0), top(b) + lo), W(f, b, o(q ? d1 : d0), top(b) + hi), W(f, a, o(q ? d1 : d0), top(a) + hi), col, q ? nn : nb);
    quad(EXT, W(f, a, o(d0), top(a) + hi), W(f, b, o(d0), top(b) + hi), W(f, b, o(d1), top(b) + hi), W(f, a, o(d1), top(a) + hi), col, up); quad(EXT, W(f, a, o(d0), top(a) + lo), W(f, b, o(d0), top(b) + lo), W(f, b, o(d1), top(b) + lo), W(f, a, o(d1), top(a) + lo), col, dn); };
  slope(0, run, -0.085f, -0.015f, 0.9f, 0.96f, OAK); slope(0, run, -0.07f, -0.03f, 0.87f, 0.9f, OAK); slope(0.25f, run, 0.0f, 0.02f, -0.3f, -0.05f, tone(PANEL, 0.93f)); slope(0.25f, run, 0.0f, 0.032f, -0.33f, -0.3f, GILT); // 手すりと、段の下の側板
  fb(f, -0.13f, 0.03f, o(-0.13f), o(0.03f), y0, y0 + 1.12f, PANEL); fb(f, -0.15f, 0.05f, o(-0.15f), o(0.05f), y0 + 1.12f, y0 + 1.16f, PANEL); disc(f, -0.05f, o(-0.05f), y0 + 1.16f, y0 + 1.24f, 0.03f, 0.075f, GILT); disc(f, -0.05f, o(-0.05f), y0 + 1.24f, y0 + 1.31f, 0.075f, 0.02f, GILT); // 上り口の親柱
  // 側面の鏡板。上の辺は段の傾きに沿う
  V3 nh = { f.vx * sg, 0, f.vz * sg }; const int P = 7; fb(f, 0, run, o(0), o(0.03f), y0, y0 + 0.15f, tone(PANEL, 0.9f));
  auto face = [&](float a, float b, float lo, float in, float d, unsigned col) { float ya = top(a) - 0.44f - in, yb = top(b) - 0.44f - in; if (ya < y0 + lo + 0.05f) return; quad(EXT, W(f, a, o(d), y0 + lo), W(f, b, o(d), y0 + lo), W(f, b, o(d), yb), W(f, a, o(d), ya), col, nh); };
  for (int i = 1; i < P; i++) { float a = run * i / P + 0.05f, b = run * (i + 1) / P - 0.05f; face(a, b, 0.24f, 0, 0.004f, 0xfffaf0); face(a + 0.025f, b - 0.025f, 0.265f, 0.025f, 0.007f, tone(PANEL, 0.66f)); face(a + 0.042f, b - 0.042f, 0.282f, 0.045f, 0.01f, tone(PANEL, 0.97f)); }
  Fr g = swapped(f); wains(g, 0.02f, w, run, 1, y0, 0.98f, PANEL); for (float lo : { 1.1f, 2.9f }) { float hi = lo > 2 ? rise - 0.45f : 2.78f; fb(g, 0.1f, w - 0.1f, run, run + 0.014f, y0 + lo, y0 + hi, 0xfffaf0); fb(g, 0.13f, w - 0.13f, run, run + 0.017f, y0 + lo + 0.03f, y0 + hi - 0.03f, tone(PANEL, 0.66f)); fb(g, 0.15f, w - 0.15f, run, run + 0.022f, y0 + lo + 0.05f, y0 + hi - 0.05f, tone(PANEL, 0.97f)); } TAG = 0; // 奥の高い側面
  area(f, 0, run + 0.12f, 0.1f, w - 0.1f, y0, y0 + rise + 0.12f * rise / run, 1);
  solid(f, 0.7f, run, 0, w, y0);
}

static float eaveOf(int st);
// 中庭側の外装。1階は石のアーチの列と石の手すり壁、2階はガラス窓の並ぶ回廊。vが面の位置、sgが外(中庭)の向き、[ga,gb]は石段で手すり壁を空ける区間
static void facade(const Fr& f, float u0, float u1, float v, float sg, float ga, float gb) {
  int nb = std::max(1, (int)roundf((u1 - u0) / 3.0f)); float bw = (u1 - u0) / nb, e = eaveOf(2); V3 out = { sg * f.vx, 0, sg * f.vz }, in = { -out.x, 0, -out.z };
  auto vb = [&](int m, float a, float b, float y0, float y1, float t0, float t1, unsigned col) { float p = v + sg * t0, q = v + sg * t1; fbox(m, f, std::max(u0, a), std::min(u1, b), std::min(p, q), std::max(p, q), y0, y1, col); };
  for (int s = 0; s < 2; s++) { float yf = F0 + s * SH, top = s ? e : yf + SH - 0.3f, ys = yf + 2.55f;
    for (int k = 0; k <= nb; k++) { float u = u0 + k * bw; // 柱。台座と柱頭をつける
      vb(EXT, u - 0.26f, u + 0.26f, s ? yf - 0.3f : GROUND, top, -0.17f, 0.2f, PLASTER); vb(EXT, u - 0.32f, u + 0.32f, ys, ys + 0.16f, -0.2f, 0.26f, TIMBER); vb(EXT, u - 0.3f, u + 0.3f, top - 0.5f, top - 0.34f, 0.2f, 0.27f, TIMBER);
      if (!s) vb(EXT, u - 0.33f, u + 0.33f, GROUND, F0 + 0.3f, -0.2f, 0.28f, STONE); else vb(EXT, u - 0.31f, u + 0.31f, yf - 0.3f, yf + 0.14f, 0.2f, 0.26f, TIMBER); }
    if (s) vb(EXT, u0, u1, yf - 0.36f, yf + 0.03f, 0.08f, 0.18f, TIMBER); // 2階の床の小口を石の帯で隠す
    vb(EXT, u0, u1, top - 0.34f, top - 0.2f, 0.17f, 0.26f, TIMBER); vb(EXT, u0, u1, top - 0.2f, top - 0.08f, 0.17f, 0.34f, TIMBER); // 軒下・階の境の帯
    for (int k = 0; k < nb; k++) { float a = u0 + k * bw + 0.26f, b = u0 + (k + 1) * bw - 0.26f, c = (a + b) / 2, r = (b - a) / 2;
      if (!s) { // アーチ。上の壁を弧の形に切る
        const int N = 32; float rise = r * 0.85f; auto hy = [&](float x) { return ys + 0.16f + rise * sqrtf(std::max(0.0f, 1 - x * x / (r * r))); };
        for (int i = 0; i < N; i++) { float x0 = -r * cosf(3.1415927f * i / N), x1 = -r * cosf(3.1415927f * (i + 1) / N), h0 = hy(x0), h1 = hy(x1);
          for (float t : { 0.13f, -0.13f }) quad(EXT, W(f, c + x0, v + sg * t, h0), W(f, c + x1, v + sg * t, h1), W(f, c + x1, v + sg * t, top), W(f, c + x0, v + sg * t, top), PLASTER, t > 0 ? out : in);
          quad(EXT, W(f, c + x0, v - 0.13f, h0), W(f, c + x1, v - 0.13f, h1), W(f, c + x1, v + 0.13f, h1), W(f, c + x0, v + 0.13f, h0), TIMBER, { 0, -1, 0 });
          for (float t : { 0.17f, -0.17f }) quad(EXT, W(f, c + x0, v + sg * t, h0), W(f, c + x1, v + sg * t, h1), W(f, c + x1, v + sg * t, h1 + 0.16f), W(f, c + x0, v + sg * t, h0 + 0.16f), TIMBER, t > 0 ? out : in); } // アーチの縁どり
        vb(EXT, c - 0.16f, c + 0.16f, hy(0) - 0.04f, hy(0) + 0.36f, -0.15f, 0.22f, TIMBER); // 要石
        float pa = a, pb = b; bool gap = c > ga && c < gb; // 手すり壁。石段の柱間は空ける
        if (!gap) { vb(EXT, pa, pb, yf, yf + 0.82f, -0.1f, 0.1f, STONE); vb(EXT, pa, pb, yf + 0.82f, yf + 0.92f, -0.15f, 0.15f, TIMBER); for (float u = pa + 0.35f; u < pb - 0.2f; u += 0.62f) vb(EXT, u - 0.19f, u + 0.19f, yf + 0.16f, yf + 0.66f, 0.1f, 0.13f, TIMBER); }
      } else { // ガラス窓の並ぶ回廊
        float w0 = yf + 0.95f, w1 = yf + 3.5f, hw = r - 0.28f;
        vb(EXT, a, b, yf - 0.3f, w0, -0.1f, 0.1f, PLASTER); vb(EXT, a, b, w1, top, -0.1f, 0.1f, PLASTER); vb(EXT, a, c - hw, w0, w1, -0.1f, 0.1f, PLASTER); vb(EXT, c + hw, b, w0, w1, -0.1f, 0.1f, PLASTER);
        vb(GLASS, c - hw, c + hw, w0, w1, -0.01f, 0.01f, PANE);
        for (float t : { -1.0f, 1.0f }) vb(EXT, c + t * hw - 0.07f, c + t * hw + 0.07f, w0, w1 + 0.1f, -0.13f, 0.16f, TIMBER); vb(EXT, c - hw - 0.14f, c + hw + 0.14f, w1, w1 + 0.16f, -0.13f, 0.2f, TIMBER); vb(EXT, c - hw - 0.16f, c + hw + 0.16f, w0 - 0.1f, w0, -0.14f, 0.24f, TIMBER);
        vb(EXT, c - 0.03f, c + 0.03f, w0, w1, -0.04f, 0.04f, TIMBER); for (float x : { -hw / 2, hw / 2 }) vb(EXT, c + x - 0.02f, c + x + 0.02f, w0, w1, -0.03f, 0.03f, TIMBER); for (float y : { w0 + 0.85f, w0 + 1.7f }) vb(EXT, c - hw, c + hw, y - 0.02f, y + 0.02f, -0.03f, 0.03f, TIMBER);
        vb(EXT, c - 0.13f, c + 0.13f, w1 + 0.12f, w1 + 0.42f, 0.1f, 0.22f, TIMBER); vb(EXT, a + 0.12f, b - 0.12f, yf + 0.1f, yf + 0.7f, 0.1f, 0.13f, TIMBER); // 要石と窓の下の飾り板
      } }
  }
}
// 窓のカーテン。外側の端uoから内側(dir)へひだを寄せ、途中をひもで絞る
static void drape(const Fr& f, float uo, float dir, float vc, float y0, float y1, unsigned cu) {
  const int NS = 24, NT = 12; const float K = 6.2832f * 4.0f, A = 0.042f, TI = 0.6f; static V3 P[NT + 1][NS + 1], N[NT + 1][NS + 1]; static unsigned Q[NT + 1][NS + 1];
  for (int j = 0; j <= NT; j++) { float t = (float)j / NT, w, y = y1 + (y0 - y1) * t;
    if (t < TI) { float q = t / TI; w = 0.76f + (0.22f - 0.76f) * powf(q, 1.8f); } else w = 0.22f + 0.15f * sqrtf((t - TI) / (1 - TI));
    for (int i = 0; i <= NS; i++) { float s = (float)i / NS, g = -A * K * cosf(K * s) / (dir * w), l = sqrtf(1 + g * g);
      P[j][i] = W(f, uo + dir * w * s, vc - A * sinf(K * s), y); N[j][i] = { (g * f.ux - f.vx) / l, 0, (g * f.uz - f.vz) / l }; Q[j][i] = tone(cu, 0.86f + 0.26f * sinf(K * s)); } }
  TAG = 4;
  for (int j = 0; j < NT; j++) for (int i = 0; i < NS; i++) {
    int a[4][2] = { { j, i }, { j + 1, i }, { j + 1, i + 1 }, { j, i + 1 } }, o[6] = { 0, 1, 2, 0, 2, 3 };
    V3 n = cross(sub(P[j + 1][i], P[j][i]), sub(P[j][i + 1], P[j][i])); if (dot(n, N[j][i]) < 0) { o[1] = 2; o[2] = 1; o[4] = 3; o[5] = 2; }
    for (int k : o) vert(INT, P[a[k][0]][a[k][1]], N[a[k][0]][a[k][1]], Q[a[k][0]][a[k][1]]); }
  TAG = 0; float yt = y1 + (y0 - y1) * TI, ua = uo - dir * 0.02f, ub = uo + dir * 0.25f; fbox(INT, f, std::min(ua, ub), std::max(ua, ub), vc - 0.07f, vc + 0.05f, yt - 0.035f, yt + 0.035f, 0xcaa24a);
}
struct Wing { Fr f; float L; int bays, st; bool open, end0, end1; int entry; float skip; const unsigned* rug; const char* kind; }; // rug: 部屋ごとの敷物の色(階×柱間) // skip: 回廊とつながる区間(2階の手すりを付けない)
static float eaveOf(int st) { return F0 + (st - 1) * SH + CH + 0.1f; }
static bool maid(const Wing& w, int s, int b) { int i = s * w.bays + b; return w.bays == 6 && i >= 3 && i != 6; } // 個室8室はテーマカラーで塗る
static void wing(const Wing& w) {
  const Fr& f = w.f; float L = w.L, bw = L / w.bays; Fr g = swapped(f);
  fbox(EXT, f, 0, L, 0, D, GROUND, F0 - 0.03f, STONE); solid(f, 0, L, 0, D + 0.38f, GROUND);
  for (int s = 0; s < w.st; s++) {
    float yf = F0 + s * SH, th = s ? 0.3f : 0.03f; bool top = s == w.st - 1;
    bool west = f.vx < 0; unsigned papc = west ? 0xecd6ae : 0xccd8bf, runc = west ? 0x2f5560 : RUNNER; fbox(EXT, f, 0, L, 0, C, yf - th, yf, s ? CEIL : FLOOR); gallery(f, 0, L, 0, C - 0.1f, yf, s > 0, s ? 0.35f : 0, s ? L - 0.45f : 0, 0.62f, 1.82f, runc); // 東は若草色と赤、西は杏色と青緑
    TAG = 2; fbox(INT, f, 0, L, C, D, yf - th, yf, FLOOR); TAG = 0;
    fbox(INT, f, 0, L, C, D, yf + CH, yf + CH + 0.1f, CEIL); TAG = 26; fbox(EXT, f, 0, L, 0, C, yf + CH, yf + CH + 0.1f, CEIL); TAG = 0;
    vector<Op> doors, wins;
    for (int b = 0; b < w.bays; b++) {
      float c = (b + 0.5f) * bw; doors.push_back({ c - 0.5f, c + 0.5f, yf, yf + 2.1f, 2 }); area(f, c - 0.38f, c + 0.38f, 2.1f, 2.8f, yf);
      if (s == 0 && b == w.entry) wins.push_back({ c - 0.9f, c + 0.9f, yf, yf + 2.6f, 2 }); else { wins.push_back({ c - 1.7f, c - 0.5f, yf + 0.9f, yf + 3.6f, 1 }); wins.push_back({ c + 0.5f, c + 1.7f, yf + 0.9f, yf + 3.6f, 1 }); }
      area(f, b * bw + 0.3f, (b + 1) * bw - 0.3f, 2.7f, D - 0.3f, yf);
      if (w.rug) { unsigned col = w.rug[s * w.bays + b]; char kd = w.kind[s * w.bays + b]; unsigned rc = col == 0xc9a86a ? 0x3a4c80 : col; // 敷物。中心からの位置をuvで渡し、模様はestate.jsが描く。m 花の大柄、s 星、l 格子、o 編んだ円、t 水まわりのタイル
        auto flat = [&](float hu, float hv, float cu, float cv, float h, unsigned k) { float ruv[8] = { -hu, -hv, hu, -hv, hu, hv, -hu, hv }; quad(INT, W(f, cu - hu, cv - hv, yf + h), W(f, cu + hu, cv - hv, yf + h), W(f, cu + hu, cv + hv, yf + h), W(f, cu - hu, cv + hv, yf + h), k, { 0, 1, 0 }, ruv); };
        if (kd == 't') { TAG = 11; flat(bw / 2 - 0.1f, (D - C) / 2 - 0.1f, c, (C + D) / 2, 0.006f, col); TAG = 4; float mu = c + (s ? 0.6f : b == 1 ? 1.45f : -0.2f), mv = s ? 5.75f : b == 1 ? 5.8f : 5.2f, hu = s ? 0.7f : 0.45f, hv = s ? 0.42f : 0.7f; // 足ふきの敷物
          flat(hu, hv, mu, mv, 0.012f, tone(col, 0.72f)); flat(hu - 0.05f, hv - 0.05f, mu, mv, 0.015f, 0xf4efe2); flat(hu - 0.09f, hv - 0.09f, mu, mv, 0.018f, tone(col, 1.02f)); }
        else if (kd == 'o') { TAG = 14; V3 o0 = W(f, c, 5.5f, yf + 0.014f); for (int i = 0; i < 72; i++) { float t0 = i * 0.0872665f, t1 = (i + 1) * 0.0872665f, uv[6] = { 0, 0, 1.85f * cosf(t0), 1.6f * sinf(t0), 1.85f * cosf(t1), 1.6f * sinf(t1) }; tri(INT, o0, W(f, c + uv[2], 5.5f + uv[3], yf + 0.014f), W(f, c + uv[4], 5.5f + uv[5], yf + 0.014f), rc, { 0, 1, 0 }, uv); } }
        else { TAG = kd == 's' ? 12 : kd == 'l' ? 13 : 5; flat(1.9f, 1.8f, c, 5.5f, 0.014f, rc); }
        TAG = 0;
        if (!(s == 0 && b == w.entry)) for (int q = -1; q <= 1; q += 2) { float wc = c + q * 1.1f; unsigned cu = maid(w, s, b) ? col : tone(col, 0.82f); // 窓のカーテンは敷物と同じ色
          drape(f, wc - 0.88f, 1, D - 0.22f, yf + 0.3f, yf + 3.74f, cu); drape(f, wc + 0.88f, -1, D - 0.22f, yf + 0.3f, yf + 3.74f, cu);
          TAG = 4; fbox(INT, f, wc - 0.95f, wc + 0.95f, D - 0.32f, D - 0.13f, yf + 3.7f, yf + 3.96f, tone(col, 0.6f)); TAG = 0; fbox(INT, f, wc - 0.98f, wc + 0.98f, D - 0.34f, D - 0.13f, yf + 3.96f, yf + 4.02f, 0xcaa24a); } }
    }
    unsigned pap[16]; for (int b = 0; b < w.bays && b < 16; b++) pap[b] = w.rug ? blend(CREAM, w.rug[s * w.bays + b], !maid(w, s, b) ? 0.4f : w.rug[s * w.bays + b] == 0x4a6fd6 ? 0.55f : 0.36f) : CREAM; // 壁紙は敷物の色を薄くしたもの
    PAPROW = pap; PAPBW = bw; PAPN_ = w.bays; WET = 0; if (w.kind) for (int b = 0; b < w.bays; b++) if (w.kind[s * w.bays + b] == 't') WET |= 1u << b;
    unsigned keep = WALLC; WALLC = s ? papc : 0xe9d6b2; CORR = s ? 20 : 0; wall(f, 0, L, C, yf, CH, EXT, true, INT, true, doors); CORR = 0; WALLC = keep; // 廊下の壁。1階は塗り壁に絵の縁取り、2階は壁紙
    wall(f, 0, L, D, yf, CH, INT, true, EXT, false, wins); PAPROW = nullptr;
    for (int b = 0; b < w.bays; b++) lamp(f, (b + 0.5f) * bw, C / 2, yf + CH); // 廊下の吊り灯
    for (int b = 0; b < w.bays; b++) { float c = (b + 0.5f) * bw, m = (C + D) / 2, yc = yf + CH; // 部屋の天井の灯り
      fbox(INT, f, c - 0.015f, c + 0.015f, m - 0.015f, m + 0.015f, yc - 0.62f, yc, 0xb08a3a); fbox(INT, f, c - 0.13f, c + 0.13f, m - 0.13f, m + 0.13f, yc - 0.04f, yc, 0xcaa24a);
      fbox(INT, f, c - 0.2f, c + 0.2f, m - 0.2f, m + 0.2f, yc - 0.68f, yc - 0.62f, 0xcaa24a); fbox(INT, f, c - 0.24f, c + 0.24f, m - 0.24f, m + 0.24f, yc - 0.72f, yc - 0.68f, 0xb08a3a); } // 光る球はstreet.jsが足す
    // 廊下の内装: 腰壁、天井ぎわの繰形と梁、入口の枠。額の絵はprops.jsが掛ける
    float vw = C - 0.1f, yc = yf + CH; unsigned pc = s ? PANEL : 0xe4d8c2;
    for (int b = 0; b <= w.bays; b++) { float u0 = b ? (b - 0.5f) * bw + 0.62f : 0.02f, u1 = b < w.bays ? (b + 0.5f) * bw - 0.62f : L - 0.1f; if (u1 - u0 < 0.3f) continue; wains(f, u0, u1, vw, -1, yf, 0.98f, pc); if (!s) fresco(f, (u0 + u1) / 2, (u1 - u0) / 2, vw, -1, yf); }
    for (int b = 0; b < w.bays; b++) if (!maid(w, s, b)) casing(f, (b + 0.5f) * bw, vw, -1, yf, pc);
    crown(f, 0, L, vw, -1, yc, PANEL); crown(f, 0, L, s ? 0.2f : 0.23f, 1, yc, PANEL); ribs(f, 0, L, 1.5f, 3, s ? 0.2f : 0.23f, vw, yc);
    if (w.skip > 0) { fbox(EXT, g, 0.02f, vw, 0, 0.012f, yf, yc, s ? papc : 0xe9d6b2); if (s) { TAG = 20; fbox(EXT, g, 0.02f, vw, 0.01f, 0.014f, yf, yc, papc); TAG = 0; } wains(g, 0.02f, vw, 0.012f, 1, yf, 0.98f, pc); crown(g, 0.02f, vw, 0.012f, 1, yc, PANEL); } // 本館側の突き当たり
    if (w.end1) { wains(g, 0.12f, vw, L - 0.1f, -1, yf, 0.8f, pc); crown(g, 0.12f, vw, L - 0.1f, -1, yc, PANEL); }
    if (s) lining(f, w.skip, L, 0.1f, 1, yf);
    for (int k = 0; k <= w.bays; k++) { // 部屋どうしの仕切りと、棟の端の壁
      PAPNEG = k ? pap[k - 1] : 0; PAPPOS = k < w.bays ? pap[k] : 0; WETN = k && (WET >> (k - 1) & 1); WETP = k < w.bays && (WET >> k & 1);
      if (k == 0) { if (w.end0) wall(g, C, D + 0.1f, 0, yf, CH, EXT, false, INT, true, {}); continue; }
      if (k == w.bays) { if (w.end1) { wall(g, C, D + 0.1f, L, yf, CH, INT, true, EXT, false, {}); { unsigned kp = WALLC; WALLC = PLASTER; wall(g, 0, C, L, yf, CH + 0.1f, EXT, false, EXT, false, { { C / 2 - 0.55f, C / 2 + 0.55f, yf + 0.95f, yf + 3.35f, 1 } }); WALLC = kp; for (int q = 0; q < 3; q++) { TAG = s ? 20 : 0; float a = q == 1 ? 0.65f : q ? 1.75f : 0.1f, b = q == 1 ? 1.75f : q ? C - 0.1f : 0.65f; fbox(EXT, g, a, b, L - 0.112f, L - 0.1f, q == 1 ? yf + 3.35f : yf, yf + CH, s ? papc : 0xe9d6b2); TAG = 0; } } } continue; } // 廊下の突き当たりは窓のある壁でふさぐ
      vector<Op> o; if (w.open) { o.push_back({ 4.4f, 6.4f, yf, yf + 2.4f, 0 }); area(f, k * bw - 0.4f, k * bw + 0.4f, 4.6f, 6.2f, yf); }
      wall(g, C + 0.1f, D - 0.1f, k * bw, yf, CH, INT, true, INT, true, o);
    }
    PAPNEG = PAPPOS = 0; WET = 0; WETN = WETP = false;
    // 廊下: 中庭側に柱と梁、2階は手すり
    if (s && w.skip > 0) area(f, 0.1f, w.skip, -0.3f, 2.2f, yf);
    area(f, 0, w.end1 ? L - 0.4f : L, s ? 0.3f : 0.1f, 2.2f, yf);
    if (!s) { int nb = std::max(1, (int)roundf((L - w.skip) / 3.0f)); float uc = w.skip + (nb / 2 + 0.5f) * (L - w.skip) / nb; facade(f, w.skip, L, 0.1f, -1, uc - 1.4f, uc + 1.4f); area(f, uc - 1.1f, uc + 1.1f, -1.95f, 0.15f, GROUND, F0, 2); for (int i = 0; i < 6; i++) fbox(EXT, f, uc - 1.25f, uc + 1.25f, -0.32f * (i + 1) - 0.1f, -0.32f * i - 0.1f, GROUND, F0 - (F0 - GROUND) * (i + 1) / 7, STONE); }
    // 外壁: 柱間ごとの付け柱(台座と柱頭つき)、足もとと軒下の帯
    float e0 = D + 0.1f;
    for (int k = 0; k <= w.bays; k++) { float u = k * bw, a = std::max(0.0f, u - 0.2f), b = std::min(L, u + 0.2f);
      fbox(EXT, f, a, b, e0, D + 0.2f, yf + (s ? -0.4f : 0.5f), yf + CH + 0.1f, TIMBER); fbox(EXT, f, std::max(0.0f, u - 0.27f), std::min(L, u + 0.27f), e0, D + 0.26f, yf + CH - 0.58f, yf + CH - 0.38f, TIMBER); if (s) fbox(EXT, f, std::max(0.0f, u - 0.27f), std::min(L, u + 0.27f), e0, D + 0.26f, yf, yf + 0.3f, TIMBER); }
    fbox(EXT, f, 0, L, e0, D + 0.15f, yf + CH - 0.38f, yf + CH - 0.2f, TIMBER); fbox(EXT, f, 0, L, e0, D + 0.3f, yf + CH - 0.2f, yf + CH - 0.1f, TIMBER);
    if (!top) { fbox(EXT, f, 0, L, D - 0.1f, D + 0.16f, yf + CH, yf + SH, PLASTER); fbox(EXT, f, 0, L, D + 0.1f, D + 0.32f, yf + SH - 0.14f, yf + SH, TIMBER); if (w.end0) fbox(EXT, f, -0.16f, 0.1f, C, D + 0.16f, yf + CH, yf + SH, TIMBER); if (w.end1) fbox(EXT, f, L - 0.1f, L + 0.16f, C, D + 0.16f, yf + CH, yf + SH, TIMBER); }
  }
  { float c = (w.entry + 0.5f) * bw, v0 = D + 0.15f, v1 = D + 0.34f, yt = F0 + 0.5f; // 外壁の足もとは石積み
    if (w.entry >= 0) { stones(f, 0, c - 1.5f, v0, v1, GROUND, yt, 3, 11); stones(f, c + 1.5f, L, v0, v1, GROUND, yt, 3, 23); } else stones(f, 0, L, v0, v1, GROUND, yt, 3, (int)(f.ox * 3 + f.oz));
    for (int q = 0; q < 2; q++) if (q ? w.end1 : w.end0) { float u = q ? L : 0, sg = q ? 1.0f : -1.0f; stones(g, q ? -0.1f : C, D + 0.34f, u + sg * 0.15f, u + sg * 0.34f, GROUND, yt, 3, 51 + q);
      for (int s = 0; s < w.st; s++) { float yf = F0 + s * SH; // 妻側の木組み
        for (float v : { C + 0.2f, D - 0.1f }) fbox(EXT, g, v - 0.2f, v + 0.2f, u + sg * 0.1f, u + sg * 0.2f, yf + (s ? 0.0f : 0.5f), yf + CH + 0.1f, TIMBER);
        fbox(EXT, g, C, D + 0.1f, std::min(u + sg * 0.1f, u + sg * 0.17f), std::max(u + sg * 0.1f, u + sg * 0.17f), yf + CH - 0.38f, yf + CH - 0.2f, TIMBER); fbox(EXT, g, C, D + 0.1f, std::min(u + sg * 0.1f, u + sg * 0.3f), std::max(u + sg * 0.1f, u + sg * 0.3f), yf + CH - 0.2f, yf + CH - 0.1f, TIMBER);
        for (float t : { 0.27f, 0.73f }) blindWindow(g, C + (D - C) * t, 0.62f, yf + 0.95f, yf + 3.35f, u + sg * 0.1f, sg, s > 0); }
      int j = 0; for (float y = F0 + 0.6f; y < F0 + w.st * SH - 0.7f; y += 0.42f, j++) { float a = j % 2 ? 0.62f : 0.4f; unsigned col = tone(TRIM, 0.9f + 0.1f * hsh(j * 13 + q)); fbox(EXT, g, D + 0.12f - a, D + 0.12f, std::min(u, u + sg * 0.215f), std::max(u, u + sg * 0.215f), y + 0.01f, y + 0.41f, col); fbox(EXT, g, q ? -0.12f : C, (q ? -0.12f : C) + a, std::min(u, u + sg * 0.215f), std::max(u, u + sg * 0.215f), y + 0.01f, y + 0.41f, col); } } }
  if (w.skip > 0) fbox(EXT, f, -0.25f, 0, 0, C, GROUND, eaveOf(w.st), PLASTER); // 回廊とつながる側の廊下の端は、本館との間をふさぐ壁につなげる
  if (w.entry >= 0) { // 玄関: 石段とひさし、内側へ開いた扉
    float c = (w.entry + 0.5f) * bw;
    for (int q = -1; q <= 1; q += 2) { float u = c + q * 0.86f; fbox(EXT, f, u - 0.03f, u + 0.03f, D - 0.95f, D - 0.1f, F0, F0 + 2.45f, DOOR);
      for (int j = 0; j < 2; j++) fbox(EXT, f, u - q * 0.05f, u - q * 0.03f, D - 0.85f, D - 0.2f, F0 + 0.2f + j * 1.15f, F0 + 1.15f + j * 1.15f, tone(DOOR, 0.8f)); }
    fbox(EXT, f, c - 0.9f, c + 0.9f, D - 0.05f, D + 0.05f, F0 + 2.45f, F0 + 2.52f, WOOD); area(f, c - 0.7f, c + 0.7f, D - 0.45f, D + 0.4f, F0); area(f, c - 1.2f, c + 1.2f, D + 0.3f, D + 1.55f, F0, GROUND, 2);
    for (int i = 0; i < 3; i++) fbox(EXT, f, c - 1.5f - 0.15f * i, c + 1.5f + 0.15f * i, D + 0.1f, D + 0.55f + 0.36f * i, GROUND, F0 - 0.12f * i, STONE);
    for (int q = -1; q <= 1; q += 2) fbox(EXT, f, c + q * 1.4f - 0.09f, c + q * 1.4f + 0.09f, D + 1.25f, D + 1.43f, GROUND, F0 + 2.85f, TIMBER);
    float y = F0 + 2.85f; V3 a = W(f, c - 1.9f, D + 0.1f, y), b = W(f, c + 1.9f, D + 0.1f, y), a2 = W(f, c - 1.9f, D + 1.75f, y), b2 = W(f, c + 1.9f, D + 1.75f, y), r0 = W(f, c, D + 0.1f, y + 1.15f), r1 = W(f, c, D + 1.75f, y + 1.15f);
    quad(ROOF, a, a2, r1, r0, ROOFC, { 0, 1, 0 }); quad(ROOF, b, b2, r1, r0, ROOFC, { 0, 1, 0 }); tri(EXT, a2, b2, r1, PLASTER, { f.vx, 0, f.vz }); fbox(EXT, f, c - 1.9f, c + 1.9f, D + 1.62f, D + 1.75f, y - 0.14f, y, TIMBER);
  }
  // 切妻屋根と妻壁
  float e = eaveOf(w.st), R = 3.2f, ov = 0.75f, k = R / (D / 2), u0 = w.end0 ? -0.6f : 0, u1 = w.end1 ? L + 0.6f : L, sl = sqrtf(R * R + D * D / 4) * (1 + ov / (D / 2));
  for (int q = 0; q < 2; q++) {
    float ve = q ? D + ov : -ov; float uv[8] = { u0, 0, u1, 0, u1, sl, u0, sl };
    quad(ROOF, W(f, u0, ve, e - ov * k), W(f, u1, ve, e - ov * k), W(f, u1, D / 2, e + R), W(f, u0, D / 2, e + R), ROOFC, { 0, 1, 0 }, uv);
    fbox(EXT, f, u0, u1, q ? D + ov - 0.06f : -ov - 0.02f, q ? D + ov + 0.02f : -ov + 0.06f, e - ov * k - 0.14f, e - ov * k + 0.02f, TIMBER);
  }
  fbox(EXT, f, u0, u1, D / 2 - 0.12f, D / 2 + 0.12f, e + R - 0.06f, e + R + 0.1f, IRON); for (float u = u0 + 0.2f; u < u1; u += 0.4f) fbox(EXT, f, u - 0.02f, u + 0.02f, D / 2 - 0.02f, D / 2 + 0.02f, e + R + 0.1f, e + R + 0.34f, IRON);
  Fr fm = mirrored(f, L);
  for (int b = 0; b < w.bays; b++) { dormer(f, (b + 0.5f) * bw, e, k); if (b % 2 == 0 || w.bays < 3) dormer(fm, L - (b + 0.5f) * bw, e, k); } // 屋根窓
  for (float u = 0.75f; u < L; u += 1.5f) { // 軒を支える持ち送り
    for (int q = -1; q <= 1; q += 2) tri(EXT, W(f, u + q * 0.05f, D + 0.15f, e - 0.85f), W(f, u + q * 0.05f, D + 0.15f, e - 0.12f), W(f, u + q * 0.05f, D + 0.68f, e - 0.5f), TIMBER, { f.ux * q, 0, f.uz * q });
    quad(EXT, W(f, u - 0.05f, D + 0.15f, e - 0.85f), W(f, u + 0.05f, D + 0.15f, e - 0.85f), W(f, u + 0.05f, D + 0.68f, e - 0.5f), W(f, u - 0.05f, D + 0.68f, e - 0.5f), TIMBER, { 0, -1, 0 }); }
  for (int i = 0; i < (w.bays > 2 ? 2 : 1); i++) { float u = w.bays > 2 ? (i ? L - bw : bw) : L / 2, y = e + R; // 煙突
    fbox(EXT, f, u - 0.45f, u + 0.45f, D / 2 - 0.36f, D / 2 + 0.36f, y - 1.3f, y + 1.45f, BRICK); fbox(EXT, f, u - 0.55f, u + 0.55f, D / 2 - 0.46f, D / 2 + 0.46f, y + 1.45f, y + 1.58f, STONE); fbox(EXT, f, u - 0.5f, u + 0.5f, D / 2 - 0.41f, D / 2 + 0.41f, y + 0.5f, y + 0.6f, tone(BRICK, 0.8f));
    for (int q = -1; q <= 1; q += 2) fbox(EXT, f, u + q * 0.2f - 0.11f, u + q * 0.2f + 0.11f, D / 2 - 0.11f, D / 2 + 0.11f, y + 1.58f, y + 1.95f, tone(BRICK, 1.15f)); }
  for (int q = 0; q < 2; q++) if (q ? w.end1 : w.end0) {
    float u = q ? L : 0, d = q ? 1.0f : -1.0f; V3 nh = { f.ux * d, 0, f.uz * d };
    tri(EXT, W(f, u, 0, e), W(f, u, D, e), W(f, u, D / 2, e + R), PLASTER, nh); fbox(EXT, f, u - 0.14f, u + 0.14f, 0, D, e - 0.14f, e + 0.04f, TIMBER); oculus(g, D / 2, e + 1.28f, 0.56f, u, d); fbox(EXT, g, -0.1f, C, std::min(u, u + d * 0.12f), std::max(u, u + d * 0.12f), F0 + SH - 0.36f, F0 + SH + 0.03f, TRIM);
    float uo = q ? u1 : u0; // 破風板
    for (int t = -1; t <= 1; t += 2) {
      V3 a = W(f, uo, t < 0 ? -ov : D + ov, e - ov * k), b = W(f, uo, D / 2, e + R); quad(EXT, a, b, { b.x, b.y - 0.24f, b.z }, { a.x, a.y - 0.24f, a.z }, TIMBER, nh); }
  }
}

// 角の棟。fの原点は北西の角、u=東、v=南、一辺8.4m。階段と吹き抜けを収める
struct Side { bool ext; vector<Op> ops; };
static void corner(const Fr& f, Side sides[2][4], int kind) { // sides[階][北,南,西,東]。kind: 0 南東、1 北東、2 南西(大階段)
  Fr g = swapped(f); float top = eaveOf(2) + 1.0f;
  fbox(EXT, f, 0, D, 0, D, GROUND, F0 - 0.03f, STONE); solid(f, -0.38f, D + 0.38f, -0.38f, D + 0.38f, GROUND); fbox(INT, f, 0, D, 0, D, F0 - 0.03f, F0, FLOOR);
  for (int s = 0; s < 2; s++) {
    float yf = F0 + s * SH; Side* q = sides[s];
    wall(f, 0, D, 0, yf, CH, q[0].ext ? EXT : INT, !q[0].ext, INT, true, q[0].ops); wall(f, 0, D, D, yf, CH, INT, true, q[1].ext ? EXT : INT, !q[1].ext, q[1].ops);
    wall(g, 0, D, 0, yf, CH, q[2].ext ? EXT : INT, !q[2].ext, INT, true, q[2].ops); wall(g, 0, D, D, yf, CH, INT, true, q[3].ext ? EXT : INT, !q[3].ext, q[3].ops);
    float b0 = yf + CH, b1 = s ? top : yf + SH; unsigned col = PLASTER; // 階の境と、屋根の下の壁
    fbox(EXT, f, -0.12f, D + 0.12f, -0.12f, 0.1f, b0, b1, col); fbox(EXT, f, -0.12f, D + 0.12f, D - 0.1f, D + 0.12f, b0, b1, col); fbox(EXT, f, -0.12f, 0.1f, 0, D, b0, b1, col); fbox(EXT, f, D - 0.1f, D + 0.12f, 0, D, b0, b1, col);
  }
  fbox(EXT, f, -0.16f, D + 0.16f, -0.16f, D + 0.16f, top - 0.16f, top, TIMBER); fbox(INT, f, 0.1f, D - 0.1f, 0.1f, D - 0.1f, F0 + SH + CH, F0 + SH + CH + 0.1f, CEIL);
  float ov = 0.75f, R = 5.4f, kk = (R + 0.1f) / (D / 2 + ov), a = -ov, b = D + ov; V3 ap = W(f, D / 2, D / 2, top + R), P[4] = { W(f, a, a, top - 0.1f), W(f, b, a, top - 0.1f), W(f, b, b, top - 0.1f), W(f, a, b, top - 0.1f) };
  for (int i = 0; i < 4; i++) { float sl = sqrtf(R * R + (D / 2 + ov) * (D / 2 + ov)), uv[6] = { 0, 0, b - a, 0, (b - a) / 2, sl }; tri(ROOF, P[i], P[(i + 1) % 4], ap, ROOFC, { 0, 1, 0 }, uv); }
  for (int i = 0; i < 4; i++) { // 角は石を互い違いに積む
    float cu = i & 1 ? D : 0, su = i & 1 ? 1.0f : -1.0f, cv = i & 2 ? D : 0, sv = i & 2 ? 1.0f : -1.0f; int j = 0;
    for (float y = GROUND; y < top - 0.3f; y += 0.44f, j++) { float a = j % 2 ? 0.66f : 0.42f, b = j % 2 ? 0.42f : 0.66f; unsigned col = tone(STONE, 0.9f + 0.16f * hsh(i * 17 + j));
      fbox(EXT, f, cu - su * a, cu + su * 0.19f, cv + sv * 0.1f, cv + sv * 0.19f, y + 0.01f, y + 0.43f, col); fbox(EXT, f, cu + su * 0.1f, cu + su * 0.19f, cv - sv * b, cv + sv * 0.19f, y + 0.01f, y + 0.43f, col); } }
  for (int s = 0; s < 4; s++) if (sides[0][s].ext) { // 外に面した壁: 石の腰、木組み、軒下の飾り、屋根窓
    const Fr& h = s < 2 ? f : g; float sg = s & 1 ? 1.0f : -1.0f, vw = s & 1 ? D : 0; auto ov = [&](float d) { return vw + sg * d; };
    stones(h, 0.2f, D - 0.2f, ov(0.15f), ov(0.34f), GROUND, F0 + 0.5f, 3, 70 + s * 9 + kind * 5);
    for (int st = 0; st < 2; st++) { float yf = F0 + st * SH;
      fbox(EXT, h, 0.2f, D - 0.2f, ov(0.1f), ov(0.15f), yf + CH - 0.38f, yf + CH - 0.2f, TIMBER); fbox(EXT, h, 0.2f, D - 0.2f, ov(0.1f), ov(0.3f), yf + CH - 0.2f, yf + CH - 0.1f, TIMBER); }
    for (float u = 0.6f; u < D; u += 0.6f) fbox(EXT, h, u - 0.08f, u + 0.08f, ov(0.12f), ov(0.34f), top - 0.4f, top - 0.16f, TIMBER);
    dormer(s & 1 ? h : mirrored(h, D), D / 2, top - 0.1f + 0.75f * kk, kk);
  }
  fbox(EXT, f, D / 2 - 0.05f, D / 2 + 0.05f, D / 2 - 0.05f, D / 2 + 0.05f, top + R - 0.2f, top + R + 1.2f, IRON); fbox(EXT, f, D / 2 - 0.13f, D / 2 + 0.13f, D / 2 - 0.13f, D / 2 + 0.13f, top + R + 0.45f, top + R + 0.7f, IRON);
  float U = F0 + SH;
  area(f, 0.3f, D - 0.3f, 0.3f, D - 0.3f, F0);
  if (kind == 2) { // 大階段: 西の壁沿いに北へ上り、北側の回廊へ出る
    stairs(moved({ f.ox, f.oz, -f.vx, -f.vz, f.ux, f.uz }, -7.5f, 0.3f), 5.4f, 2.0f, F0, SH, 1);
    fbox(INT, f, 0, D, 0, C, U - 0.3f, U, FLOOR); fbox(INT, f, 0.3f, D, 0.6f, 1.8f, U, U + 0.012f, RUNNER); area(f, 0.3f, D + 0.3f, 0.3f, 2.2f, U);
    fbox(INT, f, 2.4f, D, C - 0.1f, C - 0.02f, U + 0.9f, U + 0.98f, TIMBER); for (float u = 2.5f; u < D; u += 0.3f) fbox(INT, f, u - 0.025f, u + 0.025f, C - 0.085f, C - 0.035f, U, U + 0.9f, TIMBER);
  } else { // 壁沿いの階段。上った先は2階の床へ
    float v0 = kind == 0 ? D - 1.8f : 0.2f; stairs(moved(f, 1.0f, v0), 5.4f, 1.6f, F0, SH, kind == 0 ? 0 : 1);
    float h0 = kind == 0 ? D - 1.95f : 0, h1 = kind == 0 ? D : 1.95f, m0 = kind == 0 ? 0 : 1.95f, m1 = kind == 0 ? D - 1.95f : D;
    fbox(INT, f, 0, D, m0, m1, U - 0.3f, U, FLOOR); fbox(INT, f, 6.4f, D, h0, h1, U - 0.3f, U, FLOOR); fbox(INT, f, 0, 0.9f, h0, h1, U - 0.3f, U, FLOOR);
    area(f, 0.3f, D - 0.3f, m0 + 0.3f, m1 - 0.3f, U); area(f, 6.5f, D - 0.3f, kind == 0 ? m1 - 0.4f : 0.3f, kind == 0 ? D - 0.3f : m0 + 0.4f, U);
    float rv = kind == 0 ? h0 - 0.04f : h1 - 0.04f; fbox(INT, f, 0.9f, 6.4f, rv, rv + 0.08f, U + 0.9f, U + 0.98f, TIMBER); for (float u = 1.0f; u < 6.4f; u += 0.3f) fbox(INT, f, u - 0.025f, u + 0.025f, rv + 0.015f, rv + 0.065f, U, U + 0.9f, TIMBER);
  }
}

// 本館の裏の2層の渡り廊下。uは東、vは中庭側(北)。suから東へ上る階段を1本置く。本館の裏(v=-gap)までは壁と屋根でふさぐ
struct Hole { float u0, u1, y0, y1, deep; }; // 壁の穴。deep>0 はガラス窓で、0.3より深いときは奥の部屋の窓まで届く窓枠の筒をつける
static void holed(const Fr& f, float L, float ya, float yb, unsigned col, vector<Hole> hs) { // 穴のあいた裏の壁(v -0.25〜0)
  std::sort(hs.begin(), hs.end(), [](const Hole& a, const Hole& b) { return a.u0 < b.u0; }); float u = 0;
  auto put = [&](float a, float c, float lo, float hi) { if (c - a > 0.001f && hi - lo > 0.001f) { if (col != PLASTER) TAG = 20; fbox(EXT, f, a, c, -0.25f, 0, lo, hi, col); TAG = 0; } };
  for (auto& h : hs) { put(u, h.u0, ya, yb); put(h.u0, h.u1, ya, h.y0); put(h.u0, h.u1, h.y1, yb); u = h.u1;
    for (int q = 0; q < 2; q++) { float e = q ? h.u1 : h.u0 - 0.12f; fbox(EXT, f, e, e + 0.12f, -0.02f, 0.06f, h.y0, h.y1 + 0.12f, TIMBER); } fbox(EXT, f, h.u0 - 0.12f, h.u1 + 0.12f, -0.02f, 0.07f, h.y1, h.y1 + 0.14f, TIMBER);
    if (h.deep <= 0) continue;
    fbox(GLASS, f, h.u0, h.u1, -0.14f, -0.12f, h.y0, h.y1, PANE); fbox(EXT, f, h.u0 - 0.16f, h.u1 + 0.16f, -0.02f, 0.12f, h.y0 - 0.1f, h.y0, TIMBER);
    float m = (h.u0 + h.u1) / 2; fbox(EXT, f, m - 0.03f, m + 0.03f, -0.16f, -0.1f, h.y0, h.y1, TIMBER);
    if (h.deep > 0.3f) { fbox(EXT, f, h.u0 - 0.06f, h.u0, -h.deep, -0.25f, h.y0, h.y1, PLASTER); fbox(EXT, f, h.u1, h.u1 + 0.06f, -h.deep, -0.25f, h.y0, h.y1, PLASTER); fbox(EXT, f, h.u0 - 0.06f, h.u1 + 0.06f, -h.deep, -0.25f, h.y0 - 0.06f, h.y0, PLASTER); fbox(EXT, f, h.u0 - 0.06f, h.u1 + 0.06f, -h.deep, -0.25f, h.y1, h.y1 + 0.06f, PLASTER); }
  }
  put(u, L, ya, yb);
}
static bool hit(const vector<Hole>& hs, float u) { for (auto& h : hs) if (u > h.u0 - 0.35f && u < h.u1 + 0.35f) return true; return false; }
static void cloister(const Fr& f, float L, float su, float gap, const vector<Hole>& lo, const vector<Hole>& hi) {
  const float run = 7.6f, sw = 1.15f, U = F0 + SH, e = U + CH + 0.1f, uc = L / 2;
  fbox(EXT, f, 0, L, 0, C, GROUND, F0 - 0.03f, STONE); solid(f, 0, L, -gap, C, GROUND); fbox(EXT, f, 0, L, 0, C, F0 - 0.03f, F0, FLOOR); gallery(f, 0, L, 0, C, F0, false, 0, 0, 0, 0, RUNNER);
  fbox(EXT, f, 0, su, 0, C, U - 0.3f, U, CEIL); fbox(EXT, f, su + run, L, 0, C, U - 0.3f, U, CEIL); fbox(EXT, f, su, su + run, sw + 0.1f, C, U - 0.3f, U, CEIL); // 2階の床。階段の上は空ける
  gallery(f, 0, su, 0, C, U, true, 0, 0, 0, 0, RUNNER); gallery(f, su + run, L, 0, C, U, true, su + run + 0.4f, L - 0.35f, 0.62f, 1.82f, RUNNER); gallery(f, su, su + run, sw + 0.1f, C, U, true, 0, 0, 0, 0, RUNNER);
  ribs(f, su + run + 0.05f, L, 11.85f, 3.1f, 0.0f, C - 0.23f, U - 0.3f); ribs(f, 0.9f, L - 0.9f, 2.55f, 3.1f, 0.0f, C - 0.2f, U + CH); crown(f, su + run, L, 0, 1, U - 0.3f, PANEL); crown(f, 0, L, C - 0.23f, -1, U - 0.3f, PANEL); crown(f, 0, L, 0, 1, U + CH, PANEL); crown(f, 0, L, C - 0.2f, -1, U + CH, PANEL);
  for (int i = 0; i < 4; i++) lamp(f, 13.4f + 6.2f * i, C / 2, U - 0.3f); for (int i = 0; i < 5; i++) lamp(f, 7.2f + 6.2f * i, C / 2, U + CH); // 吊り灯。位置はstreet.jsと同じ
  for (int q = 0; q < 2; q++) { float a = q ? L - 0.9f : 0, b = q ? L : 0.9f, y = U + CH - 0.68f; fb(f, a, b, 0, C - 0.2f, y, U + CH, PANEL); fb(f, a - 0.05f, b + 0.05f, 0, C - 0.2f, y - 0.05f, y, PANEL); fb(f, a - 0.02f, b + 0.02f, 0, C - 0.2f, y + 0.09f, y + 0.11f, GILT); // 棟との境の梁。棟の軒先が中へ出ているのを隠す
    for (int k = 0; k < 2; k++) { float v0 = k ? C - 0.42f : 0, v1 = k ? C - 0.2f : 0.22f; if (!q && !k) continue; fb(f, a + 0.06f, b - 0.06f, v0, v1, U, y - 0.05f, PANEL); fb(f, a + 0.02f, b - 0.02f, k ? v0 - 0.04f : v0, k ? v1 : v1 + 0.04f, U, U + 0.28f, tone(PANEL, 0.94f)); fb(f, a + 0.02f, b - 0.02f, k ? v0 - 0.04f : v0, k ? v1 : v1 + 0.04f, y - 0.3f, y - 0.24f, PANEL); fb(f, a + 0.05f, b - 0.05f, k ? v0 - 0.01f : v0, k ? v1 : v1 + 0.01f, y - 0.36f, y - 0.34f, GILT); } }
  lining(f, 0, L, C - 0.1f, -1, U);
  for (int i = -1; i <= 1; i++) { float u = L / 2 + i * 5.75f, y = F0; const unsigned S1 = 0xe2d6bf; // 1階の壁ぎわの石のベンチ
    fb(f, u - 0.85f, u + 0.85f, 0.03f, 0.5f, y + 0.4f, y + 0.47f, S1); fb(f, u - 0.81f, u + 0.81f, 0.03f, 0.46f, y + 0.365f, y + 0.4f, tone(S1, 0.93f)); fb(f, u - 0.76f, u + 0.76f, 0.03f, 0.1f, y + 0.47f, y + 0.92f, S1); fb(f, u - 0.8f, u + 0.8f, 0.03f, 0.13f, y + 0.92f, y + 0.97f, S1); fb(f, u - 0.68f, u + 0.68f, 0.1f, 0.112f, y + 0.55f, y + 0.85f, tone(S1, 0.8f)); fb(f, u - 0.65f, u + 0.65f, 0.1f, 0.118f, y + 0.58f, y + 0.82f, S1);
    for (int q = -1; q <= 1; q += 2) { float c = u + q * 0.6f; fb(f, c - 0.1f, c + 0.1f, 0.05f, 0.42f, y + 0.07f, y + 0.365f, tone(S1, 0.95f)); fb(f, c - 0.14f, c + 0.14f, 0.03f, 0.46f, y, y + 0.07f, S1); fb(f, c - 0.13f, c + 0.13f, 0.04f, 0.45f, y + 0.31f, y + 0.365f, S1); } solid(f, u - 0.85f, u + 0.85f, 0, 0.5f, y); }
  holed(f, L, GROUND, U - 0.3f, PLASTER, lo); holed(f, L, U - 0.3f, e, 0xccd8bf, hi);
  { float u = 0; vector<Hole> hs = hi; std::sort(hs.begin(), hs.end(), [](const Hole& a, const Hole& b) { return a.u0 < b.u0; }); // 2階の裏の壁は壁紙と腰壁。窓の下は低くする
    for (auto& h : hs) { wains(f, u, h.u0 - 0.17f, 0, 1, U, 0.98f, PANEL); if (h.y0 - U > 0.5f) wains(f, h.u0 - 0.17f, h.u1 + 0.17f, 0, 1, U, h.y0 - U - 0.12f, PANEL); u = h.u1 + 0.17f; } wains(f, u, L, 0, 1, U, 0.98f, PANEL); } fbox(EXT, f, 0, L, 0, C, U + CH, e, CEIL); // 裏の壁。本館の部屋の扉と窓の所は開ける
  for (int q = 0; q < 2; q++) { float u = q ? L : 0, sg = q ? 1.0f : -1.0f, uo = q ? L : -0.25f; fbox(EXT, f, u - 0.25f, u + 0.0f, -gap, 0, GROUND, e, PLASTER); // 本館との間をふさぐ壁。付け柱と帯、石の腰をつける
    Fr g = swapped(f); stones(g, -gap, 0, uo + (q ? 0 : 0.0f), uo + sg * 0.19f + (q ? 0 : 0.0f), GROUND, F0 + 0.5f, 3, 90 + q);
    for (float v : { -gap + 0.2f, -0.2f }) fbox(EXT, f, uo, uo + sg * 0.1f, v - 0.2f, v + 0.2f, F0 + 0.5f, e, TIMBER);
    for (float y : { F0 + SH - 0.14f, e - 0.3f }) fbox(EXT, f, uo, uo + sg * 0.14f, -gap, 0, y, y + 0.16f, TIMBER);
    for (int s = 0; s < 2; s++) for (float t : { 0.3f, 0.7f }) blindWindow(g, -gap * t, 0.6f, F0 + s * SH + 0.95f, F0 + s * SH + 3.35f, uo, sg, s > 0); // 本館と棟の窓に高さをそろえた飾り窓
    fbox(EXT, f, uo, uo + sg * 0.34f, -gap, 0, e - 0.14f, e - 0.02f, TIMBER); fbox(EXT, f, uo, uo + sg * 0.24f, -gap, 0, e - 0.22f, e - 0.14f, TIMBER);
    float r0 = q ? L - 1.5f : -0.25f, r1 = q ? L : 1.5f; fbox(EXT, f, r0, r1, -gap - 0.75f, -gap + 0.05f, GROUND, e, PLASTER); // 本館の角とのすき間をふさぐ折り返しの壁
    for (float y : { F0 + SH - 0.14f, e - 0.3f }) fbox(EXT, f, r0, r1, -gap - 0.83f, -gap - 0.75f, y, y + 0.16f, TIMBER); fbox(EXT, f, r0, r1, -gap - 0.85f, -gap - 0.75f, GROUND, F0 + 0.5f, STONE); }
  for (int s = 0; s < 2; s++) { float yf = F0 + s * SH; // 中庭側の柱と梁、裏の壁の付け柱
    for (int i = 0; i <= 10; i++) { float u = L * i / 10; if (i % 2 == 0 && !hit(s ? hi : lo, u)) fbox(EXT, f, std::max(0.0f, u - 0.2f), std::min(L, u + 0.2f), 0, 0.08f, yf, yf + CH, TIMBER); }
  }
  facade(f, 0, L, C - 0.1f, 1, uc - 1.4f, uc + 1.4f);
  { const unsigned OAK = 0x7a4a30; auto post = [&](float u, float v) { fb(f, u - 0.026f, u + 0.026f, v - 0.026f, v + 0.026f, U, U + 0.12f, PANEL); disc(f, u, v, U + 0.12f, U + 0.26f, 0.015f, 0.028f, PANEL); disc(f, u, v, U + 0.26f, U + 0.46f, 0.028f, 0.015f, PANEL); fb(f, u - 0.013f, u + 0.013f, v - 0.013f, v + 0.013f, U + 0.46f, U + 0.9f, PANEL); }; // 階段の吹き抜けの手すり。階段と同じ白い子柱に木の笠木
    float v = sw + 0.14f, u = su - 0.04f; fb(f, su - 0.08f, su + run, v - 0.035f, v + 0.035f, U + 0.9f, U + 0.96f, OAK); fb(f, su, su + run, v - 0.02f, v + 0.02f, U + 0.87f, U + 0.9f, OAK); for (float a = su + 0.12f; a < su + run - 0.04f; a += 0.14f) post(a, v);
    fb(f, u - 0.035f, u + 0.035f, 0, v, U + 0.9f, U + 0.96f, OAK); fb(f, u - 0.02f, u + 0.02f, 0, v, U + 0.87f, U + 0.9f, OAK); for (float b = 0.12f; b < sw + 0.06f; b += 0.14f) post(u, b);
    for (float a : { u, su + run + 0.04f }) { fb(f, a - 0.065f, a + 0.065f, v - 0.065f, v + 0.065f, U, U + 1.06f, PANEL); fb(f, a - 0.085f, a + 0.085f, v - 0.085f, v + 0.085f, U + 1.06f, U + 1.1f, PANEL); disc(f, a, v, U + 1.1f, U + 1.17f, 0.03f, 0.07f, GILT); disc(f, a, v, U + 1.17f, U + 1.23f, 0.07f, 0.02f, GILT); }
    fb(f, su, su + run, sw + 0.07f, sw + 0.1f, U - 0.36f, U + 0.015f, PANEL); fb(f, su, su + run, sw + 0.055f, sw + 0.1f, U - 0.1f, U - 0.05f, PANEL); fb(f, su, su + run, 0, 0.05f, U - 0.36f, U + 0.02f, PANEL); fb(f, su, su + run, 0, 0.075f, U - 0.1f, U - 0.05f, PANEL); fb(f, su, su + run, 0, 0.06f, U - 0.34f, U - 0.325f, GILT); fb(f, su, su + 0.03f, 0, sw + 0.1f, U - 0.36f, U + 0.015f, PANEL); } // 床の厚みの見える所と、裏の壁の帯
  { const float va = C + 0.6f, vb = -gap - 0.4f, ya = e - 0.15f, yb = e + 3, sl = sqrtf((va - vb) * (va - vb) + (yb - ya) * (yb - ya)), un = -0.62f, HR = 4.6f, hl = sqrtf((HR - un) * (HR - un) + (yb - ya) * (yb - ya)); // 本館の裏まで届く屋根。両端も斜面にして、棟との間に谷を作る
    float uv[8] = { un, 0, L - un, 0, L - HR, sl, HR, sl }; quad(ROOF, W(f, un, va, ya), W(f, L - un, va, ya), W(f, L - HR, vb, yb), W(f, HR, vb, yb), ROOFC, { 0, 1, 0 }, uv);
    for (int q = 0; q < 2; q++) { auto X = [&](float u) { return q ? L - u : u; }; float hv[6] = { va, 0, vb, 0, vb, hl }; tri(ROOF, W(f, X(un), va, ya), W(f, X(un), vb, ya), W(f, X(HR), vb, yb), ROOFC, { 0, 1, 0 }, hv);
      const int N = 24; for (int i = 0; i < N; i++) { float a = (float)i / N, b = (i + 1.1f) / N; V3 A = W(f, X(un + (HR - un) * a), va + (vb - va) * a, ya + (yb - ya) * a), B = W(f, X(un + (HR - un) * b), va + (vb - va) * b, ya + (yb - ya) * b); // 隅の棟の瓦
        V3 d = sub(B, A); float l = sqrtf(d.x * d.x + d.z * d.z); V3 n = { -d.z / l * 0.11f, 0, d.x / l * 0.11f }; auto P = [&](V3 c, float k, float h) { return V3{ c.x + n.x * k, c.y + h, c.z + n.z * k }; }; unsigned c = tone(ROOFC, 0.9f + 0.16f * hsh(i * 7 + q));
        quad(ROOF, P(A, 0, 0.13f), P(B, 0, 0.1f), P(B, 1, 0.0f), P(A, 1, 0.02f), c, { 0, 1, 0 }); quad(ROOF, P(A, 0, 0.13f), P(B, 0, 0.1f), P(B, -1, 0.0f), P(A, -1, 0.02f), c, { 0, 1, 0 }); quad(ROOF, P(A, -1, 0.02f), P(A, 1, 0.02f), P(A, 0, 0.13f), P(A, 0, 0.13f), c, sub(A, B)); } } }
  fbox(EXT, f, 0, L, C + 0.5f, C + 0.62f, e - 0.32f, e - 0.12f, TIMBER);
  for (int i = 0; i < 6; i++) fbox(EXT, f, uc - 1.4f, uc + 1.4f, C + 0.32f * i, C + 0.32f * (i + 1), GROUND, F0 - (F0 - GROUND) * (i + 1) / 7, STONE); // 中庭へ下りる石段
  area(f, uc - 1.2f, uc + 1.2f, C - 0.45f, C + 1.95f, F0, GROUND, 2);
  stairs(moved(f, su, 0.05f), run, sw, F0, SH, 1);
  area(f, -0.4f, L + 0.4f, 0.1f, C - 0.3f, F0);
  area(f, 0, L, C, 9.8f, GROUND); // 中庭の地面(回廊の前)
  area(f, -0.4f, su, 0.2f, C - 0.3f, U); area(f, su + run, L + 0.4f, 0.2f, C - 0.3f, U); area(f, su - 0.1f, su + run + 0.1f, sw + 0.4f, C - 0.3f, U);
}


// 門の外の通りに並ぶ店。fの原点は正面の左下の角、uは間口、vは奥行き。1階が店、2階は外観だけ。並びはJS(src/street.js)から受け取る
struct Shop { Fr f; float w, d, split, e0, e1; unsigned wallc, front, awn, floorc, intc, wain, roofc, noren; }; // split: 奥の部屋との仕切り(0ならなし)。e0,e1: 左右の壁が外に出ている範囲の手前の端(奥行きより大きければ隣と接している)
static vector<Shop> SHOPS;
const float SY = -0.44f, SCH = 3.5f, SUP = 2.9f; // 店の床の高さ、天井の高さ、2階の壁の高さ
static void shop(const Shop& s) {
  const Fr& f = s.f; Fr g = swapped(f); float w = s.w, d = s.d, y = SY, top = y + SCH + 0.1f, e = top + SUP, c = w / 2, dw = 0.7f;
  WALLC = s.wallc; INTC = s.intc; WAINC = s.wain; FRAMEC = s.front; bool pap = !s.noren; PAPNEG = PAPPOS = s.intc; bool bath = s.floorc == 0x8f9090; if (!pap) { TP = 6; TW = bath ? 9 : 7; } // 和の店は砂壁と竪板(湯は石張り)、ほかは壁紙と枠つきの腰板
  V3 out = { -f.vx, 0, -f.vz };
  TAG = pap ? 2 : bath ? 9 : s.floorc == 0xb9bf7c ? 8 : 10; fbox(INT, f, 0, w, 0, d, y - 0.06f, y, s.floorc); TAG = 0; fbox(INT, f, 0.1f, w - 0.1f, 0.1f, d - 0.1f, y + SCH, top, CEIL); fbox(EXT, f, -0.1f, w + 0.1f, -0.1f, d + 0.1f, y - 0.3f, y - 0.06f, STONE);
  // 正面: 扉と左右の飾り窓。腰の板、付け柱、看板の帯、軒
  float a0 = 0.8f, a1 = c - 1.3f, b0 = c + 1.3f, b1 = w - 0.8f, s0 = y + 0.62f, s1 = y + 2.6f, dh = y + 2.4f;
  wall(f, 0, w, 0, y, SCH + 0.1f, EXT, false, INT, true, { { a0, a1, s0, s1, 0 }, { c - dw, c + dw, y, dh, 3 }, { b0, b1, s0, s1, 0 } });
  for (int q = 0; q < 2; q++) { float u0 = q ? b0 : a0, u1 = q ? b1 : a1, m = (u0 + u1) / 2;
    fbox(GLASS, f, u0, u1, -0.01f, 0.01f, s0, s1, PANE); fbox(EXT, f, m - 0.03f, m + 0.03f, -0.05f, 0.05f, s0, s1, s.front); fbox(EXT, f, u0, u1, -0.05f, 0.05f, s1 - 0.52f, s1 - 0.47f, s.front);
    fbox(EXT, f, u0 - 0.12f, u1 + 0.12f, -0.17f, -0.1f, y - 0.06f, s0 - 0.02f, s.front); fbox(EXT, f, u0 + 0.12f, u1 - 0.12f, -0.19f, -0.17f, y + 0.1f, s0 - 0.16f, tone(s.front, 1.3f)); fbox(EXT, f, u0 - 0.16f, u1 + 0.16f, -0.24f, -0.1f, s0 - 0.04f, s0 + 0.03f, tone(s.front, 0.8f));
    fbox(INT, f, u0 - 0.05f, u1 + 0.05f, 0.1f, 0.42f, s0 - 0.05f, s0, WOOD); } // 飾り窓の内側の棚
  for (float u : { 0.0f, a1 + 0.12f, b0 - 0.42f, w - 0.3f }) fbox(EXT, f, u, u + 0.3f, -0.2f, -0.1f, y - 0.06f, y + 2.86f, s.front);
  for (float u : { 0.0f, w - 0.3f }) { fbox(EXT, f, u - 0.03f, u + 0.33f, -0.23f, -0.1f, y - 0.06f, y + 0.3f, tone(s.front, 0.8f)); fbox(EXT, f, u - 0.03f, u + 0.33f, -0.23f, -0.1f, y + 2.66f, y + 2.86f, tone(s.front, 0.8f)); }
  fbox(EXT, f, 0, w, -0.25f, -0.1f, y + 2.86f, y + 3.5f, s.front); fbox(EXT, f, 0.45f, w - 0.45f, -0.27f, -0.25f, y + 2.96f, y + 3.4f, 0xf4ead2); fbox(EXT, f, -0.06f, w + 0.06f, -0.4f, -0.1f, y + 3.5f, y + 3.62f, TIMBER); fbox(EXT, f, -0.03f, w + 0.03f, -0.32f, -0.1f, y + 3.62f, y + 3.7f, TIMBER);
  fbox(EXT, f, c - dw - 0.1f, c + dw + 0.1f, -0.22f, -0.1f, dh + 0.1f, dh + 0.4f, tone(s.front, 0.8f)); fbox(GLASS, f, c - dw, c + dw, -0.02f, 0.0f, dh + 0.12f, y + 2.84f, PANE); // 扉の上の欄間
  for (int q = -1; q <= 1; q += 2) { float u = c + q * (dw - 0.03f); fbox(INT, f, u - 0.03f, u + 0.03f, 0.12f, 0.12f + dw * 0.95f, y, dh - 0.02f, s.front); fbox(INT, f, u - q * 0.05f, u - q * 0.03f, 0.22f, 0.02f + dw * 0.95f, y + 1.0f, dh - 0.2f, PANE); } // 内側へ開いた扉
  fbox(EXT, f, c - dw - 0.25f, c + dw + 0.25f, -0.55f, -0.1f, y - 0.3f, y - 0.02f, STONE); // 敷居の石
  if (s.awn) { // 縞の日よけ
    float v0 = -0.26f, v1 = -1.7f, h0 = y + 2.84f, h1 = y + 2.28f; int n = (int)roundf(w / 0.6f); float sw = w / n;
    for (int i = 0; i < n; i++) { unsigned col = i % 2 ? 0xf6f0e4 : s.awn; float u0 = i * sw, u1 = u0 + sw;
      quad(EXT, W(f, u0, v0, h0), W(f, u1, v0, h0), W(f, u1, v1, h1), W(f, u0, v1, h1), col, { 0, 1, 0 }); quad(EXT, W(f, u0, v1, h1), W(f, u1, v1, h1), W(f, u1, v1, h1 - 0.22f), W(f, u0, v1, h1 - 0.22f), col, out); }
    for (float u : { 0.0f, w }) tri(EXT, W(f, u, v0, h0), W(f, u, v1, h1), W(f, u, v0, h1), s.awn, { u > 0 ? f.ux : -f.ux, 0, u > 0 ? f.uz : -f.uz });
    for (float u : { 0.04f, w - 0.04f }) fbox(EXT, f, u - 0.02f, u + 0.02f, v1 + 0.02f, v0, h1 - 0.02f, h1 + 0.02f, IRON);
  }
  // のれんの布は wafu.js が掛ける
  if (s.noren) fbox(EXT, f, c - dw - 0.1f, c + dw + 0.1f, -0.09f, -0.03f, dh - 0.03f, dh + 0.02f, WOOD);
  // 突き出し看板
  fbox(EXT, f, 0.5f, 0.56f, -1.05f, -0.1f, y + 4.52f, y + 4.58f, IRON); fbox(EXT, f, 0.49f, 0.57f, -0.98f, -0.3f, y + 3.86f, y + 4.46f, s.front); fbox(EXT, f, 0.47f, 0.59f, -0.9f, -0.38f, y + 3.94f, y + 4.38f, 0xf4ead2);
  for (float v : { -0.9f, -0.38f }) fbox(EXT, f, 0.52f, 0.54f, v - 0.01f, v + 0.01f, y + 4.46f, y + 4.52f, IRON);
  // 2階: 窓が3つ。奥は見せない
  { vector<Op> ws; for (int i = 0; i < 3; i++) { float u = w * (i + 0.5f) / 3; ws.push_back({ u - 0.6f, u + 0.6f, top + 0.8f, top + 2.3f, 1 }); }
    NOPED = true; wall(f, 0, w, 0, top, SUP, EXT, false, INT, false, ws); NOPED = false; fbox(EXT, f, 0.3f, w - 0.3f, 0.3f, 0.36f, top, e, DARK);
    for (float u : { 0.0f, w - 0.24f }) fbox(EXT, f, u, u + 0.24f, -0.16f, -0.1f, top + 0.02f, e - 0.3f, TIMBER); // 角の付け柱
    fbox(EXT, f, 0, w, -0.2f, -0.1f, e - 0.34f, e - 0.2f, TIMBER); fbox(EXT, f, 0, w, -0.28f, -0.1f, e - 0.2f, e - 0.08f, TIMBER); }
  // 横と裏の壁
  for (int q = 0; q < 2; q++) { float u = q ? w : 0, ex = q ? s.e1 : s.e0, a = q ? u - 0.1f : u, b = q ? u : u - 0.1f;
    if (ex <= 0) { // 通りの角に出ている側: 1階と2階に窓、妻に丸窓、角の付け柱、階の境の帯
      vector<Op> lo, hi; for (float t : { 0.3f, 0.7f }) { float v = d * t; if (s.split > 0 && fabsf(v - s.split) < 1.2f) v = s.split + 1.6f; lo.push_back({ v - 0.7f, v + 0.7f, y + 1.0f, y + 2.8f, 1 }); hi.push_back({ v - 0.6f, v + 0.6f, top + 0.8f, top + 2.3f, 1 }); }
      wall(g, 0, d, u, y, SCH + 0.1f, q ? INT : EXT, q, q ? EXT : INT, !q, lo); wall(g, 0, d, u, top, SUP, q ? INT : EXT, false, q ? EXT : INT, false, hi); fbox(EXT, f, q ? w - 0.36f : 0.3f, q ? w - 0.3f : 0.36f, 0.3f, d - 0.3f, top, e, DARK);
      float o0 = q ? u + 0.1f : u - 0.17f, o1 = o0 + 0.07f; for (float v : { 0.0f, d - 0.24f }) fbox(EXT, f, o0, o1, v, v + 0.24f, y - 0.06f, e - 0.1f, TIMBER);
      fbox(EXT, f, o0, o1 + (q ? 0.04f : 0), 0, d, top - 0.06f, top + 0.1f, TIMBER); if (!q) fbox(EXT, f, o0 - 0.04f, o0, 0, d, top - 0.06f, top + 0.1f, TIMBER); fbox(EXT, f, o0, o1, 0, d, e - 0.2f, e - 0.04f, TIMBER);
      { float sg = q ? 1.0f : -1.0f, wf = u + sg * 0.1f; auto on = [&](float v0, float v1, float t0, float t1, float ya, float yb, unsigned col) { float p = wf + sg * t0, r = wf + sg * t1; fbox(EXT, g, v0, v1, std::min(p, r), std::max(p, r), ya, yb, col); };
        for (int h = 0; h < 2; h++) for (const Op& o : h ? hi : lo) for (int t = -1; t <= 1; t += 2) { float in = (t < 0 ? o.a0 : o.a1) + t * 0.24f, ou = in + t * 0.46f, m0 = std::min(in, ou), m1 = std::max(in, ou); // 鎧戸
          on(m0, m1, 0, 0.05f, o.y0, o.y1, s.front); for (float y1 = o.y0 + 0.12f; y1 < o.y1 - 0.12f; y1 += 0.13f) on(m0 + 0.06f, m1 - 0.06f, 0.05f, 0.075f, y1, y1 + 0.07f, tone(s.front, 1.35f)); }
        int j = 0; for (float y1 = y; y1 < e - 0.7f; y1 += 0.42f, j++) { float a = j % 2 ? 0.58f : 0.38f; unsigned col = tone(TRIM, 0.86f + 0.12f * hsh(j * 7 + q)); on(0.0f, a, 0.02f, 0.1f, y1 + 0.01f, y1 + 0.41f, col); on(d - a, d, 0.02f, 0.1f, y1 + 0.01f, y1 + 0.41f, col); } // 角の石積み
        stones(g, 0.0f, d, wf, wf + sg * 0.1f, y - 0.3f, y + 0.62f, 2, 71 + q); } // 足もとの石積み
      float yo = e + 0.62f * d / 2 * 0.36f; oculus(g, d / 2, yo, 0.42f, q ? u + 0.1f : u - 0.1f, q ? 1.0f : -1.0f);
      fbox(EXT, f, q ? u : u - 0.1f, q ? u + 0.1f : u, 0, d, y - 0.3f, y, STONE);
    } else {
      TAG = TW; fbox(INT, f, a, a + 0.1f, 0.1f, d - 0.1f, y, y + 1.0f, s.wain); TAG = TP; fbox(INT, f, a, a + 0.1f, 0.1f, d - 0.1f, y + 1.0f, top, s.intc); TAG = 0;
      if (ex < d) fbox(EXT, f, b, b + 0.1f, ex, d + 0.1f, y - 0.3f, e, s.wallc); } }
  { float wa = w * 0.27f, wb = w * 0.73f; wall(f, 0, w, d, y, SCH + 0.1f, INT, true, EXT, false, { { wa - 0.7f, wa + 0.7f, y + 1.0f, y + 2.8f, 1 }, { wb - 0.7f, wb + 0.7f, y + 1.0f, y + 2.8f, 1 } }); fbox(EXT, f, 0, w, d, d + 0.1f, top, e, s.wallc);
    for (float u : { wa, wb }) blindWindow(f, u, 0.56f, top + 0.8f, top + 2.3f, d + 0.1f, 1, false); // 裏の壁: 2階の窓、階の境と軒下の帯、石の腰、雨樋
    fbox(EXT, f, 0, w, d + 0.1f, d + 0.18f, top - 0.06f, top + 0.1f, TRIM); fbox(EXT, f, 0, w, d + 0.1f, d + 0.2f, e - 0.34f, e - 0.2f, TRIM); stones(f, 0, w, d + 0.1f, d + 0.2f, y - 0.3f, y + 0.62f, 2, 37 + (int)(f.oz)); fbox(EXT, f, w - 0.2f, w - 0.08f, d + 0.12f, d + 0.24f, y - 0.2f, e - 0.1f, IRON); }
  if (s.split > 0) { wall(f, 0.1f, w - 0.1f, s.split, y, SCH, INT, true, INT, true, { { c - 0.9f, c + 0.9f, y, y + 2.4f, 3 } }); area(f, 0.3f, w - 0.3f, 0.3f, s.split - 0.3f, y); area(f, 0.3f, w - 0.3f, s.split + 0.3f, d - 0.3f, y); }
  else area(f, 0.3f, w - 0.3f, 0.3f, d - 0.3f, y);
  PAPNEG = PAPPOS = 0; TW = 3; TP = 1;
  // 切妻屋根。棟は通りと平行
  float k = 0.62f, Rr = k * d / 2, ov = 0.5f, u0 = s.e0 <= 0 ? -0.35f : 0, u1 = s.e1 <= 0 ? w + 0.35f : w, sl = sqrtf(Rr * Rr + d * d / 4) * (1 + ov / (d / 2));
  for (int q = 0; q < 2; q++) { float ve = q ? d + ov : -ov; float uv[8] = { u0, 0, u1, 0, u1, sl, u0, sl };
    quad(ROOF, W(f, u0, ve, e - ov * k), W(f, u1, ve, e - ov * k), W(f, u1, d / 2, e + Rr), W(f, u0, d / 2, e + Rr), s.roofc, { 0, 1, 0 }, uv);
    fbox(EXT, f, u0, u1, q ? d + ov - 0.06f : -ov - 0.02f, q ? d + ov + 0.02f : -ov + 0.06f, e - ov * k - 0.14f, e - ov * k + 0.02f, TIMBER); }
  fbox(EXT, f, u0, u1, d / 2 - 0.1f, d / 2 + 0.1f, e + Rr - 0.05f, e + Rr + 0.08f, IRON);
  for (int q = 0; q < 2; q++) { float u = q ? w : 0; V3 nh = { q ? f.ux : -f.ux, 0, q ? f.uz : -f.uz }; tri(EXT, W(f, u, 0, e), W(f, u, d, e), W(f, u, d / 2, e + Rr), s.wallc, nh);
    float uo = q ? u1 : u0; for (int t = -1; t <= 1; t += 2) { V3 a = W(f, uo, t < 0 ? -ov : d + ov, e - ov * k), b = W(f, uo, d / 2, e + Rr); quad(EXT, a, b, { b.x, b.y - 0.22f, b.z }, { a.x, a.y - 0.22f, a.z }, TIMBER, nh); } }
  { float u = w * 0.72f, yc = e + Rr * 0.55f, v = d * 0.72f; fbox(EXT, f, u - 0.4f, u + 0.4f, v - 0.32f, v + 0.32f, yc - 0.9f, yc + 1.5f, BRICK); fbox(EXT, f, u - 0.48f, u + 0.48f, v - 0.4f, v + 0.4f, yc + 1.5f, yc + 1.62f, STONE); for (int q = -1; q <= 1; q += 2) fbox(EXT, f, u + q * 0.18f - 0.1f, u + q * 0.18f + 0.1f, v - 0.1f, v + 0.1f, yc + 1.62f, yc + 1.95f, tone(BRICK, 1.15f)); }
  WALLC = PLASTER; INTC = CREAM; WAINC = WOOD; FRAMEC = WOOD;
}

extern "C" {
// 店を1軒足す。build()の前に呼ぶ
EMSCRIPTEN_KEEPALIVE void add_shop(float ox, float oz, float ux, float uz, float vx, float vz, float w, float d, float split, float e0, float e1, int wallc, int front, int awn, int floorc, int intc, int wain, int roofc, int noren) {
  SHOPS.push_back({ { ox, oz, ux, uz, vx, vz }, w, d, split, e0, e1, (unsigned)wallc, (unsigned)front, (unsigned)awn, (unsigned)floorc, (unsigned)intc, (unsigned)wain, (unsigned)roofc, (unsigned)noren });
}
EMSCRIPTEN_KEEPALIVE int build() {
  for (auto& m : M) m = Mesh(); AR.clear(); SO.clear(); FC.clear();
  // 本館(今の洋館のモデル)は x ±19.6、裏の壁 z -65。館内の部屋はその裏へ z -70.4 まで出ているので、回廊の壁と屋根で包む
  static const unsigned RE[12] = { 0x8e3b46, 0x9fc4c8, 0xc3d2dc, 0xf7a8b8, 0x4a6fd6, 0x2f7f7a, 0xb1d0cb, 0x8e2f3c, 0xff9f43, 0xf2c230, 0xc9a86a, 0x7c5cbf }, RW[8] = { 0xb5613f, 0x6f8f6a, 0xd4b57e, 0x6a4a3a, 0xb88a9a, 0x5f7fb0, 0x8a6a4a, 0x9fae5a };
  wing({ { 19.6f, -70.6f, 0, -1, 1, 0 }, 36, 6, 2, false, true, true, -1, C, RE, "mttolmtmolss" });   // 東棟: 私室。南から 談話室・洗面所・洗濯室・個室1・個室2・個室3 / 休憩室・個室4・個室5・個室6・個室7・個室8
  wing({ { -19.6f, -70.6f, 0, -1, -1, 0 }, 24, 4, 2, false, true, true, -1, C, RW, "mllmlsoo" }); // 西棟: 南から 茶の間・客間・試作室・図書室 / 衣装部屋・屋根裏1・屋根裏2・屋根裏3
  // 裏の回廊。u = x + 19.6。1階は本館の左右の部屋(リビング、ダイニングとキッチン)の扉と窓、2階はホールと2階の部屋の窓の所を開ける
  const float U = F0 + SH, d1 = F0 + 2.75f, w0 = F0 + 0.9f, w1 = F0 + 3.1f, r0 = U + 0.75f, r1 = U + 3.05f;
  cloister({ -19.6f, -70.6f, 1, 0, 0, -1 }, 39.2f, 0.6f, 5.6f,
    { { 8.35f, 9.85f, F0, d1, 0 }, { 29.35f, 30.85f, F0, d1, 0 }, { 10.7f, 11.9f, w0, w1, 0.05f }, { 27.3f, 28.5f, w0, w1, 0.05f } },
    { { 18.05f, 21.15f, U + 0.05f, 8.56f, 0.6f }, { 15.3f, 16.5f, r0, 8.56f, 0.6f }, { 22.7f, 23.9f, r0, 8.56f, 0.6f }, { 6.55f, 7.95f, r0, r1, 2.2f }, { 10.15f, 11.55f, r0, r1, 2.2f }, { 27.65f, 29.05f, r0, r1, 2.2f }, { 31.25f, 32.65f, r0, r1, 2.2f } });
  for (const Shop& sh : SHOPS) shop(sh); // 門の外の店
  return untie();
}
EMSCRIPTEN_KEEPALIVE int mesh_n(int i) { return (int)M[i].p.size() / 3; }
EMSCRIPTEN_KEEPALIVE float* mesh_p(int i) { return M[i].p.data(); }
EMSCRIPTEN_KEEPALIVE float* mesh_nm(int i) { return M[i].n.data(); }
EMSCRIPTEN_KEEPALIVE float* mesh_c(int i) { return M[i].c.data(); }
EMSCRIPTEN_KEEPALIVE float* mesh_uv(int i) { return M[i].uv.data(); }
EMSCRIPTEN_KEEPALIVE int area_n() { return (int)AR.size() / 8; }
EMSCRIPTEN_KEEPALIVE float* areas() { return AR.data(); }
EMSCRIPTEN_KEEPALIVE int solid_n() { return (int)SO.size() / 6; }
EMSCRIPTEN_KEEPALIVE float* solids() { return SO.data(); }
}
