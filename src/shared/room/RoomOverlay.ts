/**
 * Overlay DOM autocontenido del modo sala (patron LeaderboardPanel: inyecta su
 * propio CSS una sola vez y no depende del estilo de cada juego). Es fixed
 * full-screen con z-index por encima del overlay de cada juego, asi tapa el
 * "presiona ENTER para reintentar" sin tocar ningun Hud.
 *
 * Vistas: esperando (checklist de jugadores + countdown), resultados de ronda,
 * votacion del proximo juego, tablero final y error. Ademas un strip superior
 * permanente con codigo / ronda / tiempo mientras se juega.
 */

import type { HowTo } from "../howto";
import { renderHowTo } from "../howtoView";
import { FeedbackPanel } from "../FeedbackPanel";

const STYLE_ID = "mg-room-styles";

/*
 * Paleta y tipografia de la landing (self-contained: se inyecta dentro de cada
 * juego, que no define las variables :root de /rooms, asi que van hardcodeadas):
 * tinta #111, card #efeee6, fondo crema #d6d3bd, acento cian #00f0ff, apagado
 * #6f6d5e. Estilo "flat" con bordes gruesos y pills, igual que el menu.
 */
const CSS = `
.mg-room-strip {
  position: fixed; top: 0; left: 50%; transform: translateX(-50%);
  z-index: 9999; padding: 7px 18px; border-radius: 0 0 14px 14px;
  background: #efeee6; color: #111; border: 2.5px solid #111; border-top: none;
  font-family: "Archivo", "Helvetica Neue", Arial, sans-serif; font-size: 12.5px;
  font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase;
  font-variant-numeric: tabular-nums; box-shadow: 0 5px 0 -2px rgba(17, 17, 17, 0.18);
  pointer-events: none; white-space: nowrap;
  display: flex; align-items: center; gap: 10px;
}
/* Luces de jugadores: un punto por jugador, verde vivo / rojo muerto / gris se fue. */
.mg-room-strip__lights { display: inline-flex; align-items: center; gap: 5px; }
.mg-room-strip__light {
  width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid #111;
  background: #9a988a; box-sizing: border-box; flex-shrink: 0;
}
.mg-room-strip__light--alive { background: #0a9d54; }
.mg-room-strip__light--dead { background: #c81d4a; }
.mg-room-strip__light--left { background: #9a988a; }
.mg-room-strip__light--me { box-shadow: 0 0 0 2px #efeee6, 0 0 0 3.5px #111; }
/* Celu parado: centrado se metia debajo del boton de salir (.mg-back). Va mas chico y
   contra la derecha, asi entran los dos con la sala llena. */
@media (max-width: 480px) and (orientation: portrait) {
  .mg-room-strip {
    left: auto; right: 0; transform: none; gap: 6px; padding: 5px 9px;
    border-right: none; border-radius: 0 0 0 12px; font-size: 10px; letter-spacing: 0.3px;
  }
  .mg-room-strip__lights { gap: 3px; }
  .mg-room-strip__light { width: 7px; height: 7px; border-width: 1px; }
  .mg-room-strip__light--me { box-shadow: 0 0 0 1px #efeee6, 0 0 0 2px #111; }
}
@media (max-width: 380px) and (orientation: portrait) {
  .mg-room-strip { gap: 5px; padding: 5px 6px; font-size: 9px; letter-spacing: 0; }
  .mg-room-strip__lights { gap: 2px; }
}
.mg-room {
  position: fixed; inset: 0; z-index: 10000; display: flex;
  align-items: center; justify-content: center; padding: 16px;
  background: rgba(17, 17, 17, 0.55); backdrop-filter: blur(5px);
  color: #111; font-family: "Archivo", "Helvetica Neue", Arial, sans-serif;
}
.mg-room__box {
  width: 100%; max-width: 440px; text-align: center;
  background: #efeee6; border: 2.5px solid #111; border-radius: 22px;
  padding: 28px 24px; box-shadow: 0 14px 0 -4px rgba(17, 17, 17, 0.35);
  max-height: 90vh; overflow-y: auto;
  /* Capa propia: al refrescar el contador el blur del fondo no re-centra la
     caja (evita el temblor vertical de subpixel del backdrop-filter). */
  transform: translateZ(0); backface-visibility: hidden;
}
.mg-room__kicker { font-size: 11px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; color: #0091a6; margin-bottom: 8px; }
.mg-room__title { font-size: clamp(28px, 7vw, 40px); font-weight: 900; letter-spacing: -1.2px; line-height: 1; margin: 0 0 10px; }
.mg-room__subtitle { font-size: 14px; font-weight: 500; color: #6f6d5e; margin: 0 0 18px; }
/* line-height/min-height fijos + digitos tabulares: el alto y ancho de la linea
   del contador no cambian al pasar de un numero a otro, asi el modal no se mueve. */
.mg-room__time { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.3; min-height: 1.3em; margin-bottom: 16px; }
.mg-room__list { list-style: none; margin: 0 0 18px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.mg-room__row {
  display: grid; grid-template-columns: 2rem 1fr auto; align-items: center;
  gap: 10px; padding: 12px 14px; border-radius: 12px;
  border: 2px solid rgba(17, 17, 17, 0.14); background: #ffffff;
  font-size: 15px; font-weight: 600; text-align: left;
}
.mg-room__row--me { border-color: #111; box-shadow: 0 0 0 2.5px #111; font-weight: 800; }
.mg-room__rank { color: #6f6d5e; text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; }
.mg-room__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mg-room__value { font-variant-numeric: tabular-nums; white-space: nowrap; font-weight: 800; }
.mg-room__value small { color: #6f6d5e; font-weight: 600; font-size: 0.78em; margin-left: 8px; }
.mg-room__state { font-size: 11px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: #6f6d5e; }
.mg-room__state--done { color: #0a9d54; }
.mg-room__state--offline { opacity: 0.45; }
.mg-room__section { font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #6f6d5e; margin: 18px 0 10px; }
.mg-room__votes { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
.mg-room__vote {
  --accent: #00f0ff;
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 14px 16px; border-radius: 14px; cursor: pointer;
  border: 2px solid rgba(17, 17, 17, 0.2); background: #ffffff;
  color: #111; font: inherit; font-size: 15px; font-weight: 700; text-align: left;
  transition: border-color 0.15s ease, transform 0.14s ease, box-shadow 0.15s ease;
}
.mg-room__vote-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
.mg-room__vote-thumb {
  flex-shrink: 0; width: 46px; height: 46px; border-radius: 10px; overflow: hidden;
  background: var(--accent); border: 2px solid rgba(17, 17, 17, 0.25);
}
.mg-room__vote-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mg-room__vote:hover { border-color: #111; transform: translateY(-2px); box-shadow: 0 6px 0 -3px #111; }
.mg-room__vote--mine { border-color: #111; box-shadow: 0 0 0 2.5px #111; }
.mg-room__vote-text { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.mg-room__vote-voters { display: flex; flex-wrap: wrap; gap: 4px; }
.mg-room__vote-voters:empty { display: none; }
.mg-room__voter {
  max-width: 100%; padding: 2px 8px; border-radius: 999px;
  background: rgba(17, 17, 17, 0.08); color: #111;
  font-size: 11px; font-weight: 700; line-height: 1.5;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.mg-room__voter--me { background: #111; color: #efeee6; }
.mg-room__vote-count { font-size: 12px; font-weight: 700; color: #6f6d5e; font-variant-numeric: tabular-nums; white-space: nowrap; }
.mg-room__actions { display: flex; gap: 10px; margin-top: 6px; }
.mg-room__actions .mg-room__btn { flex: 1; }
.mg-room__btn {
  display: inline-block; padding: 14px 22px; border-radius: 999px;
  border: 2px solid #111; background: none; color: #111; font: inherit; font-size: 14px;
  font-weight: 800; letter-spacing: 1px; text-transform: uppercase; cursor: pointer;
  text-decoration: none; text-align: center;
  transition: background 0.15s ease, color 0.15s ease, transform 0.12s ease;
}
.mg-room__btn:hover { background: #111; color: #efeee6; }
.mg-room__btn:active { transform: translateY(1px); }
.mg-room__btn--primary { background: #111; color: #efeee6; }
.mg-room__btn--primary:hover { background: #00f0ff; color: #111; }
.mg-room__hint { font-size: 12px; font-weight: 500; color: #6f6d5e; margin-top: 14px; line-height: 1.5; }
.mg-room__controls {
  text-align: left; background: #ffffff; border: 2px solid rgba(17, 17, 17, 0.14);
  border-radius: 12px; padding: 12px 14px; margin: 0 0 16px;
}
.mg-room__controls-label { font-size: 10px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #0091a6; margin-bottom: 5px; }
.mg-room__controls-text { font-size: 14px; font-weight: 600; line-height: 1.4; }
/* Briefing con iconos (renderHowTo): en la sala va con la paleta del overlay,
   tarjetas blancas y botones negros. En el celu la caja se compacta para que entren
   hasta cuatro acciones sin scroll y la intro quede en dos renglones. */
.mg-room__box--wide { max-width: 620px; }
.mg-room .mg-ht { --ht-accent: #00c2d6; margin: 0 0 16px; }
.mg-room .mg-ht__intro { color: #3d3b31; opacity: 1; }
.mg-room .mg-ht__card { background: #ffffff; border-color: rgba(17, 17, 17, 0.14); }
.mg-room .mg-kc { background: #ffffff; }
.mg-room .mg-ht .ht-f { fill: #ffffff; }
.mg-room .mg-hb { background: #111; color: #efeee6; border-color: #111; }
@media (max-width: 480px) {
  .mg-room__box--wide { padding: 20px 14px; }
  .mg-room .mg-ht__intro { font-size: 14px; margin-bottom: 12px; }
  .mg-room .mg-ht__grid { gap: 8px; }
  .mg-room .mg-ht__card { padding: 9px 8px 10px; gap: 7px; }
  .mg-room .mg-ht__title { font-size: 18px; }
}
.mg-room__ready-count { font-size: 12px; font-weight: 700; color: #6f6d5e; margin-top: 12px; font-variant-numeric: tabular-nums; }
.mg-room__btn:disabled { cursor: default; background: #0a9d54; color: #efeee6; border-color: #0a9d54; opacity: 1; }
.mg-room__btn:disabled:hover { background: #0a9d54; color: #efeee6; }
.mg-room__winner {
  display: inline-block; margin-bottom: 18px; padding: 9px 20px; border-radius: 999px;
  background: #111; color: #efeee6; font-size: 15px; font-weight: 800; letter-spacing: 0.3px;
}
`;

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

