/**
 * Contrato de mensajes socket.io de Bomba Palabra (namespace `/wordbomb`).
 *
 * El server es autoritativo: mantiene el turno, la mecha (deadline absoluto),
 * las vidas y el set de palabras usadas, y valida cada palabra contra el
 * diccionario embebido. Los clientes solo mandan su intento y animan localmente
 * la mecha entre snapshots. Mismo nivel de confianza spoofeable ya aceptado en el
 * repo (los clientes declaran su nickname); el server no escribe en Supabase.
 */

/** Vista publica de un jugador dentro de la partida. */
export interface WbPlayerView {
  nickname: string;
  lives: number;
  alive: boolean;
  /** Conectado al server ahora mismo (para las luces de estado del cliente). */
  connected: boolean;
}

export type WbPhase = "waiting" | "playing" | "over";

/** Snapshot completo que el server difunde en cada cambio. */
export interface WbState {
  phase: WbPhase;
  /** Nickname del jugador de turno, o null fuera de "playing". */
  turn: string | null;
  /** Fragmento (silaba/combo) que la palabra debe contener. */
  fragment: string | null;
  /** Fin de la mecha en epoch ms (el cliente lo anima), o null. */
  deadline: number | null;
  /** Ms restantes de la mecha al momento del broadcast. El cliente los ancla a su
   *  reloj monotono local (performance.now()) para animar el anillo sin depender
   *  del epoch del server (evita el drift de reloj entre maquinas). */
  fuseMs: number | null;
  /** Duracion total de la mecha de este turno, para la fraccion del anillo. */
  fuseTotalMs: number | null;
  players: WbPlayerView[];
  /** Palabras aceptadas en la partida (para mostrar el ritmo). */
  usedCount: number;
  /** Ultima palabra aceptada, para animarla una vez en los demas clientes. */
  lastAccepted: { player: string; word: string; seq: number } | null;
}

/** Motivo por el que se rechazo un intento (feedback privado al que lo mando). */
export type WbRejectReason = "not-a-word" | "missing-fragment" | "already-used" | "not-your-turn";

/**
 * Reacciones: el jugador cambia la cara de su personaje por un instante. Es un id
 * de un set cerrado (no texto libre, no emojis: el repo los prohibe y las caras se
 * dibujan en el SVG del personaje). El server solo las retransmite -- no tocan el
 * estado de la partida -- validando el id contra el allowlist y con un cooldown por
 * jugador. Se duplican en el cliente (game/constants.ts + game/WordBombTransport.ts).
 */
export type WbEmoteId = "risa" | "sorpresa" | "enojo" | "burla" | "llanto";

export interface WbGameover {
  /** Puesto por jugador: 1 = ganador (ultimo en pie). */
  ranking: { nickname: string; place: number }[];
}

/** Cliente -> Server. */
export interface WbClientToServer {
  "wb:join": (msg: { code: string; nickname: string; roster: string[] }) => void;
  "wb:submit": (msg: { word: string }) => void;
  /** Texto en vivo del jugador de turno (se retransmite tal cual, sin validar). */
  "wb:typing": (msg: { text: string }) => void;
  /** Reaccion del jugador (id del allowlist; el server la valida y la difunde). */
  "wb:emote": (msg: { emote: WbEmoteId }) => void;
}

/** Server -> Cliente. */
export interface WbServerToClient {
  "wb:state": (state: WbState) => void;
  "wb:invalid": (msg: { reason: WbRejectReason }) => void;
  "wb:typing": (msg: { player: string; text: string }) => void;
  "wb:emote": (msg: { player: string; emote: WbEmoteId }) => void;
  "wb:gameover": (msg: WbGameover) => void;
}

/* ==================== CADENA DE PALABRAS (namespace /wordchain) ==================== */

/**
 * Contrato de mensajes socket.io de Cadena de Palabras (namespace `/wordchain`).
 *
 * Fork de Bomba Palabra con otra mecanica: el reto es una LETRA (no un fragmento) y
 * la palabra tiene que EMPEZAR con ella; su ultima letra pasa a ser el reto del
 * siguiente. Una sola vida: si se te acaba el reloj quedas eliminado en el acto.
 * Server autoritativo igual que Bomba (turno, reloj, validacion contra el diccionario)
 * y misma confianza spoofeable; no escribe en Supabase.
 */

export interface WcPlayerView {
  nickname: string;
  /** Sigue en pie. Con una sola vida, `false` = eliminado. */
  alive: boolean;
  connected: boolean;
  /** Cuantos eslabones aporto (palabras aceptadas) — se muestra como su racha. */
  links: number;
}

export type WcPhase = "waiting" | "playing" | "over";

export interface WcState {
  phase: WcPhase;
  turn: string | null;
  /** Letra con la que tiene que empezar la palabra del jugador de turno. */
  letter: string | null;
  /** Fin del reloj del turno en epoch ms, o null. */
  deadline: number | null;
  /** Ms restantes al momento del broadcast; el cliente los ancla a performance.now()
   *  para animar el anillo sin drift de reloj (ver Bomba Palabra). */
  clockMs: number | null;
  /** Duracion total del reloj de este turno, para la fraccion del anillo. */
  clockTotalMs: number | null;
  players: WcPlayerView[];
  /** Largo de la cadena forjada (palabras aceptadas en la partida). */
  chainLength: number;
  /** Ultima palabra aceptada, para sellarla una vez en los demas clientes. */
  lastAccepted: { player: string; word: string; seq: number } | null;
}

/** Motivo del rechazo (feedback privado al que lo mando). */
export type WcRejectReason = "not-a-word" | "wrong-initial" | "already-used" | "not-your-turn";

/** Reacciones: mismo set cerrado que Bomba Palabra (ids, nunca glifos). */
export type WcEmoteId = "risa" | "sorpresa" | "enojo" | "burla" | "llanto";

export interface WcGameover {
  /** Puesto por jugador: 1 = ganador (ultimo en pie). */
  ranking: { nickname: string; place: number }[];
}

/** Cliente -> Server. */
export interface WcClientToServer {
  "wc:join": (msg: { code: string; nickname: string; roster: string[] }) => void;
  "wc:submit": (msg: { word: string }) => void;
  "wc:typing": (msg: { text: string }) => void;
  "wc:emote": (msg: { emote: WcEmoteId }) => void;
}

/** Server -> Cliente. */
export interface WcServerToClient {
  "wc:state": (state: WcState) => void;
  "wc:invalid": (msg: { reason: WcRejectReason }) => void;
  "wc:typing": (msg: { player: string; text: string }) => void;
  "wc:emote": (msg: { player: string; emote: WcEmoteId }) => void;
  "wc:gameover": (msg: WcGameover) => void;
}

/* ============================ PONG (namespace /pong) ============================ */

/**
 * Contrato de mensajes socket.io de PONG (namespace `/pong`).
 *
 * En sala el juego es PvP: la sala se empareja de a dos (jugadores 0-1, 2-3, ...);
 * el impar juega contra la IA. Cada par es un "match" con su propia pelota. El
 * server es autoritativo de la fisica de la pelota, las colisiones y el puntaje;
 * cada cliente solo controla su paleta (manda su Y) y renderiza los snapshots
 * (prediccion + reconciliacion suave entre ellos). Mismo nivel de confianza
 * spoofeable ya aceptado en el repo; el server no escribe en Supabase.
 */

export interface PongBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rapidez actual (rampa por cada rebote de paleta). */
  speed: number;
  /** Rebotes de paleta acumulados (para la rampa de velocidad). */
  hits: number;
}

export type PongPhase = "countdown" | "playing" | "over";

/** Snapshot del match que el server difunde a cada jugador del par. */
export interface PongMatchState {
  /** Lado de ESTE jugador: "p1" = paleta izquierda, "p2" = paleta derecha. */
  side: "p1" | "p2";
  /** Reloj de la SIMULACION (ms, epoch del server) al que corresponde este estado.
   *  Avanza de a TICK_MS exactos, no es el Date.now() del envio: es la linea de
   *  tiempo sobre la que el cliente interpola (ver `renderFromSnaps` del cliente).
   *  Sin esto el cliente tiene que usar la hora de llegada del paquete y el jitter
   *  de entrega se convierte en velocidad falsa de la pelota. */
  t: number;
  phase: PongPhase;
  ball: PongBall;
  /** Y de la paleta izquierda / derecha (coord de vista, no escaladas). */
  p1Y: number;
  p2Y: number;
  p1Score: number;
  p2Score: number;
  /** El rival de ESTE jugador es la IA del server (impar sin pareja o ausente). */
  vsAi: boolean;
}

/** Cliente -> Server. */
export interface PongClientToServer {
  "pg:join": (msg: { code: string; nickname: string; roster: string[] }) => void;
  /** Posicion Y de la paleta propia (coord de vista). */
  "pg:paddle": (msg: { y: number }) => void;
}

/** Server -> Cliente. */
export interface PongServerToClient {
  "pg:state": (state: PongMatchState) => void;
}

/* ============================ BASTA (namespace /basta) ============================ */

/**
 * Contrato de mensajes socket.io de Basta / Tutti Frutti (namespace `/basta`).
 *
 * Se sortea una LETRA y cada jugador llena 7 categorias con palabras que empiecen
 * con ella. El primero que completa las 7 grita BASTA y corta a los demas (gracia
 * corta). Despues las respuestas se validan por VOTACION entre jugadores: cada uno
 * puede tachar como invalidas las respuestas ajenas, y la mayoria las tumba. El
 * server NO valida contra el diccionario (a diferencia de Bomba/Cadena) — solo
 * arbitra el flujo, guarda las respuestas y computa el puntaje. Un partido son
 * varias letras; gana el de mas puntos. Mismo nivel de confianza spoofeable ya
 * aceptado en el repo; el server no escribe en Supabase.
 */

