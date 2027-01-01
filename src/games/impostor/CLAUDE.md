# Impostor (impostor)

Deduccion social, **solo de sala**. A todos menos al/los impostor/es se les muestra en
privado la misma **palabra secreta** y su categoria; el impostor solo ve la **categoria**
(sabe que es impostor, no la palabra). Por turnos cada uno escribe **una palabra-pista**
relacionada; todos las ven. Despues se **vota** quien es el impostor: si el mas votado es
un impostor, tiene una chance de **adivinar la palabra** para robar la ronda. Un partido son
`ROUNDS_PER_MATCH` rondas (3); gana el de mas puntos.

Es el 5to juego con **game server autoritativo** (`server/`, socket.io en Railway), como
Bomba Palabra / Cadena de Palabras / PONG / Basta. Como Basta, el server **NO** consulta el
diccionario: usa un banco propio de palabras por categoria (`server/src/words-impostor.ts`).
El server reparte roles, arbitra el flujo (fases + deadlines) y computa el puntaje. Ver la
seccion "Game server" del `CLAUDE.md` raiz.

## Solo de sala (sin modo un jugador)

No tiene modo solo: sin `?room=` muestra "Solo en salas" con link a `/rooms/`. Sin
credenciales de Supabase o sin `VITE_GAME_SERVER_URL` muestra "No disponible". **Excepcion
deliberada a la regla de degradacion** del repo (igual que Basta / Bomba / Cadena): Impostor
existe por el server (reparte roles y arbitra fases/votos/puntaje). Aparece en la landing y en
el picker/votacion de salas.

## Reparto de responsabilidades

- **Supabase / RoomMode**: lobby, briefing, marcador acumulado, rejoin. `initRoomMode("impostor",
  {...})`; al terminar `room.reportScore(...)` en vez de `hud.showRanking(...)`. Puntaje de la
  ronda **placement-based** (mayor = mejor): `ranking.length - place`. El ranking global cuenta victorias en sala (`ranking: "wins"` en `meta.ts`): el puesto viaja aparte en `reportScore(score, { place, players })`.
- **Game server** (`/impostor`): roles (palabra / impostor), pistas por turno, votos, adivinanza,
  puntaje y todas las transiciones de fase (con `setTimeout` propio, no dependen del host del room).

Como el server arbitra sus fases solo, la partida llega a "over" aunque todos esten idle =>
**NO declara `roomTimeLimitSec`** (igual que Basta/Bomba/Cadena/Pong). Y como el puntaje es
`direction: "higher"` (default), `meta.ts` **omite** `scoring`.

## El rol es privado (no espiable)

El rol (si sos impostor, y la palabra si sos inocente) viaja **solo** por el evento dirigido
**`im:you`** (`room.emitTo`), **nunca** en el broadcast `im:state`. Asi nadie puede leer del
snapshot quien es el impostor ni cual es la palabra. El server manda `im:you` a cada jugador al
empezar cada ronda (fase `reveal`) y de nuevo al **reconectar** en plena ronda (F5). La palabra
secreta solo aparece en `im:state` en la fase `result` (ya termino la ronda, se puede revelar).

## Flujo de una ronda (fases del server, `ImPhase`)

1. `waiting` — espera a que conecte el roster (gracia `START_GRACE_MS` = 8s). Arranca cuando
   estan todos conectados o al vencer la gracia. Necesita >= 2 seats (para que haya un inocente).
2. `reveal` — sortea categoria + palabra y reparte roles (`impostorCount`: 2 con 7+ jugadores,
   si no 1). `REVEAL_MS` (6s) para que cada uno lea su ficha privada (`im:you`).
   - **El impostor sale entre los que menos veces lo fueron** (`pickImpostors`, contador
     `impostorTimes`, desempate al azar). Al azar puro, en 3 rondas uno podia ser impostor dos
     veces y otro ninguna, y como el impostor que gana suma mas, el sorteo decidia el partido.
     Con 3+ jugadores ahora nadie repite hasta que todos lo fueron.
   - **La categoria no se repite en rondas seguidas** (`pickWord(exclude, avoidCategory)`), y
     una categoria con todas sus palabras usadas queda afuera del sorteo.
