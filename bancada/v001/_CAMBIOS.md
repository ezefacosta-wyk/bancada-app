# v001 - Base del proyecto: documento de diseño, diseños de interfaz, datos de piezas y fallas, esqueleto web

- Fecha: 2026-12-14 11:03
- Version anterior: (ninguna)
- Resumen: 20 agregados, 0 modificados, 0 borrados, 0 sin cambios

## Cambios por archivo

| Archivo | Cambio | Detalle | Nota |
|---|---|---|---|
| `.gitignore` | agregado |  |  |
| `README.md` | agregado |  |  |
| `datos/fallas.json` | agregado |  | Las 78 fallas generadas desde piezas-y-fallas.md |
| `datos/motores.json` | agregado |  | Los 9 motores de moto del lanzamiento |
| `datos/piezas.json` | agregado |  | Ranuras, marcas ficticias y las 12 piezas del catálogo |
| `diseno/banco-de-pruebas-taller.dc.html` | agregado |  | Banco de pruebas, estilo Taller elegido, motor redibujado |
| `diseno/banco-de-pruebas-tecnico.dc.html` | agregado |  | Banco de pruebas, estilo Maqueta técnica (referencia) |
| `diseno/catalogo-de-piezas.dc.html` | agregado |  | Catálogo de 12 piezas ilustradas |
| `docs/documento-de-diseno.md` | agregado |  | Documento de diseño exportado (concepto, bucle, economía, plataformas, arquitectura, MVP, métricas) |
| `docs/piezas-y-fallas.md` | agregado |  | Listado de 78 piezas y ajustes en 10 sistemas con su falla y gravedad |
| `index.html` | agregado |  |  |
| `package-lock.json` | agregado |  |  |
| `package.json` | agregado |  | Dependencias: Vite, TypeScript, Three.js, Zustand |
| `scripts/verificar-datos.ts` | agregado |  | Chequeo de ids únicos y referencias |
| `sim/README.md` | agregado |  | Plan de integración de engine-sim (MIT) |
| `src/game/datos.ts` | agregado |  | Carga de los JSON de datos |
| `src/game/tipos.ts` | agregado |  | Tipos de motor, pieza, falla y defecto oculto |
| `src/main.ts` | agregado |  | Entrada provisoria que muestra los datos cargados |
| `tsconfig.json` | agregado |  |  |
| `vite.config.ts` | agregado |  |  |

## Contenido actual de esta carpeta (tras cerrar v002)

Se conservan solo los archivos que cambiaron o se borraron en v002. El resto paso a v002 sin cambios (19 archivos).

- `README.md` (modificado en v002)
