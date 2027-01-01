# Crono Ciego (blind-time)

Se sortea un **tiempo objetivo** (`MIN_TARGET_TIME` 3.0s a `MAX_TARGET_TIME` 12.0s,
redondeado a un decimal) y hay que frenar el cronometro lo mas cerca posible de
ese valor. El reloj se ve solo durante los primeros `BLIND_THRESHOLD` (1.5s): a
partir de ahi se **oculta** (estado `blind`) y hay que estimar a ciegas. El
puntaje es el error absoluto en milisegundos: **menos es mejor**.

`TOTAL_ROUNDS` es **1**: una sola estimacion por partida. El bucle de rondas del
codigo (heredado de reaction-time, con el que comparte estructura) sigue ahi, pero
en la practica solo corre una vuelta.

Es un reloj de bolsillo con tapa: la tapa abierta muestra la esfera, y al segundo y
medio se cierra. Direccion de arte: `DESIGN.md` ("Saboneta").

## Modulos

- `main.ts` — monta `Game` en `#app`.
- `game/Game.ts` — maquina de estados, sorteo del objetivo, medicion, resultado,
  record local y sala.
- `game/Hud.ts` — DOM: ficha con el objetivo y el casillero "Frenaste en", sello con
  el error, nota con la indicacion, cuenta y papel de inicio / final.
- `game/Watch.ts` — el reloj: canvas ya dibujados que solo se mueven (aguja y tapa son
  transformaciones CSS). `game/watchArt.ts` tiene los dibujos, con el centro en (0, 0)
  y la caja de radio 1. `game/desk.ts` dibuja el escritorio.
- `game/layout.ts` — `computeLayout(w, h)`: una o dos columnas. Publica `--cx`,
  `--cy`, `--r`, `--ticket-*` y `--note-*`.
- `game/SoundEffects.ts` — Web Audio sintetizado.
- `game/constants.ts` — `TOTAL_ROUNDS`, rango del objetivo, `BLIND_THRESHOLD`,
  `DIAL_SECONDS` (15 s por vuelta: cubre el objetivo maximo y el tope de espera), clave
  de localStorage, cuenta.

## A ciegas no se filtra nada

Con la tapa puesta (`state-blind`) la pantalla es una foto: sin animaciones CSS, sin
sonidos y **sin escribir en el DOM** (ni siquiera lo que queda tapado). Reglas:

- La tapa se cierra en un cuadro, sin transicion ni sonido. Abrirse al frenar si se
  anima, porque el tiempo ya esta medido.
- No agregar latidos, brillos ni textos que cambien en ese estado. La version anterior
  tenia un pulso de 1 s en el cartel y otro de 2 s en el fondo y en el objetivo: eran
  un metronomo, y se contaban los segundos con el. El anillo de progreso tambien se
  seguia actualizando en el DOM, oculto.
- El dibujo usa su propio azar sembrado, no `Math.random`.

## State machine

`ready` -> `countdown` (3/2/1/YA compartido) -> `running` (se ve el reloj) ->
`blind` (a partir de `BLIND_THRESHOLD`, el reloj se oculta) -> `stopped`
(resultado) -> `gameOver`. Frenar con la tapa abierta es `earlyClick`
(falta): sella la ficha como nula y **repite la ronda** (con otro objetivo), sin
registrar resultado. Pasar los 15 s sin frenar tambien es falta, con su propio texto
(`showEarlyClickState(true)`).

**Gotcha:** el resultado se registra en `handleStop` (`roundsData.push`), pero el
puntaje recien se reporta en `endGame`, que se dispara con Enter/click desde
`stopped`. Un jugador que frena y no confirma nunca deja su puntaje: en sala la
red de seguridad es `reportPartialIfNeeded` de `roomMode`, que manda el parcial
cuando la ronda cierra.

## Ranking global (menor error, mejor)

`meta.ts` declara `direction: "lower"`, `season: "2"` (sin el latido que servia de metronomo
las marcas viejas no son comparables; el mejor local usa la clave `blind-time:best:2`) y `format: (n) => \`${Math.round(n)} ms\``.
`endGame()` promedia el error absoluto de las rondas validas (no-foul). El
fallback `9999` de `calculateCurrentAverage() ?? 9999` en el hook `getScore` es un
"peor puntaje posible" para cuando todavia no hay ninguna ronda registrada; nunca
llega al tablero de resultados de sala porque `roomMode` muestra "sin terminar"
en vez del numero para los parciales de juegos `lower` (ver root `CLAUDE.md`).

## Modo sala (multiplayer)

Cableado estandar: `initRoomMode("blind-time", { getScore, onStart })`. En sala el
reintento manual desde `gameOver` esta bloqueado (una partida por ronda) y el
puntaje va a la sala en vez del ranking global.

**F5 no reinicia la partida.** El resultado ya registrado se persiste en
`sessionStorage` via `src/shared/room/roomRun.ts`. Sin esto, recargar despues de
frenar borraba el resultado y dejaba volver a estimar hasta acertar — ventaja
directa, porque el ranking es `direction: "lower"`. `beginCountdown()` corta
temprano si `resumeSavedRun()` encuentra un snapshot; como `TOTAL_ROUNDS` es 1, un
snapshot con la ronda hecha significa que la corrida termino durante el reload, asi
que se va directo a `endGame()` (reporta el puntaje) en vez de rejugar. La ronda a
jugar se **deriva** de `roundsData.length + 1`, no se guarda: un foul repite la
ronda sin registrar resultado, y un contador aparte se desfasaria. `endGame()`
limpia el snapshot.
