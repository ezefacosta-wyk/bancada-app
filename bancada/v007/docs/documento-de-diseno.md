# Bancada: documento base del juego

Dec 14, 2026 · @Ezequiel

## Concepto y pilares

Bancada (nombre provisorio, falta verificar marca registrada) es un juego de armado de motores de moto, pieza por pieza, donde el sonido se sintetiza en tiempo real a partir de la física del motor que armó el jugador. Se juega en el navegador (PC) y en Android, con el mismo código y el mismo progreso.

**Propuesta de valor:** nadie combina hoy el armado táctil estilo simulador de mecánico con sonido sintetizado por física. Los ports de engine-sim no tienen armado, y los simuladores de mecánico usan sonido grabado y genérico. El foco inicial son las motos, un nicho casi vacío.

**Pilares de diseño**

1. **Cada pieza se escucha.** Cambiar el escape, el árbol de levas o el carburador cambia el sonido de forma audible. Si una pieza no cambia ni el sonido ni el número del dinamómetro, no entra al juego.
2. **Armado con las manos.** Arrastrar, encastrar y ajustar en orden. Es satisfactorio, no tedioso: entre 2 y 5 minutos por motor.
3. **Progresión con objetivos.** Siempre hay una meta siguiente: potencia, eficiencia, tiempo en el cuarto de milla o un pedido de cliente.
4. **Compartible.** Con un toque se exporta un clip de 15 segundos del motor sonando, listo para TikTok o Shorts.
5. **Monetización que no castiga.** Anuncios con recompensa elegidos por el jugador, nada de anuncios forzados en el medio del armado.

**Público:** fanáticos de motos y autos de 14 a 40 años, el público de Car Mechanic Simulator y de los videos de AngeTheGreat. Idiomas iniciales: español e inglés.

## Bucle principal

Una vuelta completa dura entre 3 y 6 minutos: el jugador elige una meta, arma, arranca, mide y cobra. Lo que cobra se convierte en piezas para la meta siguiente.

*Diagram: Cada vuelta termina en piezas nuevas y una meta más difícil (bucle principal · 6 pasos, 1 decisión)*

Si el motor no cumple la meta, se vuelve a cambiar piezas; ese ensayo y error, escuchando cada cambio, es la parte divertida. Los anuncios aparecen solo como ofertas al cobrar y al comprar, nunca a mitad del ciclo.

## Contenido: motores, piezas y marcas

El lanzamiento trae 9 motores de moto, del ciclomotor de 50cc al tetracilíndrico de alto régimen. Los autos quedan para una expansión posterior.

| # | Motor | Cilindrada | Carácter del sonido | Desbloqueo |
| --- | --- | --- | --- | --- |
| 1 | Monocilíndrico 2T | 50 cc | Agudo, chillón, humo | Inicio (tutorial) |
| 2 | Monocilíndrico 4T de calle | 125 cc | Golpe parejo, áspero | Nivel 2 |
| 3 | Monocilíndrico 4T de cross | 250 cc | Seco, explosivo | Nivel 4 |
| 4 | Bicilíndrico paralelo | 400 cc | Ronroneo regular | Nivel 6 |
| 5 | V-twin 45° custom | 1200 cc | Ralentí irregular "papa-papa" | Nivel 9 |
| 6 | V-twin 90° deportivo | 900 cc | Grave y redondo | Nivel 12 |
| 7 | Tricilíndrico en línea | 800 cc | Aullido metálico | Nivel 15 |
| 8 | Bóxer bicilíndrico | 1000 cc | Pulso grave y lateral | Nivel 18 |
| 9 | Tetracilíndrico en línea | 600 cc | Grito a 15.000 rpm | Nivel 22 |

**Ranuras de piezas.** Cada motor tiene las mismas ranuras. Cada pieza modifica parámetros concretos de la simulación, así que se nota en el sonido y en el dinamómetro.

