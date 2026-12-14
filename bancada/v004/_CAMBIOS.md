# v004 - Fase 0: sintetizador provisorio en WebAssembly y página de prueba de sonido

- Fecha: 2026-12-14 11:22
- Version anterior: v003
- Resumen: 7 agregados, 2 modificados, 0 borrados, 20 sin cambios

## Cambios por archivo

| Archivo | Cambio | Detalle | Nota |
|---|---|---|---|
| `prueba-sonido/app.js` | agregado |  | AudioContext, carga del worklet y del wasm, controles y telemetría |
| `prueba-sonido/index.html` | agregado |  | Página de prueba con controles de acelerador, piezas y calidad |
| `prueba-sonido/motor.wasm` | agregado |  | Motor compilado (51 KB, sin importaciones) |
| `prueba-sonido/procesador.js` | agregado |  | AudioWorklet que ejecuta el motor y mide la carga de CPU |
| `sim/compilar.sh` | agregado |  | Compila a WebAssembly con Zig y la prueba nativa con g++ |
| `sim/puente/motor.cpp` | agregado |  | Sintetizador físico provisorio de un monocilíndrico 125 cc con la interfaz motor_* que después implementará engine-sim |
| `sim/puente/prueba_nativa.cpp` | agregado |  | Prueba nativa: WAV de arranque y aceleraciones, curva de dinamómetro y rendimiento |
| `README.md` | modificado | +2 / -1 lineas | La tabla de carpetas suma la prueba de sonido |
| `sim/README.md` | modificado | +43 / -6 lineas | Estado de la fase 0, resultados medidos y plan para engine-sim |