3. `clues` — orden de turnos **barajado** (`CLUE_LAPS` = 1 vuelta). El jugador de turno escribe
   una palabra-pista (`im:clue`); el server la agrega y avanza. Tope por turno `CLUE_TURN_MS`
   (37.5s) -> pista vacia y pasa al siguiente. Los turnos de desconectados se saltean (pista vacia).
   **Pistas rechazadas** (`clueProblem`, evento dirigido `im:reject {reason}`; el turno sigue
   siendo del mismo jugador y el cliente le rehabilita el campo con el motivo en rojo):
   - **repetida** (`sameClue`, sin acentos ni mayusculas): copiar la pista de otro era la salida
     gratis del impostor;
   - **canta la palabra** (`clueRevealsWord`: lo que valdria como adivinanza correcta — palabra,
     alias, apellido — o la palabra metida adentro, "milanesas", desde 4 letras). **Solo a los
     inocentes**: rechazarsela al impostor le avisaria que acerto la palabra.
   **Si el de turno se desconecta**, su reloj se recorta a `ABSENT_TURN_MS` (5s) en vez de
   esperarle los 37.5s. Si vuelve (F5) en su turno recupera `REJOIN_TURN_MS` (12s), **una sola
   vez por turno** (`rejoinGranted`), para que recargar en loop no estire el turno.
   Dada la **ultima** pista no se salta a la votacion: la fase sigue en `clues` con `turn = null`
   durante `CLUES_RECAP_MS` (3.5s) para que la mesa alcance a leer lo que escribio el ultimo
   (`endClues`). **`currentTurn()` devuelve null cuando se agotaron los turnos**: sin ese corte el
   modulo daba la vuelta y volvia a marcar de turno al primero durante la pausa.
4. `voting` — `VOTE_MS` (60s; era 30 y no alcanzaba para discutir, que es lo que pasa en esta
   fase): cada uno vota (`im:vote {target}`, cambiable/toggle, no a si mismo).
   Cierra al vencer o `VOTE_GRACE_MS` (3s; era 1.2 y el adelanto no se notaba) despues de que
   votaron todos los presentes; el reloj visible se reinicia a esa gracia (`maybeHurryVote`), y
   tambien se adelanta si el unico que faltaba votar se desconecta (`leave`). El mas
   votado es el **acusado**; empate o sin votos -> nadie acusado (el impostor zafa).
5. `guess` — solo si el acusado **es** impostor. `GUESS_MS` (20s) para que **ese** impostor
   escriba su adivinanza (`im:guess`); acierta si normaliza igual que la palabra secreta. Mismo
   recorte que las pistas: acusado desconectado -> `ABSENT_TURN_MS`, y si vuelve, `REJOIN_TURN_MS`.
6. `result` — `RESULT_MS` (9s): revela impostor/es + palabra + desenlace + puntos de la ronda.
   Desenlaces (`ImOutcomeKind`): `impostor-survived` (no fue el mas votado), `impostor-guessed`
   (descubierto pero adivino), `impostor-caught` (descubierto y fallo). Luego: quedan rondas ->
   `reveal`; si no -> `over`.
7. `over` — `im:gameover` con el ranking final; cada cliente reporta su placement.
   - **Desempate** (issue #163; con 3 rondas y 0-4 puntos por ronda los empates en el total
     eran moneda corriente): mas puntos, despues mas veces **"lo vio"** (`saw`: rondas en que,
     siendo inocente, voto a un impostor), despues menos veces **descubierto** (`caught`: lo
     acusaron siendo impostor y no adivino). Los dos contadores los lleva el sim en `resolve`
     y viajan en cada fila del `im:gameover`. Si siguen iguales en las tres cosas **comparten
     puesto** (1, 1, 3): no hay un criterio justo mas, y sortear le regalaria una victoria del
     ranking global a uno. (Con el puesto por indice, dos jugadores con el mismo total se
     llevaban distinto puntaje de sala segun el orden del roster.)
   - **Veredicto del partido en pantalla** (`Hud.renderFinal`): antes no habia ninguno; el
     RoomOverlay tapaba todo apenas llegaba el gameover y mostraba el puntaje de sala
     (`jugadores - puesto`), nunca los puntos de Impostor ni quien los saco. Ahora el juego
     muestra "Gana X" (o "Empate en el primer puesto") con la ficha del ganador sellada, la
     tabla con puesto / "lo vio" / "descubierto" / puntos, y, si el primero empato en puntos,
     una linea que explica con que se desempato. El reporte a la sala espera
     `FINAL_BOARD_MS` (9 s, `constants.ts`): todos reciben el gameover a la vez, asi que la
     ronda cierra igual de pareja, solo mas tarde. Un F5 en esa ventana recibe el gameover de
     nuevo al reconectar y reporta igual (`beginCountdown` no pisa el estado `over`).