export interface WaitingEntry {
  player: string;
  state: "done" | "playing" | "offline";
  /** Puntaje ya formateado del jugador que termino (solo state "done"). */
  scoreText?: string;
}

/** Una luz de jugador en el strip: viva (verde), muerta (roja) o desconectada (gris). */
export interface StripLight {
  state: "alive" | "dead" | "left";
  /** Resalta la luz propia con un anillo. */
  me: boolean;
}

export interface ResultEntry {
  rank: number;
  player: string;
  /** Puntaje ya formateado ("12", "213 ms", "sin jugar"). */
  scoreText: string;
  points: number;
}

export interface TotalEntry {
  rank: number;
  player: string;
  points: number;
}

export interface VoteOption {
  id: string;
  title: string;
  accent?: string;
  /** Portada del juego (opcional; la votacion de tiempo no la usa). */
  cover?: string;
}

const STATE_LABELS: Record<WaitingEntry["state"], string> = {
  done: "listo",
  playing: "jugando",
  offline: "desconectado",
};

export class RoomOverlay {
  private readonly root: HTMLDivElement;
  private readonly boxEl: HTMLDivElement;
  private readonly stripEl: HTMLDivElement;
  private readonly stripTextEl: HTMLSpanElement;
  private readonly stripLightsEl: HTMLSpanElement;
  private timeEl: HTMLDivElement | null = null;

