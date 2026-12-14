# Bancada

Juego de armado de motores de moto, pieza por pieza, con sonido sintetizado en tiempo real a partir de la física del motor armado. Web (PC y celular) y Android con el mismo código. Nombre provisorio.

## Contenido

| Carpeta | Qué hay |
| --- | --- |
| `docs/` | Documento de diseño y listado de piezas y fallas (exportados del documento de trabajo) |
| `diseno/` | Diseños de interfaz (`.dc.html`, del lienzo de diseño): banco de pruebas, banco de armado, dinamómetro y catálogo de piezas |
| `datos/` | Motores, ranuras, piezas, marcas ficticias y las 78 fallas de armado en JSON |
| `src/` | Código TypeScript del juego (por ahora, tipos y carga de datos) |
| `sim/` | Sintetizador provisorio en C++ (WebAssembly), compilación y plan para engine-sim |
| `prueba-sonido/` | Página de prueba de sonido: motor en tiempo real, controles y carga de CPU |
| `scripts/` | Verificación de datos |

## Uso

```
npm install
npm run dev              # servidor local
npm run verificar-datos  # ids únicos y referencias válidas
```

## Stack

TypeScript + Vite, Three.js para 3D, engine-sim (C++ a WebAssembly) en un AudioWorklet, Firebase para cuenta y hosting, Capacitor para Android.
