#!/bin/sh
# Rebuilds ../firing-order.wasm. Needs Emscripten (tested with 7.0.5).
cd "$(dirname "$0")" || exit 1
em++ -O3 -std=c++17 -fno-exceptions -fno-rtti bridge.cpp -o ../firing-order.wasm \
  --no-entry -sSTANDALONE_WASM -sFILESYSTEM=0 -sINITIAL_MEMORY=8MB -sALLOW_MEMORY_GROWTH=1 -sERROR_ON_UNDEFINED_SYMBOLS=0 -Wl,--strip-debug
