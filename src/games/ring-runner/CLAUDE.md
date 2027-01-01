# Ring Runner

Juego de timing de un solo botón sobre la esfera de un reloj: una aguja gira y hay que tocar cuando cruza la ventana clara. Tocar afuera termina la partida; **esperar es gratis**. Canvas 2D, sin Three.js. Dirección de arte en `DESIGN.md` ("Complicación nocturna").

## Módulos

- `main.ts` — monta `Game` en `#app`.
- `game/Game.ts` — estados (`ready -> countdown -> playing -> dying -> dead`), reloj del juego, entrada, sala y puente entre la lógica y efectos / sonido.
- `game/Mechanism.ts` — **toda la lógica**, sin DOM ni dibujo: agujas, ventanas, tope, racha, puntaje y sorteo de figuras. Se puede simular en Node.
- `game/curve.ts` — velocidad y ventana de toque según los aciertos.
- `game/stages.ts` — las siete complicaciones: cuándo entran, qué estrenan y qué sortean.
- `game/Renderer.ts` — cuadro completo; piezas fijas horneadas en `DialArt.ts`, ruedas del fondo en `GearTrain.ts`, chispas y carteles en `Effects.ts`, colores en `palette.ts`, encuadre en `Layout.ts`.
- `game/Hud.ts` — DOM: inicio, game over, cuenta regresiva y la plaqueta de la etapa.
- `game/SoundEffects.ts` — Web Audio sintetizado (tic, campanas, trinquete, tope, cuerda suelta).
- `game/constants.ts` — geometría y tuning. **Empezar acá.**

## Etapas (por aciertos)

| Desde | Complicación | Qué suma |
| --- | --- | --- |
| 0 | I La hora | una ventana |
| 4 | II Rubí | centro perfecto: +2, y +3 desde el tercero seguido |
| 10 | III Péndulo | la ventana oscila |
| 17 | IV Sonería | dos ventanas, hay que tocar las dos |
| 26 | V Retrógrada | la aguja rebota en un tope y vuelve |
| 35 | VI Doble esfera | el juego alterna entre el aro de afuera y el de adentro |
| 48 | VII Luna llena | mezcla; la retrógrada también puede moverse |

Las primeras figuras de cada etapa (`DEBUT_FIGURES`) son siempre la que se estrena; después sale de `pool`. La etapa sólo cambia al cerrar una figura, nunca entre las dos ventanas de la sonería. Un acierto común vale 1 y corta la racha; dejar pasar una ventana también la corta (no mata).

## Decisiones que no se ven

**La dificultad se define en milisegundos.** `halfWindowAt` baja de 250 a 52 ms de media ventana y el arco dibujado es esa ventana por la velocidad (techo 4.5 rad/s). Antes la velocidad y el ancho bajaban por separado y el final quedaba en 42 ms de ventana entera, por debajo de lo humano. Cada etapa arranca un 35% más ancha y se normaliza en 4 aciertos. La ventana que oscila se ensancha por su propia velocidad: de frente contra la aguja dura lo mismo que una quieta.

**Todo es función del tiempo.** `handAngle(t)` y `zoneAngle(z, t)` se evalúan en cualquier instante, así que el toque se juzga en el `timeStamp` del evento (menos `DISPLAY_LATENCY_S`, lo que tarda el cuadro en verse) y no en el cuadro. Al morir, el reloj se clava en ese instante: la aguja se ve donde se juzgó, con la distancia punteada.

**Siempre hay tiempo de reacción.** Una ventana nueva aparece a 0.62 s o más de la aguja (0.85 al cambiar de aro). Si en la sonería no entran dos ventanas con esa distancia, sale una sola (`lead + gap <= limit`): sin ese chequeo la segunda caía encima de la aguja.

**La aguja nunca se da vuelta sin aviso.** Sólo rebota en el tope dibujado, que tiene la flecha de la vuelta.

**Teclas repetidas.** Se ignora `e.repeat` (mantener espacio apretado mataba) y cualquier toque a menos de 90 ms de un acierto.

**Los engranajes engranan.** Comparten módulo y el ángulo de cada uno se deriva del que lo mueve con medio diente de desfase. Para agregar una rueda alcanza con una fila en `LANDSCAPE` / `PORTRAIT`; hay que verificar que la distancia a las otras de su capa sea mayor que la suma de radios.

**Arranque.** El `pointerdown` va sobre el container (el overlay tapa el canvas) y exime `.mg-lb`. Reintento recién 0.5 s después de mostrarse el game over, que a su vez espera 0.95 s para que se vea el error.

## Números medidos

Simulando `Mechanism` con error gaussiano al tocar: 20 ms de desvío, mediana 195 aciertos; 25 ms, 99 (unos 115 s); 35 ms, 61; 50 ms, 42; 70 ms, 29. Sin error no se traba nunca (400 aciertos seguidos). Espera mínima 0.62 s, ventana mínima 104 ms, espera máxima 2.3 s.

## Ranking y salas

`scoring` declara `season: "2"` (la curva y el puntaje cambiaron) y el mejor local vive en `ring-runner:best:2`. En sala: `initRoomMode("ring-runner", ...)`, una partida por ronda, sin reintento, `reportScore` al morir. Como esperar no mata, `roomTimeLimitSec: 180` es obligatorio.
