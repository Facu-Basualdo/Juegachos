import { launchVelocity, type Vec } from "./AimGuide";
import { BEST_KEY, COUNTDOWN_LABELS, COUNTDOWN_STEP, FALL_VIEW_Y, MAX_DT, RESTART_LOCK } from "./constants";
import { Hud } from "./Hud";
import { Scene } from "./Scene";
import { Sim } from "./Sim";
import { SoundEffects } from "./SoundEffects";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";

type State = "ready" | "countdown" | "playing" | "gameover";

/** Estados, entrada y cableado: las reglas estan en `Sim` y el dibujo en `Scene`. */
export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly hud: Hud;
  private readonly scene: Scene;
  private readonly sim: Sim;
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;

  private state: State = "ready";
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;

  // Gomera (unidades de la vista; importa solo la diferencia).
  private readonly aimFrom: Vec = { x: 0, y: 0 };
  private readonly aimTo: Vec = { x: 0, y: 0 };
  private readonly pull: Vec = { x: 0, y: 0 };
  private readonly aimV: Vec = { x: 0, y: 0 };
  private aimId: number | null = null;

  private countdownTime = 0;
  /** Ultimo numero de la cuenta que ya sono. */
  private lastCountdownIndex = -1;
  private overTime = 0;
  private lastTime = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.scene = new Scene(this.canvas.getContext("2d", { alpha: false })!);

    this.sim = new Sim({
      wall: (x, y, speed) => {
        this.scene.onWall(x, y, speed);
        if (speed > 40) SoundEffects.playWall(speed);
      },
      rim: (hoop, side, speed) => {
        this.scene.onRim(hoop, side, speed);
        if (speed > 50) SoundEffects.playRim(speed);
      },
      ground: (x, speed) => {
        this.scene.onGround(x, speed);
        SoundEffects.playWall(speed);
      },
      basket: (points, streak, vx, vy) => {
        this.scene.onBasket(points, streak, vx, vy, this.sim);
        this.hud.setScore(this.sim.score, streak);
        if (streak > 0) SoundEffects.playPerfect(streak);
        else SoundEffects.playScore();
      },
      returned: (vx, vy) => {
        this.scene.onReturned(vx, vy, this.sim);
        SoundEffects.playNet(0.5);
      },
      lost: () => this.gameOver(),
    });

    this.hud = new Hud(container, () => this.onPrimary());
    // En movil no hay Enter: el toque arranca desde cualquier parte de la pantalla. Va
    // sobre el container (el overlay tapa al canvas) y saltea los botones, que ya tienen
    // su propio handler.
    container.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("button")) return;
      this.onPrimary();
    });
    this.hud.setBest(this.best);
    this.hud.showStart();

    this.room = initRoomMode("dunk-shot", {
      getScore: () => this.sim.score,
      onStart: () => this.beginCountdown(),
    });

    window.addEventListener("keydown", this.handleKeyDown);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.cancelAim);

    this.resize();
    window.addEventListener("resize", this.resize);
    this.scene.reset(this.sim);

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

  /** Enter / toque / boton: arranca desde el inicio y desde el game over. */
  private onPrimary(): void {
    // En modo sala se juega una sola partida por ronda: sin reintento.
    if (this.state === "gameover" && (this.room || this.overTime < RESTART_LOCK)) return;
    if (this.state === "ready" || this.state === "gameover") this.beginCountdown();
  }

  // ------------------------------------------------------------------ gomera

  private toView(e: PointerEvent, out: Vec): void {
    const v = this.scene.view;
    out.x = e.clientX / v.scale + v.x0;
    out.y = e.clientY / v.scale + v.y0;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.state !== "playing" || this.sim.ball !== "resting" || this.aimId !== null) return;
    e.preventDefault();
    this.aimId = e.pointerId;
    this.toView(e, this.aimFrom);
    this.toView(e, this.aimTo);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerId === this.aimId) this.toView(e, this.aimTo);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.aimId) return;
    const v = launchVelocity(this.aimFrom, this.aimTo, this.aimV);
    this.aimId = null;
    if (!v || this.state !== "playing") return; // muy corto: se cancela
    this.sim.launch(v.x, v.y);
    this.scene.onLaunch(v.x, v.y);
    SoundEffects.playLaunch(Math.hypot(v.x, v.y));
  };

  private cancelAim = (): void => {
    this.aimId = null;
  };

  // ------------------------------------------------------------------ partida

  private beginCountdown(): void {
    this.state = "countdown";
    this.aimId = null;
    this.sim.reset();
    this.scene.reset(this.sim);
    this.hud.setScore(0, 0);
    this.hud.hide();
    this.countdownTime = COUNTDOWN_LABELS.length * COUNTDOWN_STEP;
    this.lastCountdownIndex = -1;
  }

  private gameOver(): void {
    this.state = "gameover";
    this.overTime = 0;
    this.aimId = null;
    SoundEffects.playMiss();
    const score = this.sim.score;
    const isBest = score > this.best;
    if (isBest) {
      this.best = score;
      localStorage.setItem(BEST_KEY, String(score));
      this.hud.setBest(score);
    }
    this.hud.showGameOver(score, this.best, isBest);
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking("dunk-shot", score);
  }

  private tick = (now: number): void => {
    const dt = Math.min(MAX_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);

    const aiming = this.aimId !== null;
    const v = aiming ? launchVelocity(this.aimFrom, this.aimTo, this.aimV) : null;
    this.scene.draw(this.sim, aiming ? this.aimFrom : null, aiming ? this.aimTo : null, v);
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    if (this.state === "countdown") this.updateCountdown(dt);
    else if (this.state === "playing" || (this.state === "gameover" && this.overTime < 4)) {
      this.overTime += dt;
      this.sim.killY = this.scene.cameraY + Math.max(FALL_VIEW_Y, this.scene.view.y1 + 30);
      this.sim.advance(dt);
    }
    let pull: Vec | null = null;
    if (this.aimId !== null) {
      pull = this.pull;
      pull.x = this.aimTo.x - this.aimFrom.x;
      pull.y = this.aimTo.y - this.aimFrom.y;
    }
    this.scene.update(dt, this.sim, pull);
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
