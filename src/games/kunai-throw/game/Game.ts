import {
  BEST_KEY,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  GAME_OVER_DELAY,
  IMPACT_ANGLE,
  KUNAIS_BASE,
  KUNAI_READY_TIP_Y,
  KUNAI_SPEED,
  LOG_CENTER_Y,
  LOG_RADIUS,
  MAX_DT,
  RESTART_LOCK,
} from "./constants";
import { Hud } from "./Hud";
import { Log } from "./Log";
import { moodFor } from "./moods";
import { Scene, type Frame } from "./Scene";
import { SoundEffects } from "./SoundEffects";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";

type State = "ready" | "countdown" | "playing" | "gameover";

/** Estados, reglas de la partida y cableado. El dibujo esta en `Scene`. */
export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly hud: Hud;
  private readonly scene: Scene;
  private readonly log = new Log();
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;

  private state: State = "ready";
  private score = 0;
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private newBest = false;
  private level = 1;

  private levelTarget = KUNAIS_BASE;
  private kunaisLeft = KUNAIS_BASE;
  private flyingTipY: number | null = null;
  private readonly frame: Frame;

  private countdownTime = 0;
  /** Ultimo numero de la cuenta que ya sono. */
  private lastCountdownIndex = -1;
  private overTime = 0;
  private overShown = false;
  private lastTime = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.scene = new Scene(this.canvas.getContext("2d", { alpha: false })!);
    this.frame = { log: this.log, left: this.kunaisLeft, target: this.levelTarget, flying: null, armed: false };

    this.hud = new Hud(container, () => this.onPrimary());
    // Un solo listener para arrancar y para tirar, sobre el container: la pantalla de
    // inicio tapa al canvas y en el celular no hay Enter. Los botones tienen el suyo.
    container.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("button")) return;
      this.onPrimary();
    });
    this.hud.setBest(this.best);
    this.hud.showStart();

    this.room = initRoomMode("kunai-throw", {
      getScore: () => this.score,
      onStart: () => this.beginCountdown(),
    });

    window.addEventListener("keydown", this.handleKeyDown);
    this.resize();
    window.addEventListener("resize", this.resize);

    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  private resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (this.canvas.width === cw && this.canvas.height === ch) return;
    this.canvas.width = cw;
    this.canvas.height = ch;
    this.scene.resize(w, h, dpr);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (!e.repeat) this.onPrimary();
  };

  /** Espacio / Enter / toque: arranca desde los menus, tira durante la partida. */
  private onPrimary(): void {
    if (this.state === "playing") {
      this.throwKunai();
      return;
    }
    if (this.state === "countdown") return;
    // En modo sala se juega una sola partida por ronda: sin reintento.
    if (this.state === "gameover" && (this.room || this.overTime < RESTART_LOCK)) return;
    this.beginCountdown();
  }

  private beginCountdown(): void {
    this.state = "countdown";
    this.score = 0;
    this.level = 1;
    this.levelTarget = this.kunaisLeft = KUNAIS_BASE;
    this.flyingTipY = null;
    this.log.setLevel(1);
    this.scene.reset();

    this.hud.setScore(0);
    this.hud.setLevel(1, moodFor(1).name);
    this.hud.hide();
    this.countdownTime = COUNTDOWN_LABELS.length * COUNTDOWN_STEP;
    this.lastCountdownIndex = -1;
  }

  private throwKunai(): void {
    if (this.flyingTipY !== null || this.kunaisLeft <= 0) return; // de a uno
    this.flyingTipY = KUNAI_READY_TIP_Y;
    this.kunaisLeft--;
    this.scene.onThrow();
    SoundEffects.playThrow();
  }

  private resolveHit(): void {
    const rel = this.log.worldToRel(IMPACT_ANGLE);
    this.flyingTipY = null;
    if (!this.log.canPlaceAt(rel)) {
      this.scene.onClash(this.log.nearest(rel));
      SoundEffects.playClang();
      this.gameOver();
      return;
    }
    this.log.addStuck(rel);
    this.score++;
    this.hud.setScore(this.score);
    this.scene.onStick(this.log);
    SoundEffects.playStick(1 - this.kunaisLeft / this.levelTarget);
    if (this.kunaisLeft <= 0) this.levelComplete();
  }

  private levelComplete(): void {
    this.level++;
    this.levelTarget = this.kunaisLeft = KUNAIS_BASE + (this.level - 1);
    this.scene.onSplit(this.log, this.level);
    this.log.setLevel(this.level);
    this.hud.setLevel(this.level, moodFor(this.level).name);
    SoundEffects.playSplit();
  }

  private gameOver(): void {
    this.state = "gameover";
    this.overTime = 0;
    this.overShown = false;
    this.newBest = this.score > this.best;
    if (this.newBest) {
      this.best = this.score;
      localStorage.setItem(BEST_KEY, String(this.best));
      this.hud.setBest(this.best);
    }
    if (this.room) this.room.reportScore(this.score);
  }

  /** El cartel espera un instante: que se vea contra que pego. */
  private showGameOver(): void {
    this.overShown = true;
    this.hud.showGameOver(this.score, this.best, this.newBest);
    if (!this.room) this.hud.showRanking("kunai-throw", this.score);
  }

  private tick = (now: number): void => {
    const dt = Math.min(MAX_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);

    const f = this.frame;
    f.left = this.kunaisLeft;
    f.target = this.levelTarget;
    f.flying = this.flyingTipY;
    f.armed = this.state === "playing" || this.state === "countdown";
    this.scene.draw(f);
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    if (this.state === "gameover") {
      this.overTime += dt;
      // El tronco se frena solo; ya no cambia nada.
      this.log.spin *= Math.exp(-2.5 * dt);
      this.log.rotation += this.log.spin * dt;
      if (!this.overShown && this.overTime >= GAME_OVER_DELAY) this.showGameOver();
    } else {
      this.log.update(dt);
      if (this.state === "countdown") this.updateCountdown(dt);
      else if (this.flyingTipY !== null) {
        this.flyingTipY -= KUNAI_SPEED * dt;
        if (this.flyingTipY <= LOG_CENTER_Y + LOG_RADIUS) this.resolveHit();
      }
    }
    this.scene.update(dt, this.log);
  }

  private updateCountdown(dt: number): void {
    this.countdownTime -= dt;
    if (this.countdownTime <= 0) {
      this.state = "playing";
      this.hud.showCountdown(null);
      return;
    }
    const total = COUNTDOWN_LABELS.length * COUNTDOWN_STEP;
    const idx = Math.min(COUNTDOWN_LABELS.length - 1, Math.floor((total - this.countdownTime) / COUNTDOWN_STEP));
    if (idx !== this.lastCountdownIndex) {
      this.lastCountdownIndex = idx;
      SoundEffects.playCountdownTick();
    }
    this.hud.showCountdown(COUNTDOWN_LABELS[idx]);
  }
}