  // ── Votacion: estado para actualizar in-place (sin reconstruir el DOM en
  // cada sync, que hace titilar el modal y borra el countdown) ─────────────
  private voteSig: string | null = null;
  private voteEls: Map<
    string,
    { btn: HTMLButtonElement; count: HTMLSpanElement; voters: HTMLSpanElement }
  > | null = null;
  /** Opcion elegida localmente, resaltada al toque antes de que confirme la DB. */
  private voteOptimisticMine: string | null = null;
  private voteLastCounts: Record<string, number> = {};
  private voteLastVoters: Record<string, string[]> = {};
  private voteLastServerMine: string | null = null;
  /** Nombre propio en la votacion: se marca "vos" y entra optimista a su opcion. */
  private voteMe: string | null = null;

  // ── Briefing: firma + refs para actualizar el boton "Listo" y el contador
  // in-place (misma razon que la votacion: no reconstruir el DOM en cada sync).
  private briefSig: string | null = null;
  private briefEls: { btn: HTMLButtonElement; count: HTMLDivElement; start: HTMLButtonElement | null } | null = null;

  /** "¿Te gustó?" en los resultados de cada ronda (el mismo de los game over solo). */
  private readonly feedback = new FeedbackPanel();

  constructor() {
    ensureStyles();

    this.stripEl = document.createElement("div");
    this.stripEl.className = "mg-room-strip";
    this.stripEl.style.display = "none";
    this.stripTextEl = document.createElement("span");
    this.stripLightsEl = document.createElement("span");
    this.stripLightsEl.className = "mg-room-strip__lights";
    this.stripEl.append(this.stripTextEl, this.stripLightsEl);

    this.root = document.createElement("div");
    this.root.className = "mg-room";
    this.root.style.display = "none";
    // Que ningun toque/clic dentro del overlay llegue a los listeners de
    // "toca para reiniciar" que los juegos ponen en su contenedor.
    for (const type of ["pointerdown", "mousedown", "click", "touchstart"]) {
      this.root.addEventListener(type, (e) => e.stopPropagation());
    }
    // Los juegos escuchan el teclado en `window` para su propio "toca para
    // empezar" (ver CLAUDE.md, "Enter-to-start countdown"). Ese listener no
    // sabe nada del overlay: sin esto, tocar Enter mientras se lee el briefing
    // (o cualquier otra vista del overlay) arranca la partida local antes de
    // que la ronda pase a "playing", el juego termina solo y reporta un
    // puntaje para una ronda que todavia no empezo para los demas. Se
    // intercepta en fase de captura (antes que el listener del juego, que esta
    // en fase de bubble) mientras el overlay esta visible.
    //
    // Se corta TODA tecla, no solo Enter/Espacio: cada juego elige con que
    // arranca (Enter, espacio, una letra, una flecha) y el overlay no puede
    // saberlo. Y se corta tambien cuando el foco esta en un control propio del
    // overlay: un boton que quedo enfocado tras el clic (las opciones de
    // votacion, la accion del host) dejaba pasar el Enter siguiente hasta el
    // juego. Cortar la propagacion no cancela la accion por defecto, asi que
    // el boton enfocado se sigue activando con teclado; el preventDefault (que
    // si la cancelaria) queda solo para el scroll del espacio fuera del overlay.
    window.addEventListener(
      "keydown",
      (e) => {
        if (this.root.style.display === "none") return;
        e.stopPropagation();
        if (e.target instanceof Node && this.root.contains(e.target)) return;
        if (e.code === "Space" || e.code === "Enter") e.preventDefault();
      },
      { capture: true },
    );

    this.boxEl = document.createElement("div");
    this.boxEl.className = "mg-room__box";
    this.root.append(this.boxEl);

    document.body.append(this.stripEl, this.root);
  }