/** Las 7 categorias (ids fijos). Deben coincidir con `CATEGORIES` del cliente. */
export type BtCategoryId =
  | "nombre"
  | "apellido"
  | "lugar"
  | "color"
  | "comida"
  | "animal"
  | "cosa";

export type BtPhase = "waiting" | "filling" | "grace" | "voting" | "reveal" | "over";

/** Vista publica de un jugador dentro de la partida. */
export interface BtPlayerView {
  nickname: string;
  connected: boolean;
  /** Cuantas de las 7 categorias tiene llenas en la letra actual (solo en filling,
   *  para la tension; NO revela el contenido). */
  filledCount: number;
  /** Puntaje acumulado del partido. */
  total: number;
  /** Solo en voting: ya mando su hoja de tachados. Es lo unico que se sabe del voto
   *  ajeno hasta el reveal (a quien tacho no se ve, para no arrastrar a la mesa). */
  voted: boolean;
}

/**
 * Como quedo puntuada una respuesta al revelar (para el desglose). `invalid` es la
 * anulacion automatica: una sola letra no es una palabra (con la letra A, un apellido
 * que dice "A"), asi que el server la descarta sin pasar por la votacion.
 */
export type BtCellStatus = "unique" | "repeated" | "rejected" | "empty" | "invalid";

/** Una celda revelada (en voting/reveal): la respuesta de un jugador en una categoria. */
export interface BtCell {
  player: string;
  category: BtCategoryId;
  /** Texto tal cual lo escribio (vacio si no puso nada). */
  text: string;
  /** Solo en reveal: como quedo puntuada y cuantos puntos dio. */
  status: BtCellStatus | null;
  points: number | null;
}

/** Un voto de rechazo crudo. Se difunden recien en el REVEAL (durante la votacion
 *  solo se sabe QUIEN ya voto, no a quien tacho): la hoja de tachados se manda
 *  entera y de una sola vez al confirmar. */
export interface BtVote {
  voter: string;
  target: string;
  category: BtCategoryId;
}

/** Snapshot completo que el server difunde en cada cambio. */
export interface BtState {
  phase: BtPhase;
  /** Letra en juego (mayuscula), o null fuera de una letra. */
  letter: string | null;
  /** Indice de la letra actual (0-based) y total de letras del partido. */
  letterIndex: number;
  totalLetters: number;
  /** Fin de la fase actual en epoch ms (filling tope / grace / voting / reveal), o null. */
  deadline: number | null;
  /** Ms restantes de la fase al broadcast; el cliente los ancla a performance.now()
   *  para animar el reloj sin drift (ver Bomba Palabra). */
  clockMs: number | null;
  /** Duracion total de la fase actual (para la fraccion de la barra). */
  clockTotalMs: number | null;
  players: BtPlayerView[];
  /** Quien grito BASTA en esta letra, o null. */
  bastaBy: string | null;
  /** Respuestas reveladas de TODOS (solo en voting/reveal; null en filling). */
  cells: BtCell[] | null;
  /** Votos de rechazo crudos, solo en REVEAL (null en el resto, votacion incluida:
   *  mientras se vota, lo unico publico es el `voted` de cada jugador). */
  votes: BtVote[] | null;
  /** Puntos ganados por cada jugador en esta letra (solo en reveal; null si no). */
  letterScores: { player: string; points: number }[] | null;
}

export interface BtGameover {
  /** Puesto por jugador: 1 = ganador (mas puntos). Incluye el total final. */
  ranking: { nickname: string; place: number; total: number }[];
}

/** Cliente -> Server. */
export interface BtClientToServer {
  "bt:join": (msg: { code: string; nickname: string; roster: string[] }) => void;
  /** Hoja completa del jugador para la letra actual (debounced; el server guarda la ultima). */
  "bt:fill": (msg: { answers: Partial<Record<BtCategoryId, string>> }) => void;
  /** Declara BASTA: el server exige tener las 7 categorias no vacias. */
  "bt:basta": (msg: Record<string, never>) => void;
  /** Hoja de tachados COMPLETA del votante, mandada de una sola vez al confirmar
   *  ("Listo"): mientras revisa, el tachado es local y nadie lo ve. Confirma una
   *  vez por letra — el server ignora los reenvios. Cuando confirmaron todos los
   *  jugadores conectados, la votacion se cierra sin esperar el tope. */
  "bt:vote": (msg: { rejects: { target: string; category: BtCategoryId }[] }) => void;
}

/** Server -> Cliente. */
export interface BtServerToClient {
  "bt:state": (state: BtState) => void;
  /** Dirigido: al (re)conectar durante el llenado, el server le devuelve al jugador
   *  SU propia hoja (que vive en el server) para que un F5 no la pierda. */
  "bt:you": (msg: { answers: Partial<Record<BtCategoryId, string>> }) => void;
  "bt:gameover": (msg: BtGameover) => void;
}

/* ========================= NEON DRIFT (namespace /carrace) ========================= */

/**
 * Contrato de mensajes socket.io de Neon Drift (namespace `/carrace`).
 *
 * A diferencia del resto, el server NO simula: es un RELAY. Cada cliente corre su
 * propia carrera (fisica local, mismo circuito y mismos obstaculos por seed) y solo
 * difunde su posicion para que los demas lo vean; el server la reenvia. Reemplaza al
 * canal de broadcast de Supabase, que topea ~100 mensajes/s por canal — justo donde
 * caia una sala llena (8 jugadores x 10/s = 80/s) y el socket se moria en silencio.
 *
 * Lo unico que el server si recuerda es la votacion de circuito de la ronda: el
 * ultimo `cr:map` anunciado se le reenvia a cualquiera que se conecte despues, que es
 * lo que el modelo de Supabase no podia dar (el que entraba tarde se quedaba sin el
 * anuncio y caia al circuito por seed, no al votado).
 *
 * Mismo nivel de confianza spoofeable ya aceptado en el repo; el server no escribe en
 * Supabase (lobby / marcador / rejoin siguen en la DB).
 */

/** Snapshot de posicion de un auto. El `p` lo estampa el SERVER con el nickname del
 *  socket emisor: asi nadie puede mover el auto de otro (el cliente manda el resto). */
export interface CrPos {
  /** Nickname del emisor (lo pone el server, no el cliente). */
  p: string;
  x: number;
  y: number;
  /** Angulo del auto en radianes. */
  a: number;
  /** Vuelta actual (0-based). */
  l: number;
  /** Progreso dentro de la vuelta ∈ [0,1). */
  s: number;
  /** True cuando el emisor ya cruzo la meta final. */
  f: boolean;
}

/** Cliente -> Server. */
export interface CrClientToServer {
  /** `round` scopea el estado: una ronda nueva descarta los votos de la anterior. */
  "cr:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** Posicion propia (sin `p`: lo estampa el server). */
  "cr:pos": (msg: Omit<CrPos, "p">) => void;
  /** Voto por un circuito (indice), antes de largar. */
  "cr:vote": (msg: { m: number }) => void;
  /** Circuito ganador que anuncia el anfitrion al cerrar la votacion. */
  "cr:map": (msg: { m: number }) => void;
}

/** Server -> Cliente. */
export interface CrServerToClient {
  "cr:pos": (msg: CrPos) => void;
  "cr:vote": (msg: { p: string; m: number }) => void;
  "cr:map": (msg: { m: number }) => void;
}

/* ===================== CANNON DODGE (namespace /cannondodge) ===================== */

/**
 * Contrato de mensajes de Cannon Dodge (namespace `/cannondodge`). RELAY como Neon
 * Drift: cada cliente simula la misma isla por semilla y solo difunde su pirata. El
 * server recuerda la ultima posicion de cada uno en la ronda para el que llega o
 * reconecta. Se duplica en `src/games/cannon-dodge/game/DodgeTransport.ts`.
 */
export interface CdPos {
  /** Nickname del emisor (lo pone el server, no el cliente). */
  p: string;
  x: number;
  y: number;
  /** Hacia donde mira, en radianes. */
  a: number;
  /** False desde que lo hundieron (se dibuja como naufragio). */
  alive: boolean;
}

/** Cliente -> Server. */
export interface CdClientToServer {
  /** `round` scopea el estado: una ronda nueva descarta las posiciones de la anterior. */
  "cd:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** Posicion propia (sin `p`: lo estampa el server). */
  "cd:pos": (msg: Omit<CdPos, "p">) => void;
}

/** Server -> Cliente. */
export interface CdServerToClient {
  "cd:pos": (msg: CdPos) => void;
}

/* ========================== IMPOSTOR (namespace /impostor) ========================== */

/**
 * Contrato de mensajes socket.io de Impostor (namespace `/impostor`).
 *
 * Deduccion social: a todos menos al/los impostor/es se les muestra en PRIVADO la misma
 * palabra secreta y su categoria; el impostor solo ve la categoria (sabe que es impostor,
 * no la palabra). Por turnos cada uno escribe UNA palabra-pista relacionada; todos las ven.
 * Despues se VOTA quien es el impostor. Si el mas votado es un impostor, tiene una chance de
 * ADIVINAR la palabra para robar la ronda. Un partido son varias rondas; gana el de mas puntos.
 *
 * Como Basta, el server arbitra todo el flujo (fases + deadlines con setTimeout propio) y NO
 * usa el diccionario. El rol (palabra / impostor) viaja SOLO por el evento dirigido `im:you`,
 * nunca en el broadcast `im:state`, para que no se pueda espiar quien es el impostor.
 */

export type ImPhase = "waiting" | "reveal" | "clues" | "voting" | "guess" | "result" | "over";

/** Vista publica de un jugador (nunca revela su rol). */
export interface ImPlayerView {
  nickname: string;
  connected: boolean;
  /** Puntaje acumulado del partido. */
  total: number;
  /** Ya dio su pista en la ronda de pistas (solo en clues). */
  clued: boolean;
  /** Ya voto (solo en voting; no revela a quien). */
  voted: boolean;
}

