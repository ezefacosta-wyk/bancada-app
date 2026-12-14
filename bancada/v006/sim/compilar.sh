#!/usr/bin/env sh
# Compila el motor a WebAssembly y la prueba nativa.
# Requisitos: g++ (prueba nativa) y Zig como compilador de C++ a WebAssembly:
#   pip install ziglang     (o Zig instalado: cambiar "python3 -m ziglang" por "zig")
set -e
cd "$(dirname "$0")"

python3 -m ziglang c++ -target wasm32-wasi -O3 -g0 -mexec-model=reactor \
  -fno-exceptions -fno-rtti -Wl,--export-dynamic -Wl,--strip-all \
  -o ../prueba-sonido/motor.wasm puente/motor.cpp
echo "WebAssembly: ../prueba-sonido/motor.wasm"

g++ -O2 -std=c++17 -o prueba_nativa puente/prueba_nativa.cpp puente/motor.cpp
echo "Prueba nativa: ./prueba_nativa salida.wav"
