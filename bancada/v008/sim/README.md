# Simulación y sonido

## Estado de la fase 0 (prueba técnica)

La cadena de audio completa funciona en el navegador, también dentro del visor de páginas de claude.ai:

```
motor en C++  →  WebAssembly (51 KB, sin importaciones)  →  AudioWorklet  →  parlantes
                                     ↑ acelerador, encendido, piezas       ↓ rpm, par, potencia, temperatura, carga de CPU
```

**El motor todavía no es engine-sim.** No se pudo bajar engine-sim desde el entorno de trabajo; para eso hace falta un fork en la cuenta del proyecto. Mientras tanto, `puente/motor.cpp` es un **sintetizador físico provisorio** de un monocilíndrico 4T de 125 cc:

- cigüeñal con inercia, fricción, bombeo y un pulso de par por ciclo de 720°;
- llenado del cilindro según acelerador, rpm y una curva de eficiencia con pico definido por el árbol de levas;
- el sonido nace en la apertura de la válvula de escape: un pulso de presión entra en una guía de onda con el largo real del colector y sale por un filtro según el silenciador;
- corte de encendido, motor de arranque y variación entre ciclos.

## Interfaz del motor (`motor_*`)

| Función | Qué hace |
| --- | --- |
| `motor_iniciar(fs)` | Reinicia el motor a la frecuencia de muestreo dada |
| `motor_configurar(cc, compresión, rpmPico, largoColector, silenciador, masaVolante)` | Aplica las piezas |
| `motor_encender(1/0)`, `motor_acelerar(0..1)` | Encendido y acelerador |
| `motor_freno(0..1)` | Carga del freno del banco (par proporcional a rpm²) |
| `motor_fijar_rpm(rpm)` | Dinamómetro: sostiene las rpm (0 = libre) |
| `motor_defecto(tipo, 0..1)`, `motor_limpiar_defectos()` | Defectos ocultos con efecto en par y sonido |
| `motor_generar(n)` | Genera hasta 128 muestras y devuelve su dirección |
| `motor_rpm()`, `motor_par()`, `motor_potencia_hp()`, `motor_temperatura()`, `motor_en_corte()`, `motor_compresion_psi()` | Telemetría y mediciones |

El silenciador cambia la respiración del motor (original −4 %, directo +3 %) y la compresión cambia la eficiencia (relación / 9,5 elevada a 0,35).

Defectos: 0 fuga de compresión (soplido, −22 % de par), 1 fuga en el escape (chistido), 2 juego de válvulas grande (tictac), 3 golpe de biela (golpe que crece con las rpm), 4 mezcla pobre (cae la potencia arriba de 7.000 rpm, salta explosiones, sube la temperatura), 5 encendido atrasado (−18 % de par, escape más caliente), 6 detonación (cascabeleo a plena carga y pocas rpm), 7 cadena floja (matraca en ralentí). Cada uno se verificó midiendo su banda de frecuencia contra el motor sano.

Las funciones `motor_*` (en C) son la interfaz que va a implementar el puente a engine-sim, para que el juego no cambie cuando se reemplace.

## Resultados medidos

| Medición | Resultado |
| --- | --- |
| Potencia máxima en el dinamómetro | 12,3 HP a 10.000 rpm |
| Ralentí | unas 1.430 rpm |
| Carga de CPU en el navegador (calidad 2) | menos de 1 % |
| Carga de CPU en el navegador (calidad 64) | 2 a 8 % |
| Tamaño del módulo WebAssembly | 51 KB |

Pendiente: medir en un celular de gama media con la página `prueba-sonido/`, y repetir todo con engine-sim, que va a pesar bastante más que este modelo.

## Cómo compilar

```
sh sim/compilar.sh
./sim/prueba_nativa motor.wav   # escena de audio, curva de dinamómetro y rendimiento
```

Para probar la página localmente: servir la carpeta `prueba-sonido/` con cualquier servidor estático (por ejemplo `python3 -m http.server`) y abrir `index.html`.

## Plan para engine-sim

1. Hacer un fork de `AngeTheGreat/engine-sim` en la cuenta del proyecto, conservando su aviso de copyright y licencia (MIT).
2. Compilar solo el núcleo de simulación y el sintetizador de audio, sin la interfaz gráfica ni el lenguaje de scripts; los motores se arman desde C++ con los datos de las piezas.
3. Implementar las funciones `motor_*` de `puente/` sobre engine-sim.
4. Repetir las mediciones de carga de CPU en PC y en celular.

## Licencia

engine-sim se usa bajo licencia MIT. El aviso de copyright de Ange Yaghi va en los créditos del juego y en este repositorio. No se usa el nombre "Engine Simulator" para promocionar el juego.