/** Una pista dada, en orden de turno. */
export interface ImClue {
  player: string;
  word: string;
}

/** Un voto crudo (se revela en voting/result; el cliente cuenta y deriva el propio). */
export interface ImVoteView {
  voter: string;
  target: string;
}

export type ImOutcomeKind = "impostor-survived" | "impostor-guessed" | "impostor-caught";

/** Resumen de la ronda (solo en result). */
export interface ImOutcome {
  kind: ImOutcomeKind;
  /** Que escribio el impostor al intentar adivinar, o null. */
  guess: string | null;
  /** Puntos ganados esta ronda por jugador. `votedRight`: inocente que voto a un impostor
   *  (ya incluye su bonus en `points`). */
  scores: { player: string; points: number; votedRight: boolean }[];
  winners: "impostores" | "inocentes";
}

/** Snapshot que el server difunde en cada cambio. NUNCA incluye roles ni la palabra
 *  salvo en `result` (donde ya termino la ronda y se puede revelar). */
export interface ImState {
  phase: ImPhase;
  /** Ronda actual (1-based) y total del partido. */
  round: number;
  totalRounds: number;
  /** Categoria de la palabra secreta (visible a todos, incluido el impostor). */
  category: string | null;
  /** Fin de la fase actual en epoch ms, o null. */
  deadline: number | null;
  /** Ms restantes de la fase al broadcast; el cliente los ancla a performance.now(). */
  clockMs: number | null;
  clockTotalMs: number | null;
  players: ImPlayerView[];
  /** Nickname del jugador de turno en clues, o null. */
  turn: string | null;
  /** Pistas dadas hasta ahora en la ronda, en orden de turno. */
  clues: ImClue[];
  /** Votos crudos (solo en voting/result; null si no). */
  votes: ImVoteView[] | null;
  /** Impostor/es revelado/s (solo en result). */
  impostors: string[] | null;
  /** Palabra secreta revelada (solo en result). */
  word: string | null;
  /** Acusado = mas votado (solo en guess/result; null si empate o nadie). */
  accused: string | null;
  /** Resumen de la ronda (solo en result). */
  outcome: ImOutcome | null;
}

export interface ImGameover {
  /**
   * Ordenado por puesto. Desempate: total, despues mas `saw`, despues menos `caught`;
   * si coinciden las tres cosas el `place` se comparte (1, 1, 3).
   */
  ranking: {
    nickname: string;
    place: number;
    total: number;
    /** Rondas en que, siendo inocente, voto a un impostor ("lo vio"). */
    saw: number;
    /** Veces que lo descubrieron siendo impostor y no adivino la palabra. */
    caught: number;
  }[];
}

/** Motivo de rechazo de una pista, para mostrarselo al que la escribio. */
export interface ImReject {
  reason: string;
}

/** Rol privado que recibe cada jugador al empezar la ronda (y al reconectar). */
export interface ImYou {
  round: number;
  impostor: boolean;
  /** La palabra secreta si es inocente; null si es impostor. */
  word: string | null;
  category: string;
  /** Los otros impostores (solo si es impostor y hay 2). */
  mates: string[];
}

/** Cliente -> Server. */
export interface ImClientToServer {
  "im:join": (msg: { code: string; nickname: string; roster: string[] }) => void;
  /** Pista del jugador de turno (una palabra). El server valida que sea su turno. */
  "im:clue": (msg: { word: string }) => void;
  /** Voto de quien cree que es el impostor (cambiable hasta cerrar). */
  "im:vote": (msg: { target: string }) => void;
  /** Intento de adivinar la palabra (solo el impostor acusado, en guess). */
  "im:guess": (msg: { word: string }) => void;
}

/** Server -> Cliente. */
export interface ImServerToClient {
  "im:state": (state: ImState) => void;
  /** Dirigido: el rol privado del jugador (palabra o impostor). No viaja en im:state. */
  "im:you": (msg: ImYou) => void;
  "im:gameover": (msg: ImGameover) => void;
  /** Dirigido: la pista no se acepto (repetida o canta la palabra). El turno sigue. */
  "im:reject": (msg: ImReject) => void;
}

/* ------------------------------------------------------------------ *
 * Telefono Cortado (`tc:*`, namespace /telefonocortado)
 * ------------------------------------------------------------------ *
 *
 * Telefono descompuesto con dibujos. Cada jugador escribe una frase secreta; despues
 * le llega la frase de OTRO y la dibuja; despues le llega el dibujo de un TERCERO y
 * tiene que adivinar la frase original. Al final se revela cada cadena completa
 * (frase -> dibujo -> adivinanza). Con 1-2 jugadores no hay fase de escritura: las
 * frases salen de un banco del server (si no, el que adivina seria el que la escribio).
 *
 * Como Basta e Impostor, el server arbitra todo el flujo (fases + deadlines con
 * setTimeout propio) y NO usa el diccionario. Lo que le toca a cada jugador (la frase
 * a dibujar, el dibujo a adivinar, la pista) viaja SOLO por el evento dirigido
 * `tc:you`, nunca en el broadcast `tc:state`: si la frase a adivinar viajara en el
 * state, se leeria desde las devtools y la adivinanza no valdria nada.
 */

export type TcPhase = "waiting" | "writing" | "drawing" | "guessing" | "reveal" | "over";

/** Vista publica de un jugador (nunca revela su frase, su dibujo ni su pista). */
export interface TcPlayerView {
  nickname: string;
  connected: boolean;
  /** Ya entrego lo que pedia la fase actual (frase / dibujo / acierto). */
  done: boolean;
  /** Puntaje acumulado del partido. */
  total: number;
}

/** Snapshot que el server difunde en cada cambio. Sin contenido secreto. */
export interface TcState {
  phase: TcPhase;
  /** Fin de la fase actual en epoch ms, o null. */
  deadline: number | null;
  /** Ms restantes de la fase al broadcast; el cliente los ancla a performance.now(). */
  clockMs: number | null;
  clockTotalMs: number | null;
  players: TcPlayerView[];
  /** Cuantas cadenas se van a revelar (solo en reveal/over). */
  totalChains: number | null;
}

/**
 * Lo que le toca al jugador en la fase actual. Dirigido, y reenviado al reconectar
 * (F5) y cada vez que avanza la pista.
 */
export interface TcYou {
  phase: TcPhase;
  /** Frase ajena que te toca dibujar (solo en drawing). */
  phrase: string | null;
  /** Dibujo ajeno que te toca adivinar, dataURL (solo en guessing). */
  drawing: string | null;
  /**
   * Pista tipo ahorcado de la frase a adivinar (solo en guessing): las letras
   * reveladas van tal cual, las ocultas como "_" y los espacios como " ". La frase
   * completa NUNCA se manda hasta el reveal.
   */
  hint: string | null;
  /** Lo ya entregado en esta fase, para repintarlo tras un F5. */
  submitted: string | null;
  /** Ya acertaste la frase (solo en guessing). */
  solved: boolean;
  /**
   * Intentos de adivinanza hechos (solo en guessing). Es lo que le avisa al cliente
   * que el ultimo fallo: comparar `submitted` no alcanza, porque repetir el mismo
   * intento no lo cambiaria.
   */
  attempts: number;
  /** El ultimo intento fallido estuvo cerca (a pocas letras de la frase). */
  close: boolean;
}

/** Una cadena completa, revelada al final. Se manda de a una (ver `tc:chain`). */
export interface TcChainView {
  /** Indice de la cadena y total, para que el cliente sepa cuando las tiene todas. */
  index: number;
  total: number;
  /** Quien escribio la frase. */
  author: string;
  phrase: string;
  /** True si la frase la puso el server porque el autor no llego a escribirla. */
  filled: boolean;
  /** Quien la dibujo (null si nadie llego a dibujarla). */
  artist: string | null;
  /** dataURL del dibujo, o null. */
  drawing: string | null;
  /** Quien intento adivinarla (null si a nadie le toco). */
  guesser: string | null;
  /** Su ultimo intento, o null. */
  guess: string | null;
  solved: boolean;
}

export interface TcGameover {
  ranking: { nickname: string; place: number; total: number }[];
}

/** Cliente -> Server. */
export interface TcClientToServer {
  /** `round` = ronda de la sala: el estado del server es de esa ronda y de ninguna otra. */
  "tc:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** La frase secreta propia (solo en writing). */
  "tc:phrase": (msg: { text: string }) => void;
  /** El dibujo terminado, dataURL (solo en drawing). */
  "tc:draw": (msg: { image: string }) => void;
  /** Un intento de adivinanza (solo en guessing; ilimitados hasta acertar). */
  "tc:guess": (msg: { text: string }) => void;
}

/** Server -> Cliente. */
export interface TcServerToClient {
  "tc:state": (state: TcState) => void;
  /** Dirigido: la tarea privada del jugador. No viaja en tc:state. */
  "tc:you": (msg: TcYou) => void;
  /**
   * Una cadena revelada. Se manda de a UNA (no un array con todas) porque cada
   * dibujo son decenas de KB en base64 y una sala de 8 juntaria ~500KB en un solo
   * mensaje, cerca del `maxHttpBufferSize` de socket.io (1MB por defecto).
   */
  "tc:chain": (msg: TcChainView) => void;
  "tc:gameover": (msg: TcGameover) => void;
}

/* ========================== MANCHON (namespace /paintturf) ========================== */