## Puntaje (tuning, `server/src/games/impostor.ts`)

Por equipo: si ganan los **impostores** (zafaron o adivinaron), cada impostor suma
`IMPOSTOR_WIN_PTS` (3); si ganan los **inocentes** (descubrieron y el impostor no adivino),
cada inocente suma `INNOCENT_WIN_PTS` (2). Ademas, **cada inocente que voto a un impostor suma
`CORRECT_VOTE_BONUS` (1), gane o pierda su equipo** ("lo vio" en el resultado,
`ImOutcome.scores[].votedRight`, ya sumado en `points`): antes el que votaba a ciegas cobraba lo
mismo que el que lo descubrio, y los totales empataban mucho. El impostor rota parejo (ver
`reveal`), asi que los puntos de impostor se reparten a lo largo del partido.

## Banco de palabras

`server/src/words-impostor.ts`: categorias (`WORD_CATEGORIES`) con palabras concretas y
adivinables en espanol rioplatense, mas dos categorias de nombres propios: **Futbolista argentino**
y **Futbolista del mundo** (nombres tomados de la base de github.com/nsh1z/impostor; solo los
nombres, no su codigo ni sus pistas). Como a una persona se la adivina por apodo o apellido, la
adivinanza del impostor se valida con `isCorrectGuess` (igual exacto, `ALIASES` como "kun" o
"cr7", un nombre mas completo que contenga la palabra, o el apellido solo si la palabra tiene dos).
La **categoria es una pista deliberada** para el impostor, asi
que las palabras de una categoria tienen que distinguirse entre si. `pickWord(exclude)` sortea sin
repetir en el partido. Se edita a mano; requiere redeploy del server. No se usa el diccionario.

## Module layout

- `main.ts` — monta `Game` en `#app`.
- `game/Game.ts` — orquestador: detecta modo sala (`initRoomMode`), carteles, countdown 3/2/1/YA
  (dispara `connect()`), guarda el rol de `im:you`, renderiza `im:state` por fase, y reporta el
  puntaje en `im:gameover`. Sonido de "tu turno" al cambiar el turno a uno mismo en `clues`.
- `game/Hud.ts` — DOM "Expediente noir" (ver DESIGN.md). La sala (lampara, cono de luz, polvo,
  viñeta, grano) es fija; cada fase arma una pieza del expediente: reveal (el **sobre
  confidencial** que se abre con tu palabra o el sello de impostor), clues (la **hoja de
  declaraciones** a maquina, la pista nueva se tipea), voting (la **rueda de reconocimiento**:
  fichas policiales, circulo de fibron en tu acusacion, chinches por voto), guess (ultima chance,
  la lampara en rojo via `data-phase` en la raiz) y result (**caso cerrado**: sellos CULPABLE /
  PROFUGO / INOCENTE sobre las fichas y el registro de puntos). Topbar en **dos filas**: arriba
  ronda + fase + roster (con mini retrato), abajo el reloj (barra anclada a `performance.now()`,
  sin drift) a lo ancho. Espera/resultados/tablero final los cubre el `RoomOverlay`.
  - **Gotcha (animaciones):** reveal y result **no** se rearman con cada broadcast del server
    (`revealSig` / `resultSig`): el estado se re-difunde cada tanto y el sobre se volveria a abrir
    y los sellos volverian a golpear. En clues, solo la pista que entro recien se tipea.
  - **Gotcha (scroll):** el grano de pelicula es mas grande que la pantalla (para moverse), asi
    que `.im__room` lleva `overflow: hidden` y los `input.focus()` van con `preventScroll`. Sin
    eso, al tomar foco el campo de la pista el navegador desplazaba `.im` y la escena entera
    quedaba corrida arriba a la izquierda.
  - **Gotcha:** en `clues` el panel **no** se reconstruye en cada snapshot (perderia el foco del
    input). Se keya en `turn|clues.length|myTurn` (`cluesSig`); mientras no cambie, solo se refresca
    reloj y roster. En `guess` con input propio tampoco se reconstruye (`panelMode === "guess"`).
    Voting/reveal/result si se reconstruyen (no tienen input con foco que perder).
  - **Gotcha (layout):** el reloj va en su **propia fila** y la escena lleva `padding-top: 44px`
    porque el strip de la sala (`.mg-room-strip`: fijo, centrado y pegado al borde superior, con
    codigo / ronda / luces de jugadores) **tapaba la barra de tiempo**. Cualquier chrome nuevo
    arriba tiene que quedar fuera de esa franja.
  - En `clues` con `turn === null` (la pausa de lectura) el panel muestra la lista completa y
    "Ya estan todas las pistas. Empieza la votacion..." en vez de "Turno de X".
  - Debajo del campo de la pista va la regla (`.im__cluenote`: no repetir ni cantar la palabra);
    `showClueError` la reemplaza por el motivo del `im:reject` en rojo y rehabilita el campo.
    Solo actua con `panelMode === "clues"`.
  - Resultado: por jugador, rol + "lo vio" (voto bien) + votos recibidos + puntos; la fila del
    mas votado va resaltada (`is-accused`).
