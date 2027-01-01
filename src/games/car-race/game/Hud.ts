import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import type { CameraMode } from "./render/Camera";

/** Lo que muestra cada circuito en el selector y en la votacion. */
export interface TrackCard {
  name: string;
  place: string;
  accent: string;
  /** Trazo SVG del circuito, en 100 x 62. */
  d: string;
}

/** Datos del circuito elegido, para la pantalla de inicio. */
export interface StartInfo {
  track: string;
  place: string;
  laps: number;
  best: string;
}

/** HUD y carteles en DOM: tablero de carrera, inicio, votacion y llegada. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly lapEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly deltaEl: HTMLElement;
  private readonly posEl: HTMLElement;
  private readonly posBox: HTMLElement;
  private readonly refEl: HTMLElement;
  private readonly trackEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly chargeEls: HTMLElement[];
  private readonly chargeBox: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly overlayEl: HTMLElement;
  private readonly kickerEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly timeStatEl: HTMLElement;
  private readonly bestStatEl: HTMLElement;
  private readonly timeStatBox: HTMLElement;
  private readonly buttonEl: HTMLButtonElement;
  private readonly cameraEl: HTMLButtonElement;
  private readonly statsEl: HTMLElement;
  private readonly mapsEl: HTMLElement;
  private chips: HTMLElement[] = [];
  private voteEls: HTMLElement[] = [];
  private readonly leaderboard = new LeaderboardPanel();
  private readonly howTo = new HowToPanel("car-race");
  /** Ultimo valor escrito en cada elemento: el DOM se toca solo si cambio. */
  private readonly last = new Map<HTMLElement, string>();
  private deltaTimer = 0;

  constructor(container: HTMLElement, onAction: () => void, onCamera: () => void) {
    const hud = document.createElement("div");
    hud.className = "hud hud--idle";
    hud.innerHTML = `
      <div class="hud__laps">
        <div class="hud__cell"><span class="hud__label">Vuelta</span><b class="hud__big" data-e="lap">-</b></div>
        <div class="hud__cell" data-e="posbox" hidden><span class="hud__label">Puesto</span><b class="hud__big" data-e="pos">-</b></div>
      </div>
      <div class="hud__clock">
        <b class="hud__time" data-e="time">0:00.00</b>
        <span class="hud__delta" data-e="delta" hidden></span>
        <span class="hud__ref" data-e="ref"></span>
      </div>
      <div class="hud__status" data-e="status" hidden></div>
      <div class="hud__track" data-e="track"></div>
      <div class="hud__speed">
        <div class="hud__kmh"><b data-e="speed">0</b><span>km/h</span></div>
        <div class="charge" data-e="charge" data-level="0"><i></i><i></i><i></i></div>
      </div>`;
    container.append(hud);
    this.root = hud;
    const el = (name: string): HTMLElement => hud.querySelector<HTMLElement>(`[data-e="${name}"]`)!;
    this.lapEl = el("lap");
    this.posBox = el("posbox");
    this.posEl = el("pos");
    this.timeEl = el("time");
    this.deltaEl = el("delta");
    this.refEl = el("ref");
    this.statusEl = el("status");
    this.trackEl = el("track");
    this.speedEl = el("speed");
    this.chargeBox = el("charge");
    this.chargeEls = [...this.chargeBox.querySelectorAll<HTMLElement>("i")];

    this.countdownEl = document.createElement("div");
    this.countdownEl.className = "countdown hidden";
    container.append(this.countdownEl);

    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "overlay";
    this.overlayEl.innerHTML = `
      <div class="overlay__box">
        <div class="overlay__main">
          <p class="overlay__kicker"></p>
          <h1 class="overlay__title">NEON DRIFT</h1>
          <p class="overlay__subtitle"></p>
          <div class="overlay__maps"></div>
          <div class="overlay__stats">
            <div class="overlay__stat overlay__stat--time"><span class="hud__label">Tu tiempo</span><b></b></div>
            <div class="overlay__stat overlay__stat--best"><span class="hud__label">Tu récord</span><b></b></div>
          </div>
          <div class="overlay__row">
            <button class="overlay__button" type="button">CORRER</button>
            <button class="overlay__camera" type="button"></button>
          </div>
          <p class="overlay__tip">Enter o tocá la pantalla para largar</p>
        </div>
        <div class="overlay__side"></div>
      </div>`;
    container.append(this.overlayEl);
    const o = (sel: string): HTMLElement => this.overlayEl.querySelector<HTMLElement>(sel)!;
    this.kickerEl = o(".overlay__kicker");
    this.titleEl = o(".overlay__title");
    this.subtitleEl = o(".overlay__subtitle");
    this.timeStatBox = o(".overlay__stat--time");
    this.timeStatEl = o(".overlay__stat--time b");
    this.bestStatEl = o(".overlay__stat--best b");
    this.statsEl = o(".overlay__stats");
    this.mapsEl = o(".overlay__maps");
    this.buttonEl = o(".overlay__button") as HTMLButtonElement;
    this.buttonEl.addEventListener("click", onAction);
    this.cameraEl = o(".overlay__camera") as HTMLButtonElement;
    this.cameraEl.addEventListener("click", onCamera);

    const side = o(".overlay__side");
    this.leaderboard.mount(side);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    this.howTo.mount(this.leaderboard.root.parentElement!, this.leaderboard.root);
    this.leaderboard.clear();
  }

  private write(el: HTMLElement, text: string): void {
    if (this.last.get(el) === text) return;
    this.last.set(el, text);
    el.textContent = text;
  }

  // ---------- Tablero ----------

  /** El color del barrio tinie el tablero. */
  setTrack(name: string, place: string, accent: string): void {
    this.write(this.trackEl, `${name} · ${place}`);
    this.root.parentElement!.style.setProperty("--accent", accent);
  }

  setLap(lap: number, total: number): void {
    this.write(this.lapEl, `${Math.min(lap, total)}/${total}`);
  }

  setTime(text: string): void {
    this.write(this.timeEl, text);
  }

  /** Puesto en la sala ("2/4"), o null si se corre solo. */
  setPos(text: string | null): void {
    this.posBox.hidden = text === null;
    if (text !== null) this.write(this.posEl, text);
  }

  /** Contra que se corre: el record propio, abajo del cronometro. */
  setReference(text: string): void {
    this.write(this.refEl, text);
  }

  /** Diferencia contra el fantasma al cerrar un sector; se va sola. */
  showDelta(ms: number): void {
    const s = Math.abs(ms) / 1000;
    const ahead = ms < 5;
    const text = s < 0.005 ? "Igual que tu mejor" : `${ahead ? "-" : "+"}${s.toFixed(2)} ${ahead ? "ganás" : "perdés"}`;
    this.write(this.deltaEl, text);
    this.deltaEl.classList.toggle("is-ahead", ahead);
    this.deltaEl.hidden = false;
    window.clearTimeout(this.deltaTimer);
    this.deltaTimer = window.setTimeout(() => (this.deltaEl.hidden = true), 2400);
  }

  hideDelta(): void {
    window.clearTimeout(this.deltaTimer);
    this.deltaEl.hidden = true;
  }

  setSpeed(kmh: number, hot: boolean): void {
    this.write(this.speedEl, String(kmh));
    this.speedEl.classList.toggle("is-hot", hot);
  }

  /** Barra de carga: tres tramos que se llenan en orden (charge de 0 a 3). */
  setCharge(charge: number, level: number): void {
    const key = charge.toFixed(2);
    if (this.last.get(this.chargeBox) === key) return;
    this.last.set(this.chargeBox, key);
    this.chargeEls.forEach((el, i) => el.style.setProperty("--fill", String(Math.max(0, Math.min(1, charge - i)))));
    this.chargeBox.dataset.level = String(level);
  }

  /** Cartel corto de estado (rebufo, contramano), o null. */
  setStatus(text: string | null, alert = false): void {
    this.statusEl.hidden = text === null;
    if (text === null) return;
    this.write(this.statusEl, text);
    this.statusEl.classList.toggle("is-alert", alert);
  }

  // ---------- Cuenta regresiva ----------

  /** Devuelve true si el texto cambio (para el blip). Se llama en cada cuadro. */
  showCountdown(text: string): boolean {
    if (this.countdownEl.textContent === text && !this.countdownEl.classList.contains("hidden")) return false;
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove("hidden", "pop");
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("pop");
    return true;
  }

  hideCountdown(): void {
    this.countdownEl.classList.add("hidden");
  }

  // ---------- Circuitos ----------

  private buildChips(tracks: TrackCard[], label: string, votes: boolean, onPick: (idx: number) => void): void {
    this.mapsEl.innerHTML = `<span class="overlay__maps-label">${label}</span>`;
    const grid = document.createElement("div");
    grid.className = "overlay__grid";
    this.voteEls = [];
    this.chips = tracks.map((t, i) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.style.setProperty("--chip", t.accent);
      chip.innerHTML = `
        <svg viewBox="0 0 100 62" aria-hidden="true"><path class="chip__road" d="${t.d}" /><path class="chip__line" d="${t.d}" /></svg>
        <span class="chip__name">${t.name}</span><span class="chip__place">${t.place}</span>
        ${votes ? '<span class="chip__votes" hidden></span>' : ""}`;
      chip.addEventListener("click", () => onPick(i));
      if (votes) this.voteEls.push(chip.querySelector<HTMLElement>(".chip__votes")!);
      grid.append(chip);
      return chip;
    });
    this.mapsEl.append(grid);
  }

  buildMapSelector(tracks: TrackCard[], onSelect: (idx: number) => void): void {
    this.buildChips(tracks, "Elegí el circuito", false, onSelect);
  }

  setSelectedMap(idx: number): void {
    this.chips.forEach((chip, i) => {
      chip.classList.toggle("selected", i === idx);
      chip.setAttribute("aria-pressed", String(i === idx));
    });
  }

  /** Votacion de circuito en sala: los mismos circuitos, con contador de votos. */
  showMapVote(tracks: TrackCard[], onVote: (idx: number) => void): void {
    this.overlayEl.classList.add("overlay--vote");
    this.kickerEl.textContent = "Sala";
    this.titleEl.textContent = "VOTÁ EL CIRCUITO";
    this.subtitleEl.textContent = "";
    this.statsEl.hidden = true;
    this.buttonEl.hidden = true;
    this.leaderboard.clear();
    this.howTo.show(false);
    this.buildChips(tracks, "El más votado gana (si empatan, al azar)", true, onVote);
    this.openOverlay();
  }

  updateMapVote(counts: number[], myIdx: number, info: string): void {
    counts.forEach((c, i) => {
      const el = this.voteEls[i];
      if (!el) return;
      el.hidden = c === 0;
      this.write(el, c === 1 ? "1 voto" : `${c} votos`);
    });
    this.setSelectedMap(myIdx);
    this.write(this.subtitleEl, info);
  }

  // ---------- Inicio y llegada ----------

  setCamera(mode: CameraMode): void {
    this.cameraEl.textContent = mode === "chase" ? "Cámara: sigue al auto" : "Cámara: norte arriba";
  }

  showStart(info: StartInfo): void {
    this.titleEl.textContent = "NEON DRIFT";
    this.overlayEl.classList.remove("overlay--vote", "overlay--end");
    this.setStartInfo(info);
    this.timeStatBox.hidden = true;
    this.buttonEl.textContent = "CORRER";
    this.leaderboard.clear();
    this.howTo.show(true);
    this.openOverlay();
  }

  /** Cambio de circuito en el menu: solo lo que depende de el. */
  setStartInfo(info: StartInfo): void {
    this.kickerEl.textContent = info.place;
    this.last.delete(this.subtitleEl);
    this.write(this.subtitleEl, `${info.track}, ${info.laps} vueltas. Bajá tu propio tiempo.`);
    this.bestStatEl.textContent = info.best;
  }

  showGameOver(time: string, best: string, isRecord: boolean, allowRetry: boolean, track: string): void {
    this.overlayEl.classList.add("overlay--end");
    this.kickerEl.textContent = track;
    this.titleEl.textContent = isRecord ? "¡NUEVO RÉCORD!" : "¡META!";
    this.last.delete(this.subtitleEl);
    this.write(this.subtitleEl, isRecord ? "La próxima corrés contra este fantasma." : "Tu mejor carrera sigue siendo el fantasma a vencer.");
    this.timeStatBox.hidden = false;
    this.timeStatEl.textContent = time;
    this.bestStatEl.textContent = best;
    this.howTo.show(false);
    this.buttonEl.textContent = "OTRA CARRERA";
    this.buttonEl.hidden = !allowRetry;
    this.openOverlay();
  }

  showRanking(gameId: string, score: number, variant?: string): void {
    void this.leaderboard.render(gameId, { score, variant });
  }

  showRankingReadonly(gameId: string, variant: string): void {
    void this.leaderboard.render(gameId, { variant });
  }

  private openOverlay(): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.scrollTop = 0;
    this.root.classList.add("hud--idle");
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.root.classList.remove("hud--idle");
    // Un boton enfocado recibe el Espacio del derrape como clic al soltarlo.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