/**
 * Contrato de mensajes socket.io de Manchon (namespace `/paintturf`).
 *
 * Captura de territorio en tiempo real: cada jugador es un pincel que pinta las celdas
 * por las que pasa, y pisar celda ajena la roba. Gana el que mas celdas tiene cuando se
 * acaba el tiempo.
 *
 * El server es AUTORITATIVO, y tiene que serlo: la grilla es un estado COMPARTIDO en el
 * que todos escriben a la vez. Con un relay estilo Neon Drift (cada cliente simulando lo
 * suyo) dos clientes veriamos duenios distintos para la misma celda segun el orden en que
 * les llegan los mensajes, y el puntaje final seria distinto en cada pantalla. Asi que el
 * server corre la simulacion con paso fijo y difunde la verdad.
 *
 * El cliente manda INPUT (una direccion), nunca su posicion: si declarara `{x, y}` como
 * la paleta de PONG, cualquiera con las devtools se teletransporta y pinta el tablero
 * entero. A diferencia de un puntaje spoofeado (nivel de confianza que el repo ya acepta),
 * eso arruina la partida de los demas mientras se juega.
 *
 * Presupuesto de trafico: la sala llena son 8 jugadores y el broadcast va a 20 Hz, o sea
 * ~160 emits/s por sala — un tercio de lo que ya mueve PONG (60 Hz x 8). El estado de la
 * grilla NO viaja entero en cada snapshot: solo las celdas que cambiaron desde el ultimo
 * broadcast (`c`), y la grilla completa solo al entrar o reconectar (`pt:init`).
 */

/** Vista publica de un pincel dentro de la partida. */
export interface PtPlayerView {
  /** Asiento (indice en `seats` del `pt:init`): identifica color y puntaje. */
  i: number;
  x: number;
  y: number;
  /** Ms de aturdimiento que le quedan (0 = normal). Aturdido no pinta y va lento. */
  st: number;
  /** Ms que le faltan para volver a tener el salpicon listo (0 = listo). */
  cd: number;
  /** Conectado al server ahora mismo (para las luces del cliente). */
  on: boolean;
  /**
   * Numero del ultimo `pt:input` de ESTE jugador que el server tenia aplicado al
   * tomar el snapshot. Es lo que le permite al cliente reconciliar sin inventar
   * latencias: sabe exactamente hasta donde el server "lo escucho" y vuelve a
   * aplicar por su cuenta lo que mando despues. Ver `reconcile` en Game.ts.
   * Opcional solo por compatibilidad con un server todavia no redeployado.
   */
  n?: number;
  /**
   * Ms de simulacion que el server ya aplico del input `n` al tomar el snapshot. Sin
   * esto el cliente reproduce el input `n` entero desde que lo mando, y como el server
   * ya lo venia aplicando, el pincel propio salta entre 0 y un intervalo de envio
   * hacia adelante en cada snapshot (un serrucho de ~6 px). Opcional por lo mismo.
   */
  a?: number;
}

export type PtPhase = "waiting" | "preroll" | "playing" | "over";

/**
 * Estado inicial: geometria, asientos y la grilla COMPLETA. Se manda al entrar y en
 * cada reconexion (un F5 no puede dejar al jugador con el tablero en blanco).
 */
export interface PtInit {
  /** Asiento propio, o -1 para un espectador / alguien fuera del roster. */
  seat: number;
  /** Nicknames por asiento (el indice es el asiento y decide el color). */
  seats: string[];
  cols: number;
  rows: number;
  cell: number;
  /**
   * Grilla completa, un caracter por celda en orden fila-por-fila: "." = sin pintar,
   * "0".."7" = asiento duenio. Es un string y no un array de numeros porque son ~800
   * celdas y el JSON de un array pesa el triple.
   */
  grid: string;
}

/** Snapshot periodico de la simulacion. */
export interface PtState {
  /**
   * Reloj de la simulacion del server (ms), que avanza de a pasos FIJOS. Es la linea de
   * tiempo sobre la que el cliente interpola a los rivales. Fechar los snapshots con su
   * hora de llegada mete el jitter de red adentro del movimiento dibujado (ver el
   * CLAUDE.md raiz, "Interpolar sobre el reloj del server").
   */
  t: number;
  phase: PtPhase;
  /** Ms que faltan para que termine la partida (o para que largue, en "preroll"). */
  msLeft: number;
  players: PtPlayerView[];
  /** Celdas pintadas desde el ultimo snapshot, aplanadas: [indice, asiento, ...]. */
  c: number[];
  /** Celdas de cada asiento, mismo indice que `seats`. */
  scores: number[];
}

/** Cliente -> Server. */
export interface PtClientToServer {
  /** `round` scopea la partida: una ronda nueva descarta el tablero de la anterior. */
  "pt:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** Direccion deseada (se normaliza en el server), pedido de salpicon, numero
   *  de secuencia (`n`), que vuelve en el snapshot para reconciliar, y el reloj del
   *  cliente al mandarlo (`t`, ms), con el que el server lo agenda en su buffer de
   *  jitter (ver INPUT_BUFFER_MS en el sim). */
  "pt:input": (msg: { dx: number; dy: number; s?: boolean; n?: number; t?: number }) => void;
}

/** Server -> Cliente. */
export interface PtServerToClient {
  "pt:init": (msg: PtInit) => void;
  "pt:state": (msg: PtState) => void;
  /** Un salpicon se disparo (para el sonido y la animacion; no viaja en el state). */
  "pt:splat": (msg: { i: number; x: number; y: number }) => void;
}

// ---------------------------------------------------------------------------
// Imitame (mt:*). Espejado en src/games/imitame/game/ImitameTransport.ts.
// ---------------------------------------------------------------------------

export type MtPhase =
  | "waiting"
  | "intro"
  | "listen"
  | "ready"
  | "record"
  | "upload"
  | "playback"
  | "summary"
  | "wheel"
  | "over";

export type MtEffectId =
  | "doble"
  | "mas"
  | "eco"
  | "saturado"
  | "helio"
  | "cortado"
  | "pedo"
  | "salvado";

export interface MtPlayerView {
  nickname: string;
  connected: boolean;
  total: number;
  submitted: boolean;
  /** Lo que le toco en la ruleta anterior: pesa sobre su toma de ESTA ronda. */
  effect: MtEffectId | null;
}

export interface MtResult {
  nickname: string;
  hasTake: boolean;
  /** Puntaje crudo 0-100 que calculo el cliente (spoofeable, como el resto de las salas). */
  raw: number;
  mult: number;
  points: number;
  attacks: number;
  rhythm: number;
  melody: number;
}

export interface MtWheel {
  outcome: MtEffectId;
  target: string;
  /** 0..1: donde frena la aguja dentro de la porcion (igual para todos). */
  jitter: number;
}

export interface MtState {
  phase: MtPhase;
  round: number;
  totalRounds: number;
  soundId: string | null;
  clockMs: number | null;
  clockTotalMs: number | null;
  players: MtPlayerView[];
  playOrder: string[] | null;
  playIndex: number;
  /** playback: resultados hasta `playIndex` inclusive; wheel: todos. */
  results: MtResult[] | null;
  wheel: MtWheel | null;
}

export interface MtGameover {
  ranking: { nickname: string; place: number; total: number }[];
}

/** Cliente -> Server. */
export interface MtClientToServer {
  /** `clips`: ids de la biblioteca de la comunidad (Supabase) para sumar al sorteo. */
  "mt:join": (msg: { code: string; nickname: string; roster: string[]; clips?: string[] }) => void;
  /** La toma (mu-law, 1 byte por muestra) + el puntaje que calculo el cliente. */
  /** Senalizacion WebRTC del chat de voz, para un jugador puntual. */
  "mt:rtc": (msg: { to: string; data: unknown }) => void;
  "mt:take": (msg: {
    round: number;
    rate: number;
    audio: ArrayBuffer | null;
    raw: number;
    attacks: number;
    rhythm: number;
    melody: number;
  }) => void;
}

/** Server -> Cliente. */
export interface MtServerToClient {
  "mt:state": (state: MtState) => void;
  /** Una toma, reenviada a todos al abrir la reproduccion (y al que reconecta en ella). */
  "mt:take": (msg: { round: number; nickname: string; rate: number; audio: Buffer }) => void;
  "mt:gameover": (msg: MtGameover) => void;
  /** Senalizacion WebRTC reenviada, con el remitente estampado por el server. */
  "mt:rtc": (msg: { from: string; data: unknown }) => void;
}

/* ======================= PAPA CALIENTE (namespace /hotpotato) ======================= */

/**
 * Contrato de mensajes socket.io de Papa Caliente (namespace `/hotpotato`).
 *
 * La papa pasa de mano en mano y explota a un tiempo SECRETO que solo conoce el
 * server: el que la tiene en ese instante queda afuera. Para pasarla hay que
 * completar una secuencia de flechas, que el cliente resuelve localmente (cero
 * red por tecla): solo viaja el pase terminado. El server compensa la latencia
 * con el `at` del pase (hora del server que el cliente veia al completarlo),
 * acotada a `LAG_COMP_MS`. La mecha NUNCA viaja en el estado.
 */

export interface HpPlayerView {
  nickname: string;
  alive: boolean;
  connected: boolean;
}

/** `pause` = entre explosiones (y el preroll inicial); `burning` = la papa esta en juego. */
export type HpPhase = "waiting" | "pause" | "burning" | "over";

export interface HpState {
  phase: HpPhase;
  /** Reloj del server (epoch ms) al emitir; el cliente estima su offset con el. */
  t: number;
  holder: string | null;
  /** Quien le paso la papa al holder (no se la puede devolver, salvo en el mano a mano). */
  from: string | null;
  /** Secuencia de flechas que tiene que completar el holder ("U" "D" "L" "R"). */
  seq: string;
  /** Contador de posesiones: sube en cada pase aceptado y en cada papa nueva. */
  n: number;
  /** Inicio de la papa actual (epoch del server), para el termometro. */
  burnStart: number | null;
  /** Tope de la mecha (publico): el termometro llena contra esto. */
  /** Minimo publico de la mecha: antes de esto la papa no explota nunca. */
  fuseMinMs: number;
  fuseMaxMs: number;
  /** Cuando arranca la proxima papa (en `pause`). */
  nextBurnAt: number | null;
  players: HpPlayerView[];
  lastPass: { from: string; to: string; n: number } | null;
  /** Ultima explosion; `k` sube en cada una. */
  lastBoom: { player: string; k: number } | null;
}