| Ranura | Qué cambia en la simulación | Qué se escucha o se ve |
| --- | --- | --- |
| Cilindro y pistón | Diámetro, relación de compresión | Más potencia; riesgo de detonación |
| Cigüeñal y biela | Carrera, masa rotante | Par bajo contra régimen alto |
| Árbol de levas | Alzada, duración, cruce | Ralentí irregular, rango de rpm |
| Culata | 2 o 4 válvulas, caudal de puertos | Respiración a alto régimen |
| Admisión | Diámetro de carburador o cuerpo de mariposa, filtro | Ruido de aspiración, respuesta |
| Colector de escape | Largo y diámetro de los tubos | Timbre y punto de mayor par |
| Silenciador | Original, deportivo o directo | Volumen y grave; petardeo |
| Encendido | Avance, límite de corte | Corte de inyección audible |
| Volante de inercia | Masa | Respuesta al acelerar y desacelerar |
| Caja y embrague | Relaciones de marcha | Tiempos en cuarto de milla |
| Refrigeración | Aire o líquido, temperatura | Fiabilidad en el dinamómetro |

**Rarezas:** común, reforzada, competición y prototipo. Una pieza mejor no siempre es mejor: un árbol de competición arruina el ralentí de un motor de calle. Ese equilibrio es el corazón del juego.

**Marcas ficticias.** Seis fabricantes inventados, cada uno con personalidad propia (económica, confiable, de competición, vintage, artesanal, experimental). Nombres de trabajo, todos a verificar contra registros de marcas antes de usarlos: Cardán, Pampa Moto, Ruta 40 Parts, Brennwerk, Kiyomi y Vulcano Racing.

**Regla de copyright:** ninguna pieza copia la forma reconocible de un producto real (tapas de válvulas con formas registradas, logos, tipografías de marca). Los motores son tipos genéricos, no modelos comerciales.

## Simulación y sonido

El sonido sale de la simulación física de engine-sim (C++, licencia MIT), compilada a WebAssembly y ejecutada en el hilo de audio del navegador. No hay grabaciones de motores reales: eso evita licencias de sonido y hace que cada combinación de piezas suene distinta.

**Cómo se conecta con el juego**

1. El jugador termina de armar un motor. Cada pieza aporta valores (diámetro, carrera, perfil de levas, largo de colector, etc.).
2. Un traductor convierte el conjunto de piezas en una definición de motor que entiende el simulador.
3. El simulador corre dentro de un AudioWorklet y genera muestras de audio a 44,1 kHz, a partir de los pulsos de escape simulados.
4. La interfaz manda acelerador, marcha y encendido al simulador por mensajes, y recibe a 30 Hz las rpm, el par, la temperatura y el caudal de aire para el tacómetro y el dinamómetro.

**Niveles de calidad.** La simulación consume mucha CPU. Se ofrecen tres niveles que bajan la frecuencia interna de simulación y la cantidad de cilindros simulados con detalle: Alta (PC), Media (celulares de gama media) y Baja (celulares de entrada). La configuración se elige sola en el primer arranque con una prueba corta de rendimiento.

**Dinamómetro.** Se calcula con la misma simulación: barrido de 1.000 rpm hasta el corte, curva de potencia y par, y una nota de eficiencia. Así los números del juego y el sonido nunca se contradicen.

**Licencia.** La licencia MIT permite uso comercial. Exige incluir el aviso de copyright de Ange Yaghi en los créditos y en el repositorio. No se usa el nombre "Engine Simulator" ni la marca de AngeTheGreat para promocionar el juego.

**Pregunta abierta:** falta medir si un celular de gama media argentino (por ejemplo, de 4 GB de RAM) sostiene la calidad Media sin cortes de audio. Es la primera prueba técnica del MVP.

## Progresión y modos de juego

El jugador sube de nivel de taller con experiencia y gana dinero con cada trabajo. El nivel desbloquea motores y el dinero compra piezas.

**Modos**

