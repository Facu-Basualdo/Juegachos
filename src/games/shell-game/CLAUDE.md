# El Trile (shell-game)

Juego clasico de encontrar la moneda debajo de un vaso (shell game, donde esta la bolita) con dificultad progresiva y sincronizacion multijugador online.

## Mecanica de Juego

- **Individual (sin ?room=)**: El jugador comienza la partida y avanza de nivel si acierta. En cada nivel, una moneda dorada se esconde bajo un vaso. Los vasos se cierran y se mezclan. Al terminar el barajado, el jugador debe seleccionar el vaso correcto. Si falla, se produce el game over inmediatamente. Para agilizar el juego, la cuenta regresiva 3-2-1-YA solo se ejecuta en el nivel 1. Los siguientes niveles comienzan directamente tras una pausa de 1 segundo ("Listo"). El puntaje del leaderboard es el nivel alcanzado (el modo sala reporta otro puntaje, asi que `scoring` declara `roomRanked: false` y esas partidas no entran al ranking global). El coin conserva su posicion final como punto de inicio de la siguiente ronda.
- **Sala (?room=)**: En el modo online, el juego funciona como un **Battle Royale**. Comienza en el Nivel 1 con todos los jugadores registrados como sobrevivientes (`surviving`). En cada nivel, el host baraja los vasos de manera sincronizada. Solo los jugadores sobrevivientes pueden elegir un vaso. Al revelar la moneda, los jugadores sobrevivientes que acierten avanzan al siguiente nivel, mientras que los que fallen quedan eliminados (pasan a modo espectador, observando las mezclas subsiguientes). Esto continua ronda a ronda hasta que quede **un solo sobreviviente** (que gana la sala) o hasta que todos fallen en el mismo nivel (en cuyo caso empatan como ganadores). Los puntajes finales se otorgan segun el nivel maximo alcanzado (`1000` puntos por nivel superado + `5000` de bonus de victoria).

## Modulos

- `main.ts` — punto de entrada.
- `game/Game.ts` — estados, secuencia (mostrar moneda, mezclar, elegir, revelar) y sincronizacion de sala. No dibuja: toca `currentSlot`, `lifted` y `mark` de cada vaso y le pide a la escena los cruces.
- `game/TableScene.ts` — la escena en **un canvas a pantalla completa**: fondo y mesa horneados por tamanio; por cuadro sombras, aros, moneda, vasos, lampara y guirnalda. Tambien resuelve **que vaso se toco** (`cupAt`) y donde van los nombres (`anchors`).
- `game/projection.ts` — camara fija en perspectiva (`computeView`, `project`) y encuadre en horizontal y vertical. **Empezar aca para recomponer.**
- `game/rowLayout.ts` — radio de los vasos, separacion y calles del cruce segun la cantidad (3, 4 o 5).
- `game/cupArt.ts` (vaso, moneda, sombra), `game/tableArt.ts` (pano, madera, faldon), `game/backdrop.ts` (feria, publico, guirnalda, trilero, lampara) — arte por codigo.
- `game/Hud.ts` — DOM: cartel del nivel, inicio / fin, cuenta, panel de espera y contador de sala, y los nombres debajo de cada vaso.
- `game/constants.ts` — dificultad por nivel. Hay **dos curvas separadas**: `getLevelConfig` (individual: arranca con 3 vasos, 3 pases, 600 ms) y `getRoomLevelConfig` (sala: 5 vasos, 8 pases, 380 ms). Las dos escalan sin fin despues del nivel 5. Solo quien crea el estado lee la de sala.
- `game/SoundEffects.ts` — Web Audio sintetizado.
- `DESIGN.md` — direccion de arte ("Una lamparita y una mesa").

## Escena: lo que no se ve

- **Los vasos son copias del mismo canvas** (`bakeCup` se llama una vez por tablero). No agregarles brillo, mancha ni sombra que dependa del vaso: lo unico que puede variar es la posicion. La moneda se dibuja solo si `placeCoin` la puso, y se saca (`hideCoin`) antes de mezclar.
- **La zona tactil sale de la misma proyeccion** con la que se dibuja, con 8 px de margen. El toque entra por el canvas de la escena (no lo tapa nada: el overlay esta oculto y los paneles de sala tienen `pointer-events: none`) y solo cuenta en `waitingChoice` con la eleccion habilitada (`setChoosing`). El toque de **arranque** sigue en el container.
- **Las calles del cruce se miden contra la mesa.** `laneNear` (vasos vecinos) y `laneFar` (pasando por delante de otros) son multiplos del radio, para que no se atraviesen ni se salgan del pano. Si se tocan `RADIUS` / `SPACING` hay que rehacer la cuenta: `|x| + radio <= halfWidth` y `lane + radio <= halfDepth`. Verificado de 360x640 a 1280x800 con 3, 4 y 5 vasos en todos los pares: margen minimo 0.17 unidades de mesa y 10 px de pantalla.
- **La mezcla dura y se mueve igual que siempre**: misma curva (`swapEase` es el `cubic-bezier(0.4, 0, 0.2, 1)` que tenia el CSS) y los mismos `speed + 30` ms por pase. Los tiempos los manda `Game.ts` con `setTimeout`; la escena interpola contra `performance.now()`.
- En vertical los vasos se achican al sumarse (1.36 a 1 de radio) para que entren los cinco; en 390 px el mas chico mide unos 70 px de ancho.
- Entre niveles los vasos que siguen se acomodan y los nuevos bajan desde arriba (`setBoard`).
- El desenfoque del fondo se hace achicando y agrandando, no con `ctx.filter`, que Safari no tiene.