export type HpRejectReason = "late" | "not-holder" | "stale" | "bad-seq" | "bad-target";

export interface HpGameover {
  ranking: { nickname: string; place: number }[];
}

/** Cliente -> Server. */
export interface HpClientToServer {
  "hp:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** Pase completado. `n` = posesion con la que se jugo; `at` = hora del server
   *  (epoch ms) que el cliente estimaba al completar la secuencia. */
  "hp:pass": (msg: { n: number; to: string; keys: string; at: number }) => void;
  /** Sondeo de reloj; el server contesta `hp:pong` con su hora. */
  "hp:ping": (msg: { c: number }) => void;
}

/** Server -> Cliente. */
export interface HpServerToClient {
  "hp:state": (state: HpState) => void;
  "hp:reject": (msg: { n: number; reason: HpRejectReason }) => void;
  "hp:pong": (msg: { c: number; t: number }) => void;
  "hp:gameover": (msg: HpGameover) => void;
}

// ============================================================================
// Derrumbe (namespace `/derrumbe`, prefijo `dr:`). TNT Run en sala.
// ============================================================================

/**
 * El PISO es autoritativo en el server; el MOVIMIENTO lo simula cada cliente y el
 * server solo lo reenvia (ver `games/derrumbe.ts` para el porque). Los indices de
 * celda son `capa * GRID * GRID + z * GRID + x`, con la capa 0 arriba de todo.
 */

export type DrPhase = "waiting" | "preroll" | "playing" | "lap" | "over";

/** Estado de la partida: se difunde en cada cambio y una vez por segundo. */
export interface DrState {
  phase: DrPhase;
  /** Ms para largar ("preroll"), para el final ("lap") o para el tope ("playing"). */
  msLeft: number;
  /** Ms desde la largada (0 antes). */
  elapsed: number;
  /** Por asiento: sigue en pie. */
  alive: boolean[];
  /** Por asiento: ms aguantados, o -1 mientras sigue vivo. */
  times: number[];
  /** Por asiento: conectado al server ahora mismo. */
  on: boolean[];
  /** El piso ya se empezo a pudrir solo. */
  decay: boolean;
}

/** Al entrar o reconectar: geometria, asientos, el tablero completo y el estado. */
export interface DrInit extends DrState {
  /** Asiento propio, o -1 si no se esta jugando. */
  seat: number;
  seats: string[];
  grid: number;
  layers: number;
  /** Tablero en hex, un bit por celda: prendido = pisada o caida. */
  doom: string;
  /** Donde aparece el jugador propio (la ultima posicion si vuelve de un F5). */
  spawn: { x: number; y: number; z: number; r: number } | null;
}

/** Snapshot a 20 Hz. */
export interface DrSnap {
  /** Posiciones aplanadas: [asiento, x, y, z, rotY, flags, ...]; flags 1 = en el piso, 2 = moviendose. */
  p: number[];
  /** Celdas pisadas desde el snapshot anterior: caen FALL_DELAY_MS despues. */
  f: number[];
  /** Una vez por segundo, el tablero completo (mismo formato que `DrInit.doom`). */
  doom?: string;
}

/** Cliente -> Server. */
export interface DrClientToServer {
  "dr:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  "dr:pos": (msg: { x: number; y: number; z: number; r: number; f: number }) => void;
  /** Celdas que el jugador acaba de pisar. */
  "dr:step": (msg: { c: number[] }) => void;
  /** Me cai a la lava. */
  "dr:dead": (msg: Record<string, never>) => void;
}

/** Server -> Cliente. */
export interface DrServerToClient {
  "dr:init": (msg: DrInit) => void;
  "dr:state": (msg: DrState) => void;
  "dr:snap": (msg: DrSnap) => void;
}

// ============================================================================
// Luz Roja, Luz Verde (namespace `/luzroja`, prefijo `lr:`).
// ============================================================================

/**
 * El server es duenio del semaforo, del reloj y del resultado de cada jugador; el
 * movimiento lo simula cada cliente y aca se reenvia. El cliente juzga su propia
 * eliminacion en rojo (ver `games/luzroja.ts` para el porque).
 */

export type LrPhase = "waiting" | "preroll" | "playing" | "over";
export type LrLight = "green" | "red";
/** Corriendo, eliminado o llego. */
export type LrStatus = "run" | "out" | "fin";
/** Ritmo de la cancion en el verde: pareja, acelerada o cortada (ver `games/luzroja.ts`). */
export type LrSong = "steady" | "rush" | "stutter";

export interface LrState {
  phase: LrPhase;
  /** Ms para largar ("preroll") o para que se acabe el tiempo ("playing"). */
  msLeft: number;
  /** Ms desde la largada. */
  elapsed: number;
  light: LrLight;
  /** Sube en cada cambio de luz: el cliente reacciona al cambio, no al valor. */
  lightSeq: number;
  /** Duracion total de la luz actual (el cliente reparte la cancion en ella). */
  lightDur: number;
  /** Ritmo de la cancion del verde actual. */
  song: LrSong;
  /** Ms que le quedan a la luz actual. */
  lightLeft: number;
  status: LrStatus[];
  /** Avance hacia la meta por asiento, 0-100. */
  prog: number[];
  /** Ms desde la largada en que cruzo cada asiento (-1 si no cruzo). */
  finT: number[];
  on: boolean[];
}

export interface LrInit extends LrState {
  seat: number;
  seats: string[];
  spawn: { x: number; z: number; r: number } | null;
}

/** Cliente -> Server. */
export interface LrClientToServer {
  "lr:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** m = 1 si se esta moviendo. */
  "lr:pos": (msg: { x: number; z: number; r: number; m: number }) => void;
  /** Me movi en rojo. */
  "lr:out": (msg: Record<string, never>) => void;
  /** Cruce la linea (se valida contra la ultima posicion). */
  "lr:fin": (msg: Record<string, never>) => void;
}

/** Server -> Cliente. */
export interface LrServerToClient {
  "lr:init": (msg: LrInit) => void;
  "lr:state": (msg: LrState) => void;
  /** Posiciones a 20 Hz, aplanadas: [asiento, x, z, rotY, moviendose, ...]. */
  "lr:snap": (msg: { p: number[] }) => void;
  /** La muñeca amaga con darse vuelta (solo animacion; no cambia la luz). */
  "lr:tease": (msg: { n: number }) => void;
}

// ============================================================================
// Pista Loca (namespace `/pistaloca`, prefijo `pl:`). Block Party en sala.
// ============================================================================

/**
 * El server es duenio de la pista (el dibujo de cada ronda), del ritmo y del orden de
 * eliminacion; el movimiento lo simula cada cliente y aca se reenvia. El cliente
 * juzga su propia caida (ver `games/pistaloca.ts`).
 */

export type PlPhase = "waiting" | "preroll" | "playing" | "over";
/** Paso de la ronda: suena la musica, se pide un color, cae la pista, se rearma. */
export type PlStep = "dance" | "choose" | "drop" | "reset";

export interface PlState {
  phase: PlPhase;
  /** Ms para largar (solo en "preroll"). */
  msLeft: number;
  /** Ronda en curso (1..). */
  round: number;
  step: PlStep;
  /** Duracion total del paso actual y lo que le queda (ms). */
  stepDur: number;
  stepLeft: number;
  /** Color pedido (indice de la paleta), valido desde "choose". */
  color: number;
  /** Dibujo de la pista: un digito (color) por celda, fila por fila. */
  pattern: string;
  alive: boolean[];
  /** Rondas completas aguantadas por asiento (-1 mientras sigue vivo). */
  rounds: number[];
  /** Ms desde la largada en que cayo cada asiento (-1 vivo). */
  times: number[];
  on: boolean[];
}

export interface PlInit extends PlState {
  seat: number;
  seats: string[];
  grid: number;
  spawn: { x: number; y: number; z: number; r: number } | null;
}

/** Cliente -> Server. */
export interface PlClientToServer {
  "pl:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** f: 1 = en el piso, 2 = moviendose. */
  "pl:pos": (msg: { x: number; y: number; z: number; r: number; f: number }) => void;
  /** Me cai al vacio. */
  "pl:dead": (msg: Record<string, never>) => void;
  /** Empujo hacia donde miro (`r`, rad). El server decide a quien alcanza. */
  "pl:push": (msg: { r: number }) => void;
}

/** Server -> Cliente. */
export interface PlServerToClient {
  "pl:init": (msg: PlInit) => void;
  "pl:state": (msg: PlState) => void;
  /** Posiciones a 20 Hz, aplanadas: [asiento, x, y, z, rotY, flags, ...]. */
  "pl:snap": (msg: { p: number[] }) => void;
  /** Dirigido: te empujaron; aplica este impulso (m/s). `from` = asiento del que empujo. */
  "pl:shove": (msg: { vx: number; vz: number; vy: number; from: number }) => void;
  /** A todos: el asiento `i` empujo (para la animacion). */
  "pl:pushfx": (msg: { i: number }) => void;
}

// ============================================================================
// Marea de Lava (namespace `/marealava`, prefijo `ml:`).
// ============================================================================

/**
 * El server es duenio de la semilla (la torre la genera cada cliente con ella), del
 * reloj de la lava y del resultado de cada uno; el movimiento lo simula cada cliente
 * y aca se reenvia. La altura de la lava es una funcion del tiempo que cada lado
 * calcula con `elapsed` (ver `games/marealava.ts`).
 */

export type MlPhase = "waiting" | "preroll" | "playing" | "over";
/** Trepando, alcanzado por la lava, o llego a la cima. */
export type MlStatus = "run" | "dead" | "top";