| Modo | Qué hace el jugador | Para qué sirve | Disponible |
| --- | --- | --- | --- |
| Pedidos del taller | Arma un motor que cumpla lo que pide un cliente ("125 cc, más de 14 HP, que no supere 95 dB") | Fuente principal de dinero y experiencia | Desde el inicio |
| Certificación | Lleva un motor a una meta de potencia y eficiencia en el dinamómetro | Desbloquea el motor siguiente | Desde el inicio |
| Banco libre (sandbox) | Arma lo que quiera con las piezas que tiene | Experimentar, crear clips para compartir | Tras el tutorial |
| Cuarto de milla | Corre su motor en una prueba de 400 m contra un fantasma | Ranking semanal, desafío diario | Nivel 5 |
| Desafío del día | Una restricción rara ("solo piezas comunes", "el monocilíndrico más ruidoso") | Motivo para volver cada día | Nivel 3 |
| Garaje | Exhibe sus motores, escucha y compara | Colección y orgullo | Desde el inicio |
| Pedidos de reparación | Recibe un motor armado con fallas escondidas, las diagnostica por el sonido y con herramientas, y las corrige | Ingreso extra y práctica de diagnóstico; usa las fallas de la pestaña Piezas y fallas. Cobra más cuanto menos piezas desarme | Nivel 6 |

**Curva de progresión**

- Los primeros 10 minutos: tutorial con el 50 cc, primer arranque antes del minuto 2 y primer pedido cobrado antes del minuto 6.
- Primera semana: niveles 1 a 9, cinco motores desbloqueados.
- Primer mes: los 9 motores; a partir de ahí el juego vive de los desafíos diarios, el ranking y las piezas de rareza alta.

**Desgaste.** Las piezas no se gastan con el tiempo ni pierden valor. Las fallas nacen de errores de armado o de calibración, o de exigir el motor de más, y la dificultad viene de cumplir metas que se contradicen (potencia contra ruido, rendimiento contra ralentí).

Listado completo de piezas, pasos de armado y fallas: Piezas y fallas

**Compartir clips.** Botón en el banco y en el dinamómetro: graba 15 segundos de audio con la vista 3D, agrega la ficha del motor y una marca de agua con el nombre del juego, y abre el menú de compartir del sistema.

## Economía y monetización

El modelo es híbrido: anuncios con recompensa que el jugador elige ver, más compras pequeñas. La meta es un ARPDAU de USD 0,15 o más, contra USD 0,01–0,05 de un juego solo con anuncios.

**Monedas.** Una sola moneda blanda (dinero del taller) y experiencia. No hay moneda premium: las compras se pagan directo, sin gemas intermedias. Es más simple y más transparente.

**Anuncios con recompensa**

| Ubicación | Qué recibe el jugador | Límite |
| --- | --- | --- |
| Probar una pieza bloqueada | 24 horas de uso de esa pieza | 3 por día |
| Duplicar el pago de un pedido | El doble de dinero de ese pedido | 1 por pedido |
| Reintento del cuarto de milla | Un intento extra en el ranking semanal | 2 por día |
| Caja de piezas diaria | Una pieza aleatoria de rareza común o reforzada | 1 por día |
| Armado automático | El motor se arma solo (para quien ya lo armó a mano antes) | Sin límite |

**Anuncios intersticiales.** Solo en web y Android gratis, nunca durante el armado ni el dinamómetro. Como máximo uno cada 4 minutos, y recién a partir del nivel 3.

**Compras**

| Producto | Precio de referencia | Qué incluye |
| --- | --- | --- |
| Sin anuncios | USD 2,99 | Quita intersticiales; las recompensas se reciben sin ver el anuncio |
| Paquete de marca | USD 1,99 | Línea completa de piezas de un fabricante ficticio |
| Pase de temporada (30 días) | USD 3,99 | Desafíos exclusivos, 1 motor de temporada, +50% de dinero |
| Kit de inicio | USD 0,99 | Dinero y 3 piezas reforzadas; se ofrece una sola vez |

Los precios se ajustan por país con la tabla de precios locales de Google Play. En Argentina conviene arrancar más abajo que el equivalente en dólares.

