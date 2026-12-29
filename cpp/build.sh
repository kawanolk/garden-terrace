#!/bin/sh
# C++をWebAssemblyにして src/wasm/estate.mjs へ書き出す。使い方: sh cpp/build.sh
cd "$(dirname "$0")/.." && mkdir -p src/wasm
E="$(pwd -W 2>/dev/null || pwd)/.tools/emsdk"
export EMSDK="$E" EM_CONFIG="$E/.emscripten" EMSDK_NODE="$E/node/24.19.0_64bit/bin/node.exe" EMSDK_PYTHON="$E/python/3.13.3_64bit/python.exe"
"$E/upstream/emscripten/em++.exe" -O2 -std=c++17 cpp/estate.cpp -o src/wasm/estate.mjs -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker -sSINGLE_FILE -sALLOW_MEMORY_GROWTH -sEXPORTED_RUNTIME_METHODS=HEAPF32
