import { initRoomMode } from "../../../shared/room/roomMode";
import type { RoomMode } from "../../../shared/room/roomMode";
import { clearRoomRun, loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import { chapterOf } from "./chapters";
import {
  CLEAR_TIME,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  DEATH_TIME,
  INTRO_TIME,
  MAX_DT,
  STEP,
} from "./constants";
import { devRoom, type RoomLink } from "./devRoom";
import { Hud, initialOf, type RailRow } from "./Hud";
import { Input } from "./Input";
import { Level, type Pt, ballAt, transpose } from "./Level";
import { LEVELS } from "./levels";
import { Progress } from "./Progress";
import { Renderer } from "./Renderer";
import { Rivals, ghostAlpha, parseLive, type CiLive } from "./Rivals";
import { roomLevels } from "./roomLevels";
import { encodeRun, formatRun } from "./score";
import { Sim } from "./Sim";
import { SoundEffects } from "./SoundEffects";

type State = "ready" | "countdown" | "intro" | "play" | "dead" | "clear" | "over";

const GAME_ID = "casi-imposible";
const LIVE_SEND = 0.25;
const LIVE_KEEPALIVE = 2;
const ME_COLOR = "#e5342b";

/** Lo que sobrevive a un F5 en sala (ver `roomRun.ts`). */
interface SavedRun {
  at: number;
  banked: number;
  deaths: number;
}

/**
 * Casi Imposible: 30 niveles en orden, muertes infinitas. La campaña se guarda sola y
 * se corta cuando el jugador se planta (Esc). En sala son 5 niveles sorteados contra el
 * reloj: gana el que pasa mas y, a igualdad, el que murio menos en los que paso.
 *
 * Las reglas del nivel viven en `Sim`; aca esta el flujo.
 */
export class Game {
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly input: Input;
  private readonly room: RoomLink | null;
  /** La sala de verdad (la de desarrollo no guarda la corrida). */
  private readonly realRoom: RoomMode | null;
  private readonly progress = new Progress(LEVELS.length);
  private rivals: Rivals | null = null;

  private state: State = "ready";
  /** Niveles (0-based) de esta corrida y por cual va. */
  private list: number[] = LEVELS.map((_, i) => i);
  private at = 0;
  private sim!: Sim;
  private flipped = false;
  /** El nivel que esta armado. No es `list[at]` durante el festejo: ahi `at` ya avanzo. */
  private shown = 0;
  private deaths = 0;
  /** Sala: muertes de los niveles ya pasados. */
  private banked = 0;
  /** Solo: niveles pasados desde que se sento a jugar. */
  private clearedNow = 0;
  private stateT = 0;
  private countdownIndex = -1;
  private acc = 0;
  private prev: Pt = { x: 0, y: 0 };
  private dir: [number, number] = [0, 0];
  private enter = 0;
  private pop = 1;
  private coinStreak = 0;
  private balls: Pt[] = [];
  private liveT = 0;
  private liveIdle = 0;
  private lastLive = "";
  private last = performance.now();
  private tap: { id: number; x: number; y: number } | null = null;

  constructor(container: HTMLElement) {
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    container.append(canvas);
    this.renderer = new Renderer(canvas);
    this.input = new Input(container);
    this.hud = new Hud(container, (i) => this.startAt(i), () => this.quit());

    this.realRoom = initRoomMode(GAME_ID, {
      getScore: () => this.roomScore(),
      onStart: () => this.startRoom(),
    });
    this.room = this.realRoom ?? devRoom(() => this.startRoom());
    this.room?.onLive((player, data) => {
      const m = parseLive(data, this.room!.round());
      if (m) this.rivals?.apply(player, m);
    });

    // El nivel que toca queda andando de fondo detras de la pantalla de inicio.
    this.at = this.progress.current;
    this.load();
    this.enter = 1;
    this.hud.showStart(this.progress, LEVELS.length);

    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    // Sobre el container, no sobre el canvas: la pantalla de inicio lo tapa.
    container.addEventListener("pointerdown", this.onPointerDown);
    container.addEventListener("pointerup", this.onPointerUp);
    container.addEventListener("pointercancel", () => (this.tap = null));
    if (import.meta.env.DEV) (window as unknown as { __casi?: Game }).__casi = this;
    requestAnimationFrame(this.tick);
  }

  // ---------- Input de menu ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    SoundEffects.unlock();
    if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) this.onStartInput();
    else if (e.key === "Escape") this.quit();
  };

  private onPointerDown = (e: PointerEvent): void => {
    SoundEffects.unlock();
    if ((e.target as HTMLElement | null)?.closest("button, a, input, textarea, .mg-lb, .ci-grid")) return;
    this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  /** Arranca al soltar y solo si el dedo no se movio: la pantalla de inicio scrollea. */
  private onPointerUp = (e: PointerEvent): void => {
    const t = this.tap;
    this.tap = null;
    if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12) this.onStartInput();
  };

  private onStartInput(): void {
    // En sala la ronda la larga la sala, y se juega una sola corrida.
    if (this.room || (this.state !== "ready" && this.state !== "over")) return;
    this.startAt(this.progress.current);
  }

  private onResize = (): void => {
    if (wantsFlip() !== this.flipped) {
      this.flipped = !this.flipped;
      this.sim = this.sim.flippedInto(this.makeLevel());
      this.prev = { x: this.sim.x, y: this.sim.y };
      this.renderer.setLevel(this.sim.level, chapterOf(this.shown));
    }
    this.renderer.setMargins(this.hud.margins(this.room !== null));
  };

  // ---------- Flujo ----------

  private get levelIndex(): number {
    return this.list[this.at];
  }

  private startAt(level: number): void {
    if (this.room || (this.state !== "ready" && this.state !== "over")) return;
    this.list = LEVELS.map((_, i) => i);
    this.at = level;
    this.clearedNow = 0;
    this.beginCountdown();
  }

  private startRoom(): void {
    const room = this.room!;
    // El vencimiento es parte de la semilla: la revancha vuelve a numerar desde la ronda 1.
    this.list = roomLevels(`${room.code}:${room.round()}:${room.deadline()?.getTime() ?? ""}`);
    this.rivals ??= new Rivals(room.players().filter((p) => p !== room.me));
    this.at = 0;
    this.banked = 0;
    const saved = this.realRoom ? loadRoomRun<SavedRun>(this.realRoom, GAME_ID) : null;
    if (saved && saved.at < this.list.length) {
      this.at = saved.at;
      this.banked = saved.banked;
      this.load();
      this.deaths = saved.deaths;
      this.hud.hideOverlay();
      this.setPlayingHud();
      this.beginIntro();
      return;
    }
    this.beginCountdown();
  }

  private beginCountdown(): void {
    this.state = "countdown";
    this.stateT = 0;
    this.countdownIndex = -1;
    this.input.reset();
    this.load();
    this.enter = 0;
    this.hud.hideOverlay();
    this.setPlayingHud();
  }

  private setPlayingHud(): void {
    this.input.enabled = true;
    this.hud.setPlaying(true, this.room !== null);
    this.hud.setLevel(this.room ? this.at + 1 : this.levelIndex + 1, this.list.length, LEVELS[this.levelIndex].name);
    this.hud.setDeaths(this.deaths);
    this.hud.setCoins(0, this.sim.level.coins.length);
  }

  private beginIntro(): void {
    this.state = "intro";
    this.stateT = 0;
    this.enter = 0;
    this.setPlayingHud();
    const fresh = !this.room && this.levelIndex % 5 === 0;
    this.hud.showIntro(this.room ? this.at + 1 : this.levelIndex + 1, LEVELS[this.levelIndex].name, fresh ? chapterOf(this.levelIndex).name : "");
  }

  private makeLevel(): Level {
    const def = LEVELS[this.shown];
    return new Level(this.flipped ? transpose(def) : def);
  }

  private load(): void {
    this.flipped = wantsFlip();
    this.shown = this.levelIndex;
    this.sim = new Sim(this.makeLevel());
    this.deaths = 0;
    this.coinStreak = 0;
    this.acc = 0;
    this.pop = 1;
    this.dir = [0, 0];
    this.prev = { x: this.sim.x, y: this.sim.y };
    this.balls = this.sim.level.balls.map(() => ({ x: 0, y: 0 }));
    const chapter = chapterOf(this.levelIndex);
    this.hud.setChapter(chapter);
    this.renderer.setMargins(this.hud.margins(this.room !== null));
    this.renderer.setLevel(this.sim.level, chapter);
  }

  private die(): void {
    this.state = "dead";
    this.stateT = 0;
    this.deaths++;
    this.coinStreak = 0;
    if (!this.room) this.progress.addDeath();
    this.renderer.burst(this.sim.x, this.sim.y, this.dir[0], this.dir[1]);
    SoundEffects.death();
    this.hud.setDeaths(this.deaths);
    this.saveRun();
  }

  private clear(): void {
    this.state = "clear";
    this.stateT = 0;
    SoundEffects.clear();
    if (this.room) this.banked += this.deaths;
    else {
      this.progress.clear(this.levelIndex, this.deaths);
      this.clearedNow++;
    }
    this.at++;
    this.deaths = 0;
    this.saveRun();
  }

  private afterClear(): void {
    if (this.at >= this.list.length) {
      this.finish(true);
      return;
    }
    this.load();
    this.beginIntro();
  }

  /** Plantarse: corta la corrida y muestra la marca con el ranking. */
  private quit(): void {
    if (this.room || this.state === "ready" || this.state === "over") return;
    if (this.at >= this.list.length) this.at = this.list.length - 1;
    this.finish(false);
  }

  private finish(finished: boolean): void {
    this.state = "over";
    this.input.enabled = false;
    this.input.reset();
    this.hud.setPlaying(false, this.room !== null);
    this.hud.showIntro(null);
    this.hud.showCountdown(null);
    if (finished) SoundEffects.finale();
    const score = this.room ? this.roomScore() : this.progress.score;
    // Sin haber pasado nada nuevo no hay partida que anotar: se ve el ranking y listo.
    const ranked = !this.room && score > 0 && (this.clearedNow > 0 || this.progress.unranked) ? score : null;
    this.hud.showGameOver({
      finished,
      level: Math.min(this.at, this.list.length - 1) + 1,
      total: LEVELS.length,
      score: formatRun(score),
      room: this.room !== null,
      ranked,
      progress: this.progress,
    });
    if (this.room) {
      this.sendLive(true);
      if (this.realRoom) clearRoomRun(this.realRoom, GAME_ID);
      this.room.reportScore(score);
    } else {
      if (ranked !== null) this.progress.markRanked();
      // De fondo queda el nivel que sigue.
      this.at = this.progress.current;
      this.load();
      this.enter = 1;
    }
  }

  private roomScore(): number {
    return encodeRun(this.at, this.banked);
  }

  private saveRun(): void {
    if (!this.realRoom || this.at >= this.list.length) return;
    saveRoomRun(this.realRoom, GAME_ID, { at: this.at, banked: this.banked, deaths: this.deaths } satisfies SavedRun);
  }

  // ---------- Bucle ----------

  private tick = (now: number): void => {
    const dt = Math.min(Math.max(0, (now - this.last) / 1000), MAX_DT);
    this.last = now;
    this.update(dt);
    this.draw(dt, now / 1000);
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    this.stateT += dt;
    this.enter = Math.min(1, this.enter + dt / 0.9);
    this.pop += (1 - this.pop) * Math.min(1, dt * 16);

    if (this.state === "countdown") {
      const i = Math.floor(this.stateT / COUNTDOWN_STEP);
      if (i >= COUNTDOWN_LABELS.length) {
        this.hud.showCountdown(null);
        this.state = "play";
      } else if (i !== this.countdownIndex) {
        this.countdownIndex = i;
        SoundEffects.playCountdownTick();
        this.hud.showCountdown(COUNTDOWN_LABELS[i]);
      }
    } else if (this.state === "intro" && this.stateT >= INTRO_TIME) {
      this.hud.showIntro(null);
      this.state = "play";
    } else if (this.state === "dead" && this.stateT >= DEATH_TIME) {
      this.sim.respawn();
      this.prev = { x: this.sim.x, y: this.sim.y };
      this.pop = 0.3;
      this.state = "play";
    } else if (this.state === "clear" && this.stateT >= CLEAR_TIME) {
      this.afterClear();
    }

    this.dir = this.input.enabled ? this.input.axis() : [0, 0];
    this.acc += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      if (this.state === "play") this.stepPlay();
      else this.sim.idle();
    }
    this.hud.setStick(this.input.enabled ? this.input.stick : null);
    this.updateRoom(dt);
  }

  private stepPlay(): void {
    const s = this.sim;
    this.prev.x = s.x;
    this.prev.y = s.y;
    const ev = s.step(this.dir[0], this.dir[1]);
    for (let i = 0; i < ev.coins.length; i++) SoundEffects.coin(this.coinStreak++);
    if (ev.saved) SoundEffects.save();
    if (ev.died) this.die();
    else if (ev.cleared) this.clear();
  }

  private draw(dt: number, time: number): void {
    const s = this.sim;
    // Las bolitas se piden al instante exacto del cuadro; el cuadrado se interpola.
    const k = this.acc / STEP;
    s.level.balls.forEach((b, i) => ballAt(b, Math.max(0, s.t - STEP + this.acc), this.balls[i]));
    const moving = this.state === "play";
    const x = moving ? this.prev.x + (s.x - this.prev.x) * k : s.x;
    const y = moving ? this.prev.y + (s.y - this.prev.y) * k : s.y;
    if (this.state !== "ready" && this.state !== "over") this.hud.setCoins(s.taken.length - s.coinsLeft, s.taken.length);
    const cheer = this.state === "clear" ? 1 + Math.sin(Math.min(1, this.stateT / 0.4) * Math.PI) * 0.35 : 1;
    this.renderer.render({
      time,
      dt,
      balls: this.balls,
      player: {
        x,
        y,
        dx: moving ? this.dir[0] : 0,
        dy: moving ? this.dir[1] : 0,
        visible: this.state !== "dead" && this.enter > 0.35,
        pop: this.pop * cheer,
      },
      taken: s.taken,
      saved: s.zone,
      goalOpen: s.coinsLeft === 0,
      enter: this.enter,
      ghosts: this.ghosts(x, y),
    });
  }

  // ---------- Sala ----------

  private ghosts(x: number, y: number): { id: string; initial: string; color: string; x: number; y: number; alpha: number }[] {
    if (!this.rivals || this.state === "over") return [];
    return this.rivals.list
      .filter((v) => this.rivals!.visible(v, this.at))
      .map((v) => {
        const gx = this.flipped ? v.sy : v.sx;
        const gy = this.flipped ? v.sx : v.sy;
        return { id: v.name, initial: initialOf(v.name), color: v.color, x: gx, y: gy, alpha: ghostAlpha(Math.hypot(gx - x, gy - y)) };
      });
  }

  private updateRoom(dt: number): void {
    if (!this.room || !this.rivals) return;
    this.rivals.update(dt);
    const rows: RailRow[] = [
      { name: this.room.me, color: ME_COLOR, level: this.at, me: true },
      ...this.rivals.list.map((v) => ({ name: v.name, color: v.color, level: v.level, me: false })),
    ];
    this.hud.setRail(rows, this.list.length);
    this.liveT += dt;
    this.liveIdle += dt;
    if (this.liveT >= LIVE_SEND && this.state !== "over") {
      this.liveT = 0;
      this.sendLive(false);
    }
  }

  /** Cuatro veces por segundo y solo si algo cambio: el canal de la sala es compartido. */
  private sendLive(force: boolean): void {
    if (!this.room) return;
    const s = this.sim;
    const r2 = (n: number): number => Math.round(n * 100) / 100;
    const m: CiLive = {
      g: "ci",
      r: this.room.round(),
      lv: this.at,
      x: r2(this.flipped ? s.y : s.x),
      y: r2(this.flipped ? s.x : s.y),
      d: this.banked + this.deaths,
    };
    const text = JSON.stringify(m);
    if (!force && text === this.lastLive && this.liveIdle < LIVE_KEEPALIVE) return;
    this.lastLive = text;
    this.liveIdle = 0;
    this.room.broadcastLive(m);
  }
}

/** En vertical el mapa va parado: las casillas se ven casi al doble. */
function wantsFlip(): boolean {
  return window.innerHeight > window.innerWidth * 1.05;
}
