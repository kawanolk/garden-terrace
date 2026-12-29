# 庭園テラス

洋風の屋敷と庭、門の外の街を、ひと続きで歩ける3D。ブラウザでも、Windowsのアプリとしても動きます。
three.js と C++(WebAssembly)で作っています。

*A walkable anime-style Western mansion, garden and town, built with three.js and C++ (WebAssembly).*

![門の前から見た屋敷](docs/gate.jpg)

| | |
|---|---|
| ![玄関ホール](docs/hall.jpg) 玄関ホール | ![店の通り](docs/street.jpg) 店の通り |
| ![夕方の池](docs/evening.jpg) 夕方の池と裏の棟 | ![夜の屋敷](docs/night.jpg) 夜 |
| ![雪の日](docs/winter.jpg) 雪の日 | ![温室](docs/greenhouse.jpg) 温室 |

## できること

- **歩く**: 1人称で、屋敷の1階と2階、裏の棟、庭、温室、市場、店の通りを、切り替えなしで歩けます。空から見る自由視点と、自動の巡回もあります。
- **時間・季節・天気**: 朝・昼・夕・夜、初夏・秋・冬、晴れ・花びら・雨・雪。
- **撮る**: その場でスクリーンショットを撮り、印とひとことを付けて残せます。
- **組み込む**: ほかのアプリの窓やウェブの画面の中に入れて、外から動かせます([app/README.md](app/README.md))。

## 入っていない物

この公開版には、**模型(`.glb`)と、個室の中身、住人は入っていません**。家具、庭木、噴水の石、小物などが模型です。
入っていない模型は飛ばして開くので、このままでも動きます。上の絵も、模型なしで撮った物です。

自分の模型を使うときは、`public/models/` に置いてください。ファイルの名前と仕上がりの大きさは、[src/props.js](src/props.js) の `PROPS` にあります(`file`、なければ `id` が名前。模型の正面は+X向き)。

## 動かす

[Node.js](https://nodejs.org/) 22.12以上が要ります。

```sh
npm ci
npm run dev
```

`http://localhost:5173/` を開きます。組み立てた物は `npm run build` で `dist/` にできます。`dist/` は、ファイルを直接開く形では動かないので、サーバーに置いてください。

重い計算を手分けする「はやい」読み込みもあります。画面の「設定」で切り替えられます。

## 操作

| すること | キーボードとマウス | ゲームパッド |
|---|---|---|
| 歩く | W A S D | 左スティック |
| 見回す | 画面をクリックしてからマウス(Escで戻る) | 右スティック |
| 走る | Shift | L1 |
| 跳ぶ / しゃがむ | Space / C | A / B |
| 座る・立つ | E | X |
| 寄って見る | 右クリック | L2 |
| 自由視点 | F(上へ E・Space、下へ Q・Shift、ホイールで速さ) | |
| 撮る | P | |
| 操作を隠す | H | |

スマホでは、左下のつまみで歩き、画面をなぞって見回します。

## Windowsのアプリにする

[Rust](https://rustup.rs/) のGNU版(`x86_64-pc-windows-gnu`)と、Git Bash などの `sh` が要ります。

```sh
npm ci
sh app/build.sh
```

`release/庭園テラス/` に、`庭園テラス.exe` と `WebView2Loader.dll` ができます。描く仕組みは、Windowsに入っている WebView2 を使います。
使い方と組み込み方は [app/README.md](app/README.md) にあります。

## 作り

| 場所 | 中身 |
|---|---|
| `src/` | 画面。屋敷の正面・庭・水・空・街・光など。形のほとんどをコードで組む |
| `cpp/` | 裏の棟・回廊・店の形と、歩ける範囲の計算(C++)。`src/wasm/estate.mjs` に組み立て済み |
| `public/stuff/` | 石・瓦・床の絵。`tools/matsynth` で作った物 |
| `app/` | Windowsのアプリ(Rust)と、組み込みの見本 |
| `tools/` | 確かめる道具(`same.mjs` は2つの読み込み方の見比べ、`app.mjs` はアプリの通し確認) |

- C++を直したとき: [Emscripten](https://emscripten.org/) を `.tools/emsdk` に入れて `sh cpp/build.sh`。
- 石や瓦の絵を作り直すとき: `cd tools/matsynth && cargo run --release`。

## ライセンス

ここにあるプログラムと絵は、[MITライセンス](LICENSE)です。だれでも無料で、使う・直す・配る・商品に入れることができます。写しを配るときは、`LICENSE` の文を一緒に入れてください。動作の保証はありません。

ここに入っていない物(模型、個室の中身、住人)は、このライセンスの対象ではありません。

使っている部品には、それぞれのライセンスがあります。

| 部品 | ライセンス |
|---|---|
| [three.js](https://threejs.org/)、[Vite](https://vite.dev/) | MIT |
| [Emscripten](https://emscripten.org/)(`src/wasm/estate.mjs` に、動かすための部分が入っている) | MIT または NCSA |
| [wry](https://github.com/tauri-apps/wry)(Windowsのアプリ) | Apache-2.0 または MIT |
| [tao](https://github.com/tauri-apps/tao)(Windowsのアプリ) | Apache-2.0 |
| [Matsynth](https://github.com/xirtus/Matsynth)(石・瓦・床の絵を作る道具。ここには入っておらず、作るときに取り寄せる) | MPL-2.0 |