- `game/avatar.ts` — retratos de ficha policial en SVG generados desde el nombre (`mugshot`):
  cabeza, pelo o sombrero, ojos, cejas, boca y un detalle, deterministicos (la misma cara en todas
  las pantallas sin viajar por la red). `bookingNumber` da el numero de la pizarra. El blanco y
  negro calido lo pone el CSS (`.im-face`).
- `game/devRoom.ts` — sala falsa **solo en dev** (`?dev=NICK&roster=A,B,C&code=X`) contra un game
  server local, para probar con varias pestañas sin crear salas en Supabase. En el build
  `import.meta.env.DEV` es false y queda eliminada.
- `game/ImpostorTransport.ts` — interfaz de transporte + tipos que **espejan** `server/src/protocol.ts`
  (regla de decoupling; si cambia el protocolo, tocar ambos lados).
- `game/SocketTransport.ts` — socket.io-client (import dinamico) contra `/impostor`. Anuncia
  `{code, nickname, roster}`; el server fija el orden de los jugadores con el roster.
- `game/SoundEffects.ts` — Web Audio sintetizado en clave noir (countdown tick 750Hz obligatorio,
  reveal, tu turno, apertura de voto, sting de acusacion, **teclazos** de maquina con cada pista
  nueva, **golpe de sello** en el resultado, ganar/perder), con su propio AudioContext.
- `game/constants.ts` — countdown, `GAME_SERVER_URL`, `MAX_WORD_LEN`.

## Gotchas

- **El `hidden` del Hud necesita ayuda del CSS.** `showStage` / `showMessage` / `showCountdown`
  prenden y apagan la escena, el cartel y el countdown con el atributo `hidden`, pero
  `.im__stage` (flex), `.im__overlay` y `.im__countdown` (grid) declaran su propio `display`,
  que pisa el `display: none` del user-agent. Sin la regla `.im [hidden] { display: none
  !important; }` de `style.css` el cartel de "esperando" y el **"YA" del countdown quedan
  clavados arriba de la escena**: la partida corre atras pero no se puede jugar. No sacar
  (Basta tenia el mismo bug; word-bomb y word-chain ya traian la regla). Si se agrega otro
  elemento que se apague con `hidden`, va adentro de `.im`.
- `im:reject` es **dirigido** y solo existe en `clues`: la pista rechazada no se agrega ni se
  difunde, asi que el resto de la mesa no se entera de que alguien casi canta la palabra.
- Los tipos del protocolo estan **duplicados** en cliente y server a proposito (decoupling).
  Mantenerlos en sync a mano; requiere redeploy del server al tocarlos.
- El rol **nunca** va en `im:state` (solo por `im:you`). No mover la palabra/impostor al broadcast:
  se podria espiar desde la consola quien es el impostor.
- Los votos viajan **crudos** en `im:state` (`votes: {voter,target}[]`), no como contador ni flag
  "mine": el cliente cuenta por sospechoso y deriva el propio (`voter === me`). A proposito, para que
  `im:state` sea un unico broadcast (no per-cliente).
- El puntaje de sala es placement-based, asi que **no** es una marca: el ranking global de este juego cuenta **victorias en sala** (`scoring.ranking: "wins"` en `meta.ts`; el game-over pasa `{ place, players }` a `reportScore`, y el que no figura en el ranking del server — entro tarde — reporta `{ ranked: false }`). Ver "Global rankings" en el CLAUDE.md raiz.
