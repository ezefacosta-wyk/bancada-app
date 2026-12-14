# Bancada

Juego de armado de motores de moto, pieza por pieza, con sonido sintetizado en tiempo real a partir de la física del motor armado. Web (PC y celular) y Android con el mismo código. Nombre provisorio.

## Jugar

`npm install` y `npm run dev`, o `npm run build` y servir la carpeta `dist/` con cualquier servidor estático. El juego trae:

- **Taller:** 5 pedidos de clientes con potencia mínima y ruido máximo, dinero y nivel (se guarda en el navegador).
- **Armado:** 12 pasos sobre un monocilíndrico de 125 cc en 3D (Three.js, piezas procedurales). Hay que elegir piezas y calibrar: apriete en cruz de la tapa con llave dinamométrica, puesta a punto de la leva, juego de válvulas, surtidor, aceite. Cada error deja un defecto oculto.
- **Banco de pruebas:** sonido en tiempo real (WebAssembly en un AudioWorklet), acelerador, carga de freno, compresímetro. Los defectos se escuchan.
- **Dinamómetro:** curva real de potencia y par calculada por el mismo motor, contra la meta del pedido, con lectura de síntomas.
- **Entrega:** si quedó un defecto que solo se oye, el cliente vuelve y se descuenta del pago. Algunos errores rompen el motor (leva corrida dos dientes, biela en seco a alta rpm).

## Rendimiento gráfico

Arriba a la derecha de la vista 3D se ven los cuadros por segundo y la placa de video que usa el navegador, con un botón de calidad (alta, media, baja) que se recuerda. Si el navegador dibuja por software (SwiftShader o llvmpipe), el juego lo avisa y arranca en calidad baja. En notebooks con dos placas, abrí el navegador con la dedicada (por ejemplo, con PRIME en Linux, o desde la configuración de gráficos de Windows) para que use la NVIDIA.

## Contenido

| Carpeta | Qué hay |
| --- | --- |
| `docs/` | Documento de diseño y listado de piezas y fallas (exportados del documento de trabajo) |
| `diseno/` | Diseños de interfaz (`.dc.html`, del lienzo de diseño): banco de pruebas, banco de armado, dinamómetro y catálogo de piezas |
| `datos/` | Motores, ranuras, piezas, marcas ficticias y las 78 fallas de armado en JSON |
| `src/` | Código del juego: `main.ts` (pantallas y flujo), `game/` (armado, pedidos, estado), `scene/` (3D), `audio/` (sonido y dinamómetro) |
| `public/audio/` | Motor compilado (`motor.wasm`) y su AudioWorklet |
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
