# Reflex (reaction-time)

Cinco largadas frente a un semaforo de pista. Con las lentes rojas prendidas se espera; cuando se prenden las **flechas verdes** hay que tocar lo antes posible. El puntaje es el promedio de los cinco tiempos de reaccion, en milisegundos (menos es mejor). Direccion de arte: `DESIGN.md` ("Niebla de Largada").

## Modulos

- `main.ts` — monta `Game` en `#app`.
- `game/Game.ts` — maquina de estados, espera al azar, medicion, entrada (puntero y teclado), record local y sala.
- `game/Hud.ts` — DOM: el tablero de tiempos del portico (`.hud-bar`, un casillero por ronda), el cartel de la pista (`.reaction-card__content`), la cuenta, el inicio y la planilla final.
- `game/Scene.ts` — cuatro canvas apilados (base, espera, verde, falta), dibujados al montar y al cambiar el tamanio. Cambiar de luz es cambiar la clase `state-*` del card: no se dibuja nada.
- `game/layout.ts` — `computeLayout(w, h)`: donde van viga, semaforos y cartel. Lo usan el canvas y el DOM (`Scene` lo publica en las variables `--beam-*` / `--sign-*`), por eso cada casillero cae arriba de su semaforo.
- `game/track.ts` (niebla, tribuna, asfalto, grilla) y `game/gantry.ts` (portico, semaforos y capas de luz) — los dibujos.
- `game/segments.ts` — numeros de siete segmentos en SVG.
- `game/SoundEffects.ts` — Web Audio sintetizado. `game/constants.ts` — rondas, espera (2 a 5 s), cuenta, clave del record.

## La medicion: lo que no se toca

- El orden en `update()` es estado -> `triggerTimestamp = performance.now()` -> `showTriggerState()` -> `playGo()`, todo en el mismo cuadro. `showTriggerState` solo cambia una clase y dos textos.
- **Nada de transiciones ni animaciones** en `.scene`, el cartel o el tablero durante la espera y el verde: el estimulo tiene que estar entero en ese cuadro. Las capas llevan `will-change: opacity` para que el navegador las tenga listas.
- Mientras se espera no se mueve nada (seria una falsa alarma) y no hay ninguna senial de cuanto falta.
- La escena usa su propio azar sembrado (`rng` en `track.ts`), no `Math.random`.
- Verificado con reloj virtual a 30, 60 y 144 Hz contra la version anterior: mismos tiempos por ronda, mismo promedio y sonidos en los mismos instantes.

## State Machine

The game moves through the following states in `Game.ts`:
- `ready`: Game start screen, waiting for user to click or press Enter.
- `countdown`: Displaying the 3-2-1-YA countdown sequence.
- `waitingForTrigger`: Decrementing the random delay. Clicks here trigger a foul.
- `triggerActive`: Precise timer active, waiting for player click.
- `earlyClick`: Clicked too soon. Suspends progress, clicking restarts the current round.
- `roundFinished`: Displays current round response time. Click/Enter advances to the next round (or to `gameOver`).
- `gameOver`: End screen showing the average time, individual rounds table, rating, and retry option.

## Non-obvious decisions

**Early Click Penalty**: Clicking early does not fail the entire run. Instead, it flags the current round as a foul (crosses on the lights, hazard-striped sign), and prompts the user to retry that specific round. This keeps the game playable and frustratingly addictive without being overly punitive.

**Keyboard & Mouse Integration**: Both space/left-click and the Enter key can be used to advance states. Enter is used for transitional screens (start, round result, game over) to prevent accidental double-clicks from skipping the waiting screen of the next round.

**Performance.now() Precision**: We use `performance.now()` for recording milliseconds, which provides sub-millisecond precision, free from local system clock adjustments.

**Global ranking (lower is better)**: unlike most games, the score is the average reaction time in ms, so this game declares its scoring (`export const scoring`, see root `CLAUDE.md`) in its `meta.ts` with `direction: "lower"` and a `format` that appends `ms`. `endGame()` submits the average via `hud.showRanking("reaction-time", average)`.

## Room mode (multiplayer)

Wired to the shared party mode: the constructor calls `initRoomMode("reaction-time", { getScore: () => this.calculateCurrentAverage() ?? 0 })` (see root `CLAUDE.md`, "Salas (multiplayer rooms)"). With `?room=` in the URL, `endGame()` reports the average to the room instead of the global ranking and the game-over restart is blocked (one run per round). The timeout partial is the average of the rounds completed so far (0 if none); since this game is `direction: "lower"`, `points.ts` ranks partials behind every finished run, so a cut-short average can never beat a completed one.

**F5 doesn't restart the run.** The completed rounds (`roundTimes`, `roundStatuses`) are persisted to `sessionStorage` through `src/shared/room/roomRun.ts`. Without it a reload wiped them, and since the score is the *average* and lower is better, restarting after a slow reflex **improved** the reported score. `beginCountdown()` returns early when `resumeSavedRun()` finds a snapshot: the round that was in flight is replayed (no time had been recorded for it) but the finished ones cannot be retried. The round to play is **derived** as `roundTimes.length + 1` rather than stored — a foul repeats a round without recording a time, so a separate counter would drift and let a scored round be replayed. If all `TOTAL_ROUNDS` were already recorded (the run finished during the reload), the resume goes straight to `endGame()`. `endGame()` clears the snapshot.

## Arranque por toque (movil)

El arranque/reintento entra por el `pointerdown` del container (antes `mousedown` + `touchstart` sobre `.reaction-card`).
**No devolverlo al canvas**: la pantalla de inicio y la de game over son un overlay
que lo tapa, asi que el toque moria ahi y en celular el juego no se podia empezar
(no hay Enter). Es `pointerdown` y no `click` porque el `LeaderboardPanel` compartido
corta la propagacion de los `pointerdown` de su propia UI. Ver el `CLAUDE.md` raiz,
"El toque de arranque no puede colgar del canvas".