  /**
   * Strip superior con codigo / ronda / tiempo. null lo oculta. `lights` dibuja
   * un punto por jugador (verde vivo / rojo muerto / gris desconectado); vacio no
   * muestra ninguno.
   */
  setStrip(text: string | null, lights: StripLight[] = []): void {
    if (text === null) {
      this.stripEl.style.display = "none";
      return;
    }
    this.stripEl.style.display = "";
    this.stripTextEl.textContent = text;
    this.renderStripLights(lights);
  }

  private renderStripLights(lights: StripLight[]): void {
    this.stripLightsEl.textContent = "";
    for (const light of lights) {
      const dot = document.createElement("span");
      dot.className =
        `mg-room-strip__light mg-room-strip__light--${light.state}` +
        (light.me ? " mg-room-strip__light--me" : "");
      this.stripLightsEl.append(dot);
    }
  }

  /** Actualiza solo el countdown de la vista actual (esperando / votacion). */
  setTimeText(text: string | null): void {
    if (!this.timeEl) return;
    this.timeEl.textContent = text ?? "";
  }

  hide(): void {
    this.root.style.display = "none";
    this.timeEl = null;
    this.resetVoteState();
  }

  private show(): void {
    this.root.style.display = "";
    this.boxEl.innerHTML = "";
    this.boxEl.className = "mg-room__box";
    this.timeEl = null;
    this.resetVoteState();
  }

  private resetVoteState(): void {
    this.voteSig = null;
    this.voteEls = null;
    this.voteOptimisticMine = null;
    this.briefSig = null;
    this.briefEls = null;
  }

  private addKicker(text: string): void {
    const el = document.createElement("div");
    el.className = "mg-room__kicker";
    el.textContent = text;
    this.boxEl.append(el);
  }

  private addTitle(text: string): void {
    const el = document.createElement("h2");
    el.className = "mg-room__title";
    el.textContent = text;
    this.boxEl.append(el);
  }

  private addSubtitle(text: string): void {
    const el = document.createElement("p");
    el.className = "mg-room__subtitle";
    el.textContent = text;
    this.boxEl.append(el);
  }

  private addTime(): void {
    this.timeEl = document.createElement("div");
    this.timeEl.className = "mg-room__time";
    this.boxEl.append(this.timeEl);
  }

  private addSection(text: string): void {
    const el = document.createElement("div");
    el.className = "mg-room__section";
    el.textContent = text;
    this.boxEl.append(el);
  }

  private makeButton(
    label: string,
    onClick: () => void,
    variant: "primary" | "ghost" = "primary",
  ): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.className = "mg-room__btn" + (variant === "primary" ? " mg-room__btn--primary" : "");
    btn.type = "button";
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  private addButton(label: string, onClick: () => void): void {
    this.boxEl.append(this.makeButton(label, onClick, "primary"));
  }

  private addHint(text: string): void {
    const el = document.createElement("div");
    el.className = "mg-room__hint";
    el.textContent = text;
    this.boxEl.append(el);
  }