export interface MlState {
  phase: MlPhase;
  /** Ms para largar ("preroll") o para el tope ("playing"). */
  msLeft: number;
  /** Ms desde la largada (la lava sale de aca). */
  elapsed: number;
  /** Semilla de la torre de esta partida. */
  seed: number;
  status: MlStatus[];
  /** Mejor altura por asiento (m). */
  best: number[];
  /** Ms en que cada asiento llego a la cima (-1 si no llego). */
  topT: number[];
  on: boolean[];
}

export interface MlInit extends MlState {
  seat: number;
  seats: string[];
  spawn: { x: number; y: number; z: number; r: number } | null;
}

/** Cliente -> Server. */
export interface MlClientToServer {
  "ml:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** f: 1 = en el piso, 2 = moviendose. */
  "ml:pos": (msg: { x: number; y: number; z: number; r: number; f: number }) => void;
  /** Me alcanzo la lava. */
  "ml:dead": (msg: Record<string, never>) => void;
  /** Llegue a la cima (se valida contra la ultima posicion). */
  "ml:top": (msg: Record<string, never>) => void;
}

/** Server -> Cliente. */
export interface MlServerToClient {
  "ml:init": (msg: MlInit) => void;
  "ml:state": (msg: MlState) => void;
  /** Posiciones a 20 Hz, aplanadas: [asiento, x, y, z, rotY, flags, ...]. */
  "ml:snap": (msg: { p: number[] }) => void;
}

// ============================================================================
// La Cuerda (namespace `/lacuerda`, prefijo `lc:`).
// ============================================================================

/**
 * El server es duenio del reloj y del resultado de cada uno, y resuelve los
 * empujones; el movimiento lo simula cada cliente y aca se reenvia. El angulo de cada
 * cuerda es una funcion del tiempo que cada lado calcula con `elapsed` (ver
 * `games/lacuerda.ts`).
 */

export type LcPhase = "waiting" | "preroll" | "playing" | "over";
/** Cruzando, afuera (cuerda o caida), o llego a la meta. */
export type LcStatus = "run" | "dead" | "goal";

export interface LcState {
  phase: LcPhase;
  /** Ms para largar ("preroll") o para el tope ("playing"). */
  msLeft: number;
  /** Ms desde la largada (la cuerda sale de aca). */
  elapsed: number;
  status: LcStatus[];
  /** Mejor avance por asiento (m). */
  best: number[];
  /** Ms en que cada asiento llego a la meta (-1 si no llego). */
  goalT: number[];
  on: boolean[];
}

export interface LcInit extends LcState {
  seat: number;
  seats: string[];
  spawn: { x: number; y: number; z: number; r: number } | null;
}

/** Cliente -> Server. */
export interface LcClientToServer {
  "lc:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** f: 1 = en el piso, 2 = moviendose. */
  "lc:pos": (msg: { x: number; y: number; z: number; r: number; f: number }) => void;
  /** Empujon hacia `r` (rad, hacia donde mira el muñeco). */
  "lc:push": (msg: { r: number }) => void;
  /** Me agarro una cuerda o me cai. */
  "lc:dead": (msg: Record<string, never>) => void;
  /** Llegue a la meta (se valida contra la ultima posicion). */
  "lc:goal": (msg: Record<string, never>) => void;
}

/** Server -> Cliente. */
export interface LcServerToClient {
  "lc:init": (msg: LcInit) => void;
  "lc:state": (msg: LcState) => void;
  /** Posiciones a 20 Hz, aplanadas: [asiento, x, y, z, rotY, flags, ...]. */
  "lc:snap": (msg: { p: number[] }) => void;
  /** Dirigido al empujado: el impulso a aplicar y quien empujo. */
  "lc:shove": (msg: { vx: number; vz: number; vy: number; from: number }) => void;
  /** A todos: quien empujo (para la animacion de brazos). */
  "lc:pushfx": (msg: { i: number }) => void;
}

/* ========================== LA ISLA (namespace /lobby) ========================== */

/**
 * La sala 3D: relay puro de posiciones entre ronda y ronda (ver
 * `server/src/games/lobby.ts`). Se duplica en `src/lobby3d/game/LobbyProtocol.ts`.
 */
export interface LbPos {
  /** Nickname del emisor (lo pone el server, no el cliente). */
  p: string;
  x: number;
  y: number;
  z: number;
  /** Hacia donde mira (radianes, alrededor de Y). */
  r: number;
  /** Bits: 1 = apoyado, 2 = caminando. */
  f: number;
}

/** Un jugador ya presente en la isla, para el que llega. */
export interface LbPlayer extends LbPos {
  /** Accesorio elegido (indice; lo dibuja el cliente). */
  look: number;
}

/** Cliente -> Server. */
export interface LbClientToServer {
  "lb:join": (msg: { code: string; nickname: string; roster: string[]; look: number }) => void;
  "lb:pos": (msg: Omit<LbPos, "p">) => void;
  /** Reaccion (indice del set del cliente). */
  "lb:emote": (msg: { e: number }) => void;
  /** Medir el reloj del server (lo que se mueve en la torre depende de el). */
  "lb:ping": (msg: { c: number }) => void;
  /** Llegue a la cima de la torre en `ms` (desde la largada). */
  "lb:top": (msg: { ms: number }) => void;
}

/** Record de la torre de una sala: quien tiene la corona. */
export interface LbCrown {
  p: string;
  ms: number;
}

/** Server -> Cliente. */
export interface LbServerToClient {
  /** Al unirse: los que ya estan, con su ultima posicion, y el record de la torre. */
  "lb:init": (msg: { players: LbPlayer[]; crown: LbCrown | null }) => void;
  /** Alguien entro (todavia sin posicion). */
  "lb:hi": (msg: { p: string; look: number }) => void;
  /** Alguien se fue (todos sus sockets). */
  "lb:bye": (msg: { p: string }) => void;
  "lb:pos": (msg: LbPos) => void;
  "lb:emote": (msg: { p: string; e: number }) => void;
  /** Respuesta al ping: `t` es Date.now() del server. */
  "lb:pong": (msg: { c: number; t: number }) => void;
  /** Alguien llego a la cima (a todos, sea o no record). */
  "lb:summit": (msg: LbCrown) => void;
  /** Nuevo record de la sala: la corona cambia de dueño. */
  "lb:crown": (msg: LbCrown) => void;
}

// ============================================================================
// Laser Show (namespace `/lasershow`, prefijo `ls:`).
// ============================================================================

/**
 * El server es duenio de la semilla del show (los lasers los genera cada cliente con
 * ella), del reloj y del orden de eliminacion; el movimiento lo simula cada cliente y
 * aca se reenvia. Cada cliente juzga su propio toque de laser (ver
 * `games/lasershow.ts`).
 */

export type LsPhase = "waiting" | "preroll" | "playing" | "over";

export interface LsState {
  phase: LsPhase;
  /** Ms para largar ("preroll") o para el final ("playing": tope o vuelta de honor). */
  msLeft: number;
  /** Ms desde la largada (negativo en la cuenta regresiva): los lasers salen de aca. */
  elapsed: number;
  /** Semilla del show de esta partida. */
  seed: number;
  /** Queda uno solo y esta en su vuelta de honor. */
  lap: boolean;
  alive: boolean[];
  /** Ms aguantados por asiento (-1 mientras sigue en pie). */
  times: number[];
  on: boolean[];
}

export interface LsInit extends LsState {
  seat: number;
  seats: string[];
  spawn: { x: number; y: number; z: number; r: number } | null;
}

/** Cliente -> Server. */
export interface LsClientToServer {
  "ls:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** f: 1 = en el piso, 2 = moviendose, 4 = agachado. */
  "ls:pos": (msg: { x: number; y: number; z: number; r: number; f: number }) => void;
  /** Me toco un laser o me cai del escenario. */
  "ls:dead": (msg: Record<string, never>) => void;
  /** Empujo hacia donde miro (`r`, rad). El server decide a quien alcanza. */
  "ls:push": (msg: { r: number }) => void;
}

/** Server -> Cliente. */
export interface LsServerToClient {
  "ls:init": (msg: LsInit) => void;
  "ls:state": (msg: LsState) => void;
  /** Posiciones a 20 Hz, aplanadas: [asiento, x, y, z, rotY, flags, ...]. */
  "ls:snap": (msg: { p: number[] }) => void;
  /** Dirigido: te empujaron; aplica este impulso (m/s). `from` = asiento del que empujo. */
  "ls:shove": (msg: { vx: number; vz: number; vy: number; from: number }) => void;
  /** A todos: el asiento `i` empujo (para la animacion). */
  "ls:pushfx": (msg: { i: number }) => void;
}

/* ========================== POOLNIGHT (namespace /poolnight, prefijo bi:) ========================== */

/**
 * Pool 1v1 / 2v2 / 4v4 (ver `server/src/games/pool.ts` y `src/games/poolnight/CLAUDE.md`).
 * El server arbitra: guarda las bolas y las reglas, resuelve cada tiro de una vez con
 * `simulateShot` y manda a todos el desenlace como TRAMOS de movimiento analiticos
 * (`bi:play`); el cliente solo los evalua, no decide nada. Se duplica en el cliente de
 * Pool. Toda hora (`now`, `startAt`, `deadline`...) es del reloj del SERVER, en ms.
 */
export type BiPhase = "waiting" | "playing" | "over";

export interface BiSeat {
  team: 0 | 1;
  /** Nickname del humano, o null si es un bot de relleno. */
  nickname: string | null;
  /** Juega un bot por este asiento (relleno, desconectado o AFK). */
  bot: boolean;
  /** El humano esta conectado ahora. */
  on: boolean;
}

