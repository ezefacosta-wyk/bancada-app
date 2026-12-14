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