  private buildRow(
    left: string,
    name: string,
    right: HTMLElement | string,
    isMe: boolean,
  ): HTMLLIElement {
    const li = document.createElement("li");
    li.className = "mg-room__row" + (isMe ? " mg-room__row--me" : "");

    const rankEl = document.createElement("span");
    rankEl.className = "mg-room__rank";
    rankEl.textContent = left;

    const nameEl = document.createElement("span");
    nameEl.className = "mg-room__name";
    nameEl.textContent = name;

    let rightEl: HTMLElement;
    if (typeof right === "string") {
      rightEl = document.createElement("span");
      rightEl.className = "mg-room__value";
      rightEl.textContent = right;
    } else {
      rightEl = right;
    }

    li.append(rankEl, nameEl, rightEl);
    return li;
  }

  private addTotals(totals: TotalEntry[], me: string): void {
    this.addSection("Tablero acumulado");
    const list = document.createElement("ul");
    list.className = "mg-room__list";
    for (const row of totals) {
      list.append(this.buildRow(String(row.rank), row.player, `${row.points} pts`, row.player === me));
    }
    this.boxEl.append(list);
  }

  /** Pantalla "esperando a los demas" con checklist de jugadores. */
  showWaiting(entries: WaitingEntry[], me: string): void {
    this.show();
    this.addKicker("Sala");
    this.addTitle("Esperando a los demas...");
    this.addTime();

    const list = document.createElement("ul");
    list.className = "mg-room__list";
    for (const e of entries) {
      let right: HTMLSpanElement;
      if (e.state === "done" && e.scoreText) {
        // Ya termino: mostramos su resultado en lugar de "listo".
        right = document.createElement("span");
        right.className = "mg-room__value";
        right.textContent = e.scoreText;
      } else {
        right = document.createElement("span");
        right.className = `mg-room__state mg-room__state--${e.state}`;
        right.textContent = STATE_LABELS[e.state];
      }
      list.append(this.buildRow(e.state === "done" ? "OK" : "...", e.player, right, e.player === me));
    }
    this.boxEl.append(list);
  }

  /** Resultados de la ronda + tablero acumulado. */
  showResults(opts: {
    roundNo: number;
    totalRounds: number;
    gameTitle: string;
    rows: ResultEntry[];
    totals: TotalEntry[];
    me: string;
    /** Accion del host ("Siguiente juego" / "Ver resultados finales"), o null. */
    hostAction: { label: string; onClick: () => void } | null;
    /** Texto de espera para los no-host (o mientras arranca la votacion). */
    waitingText: string | null;
    /** Para el "¿Te gustó?" de la ronda (sin id no se muestra). */
    gameId?: string | null;
    roomCode?: string;
  }): void {
    this.show();
    this.addKicker(`Ronda ${opts.roundNo}/${opts.totalRounds} - ${opts.gameTitle}`);
    this.addTitle("Resultados");

    const list = document.createElement("ul");
    list.className = "mg-room__list";
    for (const row of opts.rows) {
      const value = document.createElement("span");
      value.className = "mg-room__value";
      value.textContent = `+${row.points}`;
      const small = document.createElement("small");
      small.textContent = row.scoreText;
      value.append(small);
      list.append(this.buildRow(String(row.rank), row.player, value, row.player === opts.me));
    }
    this.boxEl.append(list);

    this.addTotals(opts.totals, opts.me);

    if (opts.hostAction) {
      this.addButton(opts.hostAction.label, opts.hostAction.onClick);
    } else if (opts.waitingText) {
      this.addHint(opts.waitingText);
    }

    // El overlay se redibuja en cada sync: el mismo nodo vuelve a entrar y la clave por
    // ronda conserva lo que se estaba escribiendo.
    if (opts.gameId) {
      this.feedback.show({ gameId: opts.gameId, source: "room", room: opts.roomCode ?? null, key: `${opts.roomCode}:${opts.roundNo}` });
      this.feedback.root.style.marginTop = "18px";
      this.boxEl.append(this.feedback.root);
    }
  }

