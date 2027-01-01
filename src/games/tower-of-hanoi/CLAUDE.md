# Torres de Hanoi (tower-of-hanoi)

Rompecabezas clasico de las Torres de Hanoi: mover toda la torre de discos de la
primera varilla a la ultima, moviendo un disco a la vez y sin apoyar nunca un
disco sobre otro mas chico. Objetivo: resolver en la menor cantidad de
movimientos (el minimo es `2^n - 1`) y en el menor tiempo.

- **Solo (sin `?room=`)**: elegis la cantidad de discos (3, 4, 5, 6 o 7) y
  resolves. Ranking global por cantidad de discos (una variante por tamano).
- **Sala (`?room=`)**: antes de cada ronda se **vota** con cuantos discos se
  juega; despues cada jugador resuelve **su propia** torre y compite por
  movimientos/tiempo (no es tablero compartido, solo se comparte la cantidad de
  discos votada).

El juguete es una escena Three.js (madera torneada sobre un banco de carpintero; direccion
de arte en `DESIGN.md`); la interfaz (HUD, hoja de inicio / votacion / resultados, cuenta
regresiva) es DOM encima del canvas.

## Module layout

- `main.ts` — entry point, monta `Game` en `#app`.
- `game/Game.ts` — estados `ready | roomVote | countdown | playing | victory`,
  logica del tablero (3 varillas como pilas de tamanos), `handlePegClick` (la
  interaccion converge aca), teclas 1/2/3, countdown 3/2/1/YA compartido,
  victoria y ranking. Su bucle llama a `hud.frame(dt)`: hay un solo rAF.
- `game/Hud.ts` — DOM y puntero. Ademas reparte la pantalla (`reframe`): le dice a la
  escena en que recorte tiene que entrar el juguete segun lo que ocupe la hoja.
  La **interaccion con puntero** es clic-para-mover **y arrastrar**: un tap levanta el
  disco de arriba y lo deja seleccionado; un arrastre (`DRAG_THRESHOLD`, 6px) lo hace
  seguir al puntero y lo suelta en la varilla de destino. Todo se reduce a llamadas a
  `onPegClick` (levantar = seleccionar, soltar sobre otra = mover, soltar sobre la misma
  o afuera = deseleccionar), asi teclado, clic y arrastre comparten la misma logica.
- `game/scene/Stage.ts` — renderer, camara, discos, `pegAt(x, y)` (rayo contra el plano de
  las varillas: toda la columna cuenta, no hace falta acertarle al disco) y festejo.
- `game/scene/DiscMotion.ts` — el cuerpo de un disco: sube, viaja en arco, cae con gravedad,
  rebota una vez, o se niega (`refuse`).
- `game/scene/toy.ts` — medidas y geometria del juguete (discos con agujero, base, varillas,
  remate y chapa META, numeros).
- `game/scene/wood.ts` — la madera: material estandar con la veta calculada en el espacio
  del objeto (`onBeforeCompile`). Un solo programa para todas las maderas.
- `game/scene/workshop.ts` — banco, pared fuera de foco, luz de ventana, aserrin y virutas.
- `game/roomVote.ts` — controlador de la votacion de discos del modo sala (ver abajo).
- `game/constants.ts` — discos disponibles, claves de localStorage, countdown, tiempos de
  presentacion, colores de laca, `optimalMoves(n)` = `2^n - 1`.
- `game/SoundEffects.ts` — Web Audio sintetizado: countdown tick, levantar, golpe de madera
  (mas grave cuanto mas grande el disco), invalido, victoria.

## Decisiones no obvias

- **La animacion nunca frena la jugada.** El juego resuelve las pilas en el acto y
  `Stage.render` solo manda a viajar los discos que cambiaron de lugar; una orden nueva
  retoma desde donde este el disco. Jugando muy rapido puede haber varios en el aire.
- **El golpe suena cuando el disco llega** (`Stage.onLand`), no al apretar: por eso
  `playDrop` ya no lo llama `Game`.
- **El toque que gana no puede burbujear.** `handlePegClick` devuelve `true` si el toque fue
  de la partida y el Hud corta la propagacion. Antes ese mismo `pointerdown` seguia hasta el
  container, que ya veia `victory` y arrancaba otra cuenta: **ganar con clic o toque se
  salteaba la pantalla de victoria**. Ademas los toques se ignoran `RETRY_TAP_GUARD_MS`
  despues de ganar (Enter no espera).
- **Los resultados tardan `REVEAL_MS`** para que se vea caer el ultimo disco. `hideOverlay`
  cancela ese pase, asi que reiniciar en el medio es seguro.
- **La camara encuadra un rectangulo de pantalla** (`setFrame`, con `setViewOffset`): el mismo
  juguete entra al lado de la hoja en escritorio y debajo en el celu. El corte es 940px y esta
  en dos lugares: `reframe` y el media query de `style.css`.
- **La resolucion baja sola** en equipos lentos (`Stage.adapt`), hasta pixelRatio 1.
- **La meta no depende del color**: remate de bronce en la punta de la varilla y chapa "META".
  El tope del remate (radio 0.175) tiene que pasar por el agujero de los discos (`HOLE_R`).
- `showDiscVote` actualiza los botones en el lugar (se llama en cada sync): rehacerlos perdia
  el clic que estaba a mitad de camino.

## Modelo del tablero

