import { initRoomMode } from "../../../shared/room/roomMode";
import { isGameServerConfigured } from "../../../shared/server-status";
import { Arena } from "./Arena";
import {
  BEST_KEY,
  COLS,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  GAME_ID,
  LEVEL_TIME,
  LIVE_KEEPALIVE,
  LIVE_SEND,
  MAX_FRAME,
  REACHED_KEY,
  ROWS,
  STEP,
} from "./constants";
import { devRoom, type RoomLink } from "./devRoom";
import { Hud } from "./Hud";
import { Input } from "./Input";
import { LEVELS } from "./levels";
import { Renderer } from "./Renderer";
import { RivalBoards } from "./RivalBoards";
import { encode, Rivals } from "./Rivals";
import { SoundEffects } from "./SoundEffects";
import { World, type GameEvent } from "./World";

/** `arena`: mapa compartido de la sala, con su propio ciclo (lo marca el server). */
type State = "ready" | "countdown" | "playing" | "paused" | "over" | "arena";

/** Sin noticias del game server en este rato, la ronda se da por perdida. */
const ARENA_TIMEOUT = 15;

/** Fin de patio: festejo, se cierra la boca del horno, se abre en el siguiente. */
const CLEAR_HOLD = 1;
const IRIS_TIME = 0.42;
/** Lo que se mira el golpe final antes del cartel. */
const OVER_HOLD = 1.1;
/** Se puede arrancar desde uno de cada tres patios, si ya se llego. */
const START_EVERY = 3;

export class Game {
  private readonly hud: Hud;
  private readonly renderer: Renderer;
  private readonly input: Input;
  private readonly room: RoomLink | null;
  private readonly container: HTMLElement;
  private rivals: Rivals | null = null;
  private boards: RivalBoards | null = null;
  private arena: Arena | null = null;
  private arenaWait = 0;
  private reported = false;
  private wasTarget = false;
  /** En sala, ya termino lo propio y se mira al resto. */
  private watching = false;

  private state: State = "ready";
  private world: World;
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private reached = Number(localStorage.getItem(REACHED_KEY)) || 0;
  private duo = false;
  private startLevel = 0;

  private countdownTime = 0;
  private lastCountdownIndex = -1;
  private acc = 0;
  private clock = 0;
  private endT = 0;
  private iris = 1;
  private lastTime = performance.now();
  private liveT = 0;
  private liveIdle = 0;
  private lastLive = "";

