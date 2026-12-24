#!/bin/sh
# Build viewer/strength.wasm (and strength-plain.wasm, without SIMD, for older browsers) from viewer/strength.cpp.
#
#     pip install ziglang && sh tools/build_wasm.sh          (after changing strength.cpp; then node tools/strength_test.js)
#
# Zig is only used as a C++ compiler here (clang, with everything WebAssembly needs in one download). The two files are kept
# in the repository, so nobody needs it to use or serve the site.
set -e
cd "$(dirname "$0")/../viewer"
for one in "strength generic+simd128" "strength-plain generic"; do
  set -- $one
  ${PYTHON:-python3} -m ziglang c++ -target wasm32-freestanding -mcpu="$2" -O3 -ffast-math -fno-finite-math-only -fno-exceptions -fno-rtti -nostdlib -Wall \
    -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -Wl,--export=__heap_base -o "$1.wasm" strength.cpp
  chmod 644 "$1.wasm"; ls -l "$1.wasm"
done