`pegs: number[][]` — tres pilas; cada una lista de tamanos del fondo (indice 0)
al tope. La torre arranca completa en `pegs[0]` (mas grande abajo). `selected`
es la varilla con el disco levantado, o `null`. Tocar/levantar una varilla vacia
sin seleccion no hace nada; con seleccion, mover al tope destino solo si el disco
es mas chico que el de arriba (o la varilla esta vacia). Se gana cuando
`pegs[TARGET_PEG]` (la ultima, con el remate de bronce y la chapa META) tiene los `n` discos. Un
movimiento invalido (disco mayor sobre menor) suena, sacude el disco, avisa por que
(`hud.rejectMove`) y deselecciona; no cuenta como movimiento. El Hud
mantiene un espejo de `selected` (via `renderBoard`) para saber, durante un
arrastre, si ya hay un disco levantado.

## Ranking global (por discos: menos movimientos, luego menos tiempo)

Declara su `scoring` en `meta.ts` con `direction: "lower"` y
`variants: ["3","4","5","6","7"]` (una tabla por cantidad de discos). Como la
tabla guarda un solo `score` numerico, se codifican **movimientos y tiempo** en
un numero con `encodeMovesTime(moves, seconds)` de `src/shared/scoring-core.ts`
(`movimientos * BASE + centisegundos`): ordenar ascendente ("lower") ordena por
movimientos y usa el tiempo como desempate. El `format` (`formatMovesTime`) lo
decodifica a `N mov - M:SS.cc`. A diferencia de sliding-puzzle / memory-match
(que ordenan por tiempo con `encodeTimeMoves`), aca **manda el movimiento**
porque el minimo (`2^n - 1`) es la marca a batir y el tiempo solo desempata
entre soluciones igual de eficientes.

## Modo sala: votacion de discos

La cantidad de discos de cada ronda se vota antes de jugar. Se implementa
**del lado del juego** (respetando el desacople: solo Hanoi necesita esta
votacion) reutilizando `public.room_match_state` (una fila jsonb por sala+ronda,
via `src/shared/room/matchState.ts`) — el mismo mecanismo que los tableros
compartidos, pero aca **no** es tablero compartido: cada jugador resuelve su
propia torre y solo se comparte el numero votado.

Flujo (`game/roomVote.ts`), disparado por el hook `onStart` de `RoomMode` cuando
la ronda pasa a `playing`:
- Estado durable: `{ phase: "voting" | "playing", votes: Record<player, discos>,
  discs, startedAt }`.
- El **host** crea la fila al cargar (insert; gana el primero ante la carrera
  host-viejo/host-nuevo). Si el host no aparece, pasados `CREATE_FALLBACK_MS`
  (6s, de `matchState.ts`) la crea cualquier jugador. Todos ven el overlay de
  votacion (`Hud.showDiscVote`).
- Cada jugador vota con un UPDATE optimista (version) local-first + ping; ante
  conflicto se refetchea. Patron identico a `sharedMatch.ts` de Memoria.
- El host cierra la votacion (mayoria; empate al azar) cuando **todos** votaron o
  al vencer `VOTE_TIMEOUT_MS`, y escribe `phase: "playing"` + `discs`.
- Cuando la fase pasa a `playing`, cada cliente arranca su ronda con esos discos
  (`beginCountdown()` con countdown 3/2/1/YA). El puntaje se reporta a la sala
  con `encodeMovesTime` (parcial por timeout = `direction "lower"` sin resolver,
  que `points.ts` ordena detras de las torres resueltas, igual que
  sliding-puzzle).

Cableado estandar (contrato minimo de `RoomMode`) mas el contexto extendido
(`code`, `me`, `round()`, `players()`, `isHost()`, `ping()`, `onSync()`) que usa
`RoomVote`. En el game-over el input manual (Enter) esta bloqueado en modo sala.

Gotcha: la votacion es host-autoritativa (el host tallya). Si el host se
desconecta durante la votacion, `roomMode` migra el control **solo** a los 20s
(antes el takeover era un boton manual que ni se dibujaba en fase `playing`, asi
que la votacion quedaba trabada hasta el tope de ronda) y el host nuevo la cierra.
El tope `VOTE_TIMEOUT_MS` acota la espera y cuenta contra el tope de ronda (3 min,
`roomTimeLimitSec` en `meta.ts`).

## Modo sala: F5 no reinicia la partida

Las varillas, los movimientos y el arranque del cronometro se persisten en
`sessionStorage` via `src/shared/room/roomRun.ts` (clave por sala+ronda+juego).
El corte esta en `startRoomVote()` —el hook `onStart`, que un reload vuelve a
disparar—: si `resumeSavedRun()` encuentra un snapshot, **se saltea la votacion
de discos** (ya se voto) y se retoma el tablero tal cual, sin countdown. El
tiempo se guarda como `startedAt` epoch y `update()` lo recalcula con
`elapsedSince()` mientras haya sala, asi recargar no reinicia ni pausa el reloj
(sin sala se sigue sumando `dt`). `handleVictory()` limpia el snapshot. Sin esto,
al recargar se rearmaba la torre con `moves = 0` y el cronometro desde cero, lo
que ademas era ventaja: el ranking es `direction: "lower"`.

## Arranque por toque (movil)

El arranque/reintento entra por un `pointerdown` en el container, con **los botones de discos (3 a 7)
exentos** (`e.target.closest(".overlay__disc-selector")` devuelve temprano): tocar una opcion la
elige y muestra su record, y el toque en cualquier otro lado arranca.

Antes el unico arranque era `Enter`, porque el handler del selector solo guardaba
la opcion y no empezaba nada: en el telefono se podia elegir el tamano y despues
no habia forma de jugar. Por eso el hint dice "toca la pantalla o presiona ENTER"
— un toque que arranca desde todos lados menos los botones no se adivina solo.
Ver el `CLAUDE.md` raiz, "El toque de arranque no puede colgar del canvas".