  /**
   * Briefing previo a la ronda: de que va el juego + controles, con un boton
   * "Listo" y un contador de listos. Idempotente por ronda (se re-llama en cada
   * sync/tick): si ya esta montado para la misma ronda solo refresca el boton y
   * el contador, sin reconstruir el DOM (evita el titileo y no borra el countdown).
   */
  showBriefing(opts: {
    round: number;
    roundNo: number;
    totalRounds: number;
    gameTitle: string;
    /** Id del juego (el overlay no lo usa; la isla 3D si, para su portada). */
    gameId?: string;
    description: string;
    controls: string;
    /** Como se juega en iconos; si viene, reemplaza a `description` + `controls`. */
    howTo?: HowTo;
    /** Tope de tiempo de la ronda ya formateado, o "" si el juego no tiene. */
    timeLimit: string;
    readyCount: number;
    totalPlayers: number;
    iAmReady: boolean;
    onReady: () => void;
    /** Solo el capitan (host): "Empezar", habilitado con todos los presentes listos. */
    host: { allReady: boolean; onStart: () => void } | null;
  }): void {
    const sig = `${opts.round}:${opts.gameTitle}:${opts.host ? "host" : ""}`;
    if (this.briefSig === sig && this.briefEls && this.root.style.display !== "none") {
      this.updateBriefing(opts.readyCount, opts.totalPlayers, opts.iAmReady, opts.host?.allReady ?? false);
      return;
    }

    this.show();
    this.briefSig = sig;
    this.addKicker(`Ronda ${opts.roundNo}/${opts.totalRounds} - proximo juego`);
    this.addTitle(opts.gameTitle);
    if (opts.howTo) {
      // Intro de dos renglones y una tarjeta por accion con sus iconos: se entiende sin leer.
      this.boxEl.classList.add("mg-room__box--wide");
      this.boxEl.append(renderHowTo(opts.howTo));
    } else if (opts.description) this.addSubtitle(opts.description);

    if (!opts.howTo && opts.controls) {
      const box = document.createElement("div");
      box.className = "mg-room__controls";
      const label = document.createElement("div");
      label.className = "mg-room__controls-label";
      label.textContent = "Controles";
      const text = document.createElement("div");
      text.className = "mg-room__controls-text";
      text.textContent = opts.controls;
      box.append(label, text);
      this.boxEl.append(box);
    }

    if (opts.timeLimit) {
      const box = document.createElement("div");
      box.className = "mg-room__controls";
      const label = document.createElement("div");
      label.className = "mg-room__controls-label";
      label.textContent = "Tiempo de la ronda";
      const text = document.createElement("div");
      text.className = "mg-room__controls-text";
      text.textContent = `${opts.timeLimit} - al vencer se toma tu puntaje del momento`;
      box.append(label, text);
      this.boxEl.append(box);
    }

    this.addTime();

    const btn = this.makeButton("Listo", () => {
      // Optimista: se marca listo al toque, sin esperar el round-trip a la DB.
      this.markReady();
      opts.onReady();
    }, "primary");
    this.boxEl.append(btn);

    let start: HTMLButtonElement | null = null;
    if (opts.host) {
      const onStart = opts.host.onStart;
      start = this.makeButton("Empezar", () => {
        if (start) start.disabled = true;
        onStart();
      });
      this.boxEl.append(start);
    }

    const count = document.createElement("div");
    count.className = "mg-room__ready-count";
    this.boxEl.append(count);

    this.briefEls = { btn, count, start };
    this.updateBriefing(opts.readyCount, opts.totalPlayers, opts.iAmReady, opts.host?.allReady ?? false);
  }

  /** Marca el boton "Listo" como confirmado (optimista, antes de la DB). */
  private markReady(): void {
    if (!this.briefEls) return;
    this.briefEls.btn.disabled = true;
    this.briefEls.btn.textContent = "Listo";
  }

  /** Refresca botones + contador del briefing sin tocar el resto del DOM. */
  private updateBriefing(readyCount: number, totalPlayers: number, iAmReady: boolean, allReady: boolean): void {
    if (!this.briefEls) return;
    if (iAmReady) this.markReady();
    const start = this.briefEls.start;
    if (start) {
      start.disabled = !allReady;
      start.textContent = allReady ? "Empezar" : "Empezar (esperando que esten listos)";
    }
    this.briefEls.count.textContent = allReady && start
      ? `${readyCount}/${totalPlayers} listos - arranca el capitan`
      : `${readyCount}/${totalPlayers} listos`;
  }

