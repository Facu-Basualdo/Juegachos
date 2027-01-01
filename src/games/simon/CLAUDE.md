# Simon (Secuencia)

Juego de memoria clasico: una secuencia creciente de colores se muestra y el jugador debe repetirla. Cada ronda agrega un paso; el puntaje es la cantidad de rondas (largo de secuencia) que se logra repetir sin equivocarse. Gana quien llega mas lejos ("quien aguanta mas").

## Mecanica

- 4 pulsadores en gajos de un juguete redondo (0 verde arriba a la izquierda, 1 rojo arriba a la derecha, 2 azul abajo a la izquierda, 3 amarillo abajo a la derecha), cada uno con su tono (`SoundEffects.playPad`) y su marca en relieve.
- Ciclo por ronda: `nextRound()` agrega un pad aleatorio a `sequence` y `playSequence()` la reproduce iluminando cada pad; luego el estado pasa a `"input"` y el jugador repite. Al completar la secuencia el puntaje sube y arranca la ronda siguiente; al primer error se termina.
- La reproduccion se acelera con la longitud: `step = max(MIN_STEP_MS, BASE_STEP_MS - (len-1)*STEP_DECAY_MS)`; `FLASH_RATIO` es la fraccion encendida de cada paso. Ajustar la dificultad se hace solo con esas constantes en `constants.ts`.
- Estados: `ready | countdown | showing | input | gameOver`. `showing` cubre tanto la reproduccion como la pausa entre rondas (`ROUND_GAP_MS`); los pads solo aceptan toque en `input` (el juguete lleva `is-locked` el resto del tiempo).

## Modulos

La estetica ("Juguete a pilas", un juguete electronico de los 80 sobre la mesa) esta en `DESIGN.md`.

- `game/Game.ts` — estados, secuencia, cuenta 3/2/1/YA, sala. No sabe nada del dibujo.
- `game/Hud.ts` — menu (inicio / fin), cinta Dymo de estado, cuenta regresiva y fachada del juguete. Pone `is-menu` / `is-idle` en `#app`: con `is-menu` el juguete se corre y se achica (`--device`) para dejarle lugar a la caja; con `is-idle` los pulsadores se prenden solos por CSS.
- `game/Device.ts` — el juguete: un SVG de 1000 x 1000 armado una sola vez. En la partida solo cambian clases.
- `game/geometry.ts` — trazado de los gajos; `game/led.ts` — display de siete segmentos; `game/logo.ts` — letras de franjas; `game/props.ts` — cassette y lapiz.

## Gotchas

- **Zona tactil = gajo dibujado.** Los toques no van al pulsador (que se mueve al hundirse) sino a `.pad-hit`, dos copias quietas del mismo `wedgePath`: la tapa y el canto (`PAD_RISE` mas abajo). Si se cambia la geometria, cambian juntas. Verificado con una grilla de 12.321 puntos contra el dibujo, en cuatro tamanios: 0 diferencias.
- **Todo lo que se prende con un pulsador lleva `data-glow="<i>"`**: el gajo, el derrame en la carcasa y el de la mesa. `is-lit` va en los tres. Apagarse tarda 90 ms como mucho: con la secuencia rapida el hueco entre dos pasos es de ~114 ms y el mismo pulsador dos veces seguidas tiene que verse como dos destellos.
- **Nada de filtros SVG adentro del juguete.** Cada destello repinta el SVG entero; el grano del plastico es un mosaico de ruido en un `<image>` por eso (un `feTurbulence` se recalcularia en cada cuadro).
- El hundido (`PRESS_MS`) es solo visual y arranca en el mismo `pointerdown`; no afecta cuando se acepta el toque siguiente.

- La reproduccion de la secuencia usa `setTimeout` (no el loop `tick`), agendados via `schedule()`. Cada partida incrementa `runId` en `cancelPending()`, y los timeouts viejos se descartan comparando su `runId` capturado; por eso reiniciar (Enter) o cambiar de ronda no dispara callbacks huerfanos. El loop `requestAnimationFrame` solo maneja el countdown.
- **`menuVisible` gatea el reinicio (no el estado).** Al perder, `endGame()` pone el estado en `gameOver` pero el overlay de fin aparece `GAME_OVER_REVEAL_MS` despues (revelado del error). En esa ventana el estado ya es `gameOver`, asi que gatear el Enter de reinicio por estado hacia que un toque reflejo reiniciara la partida — y el `setTimeout` del revelado (que estaba **crudo**, sin pasar por `schedule()`, por eso ni el `runId` lo cubria) disparaba igual sobre el juego nuevo. Resultado: nunca se veia el puntaje ni el ranking. El flag `menuVisible` es true solo con el overlay realmente en pantalla, y el revelado ahora va por `schedule()`.
- El puntaje reportado (`getScore` en modo sala, parcial por timeout) es `this.score` = rondas completadas hasta el momento, no la ronda en curso a medio repetir.

## Integraciones estandar

- Countdown 3/2/1/YA compartido (`COUNTDOWN_LABELS`/`COUNTDOWN_STEP`, `beginCountdown`, `Hud.showCountdown`, blip `playCountdownTick`).
- Ranking global: scoring por defecto (`direction: "higher"`, mayor ronda = mejor), asi que `meta.ts` no exporta `scoring`. `hud.showRanking("simon", score)` en game over.
- Modo sala: `initRoomMode("simon", { getScore, onStart: beginCountdown })`; en game over se llama `room.reportScore(score)` en vez del ranking, y el reintento se bloquea con `if (this.room) return`.
