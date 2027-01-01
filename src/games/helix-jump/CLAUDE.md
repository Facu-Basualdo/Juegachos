# Helix Jump

La pelota pica sola y el jugador gira la torre para que caiga por los huecos. Tocar púas mata. Cada tres pisos seguidos sin picar se gana una carga de fuego, que rompe el próximo piso que toque (púas incluidas). Torre infinita. Three.js, dirección de arte en [DESIGN.md](DESIGN.md).

## Módulos

- `game/Game.ts` — junta todo: estados (`ready → countdown → playing → dying → gameover`), eventos de la simulación (`SimListener`) → dibujo, sonido y HUD.
- `game/constants.ts` — todos los números. **Ajustar acá primero.**
- `game/sim/` — la partida, **sin Three.js** (se puede correr en Node):
  - `Simulation.ts` — paso fijo, colisión continua, racha, fuego, puntaje.
  - `TowerGenerator.ts` — arma los pisos por patrones con PRNG sembrado.
  - `floor.ts` — qué es un piso (`FloorSpec`: huecos, púas, giro) y qué hay en un ángulo (`surfaceAt`).
  - `rng.ts` — mulberry32 y `hashSeed`.
- `game/scene/` — el dibujo: `Stage` (renderer, luces, cielo), `CameraRig`, `TowerView`, `geometry` (arcos y púas por código), `BallView`, `Splats` (manchas), `Particles` (gotas, estela, llamas, papelitos), `Debris` (pedazos), `Backdrop`, `Toys`, `themes` (colores por nivel).
- `game/InputController.ts`, `game/Hud.ts`, `game/toyText.ts` (letras gordas en SVG), `game/SoundEffects.ts`, `game/ease.ts`.

## Simulación

**Paso fijo de 1/120 s con acumulador.** `advance(dt, input)` corre los pasos que entren; el dibujo interpola entre los dos últimos (`drawY`, `drawTime`). El mismo guión de teclas da la misma partida, bit a bit, a 20 o a 165 fps.

**Colisión continua.** La pelota tiene un solo `next` (el próximo piso). En cada paso se calcula el instante exacto en que cruza su plano, con el giro y el reloj de ese instante; se resuelve (pasa, pica, rompe o muere) y se sigue con lo que queda del paso. Los pisos se resuelven en orden y es imposible saltearse uno. No hay enfriamientos ni ventanas de tolerancia: no volver a ponerlos.

**Ángulos.** 0 es el frente (+Z) y crece hacia +X, igual que `rotation.y`. La pelota está siempre en el 0 del mundo, o sea en `-rotacion` de la torre. Un anillo que gira suma su `ringOffset`.

**Fuego.** Carga en cada múltiplo de 3 de la racha (máximo 3 guardadas). Romper suma a la racha. Al gastar la última, la pelota pega un saltito (`BREAK_HOP_VELOCITY`) y la racha vuelve a cero: sin ese salto caía a 18 u/s sobre un piso que no se había llegado a ver.

**Puntaje.** Un piso vale su puesto en la racha: 1, 2, 3… con tope en 10 (`MAX_FLOOR_POINTS`).

**Ritmo.** El reloj del juego se acelera con la profundidad hasta +40% (`PACE_GAIN`), sin tocar la velocidad del control.

**Borde de las púas.** Matan un poco menos de lo que se ven (`DANGER_FORGIVENESS`).

## Generador

Tandas de pisos: `simple`, `tubo` (huecos alineados, para la racha), `escalera`, `zigzag`, `barrido` (púas que van y vienen), `giro` (anillo que rota), `ruleta` (rota con púas, desde el piso 55), y un `respiro` ancho y sin púas al empezar cada nivel (10 pisos). `difficulty(n) = n / (n + 62)` mueve ancho de huecos, cantidad y ancho de púas, velocidades y pesos; no llega nunca al tope.

Garantías (si se agrega un patrón, tiene que respetarlas; probadas sobre 120.000 pisos):
- hueco de 2 celdas (30°) como mínimo;
- la **zona de llegada** (abajo del hueco anterior) no tiene púas ni la cruza una móvil;
- debajo de un anillo que gira no hay púas;
- una tira de púas mide 45° como mucho.

La excepción a la zona de llegada es la `ruleta`, que gira entera: por eso viene después de un cambio de carril, gira despacio y tiene una o dos tiras.

## Cámara y vista

- `CameraRig` sigue un ancla que es **el punto más bajo** que tocó la pelota: sólo baja, y picando en el mismo piso no se mueve nada. En el celu parado se aleja hasta que entran `CAM_MIN_WIDTH` unidades.
- En pantallas de 900 px o más, el menú va a la izquierda y la torre se corre a la derecha (`setMenuShift`, con `setViewOffset`).
- El pilar mide 48 y se corre de a múltiplos del período de sus rayas: no termina nunca ni se nota el salto. Las geometrías de arco se cachean por ancho (unas 20 en total, medido hasta el piso 1500).
- El sol baja de a pisos enteros; siguiéndolo de forma continua el borde de las sombras hierve. La pelota no proyecta sombra real: `BallView.shadow` marca dónde va a caer, también a través de los huecos.
- Las púas son la única masa oscura de la escena y tienen pinchos arriba y en el canto. Ningún adorno puede usar ese color ni ser puntudo.
- Las manchas cuelgan del anillo que picaron y se achican cerca de un hueco para no quedar en el aire.
- El cielo escribe el color directo (sin tone mapping): los hex de `themes.ts` son los que se ven.

## Control

Arrastre medido contra el tamaño real de la torre en pantalla (`pixelsPerUnit`): `DRAG_GAIN = 1` sería la torre pegada al dedo, se usa 1.55 para dar media vuelta sin cruzar el celu. Se dibuja en el mismo cuadro y a la física se le reparte entre los pasos. Las teclas arrancan despacio (`KEY_START_SPEED`) y llegan al máximo en unos 80 ms, así un toque corto sirve para acomodar. Se puede girar durante la cuenta regresiva.

## Sala

`initRoomMode("helix-jump", …)`. La semilla sale del código y la ronda: **todos bajan la misma torre**. Se reporta en el instante de la muerte (no después de la pausa de la explosión), una sola partida por ronda. Quieta, la pelota pica para siempre en la largada: `roomTimeLimitSec: 180` en `meta.ts` es lo que cierra la ronda.

## Ranking

Temporada `"2"` en `meta.ts` y clave local `mg:helix-jump:best:2`: las marcas de la versión vieja no se comparan.