export interface BiState {
  phase: BiPhase;
  /** Jugadores por equipo: 1, 2 o 4. */
  perTeam: 1 | 2 | 4;
  /** El asiento `s` es `slot * 2 + equipo`: A1, B1, A2, B2... */
  seats: BiSeat[];
  /** Las 16 bolas (0 = blanca) aplanadas: [x, z, vivo (0 o 1), ...]. Vacio antes de la largada. */
  balls: number[];
  /** Asiento al que le toca actuar; -1 si no hay (esperando o terminada). */
  shooter: number;
  /** El que tira puede mover la blanca (rotura o falta del rival). */
  cueInHand: boolean;
  breakShot: boolean;
  /** Bolas que le quedan en la mesa a cada grupo (equipo 0: lisas, equipo 1: rayadas). */
  groupsLeft: [number, number];
  /** Desde esta hora el tirador puede actuar; vence en `deadline`; la partida se corta en `capAt`. */
  turnStartAt: number;
  deadline: number;
  capAt: number;
  /** Hora del server al armar este mensaje (para estimar el desfase de reloj). */
  now: number;
  /** Cantidad de tiros resueltos hasta ahora. */
  shots: number;
  winner: 0 | 1 | null;
  endReason: "eight" | "early_eight" | "scratch_eight" | "cap" | null;
  /** Puesto de cada equipo (ganador 1, perdedor 2, empate 1 y 1); solo con la partida terminada. */
  places: [number, number] | null;
}

/**
 * Un tramo de movimiento de una bola, desde `t` (s desde `startAt`) hasta el proximo
 * tramo de la misma bola: [bola, t, x, z, vx, vz, wx, wy, wz, fase], con fase 0 = quieta,
 * 1 = deslizando, 2 = rodando, 3 = embocada. Solo viajan las bolas que se movieron.
 */
export type BiSegment = [number, number, number, number, number, number, number, number, number, number];

/** Un evento sonoro / visual: [t, tipo, bolaA, bolaB, velocidad, x, z], tipo 0 = taco, 1 = bola, 2 = banda, 3 = tronera. */
export type BiEvent = [number, number, number, number, number, number, number];

export interface BiPlay {
  /** Numero de tiro (1, 2, 3...). */
  id: number;
  seat: number;
  /** Hora del server en que todos arrancan la animacion. */
  startAt: number;
  /** Duracion de la animacion (s). */
  dur: number;
  segs: BiSegment[];
  ev: BiEvent[];
  foul: "scratch" | "no_contact" | null;
  /** Ids embocados: de su grupo, del grupo rival. */
  own: number[];
  opp: number[];
  /** La 8 cayo y decidio (no cuenta la de la rotura, que vuelve a la mesa). */
  eight: boolean;
  respot: boolean;
  continues: boolean;
  /** Proximo tirador; -1 si la partida termino. */
  next: number;
  hand: boolean;
  ended: { winner: 0 | 1 | null; reason: "eight" | "early_eight" | "scratch_eight" | "cap" } | null;
  nextTurnAt: number;
  /** El estado DESPUES del tiro. El cliente lo adopta recien cuando termina de animar. */
  state: BiState;
}

export type BiRejectReason =
  | "not_your_turn"
  | "too_early"
  | "bad_spot"
  | "cue_not_placed"
  | "not_in_hand"
  | "bad_shot"
  | "not_playing"
  | "ended";

/** Cliente -> Server. */
export interface BiClientToServer {
  "bi:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  /** Mientras apunta: angulo (rad, atan2(z, x)) y potencia (0-1). Cosmetico: se reenvia a los demas. */
  "bi:aim": (msg: { a: number; p: number }) => void;
  /** Acomoda la blanca (rotura o blanca en mano). */
  "bi:place": (msg: { x: number; z: number }) => void;
  /** Tira. `x`, `z` (opcionales) apoyan la blanca antes si esta en mano, en un solo paso. */
  "bi:shot": (msg: { a: number; p: number; ox: number; oy: number; x?: number; z?: number }) => void;
  /** Medir el reloj del server. */
  "bi:ping": (msg: { c: number }) => void;
}

/** Server -> Cliente. */
export interface BiServerToClient {
  /** Al unirse: mi asiento (-1 si miro) y el estado. */
  "bi:init": (msg: { seat: number; state: BiState }) => void;
  "bi:state": (msg: BiState) => void;
  "bi:play": (msg: BiPlay) => void;
  /** Quien esta apuntando (`s` = asiento). El propio se ignora. */
  "bi:aim": (msg: { s: number; a: number; p: number }) => void;
  /** Donde esta la blanca mientras se acomoda. */
  "bi:cue": (msg: { x: number; z: number }) => void;
  /** Dirigido: la accion no valia. */
  "bi:reject": (msg: { why: BiRejectReason }) => void;
  "bi:pong": (msg: { c: number; t: number }) => void;
}

/* ========================== CHORI Y PAN (namespace /choripan, prefijo cp:) ========================== */
// Implementado en `games/choripan.ts`; duplicado en `src/games/chori-y-pan/game/ChoriSocket.ts`.
// Hibrido como Derrumbe: cada cliente simula su heroe y el server arbitra los mecanismos,
// las muertes y las llegadas de cada pareja. `lv` es la sala de la carrera (0..2): un
// mensaje de una sala que la pareja ya dejo atras se descarta.

export type CpRole = "chori" | "pan" | "both" | "bettor" | "none";

export interface CpPairView {
  id: number;
  chori: string;
  pan: string;
  /** Sala en la que va (3 = termino). */
  level: number;
  /** Ms de la carrera menos las gemas (-1 si no termino). */
  time: number;
  deaths: number;
  gems: number;
  on: boolean;
}

export interface CpState {
  phase: "waiting" | "bet" | "race" | "done";
  round: number;
  /** Hora del server (offset de reloj del cliente). */
  t: number;
  /** Los 3 ids de nivel de la carrera. */
  levels: string[];
  betEnd: number;
  raceStart: number;
  raceEnd: number;
  bettors: string[];
  /** Apostador -> id de pareja. */
  bets: Record<string, number>;
  pairs: CpPairView[];
}

/** Cliente -> Server. */
export interface CpClientToServer {
  "cp:join": (msg: { code: string; nickname: string; roster: string[]; round: number }) => void;
  "cp:bet": (msg: { pair: number }) => void;
  /** Posicion del heroe propio, ~20/s. `r` hace falta con role "both". */
  "cp:pos": (msg: { r: "chori" | "pan"; lv: number; x: number; y: number; vx: number; vy: number; f: number; g: number; a: number }) => void;
  /** Canales que pisa el heroe (y las cajas que el ve), solo cuando cambia. */
  "cp:press": (msg: { r: "chori" | "pan"; lv: number; ch: string }) => void;
  "cp:lever": (msg: { lv: number; i: number; ch: string; on: 0 | 1 }) => void;
  "cp:box": (msg: { lv: number; i: number; x: number; y: number }) => void;
  "cp:gem": (msg: { lv: number; i: number }) => void;
  "cp:die": (msg: { r: "chori" | "pan"; lv: number; cause: string }) => void;
  "cp:door": (msg: { r: "chori" | "pan"; lv: number; in: 0 | 1 }) => void;
}

/** Server -> Cliente. Todo menos `cp:you` / `cp:state` va solo a la pareja y a sus apostadores. */
export interface CpServerToClient {
  /** Dirigido: mi rol y mi pareja (-1 si apuesto). */
  "cp:you": (msg: { role: CpRole; pair: number; round: number }) => void;
  "cp:state": (msg: CpState) => void;
  "cp:peer": (msg: { pair: number; n: string; r: "chori" | "pan"; lv: number; x: number; y: number; vx: number; vy: number; f: number; g: number; a: number }) => void;
  /** Canales activos (union) y estado de cada palanca. */
  "cp:mech": (msg: { pair: number; lv: number; ch: string; levers: [number, number][] }) => void;
  "cp:box": (msg: { pair: number; lv: number; i: number; x: number; y: number }) => void;
  "cp:gem": (msg: { pair: number; lv: number; i: number }) => void;
  /** Murio alguien: la pareja reinicia la sala. */
  "cp:reset": (msg: { pair: number; lv: number; who: string; cause: string }) => void;
  /** Los dos llegaron: pasan a la sala `lv`. */
  "cp:level": (msg: { pair: number; lv: number }) => void;
}

// ============================================================================
// Viborita (namespace `/viborita`, prefijo `vb:`). Arena de viboritas estilo slither.io.
// ============================================================================
// Implementado en `games/viborita.ts` + `games/viborita-arena.ts`; duplicado en
// `src/games/viborita/game/ViboritaProtocol.ts`. AUTORITATIVO: el cliente manda solo
// su input (hacia donde apunta y si acelera), nunca posicion ni largo. Los mensajes
// frecuentes van como arrays planos de numeros para que pesen poco.
//
// Los CUERPOS no viajan en cada snapshot: viaja la cabeza, y cada cliente reconstruye
// el cuerpo con la estela de cabezas que va recibiendo (el cuerpo es el camino que
// hizo la cabeza). El cuerpo entero (`k`) se manda solo cuando una viborita entra a la
// vista de un cliente.

export type VbArenaKind = "public" | "room";
export type VbPhase = "playing" | "over";

/** Lo que el cliente necesita para predecir y dibujar. Sale de `viborita-config.ts`. */
export interface VbClientConfig {
  kind: VbArenaKind;
  mapRadius: number;
  tickHz: number;
  snapshotHz: number;
  startMass: number;
  rBase: number;
  rK: number;
  lenBase: number;
  lenK: number;
  speed: number;
  boostSpeed: number;
  turnBase: number;
  turnMassK: number;
  boostMinMass: number;
  /** Alcance de la boca (fraccion del radio): con eso el cliente predice la comida que come. */
  mouthK: number;
  viewBase: number;
  viewExp: number;
  spectatorView: number;
  winMass: number;
  respawn: boolean;
  nameMaxLen: number;
}

/** `[id, nombre, color, bot (0|1)]`. */
export type VbPlayerInfo = [number, string, number, number];