## Sincronizacion en Modo Sala

Utiliza la tabla Supabase `room_match_state` con el siguiente esquema en su columna JSONB `state`:
- `level`: Nivel actual del sub-juego (1, 2, 3...).
- `surviving`: Listado de jugadores activos sobrevivientes.
- `cupsCount`: Numero de vasos (siempre 5 en sala; la curva de sala arranca en el tope).
- `initialCoinSlot`: Ranura inicial donde se coloca la moneda antes de barajar.
- `swaps`: Array de pares `[slotA, slotB]` que representan los intercambios ordenados que realizan los vasos.
- `speed`: Duracion en milisegundos de cada swap.
- `choices`: Record de elecciones `{ [playerName]: chosenSlot }` para la ronda/nivel.
- `revealed`: Flag booleano que indica si todos los jugadores sobrevivientes eligieron y se debe levantar los vasos.
- `eliminated`: Record de fallos `{ [playerName]: levelFailed }` para dar puntajes progresivos.
- `winners`: Listado de jugadores ganadores de la sala.

### Decisiones de diseno:
- **Dificultad propia de sala**: el Battle Royale usa `getRoomLevelConfig`, no la curva del modo individual. Con la curva solo, el nivel 1 (3 vasos, 3 swaps lentos) no eliminaba a nadie y la sala se pasaba varias rondas de tramite antes de que empezara a haber caidos. La curva de sala empieza directamente en 5 vasos y a una velocidad que el modo solo recien alcanza cerca del nivel 4.
- **Shuffling Determinista**: Para garantizar que "todos ven como mezcla igual", el host genera los swaps en la base de datos y todos los clientes los leen y reproducen de forma identica.
- **El que elige ultimo se auto-sincroniza**: el broadcast `sync` no vuelve al emisor (`broadcast.self=false`), asi que el jugador cuya eleccion completa la ronda (escribe `revealed=true`) no recibiria ping para disparar su propio reveal. Tras escribir en `submitRoomChoice` se llama `syncRoomState()` local ademas de `ping()`, si no ese jugador queda colgado en `waitingChoice` mientras el resto revela y avanza.
- **La moneda no se dibuja durante la mezcla**: se saca de la escena antes del primer pase y se vuelve a poner recien al revelar. No hay nada en el DOM que delate el vaso.
- **Nivel de sala independiente de la ronda del playlist**: El nivel del Battle Royale (`data.level`) vive en `room_match_state` y arranca en 1, sin relacion con `room.round()` (que juego del playlist es). El cliente sincroniza `this.level` desde `config.level` en `playShufflingSequence`, y el avance de nivel se detecta con `data.level > this.level`. **No** derivar `this.level` de `this.room.round()`: rompe el avance de los invitados cuando El Trile no es el primer juego de la sala.
- **Puntajes de sala**: El puntaje final se calcula en `endMultiplayerGame` sobre la base de `1000` por nivel: el ganador suma `data.level * 1000 + 5000` de bonus, y los eliminados `failLevel * 1000`. El parcial por timeout (`calculateRoomScore`, el hook `getScore`) devuelve el mismo standing en esa escala (nivel de eliminacion o nivel actual si sigue vivo) para que un corte por tope de tiempo no distorsione el placement.
- **Tope de tiempo para elegir (solo sala)**: cada nivel tiene un limite de `ROOM_SELECT_TIME_LIMIT_SEC` (12s, en `constants.ts`) para seleccionar el vaso. Sin esto, un jugador que se desconecta sin elegir dejaria el Battle Royale colgado para siempre (nunca se llega a `revealed=true`, porque `allChosen` exige que todos los sobrevivientes hayan elegido). `enableChoicesSelection` arranca `startSelectionTimer` en modo sala para **todos** (incluidos eliminados y host), pero el contador visible (`Hud.showSelectTimer`) solo se muestra al jugador vivo que aun no eligio. Al vencer: (1) el jugador vivo que no eligio auto-envia un slot invalido (`submitRoomChoice(-1)` -> queda eliminado, ese `-1` nunca matchea el `currentCoinSlot`); (2) el host, tras un margen (`ROOM_FORCE_RESOLVE_GRACE_MS`, 2.5s, para que llegue alguna eleccion remota en vuelo), corre `forceResolveRound`, que marca con `-1` a cualquier sobreviviente sin eleccion y pone `revealed=true` (con reintento ante conflicto de version), destrabando la ronda aunque alguien se haya ido. El timer se limpia (`clearSelectionTimer`) al salir de `waitingChoice` (`revealMultiplayerChoices`, `endMultiplayerGame`, `startRound`, `dispose`).

## Arranque por toque (movil)

El arranque/reintento entra por un `pointerdown` en el container que llama a `onAction` (solo reacciona en ready / roundEnd / gameOver).
**No devolverlo al canvas**: la pantalla de inicio y la de game over son un overlay
que lo tapa, asi que el toque moria ahi y en celular el juego no se podia empezar
(no hay Enter). Es `pointerdown` y no `click` porque el `LeaderboardPanel` compartido
corta la propagacion de los `pointerdown` de su propia UI. Ver el `CLAUDE.md` raiz,
"El toque de arranque no puede colgar del canvas".
