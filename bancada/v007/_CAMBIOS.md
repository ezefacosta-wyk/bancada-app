# v007 - Juego web jugable (MVP): motor en 3D, armado con calibraciones, banco de pruebas con sonido, dinamómetro y pedidos

- Fecha: 2026-12-14 14:10
- Version anterior: v006
- Resumen: 10 agregados, 7 modificados, 0 borrados, 22 sin cambios

## Cambios por archivo

| Archivo | Cambio | Detalle | Nota |
|---|---|---|---|
| `public/audio/motor.wasm` | agregado |  | Motor con efecto de silenciador y compresión |
| `public/audio/procesador-motor.js` | agregado |  | AudioWorklet del juego (rpm fijas y limpieza de defectos) |
| `src/audio/motor-audio.ts` | agregado |  | Audio en vivo y curva de dinamómetro con una segunda instancia del motor |
| `src/estilos.css` | agregado |  | Estilo Taller, adaptado a celular |
| `src/game/armado.ts` | agregado |  | 12 pasos de armado con elecciones, calibraciones y conversión de errores en defectos ocultos |
| `src/game/estado.ts` | agregado |  | Partida guardada en el navegador |
| `src/game/pedidos.ts` | agregado |  | 5 pedidos calibrados con el dinamómetro |
| `src/scene/escena.ts` | agregado |  | Escena 3D: luces, reflejos, cámara orbital, colocación animada, selección y vibración |
| `src/scene/modelo-motor.ts` | agregado |  | Motor 125 cc procedural en 13 piezas con materiales metálicos |
| `src/vite-env.d.ts` | agregado |  | Tipos de Vite |
| `README.md` | modificado | +12 / -1 lineas | Cómo jugar y estructura del código |
| `index.html` | modificado | +10 / -1 lineas | Página del juego |
| `prueba-sonido/motor.wasm` | modificado | binario | Recompilado |
| `sim/README.md` | modificado | +2 / -0 lineas | Efecto de silenciador y compresión |
| `sim/puente/motor.cpp` | modificado | +7 / -2 lineas | El silenciador cambia la respiración y la compresión la eficiencia |
| `src/main.ts` | modificado | +618 / -13 lineas | Pantallas y flujo: taller, armado paso a paso, banco de pruebas, dinamómetro y entrega con reclamos |
| `vite.config.ts` | modificado | +7 / -0 lineas | Rutas relativas y Three.js en archivo propio |

## Contenido actual de esta carpeta (tras cerrar v008)

Se conservan solo los archivos que cambiaron o se borraron en v008. El resto paso a v008 sin cambios (35 archivos).

- `README.md` (modificado en v008)
- `src/estilos.css` (modificado en v008)
- `src/main.ts` (modificado en v008)
- `src/scene/escena.ts` (modificado en v008)