/**
 * `[n, t, angulo, turbo, vista]`: numero de secuencia, reloj del cliente (ms), angulo
 * hacia donde quiere ir la cabeza (rad, el server limita cuanto gira por segundo),
 * turbo (0 | 1; el server lo ignora si no alcanza la masa) y el instante del server
 * (ms de simulacion) que el cliente estaba dibujando de las demas, o -1 si todavia no
 * sabe. Con eso el server juzga los choques de esta cabeza como los veia el jugador
 * (compensacion de lag, acotada a `lagComp.maxRewindMs`).
 */
export type VbInput = [number, number, number, number, number];

export type VbJoin =
  | { mode: "public"; aspect: number; tk?: string }
  | { mode: "room"; aspect: number; code: string; round: number; nickname: string };

export interface VbInit {
  cfg: VbClientConfig;
  /** Id de jugador propio en esta arena (es tambien el id de su viborita). */
  me: number;
  /** Token para recuperar el jugador si se corta la conexion (arena publica). */
  tk: string;
  players: VbPlayerInfo[];
  /** Ya tiene viborita viva (reconexion a mitad de vida). */
  alive: boolean;
  /** Puede aparecer (en sala, false si ya uso su unica vida: un F5 no da otra). */
  canSpawn: boolean;
  phase: VbPhase;
}

export interface VbSnap {
  /** Reloj de la simulacion (ms). */
  t: number;
  /**
   * Viboritas visibles, planas: `[id, x, y, angulo x1000, masa x10, turbo]` por
   * viborita (x, y redondeados a 0.1).
   */
  s: number[];
  /**
   * Cuerpos enteros de las viboritas que este cliente todavia no tenia:
   * `[id, cantidad, x0, y0, x1, y1, ...]` repetido, de la cabeza a la cola, con
   * separacion fija. Con eso siembra la estela; despues le alcanza con las cabezas.
   */
  k?: number[];
  /** Comida que entra a la vista: `[id, x, y, color, masa x10]` por bocado. */
  pa?: number[];
  /** Ids de comida que sale de la vista (comida o lejos). */
  pd?: number[];
  /** Ultimo input propio aplicado y cuantos ms de el ya rigen al tomar el snapshot. */
  n: number;
  a: number;
  /** Centro de la camara del espectador (sin viborita viva). */
  cx?: number;
  cy?: number;
}

export interface VbTop {
  /** Top 10: `[id, masa]`. */
  top: [number, number][];
  /** Puesto propio (1 = primero), 0 sin viborita viva. */
  rank: number;
  /** Jugadores con viborita viva. */
  alive: number;
}

export interface VbDead {
  /** Masa (largo) maxima de la vida. */
  peak: number;
  /** Nombre de contra quien choco, o null (borde / inactividad). */
  by: string | null;
  /** Duracion de la vida (ms). */
  ms: number;
  reason: "crash" | "wall" | "afk";
}

/** Cliente -> Server. */
export interface VbClientToServer {
  "vb:join": (msg: VbJoin) => void;
  "vb:spawn": (msg: { name: string }) => void;
  "vb:in": (msg: VbInput) => void;
  "vb:view": (msg: { aspect: number }) => void;
}

/** Server -> Cliente. */
export interface VbServerToClient {
  "vb:init": (msg: VbInit) => void;
  /** `VbSnap` codificado en binario (ver `viborita-codec.ts` / `ViboritaCodec.ts`). */
  "vb:snap": (msg: ArrayBuffer) => void;
  "vb:players": (msg: { add?: VbPlayerInfo[]; del?: number[] }) => void;
  "vb:top": (msg: VbTop) => void;
  "vb:spawned": (msg: { mass: number }) => void;
  "vb:dead": (msg: VbDead) => void;
  /** Sala: alguien llego a la meta. La arena se congela. */
  "vb:over": (msg: { winner: string; mass: number }) => void;
}

/* ========================== CAMALEON (namespace /camaleon, prefijo cm:) ========================== */
// Escondida con pintura: unos se pintan y se quedan quietos, otros los buscan.
// Implementado en `games/camaleon.ts`; duplicado en `src/games/camaleon/game/CamaleonProtocol.ts`.

export type CmPhase = "waiting" | "intro" | "paint" | "lock" | "hunt" | "reveal" | "over";
/** `out`: no estaba conectado cuando arranco la tanda (entra en la proxima). */
export type CmRole = "hide" | "seek" | "out";
/** Por que termino la busqueda. */
export type CmReason = "" | "time" | "all" | "ammo" | "gone" | "alone";

export interface CmState {
  phase: CmPhase;
  /** Lo que falta de la fase y su duracion total (ms). */
  msLeft: number;
  phaseMs: number;
  /** Tanda actual (desde 0) y cuantas son. */
  turn: number;
  turns: number;
  map: string;
  /** Mapa de la tanda que viene ("" si es la ultima): el cliente lo va cargando. */
  next: string;
  /** Por asiento. */
  role: CmRole[];
  ready: boolean[];
  /** Orden en que lo encontraron en esta tanda (0 = primero), -1 si no. */
  found: number[];
  /** Asiento del que lo encontro, -1 si no. */
  by: number[];
  /** Bolitas de pintura del que busca (-1 para el resto). */
  ammo: number[];
  /** Puntos de esta tanda (los del chiflido van en vivo; el resto, en el reveal). */
  gain: number[];
  /** Puntos de las tandas ya cerradas. */
  total: number[];
  on: boolean[];
  reason: CmReason;
}

/** Donde esta parado (o plantado) un jugador. */
export interface CmPos {
  x: number;
  y: number;
  z: number;
  /** Giro (rotation.y). */
  r: number;
  /** El que busca: inclinacion de la mirada. */
  p: number;
  /** El que se esconde: pose. */
  s: number;
  /** 1 = caminando. */
  m: number;
}

export interface CmInit extends CmState {
  /** Numero de la partida: la pestana lo guarda y lo manda al volver a entrar. */
  match: number;
  /** Asiento propio, -1 si no esta en la partida. */
  seat: number;
  seats: string[];
  /** Al que vuelve de un F5 en la misma tanda se le devuelve su lugar. */
  me: CmPos | null;
}

export interface CmShot {
  seat: number;
  /** De donde salio, donde pego y la normal de esa superficie. */
  o: [number, number, number];
  h: [number, number, number];
  n: [number, number, number];
  /** Asiento del encontrado, -1 si le erro. */
  t: number;
  ammo: number;
}

/** Cliente -> Server. */
export interface CmClientToServer {
  "cm:join": (msg: { code: string; nickname: string; roster: string[]; round: number; match: number }) => void;
  "cm:pos": (msg: CmPos) => void;
  /** La pintura entera, comprimida por el cliente. El server no la abre. */
  "cm:paint": (msg: Uint8Array) => void;
  "cm:ready": (msg: { on: boolean }) => void;
  "cm:shot": (msg: { o: number[]; h: number[]; n: number[]; t: number }) => void;
  "cm:whistle": (msg: Record<string, never>) => void;
}

/** Server -> Cliente. */
export interface CmServerToClient {
  "cm:init": (msg: CmInit) => void;
  "cm:state": (msg: CmState) => void;
  /** `[asiento, x, y, z, giro, inclinacion, pose, caminando, ...]` de los que ese jugador puede ver. */
  "cm:snap": (msg: { p: number[] }) => void;
  "cm:paint": (msg: { seat: number; d: Uint8Array }) => void;
  "cm:shot": (msg: CmShot) => void;
  /** `pts` = 0 en los chiflidos automaticos del final. */
  "cm:whistle": (msg: { seat: number; pts: number; auto: boolean }) => void;
}

// ============================================================================
// Hornero (namespace `/hornero`, prefijo `hr:`). Todos en el mismo mapa.
//   Cliente -> server: hr:join { code, nickname, roster, round } | hr:pos { x, y, d }
//                      hr:act { x, y, d } | hr:dead {}
//   Server -> cliente: hr:init (HrInit) | hr:state (HrState) | hr:snap (HrSnap)
// ============================================================================

/**
 * Mapa compartido: el BARRO, la COMIDA y los BICHOS son del server; cada cliente mueve
 * su propio hornero y juzga su propio choque (ver `games/hornero.ts`).
 */
export type HrPhase = "waiting" | "preroll" | "playing" | "over";

/** Se difunde en cada cambio y una vez por segundo. */
export interface HrState {
  phase: HrPhase;
  /** Ms para largar ("preroll") o para el tope ("playing"). */
  msLeft: number;
  /** Por asiento: sigue en juego, puntaje, y conectado ahora mismo. */
  alive: boolean[];
  scores: number[];
  on: boolean[];
}

export interface HrInit extends HrState {
  /** Asiento propio, o -1 si no se esta jugando. */
  seat: number;
  seats: string[];
  seed: number;
  /** Con que mapa arranca la ronda. */
  shift: number;
  level: number;
  /** Donde esta el hornero propio (vuelve ahi despues de un F5). */
  x: number;
  y: number;
}

/** Snapshot a 20 Hz. Posiciones en centesimas de celda. */
export interface HrSnap {
  /** Reloj de la simulacion, en segundos. */
  t: number;
  level: number;
  /** El patio quedo limpio: en un momento cambia el mapa. */
  clear: boolean;
  /** Segundos de luz que quedan. */
  day: number;
  /** Segundos de siesta que quedan. */
  siesta: number;
  /** Asiento al que persigue Don Overo, o -1. */
  target: number;
  /** Barro: un bit por celda, en hex. */
  mud: string;
  /** [tipo, modo, dir, x, y, extra, ...] */
  foes: number[];
  /** [id, tipo, x, y, extra, ...] */
  foods: number[];
  /** [tipo, x, y, segundos] o vacio. */
  power: number[];
  /** [x, y, dir, vivo, ...] por asiento. */
  birds: number[];
}