  /** Votacion del proximo juego. */
  showVoting(opts: {
    options: VoteOption[];
    /** Cantidad de votos por opcion. */
    counts: Record<string, number>;
    /**
     * Quien voto cada opcion (en orden de llegada a la sala). El overlay lo muestra
     * como nombres debajo de cada juego; la sala 3D, arriba de cada afiche y en su panel.
     */
    voters?: Record<string, string[]>;
    /** Nombre propio: su chip dice "vos" y se mueve al toque al votar. */
    me?: string;
    myVote: string | null;
    onVote: (optionId: string) => void;
    /** Ronda que se vota (parte de la firma: una votacion nueva se reconstruye). */
    round?: number;
    /** Textos de la vista (por defecto, la votacion del proximo juego). */
    kicker?: string;
    title?: string;
    /**
     * Reroll de La Feria (afiches nuevos si lo pide mas de la mitad de los conectados):
     * cuantos lo votaron, cuantos hacen falta y si el propio voto es ese. El overlay
     * comun no lo usa.
     */
    reroll?: { count: number; needed: number; mine: boolean };
  }): void {
    const sig = JSON.stringify({
      r: opts.round ?? 0,
      ids: opts.options.map((o) => o.id),
      kicker: opts.kicker ?? "",
      title: opts.title ?? "",
    });

    // Si la votacion ya esta montada con las mismas opciones, solo se actualizan
    // contadores y resaltado. Se re-renderiza en cada sync/voto/poll; reconstruir
    // el DOM cada vez hace titilar el modal y borra el countdown hasta el proximo
    // tick. Actualizar in-place lo mantiene estable.
    this.voteMe = opts.me ?? null;
    if (this.voteSig === sig && this.voteEls && this.root.style.display !== "none") {
      this.updateVotes(opts.counts, opts.myVote, opts.voters ?? {});
      return;
    }

    this.show();
    this.voteSig = sig;
    this.addKicker(opts.kicker ?? "Votacion");
    this.addTitle(opts.title ?? "Elegi el proximo juego");
    this.addTime();

    const els = new Map<
      string,
      { btn: HTMLButtonElement; count: HTMLSpanElement; voters: HTMLSpanElement }
    >();
    const wrap = document.createElement("div");
    wrap.className = "mg-room__votes";
    for (const opt of opts.options) {
      const btn = document.createElement("button");
      btn.className = "mg-room__vote";
      btn.type = "button";
      if (opt.accent) btn.style.setProperty("--accent", opt.accent);

      const main = document.createElement("span");
      main.className = "mg-room__vote-main";

      // Miniatura de la portada (solo la votacion de juego la trae). Si la imagen
      // falla, queda el recuadro con el color del juego.
      if (opt.cover) {
        const thumb = document.createElement("span");
        thumb.className = "mg-room__vote-thumb";
        const img = document.createElement("img");
        img.src = opt.cover;
        img.alt = "";
        img.loading = "lazy";
        img.addEventListener("error", () => img.remove());
        thumb.append(img);
        main.append(thumb);
      }

      // Titulo + quien lo voto (un chip por jugador, vacio hasta el primer voto).
      const text = document.createElement("span");
      text.className = "mg-room__vote-text";
      const title = document.createElement("span");
      title.textContent = opt.title;
      const voters = document.createElement("span");
      voters.className = "mg-room__vote-voters";
      text.append(title, voters);
      main.append(text);

      const count = document.createElement("span");
      count.className = "mg-room__vote-count";

      btn.append(main, count);
      btn.addEventListener("click", () => {
        // Resaltado optimista: se marca al toque, sin esperar el round-trip a la
        // DB. El refresh posterior lo confirma (y corrige los contadores).
        this.voteOptimisticMine = opt.id;
        this.updateVotes(this.voteLastCounts, this.voteLastServerMine, this.voteLastVoters);
        opts.onVote(opt.id);
      });
      wrap.append(btn);
      els.set(opt.id, { btn, count, voters });
    }
    this.boxEl.append(wrap);
    this.addHint("Gana la mayoria; empate se define al azar");

    this.voteEls = els;
    this.voteOptimisticMine = null;
    this.updateVotes(opts.counts, opts.myVote, opts.voters ?? {});
  }

  /** Refresca contadores, votantes y resaltado sin tocar el resto del DOM. */
  private updateVotes(
    counts: Record<string, number>,
    serverMine: string | null,
    voters: Record<string, string[]>,
  ): void {
    this.voteLastCounts = counts;
    this.voteLastServerMine = serverMine;
    this.voteLastVoters = voters;
    // La DB ya registro el voto que elegi: se descarta el optimista. Comparar con
    // la opcion (y no solo "hay voto") importa al CAMBIAR el voto: mientras la DB
    // siga con el anterior, el optimista manda.
    if (serverMine !== null && serverMine === this.voteOptimisticMine) {
      this.voteOptimisticMine = null;
    }
    const pending = this.voteOptimisticMine;
    const mine = pending ?? serverMine;
    const me = this.voteMe;

    if (!this.voteEls) return;
    for (const [id, { btn, count, voters: votersEl }] of this.voteEls) {
      let n = counts[id] ?? 0;
      // Voto optimista que la DB todavia no refleja: se mueve el +1 ya.
      if (pending !== null) {
        if (pending === id) n += 1;
        if (serverMine === id) n -= 1;
      }
      count.textContent = n === 1 ? "1 voto" : `${n} votos`;
      btn.classList.toggle("mg-room__vote--mine", mine === id);

      let names = voters[id] ?? [];
      if (me !== null && pending !== null) {
        names = names.filter((p) => p !== me);
        if (pending === id) names = [...names, me];
      }
      const sig = names.join("\n");
      if (votersEl.dataset.sig === sig) continue;
      votersEl.dataset.sig = sig;
      votersEl.replaceChildren(
        ...names.map((p) => {
          const chip = document.createElement("span");
          chip.className = "mg-room__voter" + (p === me ? " mg-room__voter--me" : "");
          chip.textContent = p === me ? "vos" : p;
          chip.title = p;
          return chip;
        }),
      );
    }
  }

