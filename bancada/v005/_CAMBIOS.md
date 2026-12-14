# v005 - Corregir el ruido tipo lluvia del sonido a 70-100% de acelerador

- Fecha: 2026-12-14 13:43
- Version anterior: v004
- Resumen: 0 agregados, 8 modificados, 0 borrados, 21 sin cambios

## Cambios por archivo

| Archivo | Cambio | Detalle | Nota |
|---|---|---|---|
| `datos/fallas.json` | modificado | +79 / -0 lineas | Suma la lista de 11 exigencias |
| `docs/documento-de-diseno.md` | modificado | +4 / -4 lineas | Regla de desgaste: las fallas vienen del armado o de exigir el motor de más |
| `docs/piezas-y-fallas.md` | modificado | +19 / -1 lineas | Nueva sección Fallas por exigencia (11 filas) y regla: el tiempo no desgasta nada |
| `prueba-sonido/motor.wasm` | modificado | binario | Recompilado con la corrección del ruido |
| `scripts/verificar-datos.ts` | modificado | +3 / -2 lineas | Verifica ids únicos de exigencias |
| `sim/puente/motor.cpp` | modificado | +20 / -11 lineas | Corte de encendido por ciclo entero, turbulencia del escape filtrada y admisión solo en su carrera: se va el ruido tipo lluvia a 70-100% de acelerador |
| `src/game/datos.ts` | modificado | +2 / -1 lineas | Exporta las exigencias |
| `src/game/tipos.ts` | modificado | +9 / -0 lineas | Tipo Exigencia |

## Contenido actual de esta carpeta (tras cerrar v006)

Se conservan solo los archivos que cambiaron o se borraron en v006. El resto paso a v006 sin cambios (23 archivos).

- `prueba-sonido/app.js` (modificado en v006)
- `prueba-sonido/index.html` (modificado en v006)
- `prueba-sonido/motor.wasm` (modificado en v006)
- `prueba-sonido/procesador.js` (modificado en v006)
- `sim/README.md` (modificado en v006)
- `sim/puente/motor.cpp` (modificado en v006)