**Reglas**

- Nada que se compre da ventaja en el ranking del cuarto de milla: las piezas de temporada compiten en una categoría aparte.
- Todo motor del juego base se puede desbloquear sin pagar.
- El progreso es el mismo en web y en Android; una compra hecha en una plataforma vale en la otra con la misma cuenta.

## Plataformas y distribución

Un solo código web (TypeScript) se publica en cuatro canales. La web es la plataforma principal; Android y Steam son envoltorios del mismo juego.

| Canal | Cómo se empaqueta | Anuncios | Pagos | Fase |
| --- | --- | --- | --- | --- |
| Sitio propio (PC y celular) | Aplicación web instalable (PWA) en Firebase Hosting | Google H5 Games Ads (requiere aprobación de AdSense) | Mercado Pago o Stripe | 1 |
| Google Play | Capacitor (WebView nativo) | AdMob, formato con recompensa | Google Play Billing | 2 |
| Portales web (CrazyGames, Poki) | Build web con el SDK del portal | Los gestiona el portal; ingreso compartido | Según el portal | 3 |
| Steam | Tauri o Electron | Ninguno | Versión paga, USD 5–8, sin anuncios ni compras | 4 |

**Por qué Capacitor y no TWA en Android:** una TWA es solo Chrome a pantalla completa y no puede usar AdMob ni Google Play Billing nativos. Capacitor sí, y deja el mismo código web.

**Por qué portales:** CrazyGames y Poki traen tráfico de PC que el juego no conseguiría solo, y se encargan de los anuncios. A cambio se quedan con parte del ingreso.

**Por qué Steam al final:** el público de PC paga por juguetes técnicos de motores. Una versión paga y sin anuncios convive bien con la gratuita, y llega cuando ya hay contenido suficiente para justificar el precio.

**Cuenta y progreso.** Se juega sin registrarse (progreso local). Al vincular una cuenta de Google se sincroniza con Firebase, y el mismo progreso y las compras se usan en web y Android.

## Arquitectura técnica

El juego es una aplicación web en TypeScript (Vite + Three.js) con el simulador compilado a WebAssembly. Los cuatro canales empaquetan el mismo build; solo cambia el adaptador de anuncios, pagos y cuenta.

*Diagram: Un solo código; cada canal cambia solo la capa de plataforma (arquitectura · canales, juego y servicios)*

La interfaz nunca toca el simulador directamente: manda acelerador y encendido por mensajes al hilo de audio y recibe la telemetría. Así un bloqueo de la interfaz no corta el sonido.

**Stack**

| Capa | Tecnología | Motivo |
| --- | --- | --- |
| Lenguaje | TypeScript + Vite | Ya lo usás; build rápido para web |
| 3D | Three.js | Liviano, corre bien en navegadores de celular |
| Simulación y sonido | engine-sim (C++) compilado con Emscripten | Sonido físico real, licencia MIT |
| Estado | Store simple (Zustand) + IndexedDB | Funciona sin conexión |
| Backend | Firebase: Auth, Firestore, Hosting, Remote Config, Analytics | Ya lo usás; Hosting permite encabezados propios, que GitHub Pages no |
| Android | Capacitor + AdMob + Play Billing (vía RevenueCat) | Mismo código, anuncios y pagos nativos |
| Escritorio | Tauri | Ejecutable chico para Steam |

**Carpetas del proyecto**

```
bancada/
  sim/          engine-sim y el puente C++ a WebAssembly
  src/
    audio/      AudioWorklet y mensajes con el simulador
    game/       pedidos, progresión, economía, traductor de piezas
    data/       motores, piezas y marcas en JSON
    ui/         pantallas y controles
    scene/      modelos y escena 3D
    platform/   adaptadores: web, android, portal, steam
  android/      proyecto Capacitor
  desktop/      proyecto Tauri
```

Las piezas y motores viven en archivos JSON, así se agregan contenidos sin tocar código y Remote Config puede ajustar precios y recompensas sin publicar una versión nueva.