  /**
   * Tablero final con el ganador. Todos pueden salir al inicio; el host ademas
   * puede volver a la sala (revancha con los mismos jugadores).
   */
  showFinal(
    totals: TotalEntry[],
    me: string,
    opts: {
      /** Accion del host ("Volver a la sala"), o null para los demas. */
      hostAction: { label: string; onClick: () => void } | null;
      /** Texto de espera para los no-host. */
      waitingText: string | null;
    } = { hostAction: null, waitingText: null },
  ): void {
    this.show();
    this.addKicker("Fin de la sala");
    this.addTitle("Resultados finales");

    const winners = totals.filter((t) => t.rank === 1).map((t) => t.player);
    const winnerEl = document.createElement("div");
    winnerEl.className = "mg-room__winner";
    winnerEl.textContent =
      winners.length === 1 ? `Ganador: ${winners[0]}` : `Empate: ${winners.join(", ")}`;
    this.boxEl.append(winnerEl);

    const list = document.createElement("ul");
    list.className = "mg-room__list";
    for (const row of totals) {
      list.append(this.buildRow(String(row.rank), row.player, `${row.points} pts`, row.player === me));
    }
    this.boxEl.append(list);

    // El no-host espera al anfitrion para volver a la sala; el "Salir" siempre esta.
    if (!opts.hostAction && opts.waitingText) this.addHint(opts.waitingText);

    const actions = document.createElement("div");
    actions.className = "mg-room__actions";
    if (opts.hostAction) {
      actions.append(this.makeButton(opts.hostAction.label, opts.hostAction.onClick, "primary"));
    }
    actions.append(
      this.makeButton("Salir", () => (window.location.href = "/"), "ghost"),
    );
    this.boxEl.append(actions);
  }

  /**
   * Modo espectador: el jugador entro con la partida ya empezada. No juega ni
   * puntua, solo espera a que termine (recien ahi podra sumarse a la revancha).
   */
  showSpectator(): void {
    this.show();
    this.addKicker("Sala");
    this.addTitle("Modo espectador");
    this.addSubtitle(
      "La partida ya empezo, asi que la miras desde afuera. Vas a poder jugar cuando termine y el anfitrion abra una nueva.",
    );
  }

  /**
   * Primera vista, montada apenas carga la pagina del juego (antes de leer el
   * estado de la sala). No es decorativa: mientras no hay overlay, la pantalla
   * de inicio del juego ("presiona ENTER para jugar") esta viva y un Enter o un
   * toque largan la partida antes de que la ronda arranque — la carrera contra
   * el fetch inicial. Con el overlay puesto desde el arranque, todo el input
   * queda tapado hasta que el modo sala decide que se juega.
   */
  showConnecting(): void {
    this.show();
    this.addKicker("Sala");
    this.addTitle("Conectando...");
    this.addSubtitle("Buscando la sala, esperando el arranque de la ronda.");
  }

  /** Error terminal (sala inexistente, etc.). */
  showError(message: string): void {
    this.show();
    this.addKicker("Sala");
    this.addTitle("Ups");
    this.addSubtitle(message);
    this.addButton("Volver al inicio", () => {
      window.location.href = "/";
    });
  }
}

/**
 * Lo que el modo sala le pide a quien dibuja sus fases. El `RoomOverlay` es la
 * implementacion de siempre (un modal encima de la pagina del juego); la isla 3D
 * (`src/lobby3d/`) es la otra: las mismas fases, dibujadas en su escena y su HUD.
 * Asi toda la logica de host / votos / listos / migracion vive una sola vez, en
 * `roomMode.ts`, y la isla no la duplica.
 */
export type RoomPresenter = Pick<
  RoomOverlay,
  | "setStrip"
  | "setTimeText"
  | "hide"
  | "showWaiting"
  | "showResults"
  | "showBriefing"
  | "showVoting"
  | "showFinal"
  | "showSpectator"
  | "showConnecting"
  | "showError"
>;

export type ResultsView = Parameters<RoomOverlay["showResults"]>[0];
export type BriefingView = Parameters<RoomOverlay["showBriefing"]>[0];
export type VotingView = Parameters<RoomOverlay["showVoting"]>[0];
export type FinalView = NonNullable<Parameters<RoomOverlay["showFinal"]>[2]>;
