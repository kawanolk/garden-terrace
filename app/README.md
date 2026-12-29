# 庭園テラスのアプリ

屋敷を1つの窓で開くWindowsのアプリ。Chromeも開発サーバーも要らない。屋敷の中身は全部exeの中に入っていて、ネットにはつながない。

## 開く

`release/庭園テラス/庭園テラス.exe` をダブルクリックする。`WebView2Loader.dll` と一緒なら、フォルダごと好きな場所へ移せる。

- 描く仕組みは、Windowsに入っている「Microsoft Edge WebView2 ランタイム」を借りる。Windows 11には初めから入っている。
- F11で全画面。P(または「撮る」)でスクリーンショット。保存先は「ピクチャ」の中の「庭園テラス」。
- 設定(読み込み・見回す速さ)は `%LOCALAPPDATA%\maid-garden-terrace` に残る。

## 作り直す

`src` や `public` を直したら、`sh app/build.sh`。20秒ほどで `release/` に次の2つができる(GitHubには入れない)。

- `release/庭園テラス/`: アプリ
- `release/組み込み用/`: ウェブの画面の枠に入れる分

## ほかのアプリに組み込む

### Windowsのアプリの窓の中に入れる

自分の窓(またはパネル)の番号(HWND)を渡して、exeを起動する。枠なしでその中に収まり、広さは勝手に合う。親の窓が閉じると、屋敷も終わる。

```
庭園テラス.exe --parent <窓の番号> --open "time=evening&ui=0" --shots <絵の保存先>
```

- `--open`: 初めの場面。`time` `season` `weather` `load`(normal / fast)と、操作を隠す `ui=0`。
- `--shots`: スクリーンショットの保存先。なければ「ピクチャ」の中。
- 下の表の言葉を、標準入力へ1行に1つ、JSONで送る(文字コードはUTF-8)。知らせは標準出力に、同じ形で出る。開き終わる前に送った言葉は、開いてから効く。
- `--parent` のかわりに `--talk` を付けると、ふつうの窓のまま、言葉のやりとりだけができる。
- 見本: [sample/host.cs](sample/host.cs)

### ウェブの画面に入れる(iframe、Electron、アプリの中のWebViewなど)

`release/組み込み用/` をサーバーかアプリの中に置いて、`index.html` を枠に入れる。ファイルを直接開く形(`file://`)では動かない。

- 枠(iframe)では `postMessage({ garden: '言葉', value: 値 }, '*')` で送り、`message` で受け取る。`allow="clipboard-write; gamepad; fullscreen"` を付ける。`sandbox` を付けるなら `allow-scripts allow-same-origin allow-pointer-lock allow-downloads` が要る。
- 枠を使わないWebViewでは、画面の中で `garden('言葉', 値)` を呼ぶ。
- 初めの場面は、`index.html?time=night&ui=0` のように付ける。
- 見本: [sample/iframe.html](sample/iframe.html)

### 言葉

| 送る言葉 | 値 | すること |
|---|---|---|
| `view` | `lobby` `mansion` `court` `river` `park` `greenhouse` `hall` `upper` `library` `bedroom` `balcony` `town` `market` `street` | その場所へ行く |
| `time` | `morning` `day` `evening` `night` | 時間 |
| `season` | `summer` `autumn` `winter` | 季節 |
| `weather` | `clear` `petal` `rain` `snow` | 天気 |
| `walk` | `true` / `false` | 1人称で歩く / やめる |
| `tour` | `true` / `false` | 自動巡回を始める / 止める |
| `ui` | `true` / `false` | 操作のボタンを見せる / 隠す |
| `shot` | なし | 撮る画面を開く |
| `pause` | `true` / `false` | 描くのを止める / 続ける。画面を隠すときに使うと軽い |
| `saved` | 置き場所の文字(失敗なら空) | `shot` の知らせを受けて、保存した場所を返す(枠だけ) |
| `close` | なし | アプリを終える(exeだけ) |

| 届く知らせ | 中身 | いつ |
|---|---|---|
| `ready` | なし | 開き終わった |
| `shot` | `name`(ファイル名) `data`(絵。`data:image/png` の文字) | 「保存」が押された(枠だけ)。3秒以内に `saved` を返さないと、屋敷がダウンロードとして保存する |
| `saved` | `value`(置き場所。失敗なら `null`) | 絵を保存した(exeだけ) |
| `error` | `value`(わけ) | 開けなかった(exeだけ) |