  constructor(container: HTMLElement) {
    this.container = container;
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    container.append(canvas);
    this.renderer = new Renderer(canvas);
    this.hud = new Hud(container);
    this.world = this.demo();
    this.input = new Input(container, this.hud.actButton, {
      held: (p, d) => this.world.setHeld(p, d),
      tap: (p, d) => this.world.tapDir(p, d),
      act: (p) => {
        if (this.state === "playing" || this.arenaLive()) this.world.act(p);
      },
      live: () => this.state === "playing" || this.state === "countdown" || this.state === "arena",
    });

    this.room =
      initRoomMode(GAME_ID, {
        getScore: () => (this.arena ? this.arenaScore() : this.state === "ready" ? 0 : this.world.score),
        onStart: () => this.beginRoom(),
        // Terminado, se mira a los que siguen en vez de la espera generica.
        onReportedWaiting: () =>
          this.arena ? this.arena.connected && !this.arena.over : (this.rivals?.anyPlaying() ?? false),
      }) ?? devRoom(() => this.beginRoom());
    this.room?.onLive((player, data) => this.rivals?.apply(player, data, this.room?.round() ?? 0));

    this.hud.onButtons(
      () => this.togglePause(),
      () => SoundEffects.toggleMute(),
      SoundEffects.muted,
    );
    this.showStart();

    window.addEventListener("keydown", this.onKeyDown);
    // Sobre el container: la pantalla de inicio es un overlay que tapa el canvas.
    container.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("resize", this.layout);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.state === "playing" && !this.room) this.togglePause();
    });
    this.layout();
    requestAnimationFrame(this.tick);
    if (import.meta.env.DEV) (window as unknown as { __hornero: Game }).__hornero = this;
  }

  /** El patio que se ve detras de la pantalla de inicio: bichos paseando. */
  private demo(): World {
    return new World(Math.floor(Math.random() * 1e6), 1, 2);
  }

  private showStart(): void {
    this.hud.showStart(this.best);
    if (!this.room) this.paintOptions();
  }

  /** Jugadores y patio de arranque; se pueden cambiar tambien en el cartel final. */
  private paintOptions(): void {
    const levels: number[] = [];
    for (let l = 0; l < LEVELS.length && l <= this.reached; l += START_EVERY) levels.push(l);
    this.hud.setOptions(
      this.duo,
      levels,
      this.startLevel,
      (duo) => {
        this.duo = duo;
        this.paintOptions();
      },
      (level) => {
        this.startLevel = level;
        this.paintOptions();
      },
    );
  }

  private layout = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const low = h < 520 && w > h;
    const n = this.rivals?.list.length ?? 0;
    // Acostado en el celu, los pulgares y el HUD van a los costados del patio.
    const side = low ? 150 : 6;
    const inset = {
      top: low ? (this.room ? 34 : 6) : w <= 900 ? 116 : this.room ? 100 : 74,
      bottom: touch && !low ? Math.min(230, h * 0.27) : 8,
      left: side,
      right: side,
    };
    // Los patios de los demas: columna a la derecha, o un renglon debajo del propio.
    if (n > 0 && this.watching) {
      // La cantidad de columnas que deja los patios mas grandes.
      let best = { card: 0, cols: 1 };
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const card = Math.min((w - 24) / cols - 8, ((h - 68) / rows - 36) * (COLS / ROWS));
        if (card > best.card) best = { card, cols };
      }
      this.boards?.setSize(Math.floor(best.card), best.cols);
      return;
    }
    if (n > 0 && low) this.boards?.setSize(n > 2 ? 64 : 134, n > 2 ? 2 : 1);
    else if (n > 0 && w > 1080) {
      const cols = n > 3 ? 2 : 1;
      const card = Math.min(cols === 1 ? 250 : 170, ((h - 110) / Math.ceil(n / cols) - 34) * (COLS / ROWS));
      this.boards?.setSize(card, cols);
      inset.right = card * cols + 12 * cols + 14;
    } else if (n > 0) {
      const card = Math.min(120, (w - 12) / n - 6);
      this.boards?.setSize(card, n);
      inset.bottom += card * (ROWS / COLS) + 32;
    }
    const board = this.renderer.resize(inset);
    const root = document.documentElement.style;
    root.setProperty("--board-bottom", `${board.bottom}px`);
    root.setProperty("--board-center", `${board.center}px`);
  };

  // ---------- Input de menu ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.repeat) return;
    if (e.key === "Enter" && (this.state === "ready" || this.state === "over")) {
      e.preventDefault();
      this.startInput();
    } else if (e.code === "KeyM") this.hud.paintMute(SoundEffects.toggleMute());
    else if (e.code === "KeyP" || e.code === "Escape" || (this.state === "paused" && e.key === "Enter")) this.togglePause();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (this.state === "paused") this.togglePause();
    else if (this.state === "ready" || this.state === "over") this.startInput();
  };

  private startInput(): void {
    if (this.room && this.state === "over") return;
    if (this.state === "over" && this.endT < OVER_HOLD) return;
    this.beginCountdown();
  }

  private togglePause(): void {
    if (this.room) return;
    if (this.state === "playing") {
      this.state = "paused";
      this.input.reset();
      SoundEffects.stopMusic();
      this.hud.banner("Pausa", 0);
    } else if (this.state === "paused") {
      this.state = "playing";
      SoundEffects.startMusic();
      this.hud.hideBanner();
    }
  }

  // ---------- Flujo ----------

  // ---------- Mapa compartido (sala con game server) ----------

  /** El enlace se elige por configuracion, nunca al vuelo: la sala no puede quedar partida. */
  private beginRoom(): void {
    const room = this.room;
    if (!room || !isGameServerConfigured()) {
      this.beginCountdown();
      return;
    }
    if (this.arena) return;
    this.state = "arena";
    this.arena = new Arena({
      onWorld: (world) => {
        this.world = world;
        this.input.reset();
        this.renderer.reset();
        this.acc = 0;
        this.iris = 1;
      },
      onState: () => this.onArenaState(),
      onLevel: () => {
        this.renderer.reset();
        this.acc = 0;
        this.iris = 0.001;
        SoundEffects.setNight(false);
        this.hud.banner(`Mapa nuevo: ${this.world.def.name}`, 1400);
      },
      onClear: () => {
        SoundEffects.clear();
        this.hud.banner("¡Patio limpio!", 1200, "is-good");
      },
      onPower: (kind, x, y, mine) => {
        this.renderer.handle({ t: "power", x, y, kind }, this.world);
        if (mine || kind === "siesta") SoundEffects.power();
      },
    });
    this.hud.hideOverlay();
    this.hud.hideRanking();
    this.hud.showPlaying(true, true);
    this.hud.banner("Esperando a los demás", 0);
    this.layout();
    void this.arena.connect(room.code, room.me, room.players(), room.round());
  }

  private arenaScore(): number {
    return this.arena?.state?.scores[this.arena.seat] ?? 0;
  }

  /** Se esta jugando de verdad: ya largo y uno sigue en pie. */
  private arenaLive(): boolean {
    const a = this.arena;
    return this.state === "arena" && a?.state?.phase === "playing" && (this.world.birds[a.seat]?.deadT ?? 1) <= 0;
  }

  private onArenaState(): void {
    const a = this.arena;
    const s = a?.state;
    if (!a || !s) return;
    if (s.phase === "playing" && this.lastCountdownIndex !== 99) {
      this.lastCountdownIndex = 99;
      this.hud.showCountdown(null);
      SoundEffects.startMusic();
      this.hud.banner("Que no te toque Don Overo", 1500);
    }
    const out = a.seat < 0 || !s.alive[a.seat] || s.phase === "over";
    if (!out || s.phase === "waiting" || this.reported) return;
    this.reported = true;
    if (a.seat < 0) {
      this.room?.reportScore(0, { ranked: false });
      this.hud.banner("Entraste tarde: mirás esta ronda", 2600);
      return;
    }
    const place = 1 + s.scores.filter((v) => v > s.scores[a.seat]).length;
    this.room?.reportScore(s.scores[a.seat], { place, players: s.scores.length });
    if (s.phase !== "over") this.hud.banner("Te agarraron: mirá cómo siguen", 2600, "is-bad");
    else {
      SoundEffects.stopMusic();
      if (s.alive[a.seat] && s.alive.length > 1) this.hud.banner("¡Quedaste en pie!", 2600, "is-good");
    }
  }

  private updateArena(dt: number): void {
    const a = this.arena!;
    if (!a.world) {
      this.arenaWait += dt;
      if (this.arenaWait > ARENA_TIMEOUT && !this.reported) {
        this.reported = true;
        this.hud.banner("No se pudo conectar con el servidor", 0, "is-bad");
        this.room?.reportScore(0, { ranked: false });
      }
      return;
    }
    const phase = a.state?.phase;
    if (phase === "preroll") {
      this.hud.hideBanner();
      const left = (a.launchAt - performance.now()) / 1000;
      const i = Math.max(0, Math.min(3, Math.floor((COUNTDOWN_LABELS.length * COUNTDOWN_STEP - left) / COUNTDOWN_STEP)));
      if (i !== this.lastCountdownIndex) {
        this.lastCountdownIndex = i;
        SoundEffects.playCountdownTick();
        this.hud.showCountdown(COUNTDOWN_LABELS[i]);
      }
    }
    if (phase === "playing") {
      a.update(dt);
      this.simulate(dt);
      for (const e of this.world.events) {
        if (e.t === "act") a.sendAct(e.x, e.y, e.dir);
        else if (e.t === "die") a.sendDead();
      }
      this.drain();
      SoundEffects.setNight(this.world.night);
      // El aviso de que ahora te toca a vos.
      const target = this.arenaLive() && this.world.target === a.seat;
      if (target && !this.wasTarget) SoundEffects.alert();
      this.wasTarget = target;
      this.hud.setHunted(target);
    } else {
      this.hud.setHunted(false);
      if (phase === "over") SoundEffects.stopMusic();
    }
    if (this.iris < 1) this.iris = Math.min(1, this.iris + dt / IRIS_TIME);
    const s = a.state;
    if (s) {
      const left = s.alive.filter(Boolean).length;
      this.hud.updateArena(this.arenaScore(), left, s.alive.length, this.world.def.name, this.world.foodLeft, this.world.timeLeft, this.world.night);
    }
  }

  // ---------- Un jugador (y sala sin game server) ----------

  private beginCountdown(): void {
    if (this.state !== "ready" && this.state !== "over") return;
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
    const room = this.room;
    // En sala todos juegan los mismos patios con la misma semilla.
    const seed = room ? hash(`${room.code}:${room.round()}`) : Math.floor(Math.random() * 1e9);
    this.input.duo = this.duo && !room;
    this.world = new World(seed, this.input.duo ? 2 : 1, room ? 0 : this.startLevel);
    this.input.reset();
    // La lista de la sala recien esta completa cuando arranca la ronda.
    if (room && !this.rivals) {
      this.rivals = new Rivals(room.players().filter((p) => p !== room.me));
      this.boards = new RivalBoards(this.container, this.rivals);
    }
    this.renderer.reset();
    this.acc = 0;
    this.endT = 0;
    this.iris = 1;
    SoundEffects.setNight(false);
    this.hud.hideOverlay();
    this.hud.hideRanking();
    this.hud.showPlaying(true, room !== null);
    this.layout();
  }

  private finish(): void {
    const w = this.world;
    this.hud.showPlaying(false);
    if (this.room) {
      this.room.reportScore(w.score);
      this.watching = true;
      this.hud.showWatching(true);
      this.layout();
      return;
    }
    const record = !this.input.duo && w.score > this.best;
    if (record) {
      this.best = w.score;
      localStorage.setItem(BEST_KEY, String(this.best));
    }
    const baked = w.trapped === 1 ? "1 bicho horneado" : `${w.trapped} bichos horneados`;
    this.hud.showGameOver(record ? "¡Nuevo récord!" : "Te agarraron", `Llegaste al patio ${w.level + 1}, con ${baked}.${this.input.duo ? ` Comieron: ${this.duoTally()}.` : ""}`, w.score);
    this.paintOptions();
    if (!this.input.duo) this.hud.showRanking(GAME_ID, w.score);
  }

  /** De a dos se juega en equipo, pero se cuenta quien comio mas. */
  private duoTally(): string {
    const [a, b] = this.world.birds;
    return `Uno ${a.points} · Dos ${b.points}`;
  }

  private announce(): void {
    this.hud.banner(`${this.world.level + 1}. ${this.world.def.name}`, 1300);
  }

  // ---------- Bucle ----------

  private tick = (now: number): void => {
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    const w = this.world;
    this.rivals?.update(dt);
    const ghosts = this.state === "playing" ? (this.rivals?.ghosts(w.level) ?? []) : [];
    const still = this.state === "paused" || this.state === "countdown";
    if (this.state !== "paused") this.clock += dt;
    this.renderer.draw(w, still ? 1 : this.acc / STEP, this.state === "paused" ? 0 : dt, this.clock, ghosts, this.iris);
    if (this.state !== "ready" && this.state !== "arena") {
      this.hud.update(w.score, w.lives, w.level, w.def.name, w.foodLeft, w.timeLeft, w.night);
      this.boards?.draw(this.clock);
    }
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    switch (this.state) {
      case "ready":
        // De fondo los bichos pasean; al hornero no lo tocan y no anochece.
        for (const b of this.world.birds) b.safeT = 1;
        this.world.timeLeft = LEVEL_TIME;
        this.simulate(dt);
        this.world.events.length = 0;
        break;
      case "arena":
        this.updateArena(dt);
        break;
      case "countdown": {
        this.countdownTime += dt;
        const i = Math.floor(this.countdownTime / COUNTDOWN_STEP);
        if (i >= COUNTDOWN_LABELS.length) {
          this.hud.showCountdown(null);
          this.state = "playing";
          SoundEffects.startMusic();
          this.announce();
        } else if (i !== this.lastCountdownIndex) {
          this.lastCountdownIndex = i;
          SoundEffects.playCountdownTick();
          this.hud.showCountdown(COUNTDOWN_LABELS[i]);
        }
        break;
      }
      case "playing":
        this.simulate(dt);
        this.drain();
        if (this.world.phase === "clear") this.nextLevel(dt);
        else if (this.world.phase === "over") {
          this.state = "over";
          this.endT = 0;
          SoundEffects.stopMusic();
        } else if (this.iris < 1) this.iris = Math.min(1, this.iris + dt / IRIS_TIME);
        this.sendLive(dt);
        break;
      case "over": {
        const before = this.endT;
        this.endT += dt;
        this.simulate(dt);
        if (before < OVER_HOLD && this.endT >= OVER_HOLD) this.finish();
        this.sendLive(dt);
        break;
      }
    }
  }

  private simulate(dt: number): void {
    this.acc += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.world.step(STEP);
    }
  }

  private nextLevel(dt: number): void {
    this.endT += dt;
    if (this.endT < CLEAR_HOLD) return;
    this.iris = Math.max(0, 1 - (this.endT - CLEAR_HOLD) / IRIS_TIME) ** 2;
    if (this.iris > 0) return;
    this.endT = 0;
    this.iris = 0.001;
    this.world.load(this.world.level + 1);
    this.acc = 0;
    this.renderer.reset();
    SoundEffects.setNight(false);
    this.announce();
    if (!this.room && !this.input.duo && this.world.level > this.reached) {
      this.reached = this.world.level;
      localStorage.setItem(REACHED_KEY, String(this.reached));
    }
  }

  private drain(): void {
    for (const e of this.world.events) {
      this.renderer.handle(e, this.world);
      this.react(e);
    }
    this.world.events.length = 0;
  }

  private react(e: GameEvent): void {
    switch (e.t) {
      case "peck":
        return SoundEffects.peck();
      case "fail":
        return SoundEffects.fail();
      case "build":
        return SoundEffects.build(e.n);
      case "break":
        return SoundEffects.crack(e.n, e.baked === true);
      case "splat":
        return SoundEffects.crack(3, true);
      case "eat":
        // En el mapa compartido, lo que come otro no suena.
        return e.pts > 0 ? SoundEffects.eat(e.combo) : undefined;
      case "trap":
        return SoundEffects.trap();
      case "power":
        return SoundEffects.power();
      case "alert":
        return SoundEffects.alert();
      case "die":
        SoundEffects.setNight(false);
        return SoundEffects.die();
      case "wave":
        SoundEffects.wave();
        return this.hud.banner("¡Más comida!", 900);
      case "life":
        SoundEffects.power();
        return this.hud.banner("¡Vida extra!", 1200);
      case "clear":
        SoundEffects.clear();
        this.endT = 0;
        return this.hud.banner(this.input.duo ? `¡Patio limpio! ${this.duoTally()}` : "¡Patio limpio!", 1100, "is-good");
      case "night":
        SoundEffects.setNight(true);
        SoundEffects.nightfall();
        return this.hud.banner("Cayó la noche: viene la lechuza", 2200, "is-bad");
      case "over":
        return SoundEffects.over();
    }
  }

  // ---------- Sala ----------

  private sendLive(dt: number): void {
    if (!this.room) return;
    this.liveT -= dt;
    this.liveIdle += dt;
    if (this.liveT > 0) return;
    this.liveT = LIVE_SEND;
    const msg = encode(this.world, this.room.round(), this.state === "over");
    const sig = JSON.stringify(msg);
    if (sig === this.lastLive && this.liveIdle < LIVE_KEEPALIVE) return;
    this.lastLive = sig;
    this.liveIdle = 0;
    this.room.broadcastLive(msg);
  }
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
