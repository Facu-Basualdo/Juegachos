# Buscaminas

El clásico de Windows 95 en DOM y CSS, sin canvas. Arte en [DESIGN.md](DESIGN.md).

## Estructura

- `rules.ts` — niveles (9x9/10, 16x16/40, 30x16/99) y codificación del puntaje. Módulo hoja: lo importa también el `meta.ts`, no meter DOM acá.
- `game/sim/` — puro, sin DOM: `Board.ts` (reglas), `solver.ts` (resuelve sin adivinar), `generate.ts` (sorteo con semilla).
- `game/view/` — `BoardView.ts` (casillas e input), `pixels.ts` (todo el dibujo), `Led.ts` (siete segmentos).
- `game/Hud.ts` (ventanas y carteles), `game/Game.ts` (estados, sala, teclado).

## Decisiones

- **Perder es perder** (decisión del programador): una mina termina la partida. Sin vidas ni penalizaciones.
- **Ningún tablero obliga a adivinar.** `generate` descarta los que `solvable` no puede despejar razonando. Medido: Experto 8 sorteos de mediana, 31 en el peor de 60, unos 3 ms (máximo 14). El corte es por **cantidad de sorteos** y no por tiempo, porque con la misma semilla todas las máquinas tienen que llegar al mismo tablero.
- **Las minas se plantan con el primer clic**, que siempre abre una zona. En solo el reloj arranca ahí, no en el YA.
- **Experto gira a 16x30** si la pantalla está parada.
- **Casilla de 30 px como mínimo con el dedo** (22 con mouse): si el tablero no entra, se desplaza con el scroll nativo. Cuando el navegador toma el gesto manda `pointercancel`, que anula la casilla apretada; por eso arrastrar nunca abre nada. No agregar `touch-action: none`.
- **Los carteles arrancan al soltar, no al apoyar**, porque pueden ser más altos que el celu y hay que poder desplazarlos.
- El botón tocado conserva el foco aunque se oculte su pantalla y se comía el Enter siguiente: `dropFocus()` en `Hud`.

## Controles

Clic o toque abre; sobre un número con sus banderas puestas, abre las vecinas (si una bandera está mal, explota). Clic derecho, dejar apretado o F marcan. En pantallas táctiles hay botones Abrir / Bandera. Flechas o WASD mueven el cursor, espacio o Enter abren. La carita reinicia; la X e Inicio vuelven a elegir nivel.

## Puntaje

Centésimas de segundo, menor es mejor, un ranking por nivel (`facil` / `medio` / `experto`). Solo entran tableros despejados; al perder se muestra el ranking en modo lectura. Récord local: `buscaminas_best_<nivel>`.

## Sala

- Siempre Principiante (`ROOM_LEVEL`), el único que entra entero en un celu. Tope de 120 s.
- **Mismo tablero para todos, con la misma zona ya abierta.** La semilla es código + ronda + `deadline`: sin el `deadline`, la revancha (otra vez ronda 1) repetiría el tablero.
- El que no termina reporta `encodeUnfinished(despejado)`: va detrás de cualquier tiempo, y entre ellos gana el que más despejó. Se muestra "despejó 63%" y no cuenta para el ranking global (`ranked: false`).
- El juego se corta solo 400 ms antes que la sala (`DEADLINE_MARGIN_MS`). Si no, `RoomMode` mandaría un parcial, que en un juego `"lower"` queda último: el que seguía vivo perdería contra los que explotaron.
- El F5 retoma tablero, banderas y reloj (`roomRun.ts`). También se guarda el final, así que recargar después de explotar no da otro intento.
- El reporte sale después de mostrar las minas, porque `RoomMode` tapa la pantalla al reportar.
