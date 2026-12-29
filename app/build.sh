#!/bin/sh
# アプリを組み立てる。使い方: sh app/build.sh
# できる物: release/庭園テラス/(exe と WebView2Loader.dll。2つを一緒に置く)と、release/組み込み用/(ウェブの画面の枠に入れる分)
set -e
cd "$(dirname "$0")/.."
npx vite build
npx vite build --outDir release/組み込み用 --emptyOutDir > /dev/null
# RustのGNU版には、Windowsの部品をつなぐ道具(dlltool)が足りないので、Rustに付いてくるLLVMの物を使う。つなぎ役(リンカ)もLLVMの物にそろえる。GNUの物だと、できたexeが開いた瞬間に落ちる
export PATH="$PWD/.tools/bin:$HOME/.cargo/bin:$PATH"
mkdir -p .tools/bin
cp "$(rustc --print sysroot | tr '\\' '/')/lib/rustlib/x86_64-pc-windows-gnu/bin/llvm-ar.exe" .tools/bin/dlltool.exe
(cd app && cargo rustc --release -- -Clinker=rust-lld -Clinker-flavor=ld.lld -Clink-self-contained=yes)
out="release/庭園テラス"
mkdir -p "$out"
cp .tools/app/release/maid-garden.exe "$out/庭園テラス.exe"
cp "$(ls -t .tools/app/release/build/*/*/out/x64/WebView2Loader.dll .tools/app/release/build/*/out/x64/WebView2Loader.dll 2>/dev/null | head -1)" "$out/"
ls -la "$out"
