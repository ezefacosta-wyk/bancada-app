# Simulación y sonido

El sonido sale de **engine-sim** de Ange Yaghi (AngeTheGreat), licencia MIT, compilado a WebAssembly con Emscripten y ejecutado dentro de un `AudioWorklet`.

## Plan (fase 0, prueba técnica)

1. Traer engine-sim como submódulo o copia en `sim/engine-sim/`, conservando su aviso de copyright y licencia.
2. Escribir un puente C++ mínimo (`sim/puente/`) que exponga: cargar definición de motor, encendido, acelerador, marcha, y pedir N muestras de audio más la telemetría (rpm, par, temperatura, caudal de aire).
3. Compilar a `.wasm` y cargarlo dentro del worklet (`src/audio/`), sin `SharedArrayBuffer` al principio: los mensajes viajan por `MessagePort`.
4. Medir en un celular de gama media: la meta es audio sin cortes en calidad Media.

## Licencia

engine-sim se usa bajo licencia MIT. El aviso de copyright de Ange Yaghi va en los créditos del juego y en este repositorio. No se usa el nombre "Engine Simulator" para promocionar el juego.