## Alcance del MVP y hoja de ruta

El MVP es web, con un solo motor (monocilíndrico 4T de 125 cc), y existe para responder una pregunta: ¿la gente vuelve al día siguiente? Antes, dos semanas de prueba técnica confirman que el sonido corre en celulares comunes.

*Diagram: Cada fase se gana cumpliendo una meta medida con jugadores reales (hoja de ruta · 5 fases, 4 puertas)*

**Entra en el MVP:** armado de 6 ranuras con 3 piezas cada una, arranque y acelerador, tacómetro, dinamómetro, 5 pedidos, banco libre, clip para compartir, guardado local y analítica de Firebase.

**Queda afuera del MVP:** anuncios, compras, cuenta, ranking, cuarto de milla y el resto de los motores. Se suman en la fase 2 solo si el MVP pasa la puerta de retención.

## Métricas objetivo y riesgos

El juego pasa a la fase siguiente solo si cumple estas metas con al menos 500 jugadores reales.

| Métrica | Meta | Por qué importa |
| --- | --- | --- |
| Retención día 1 | 35% o más | Si no vuelven al día siguiente, los anuncios no rinden |
| Retención día 7 | 12% o más | Valida que la progresión engancha |
| Sesión media | 8 minutos o más | Da lugar a 2 o 3 anuncios con recompensa |
| Opción de ver anuncio con recompensa | 40% de los jugadores diarios | Base del ingreso por anuncios |
| Conversión a compra | 2% o más | Base del modelo híbrido |
| Clips compartidos | 5% de los jugadores semanales | Mide el crecimiento orgánico |
| Audio sin cortes | 99% de las sesiones en calidad Media | La experiencia central no puede fallar |

**Riesgos**

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| La simulación no corre fluida en celulares de gama media | Alto | Prueba técnica antes de diseñar contenido; niveles de calidad; sonido simplificado como respaldo |
| Aparecen más clones de engine-sim | Medio | El diferencial es el armado y la progresión, no el sonido solo |
| AngeTheGreat lanza su Engine Simulator en Steam | Medio | Llegar antes a móvil y web, donde él no apunta |
| Retención baja por ser un "juguete" | Alto | Pedidos y desafío diario desde el MVP; medir retención día 1 en la fase 1 |
| Rechazo de AdSense para la web | Bajo | Portales web como alternativa |
| Conflicto con una marca real | Medio | Verificar nombres y diseños de piezas antes de publicar |

## Siguiente paso: diseño de interfaz

La interfaz se diseña para pantalla horizontal y se adapta igual a PC (mouse y teclado) y a celular (táctil). Estas son las pantallas a diseñar, en orden de prioridad:

1. **Banco de armado:** motor en 3D al centro, bandeja de piezas por ranura, indicador del paso actual.
2. **Banco de pruebas:** llave de encendido, acelerador (barra táctil o tecla), tacómetro, marchas y botón de grabar clip.
3. **Dinamómetro:** curva de potencia y par, nota de eficiencia, comparación con la meta.
4. **Taller:** tablero de pedidos, nivel, dinero y acceso a modos.
5. **Tienda de piezas:** filtro por ranura, marca y rareza; botón de prueba con anuncio.
6. **Garaje:** colección de motores armados.
7. **Primer arranque:** tutorial con el motor de 50 cc.

**Decisiones de estilo a tomar:** tono visual (taller realista sucio, o limpio estilo maqueta técnica), paleta, tipografía y nombre definitivo del juego.

**Controles**

| Acción | PC | Celular |
| --- | --- | --- |
| Colocar pieza | Arrastrar con el mouse | Arrastrar con el dedo |
| Acelerar | Mantener W o la barra espaciadora | Barra vertical a la derecha |
| Cambiar marcha | Flechas arriba y abajo | Botones + y − |
| Encender o apagar | Tecla E | Llave en pantalla |
| Girar el motor en 3D | Clic derecho y arrastrar | Dos dedos |
