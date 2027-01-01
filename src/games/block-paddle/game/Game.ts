import { BEST_KEY, COUNTDOWN_LABELS, COUNTDOWN_STEP, MAX_DT, POWER_NAME, RETRY_GUARD, STEP } from "./constants";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { Hud, roman } from "./Hud";
import { InputController } from "./InputController";
import { Renderer } from "./render/Renderer";
import { IRON } from "./sim/formations";
import { cellX, cellY, World, type WorldEvents } from "./sim/World";
import { SoundEffects } from "./SoundEffects";

type State = "ready" | "countdown" | "playing" | "dead";

const WARM = [1, 0.9, 0.68] as const;
const STEEL = [0.75, 0.8, 0.95] as const;
/** Vitral de muestra que se juega solo detras de la pantalla de inicio. */
const DEMO_SEED = 5;

/** Orquesta estados, reloj de paso fijo, sonido y dibujo. Las reglas viven en `sim/World`. */
export class Game {
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly input: InputController;
  private readonly room: RoomMode | null;

  private world!: World;
  private state: State = "ready";
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private lastTime = 0;
  private acc = 0;
  private deadFor = 0;
  private countdownTime = 0;
  private lastCountdownIndex = -1;

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container);
    this.hud = new Hud(container);
    this.input = new InputController(container, {
      active: () => this.state === "playing" || this.state === "countdown",
      layout: () => this.renderer.layout,
      paddleX: () => this.world.paddleX,
      setPaddle: (x) => this.world.setPaddle(x),
      setDir: (dir) => (this.world.moveDir = dir),
      release: () => this.state === "playing" && this.world.release(),
      action: () => this.onAction(),
    });
    this.resize();
    this.newWorld(DEMO_SEED);
    this.hud.showStart(this.best);

    this.room = initRoomMode("block-paddle", {
      getScore: () => (this.state === "playing" || this.state === "dead" ? this.world.score : 0),
      onStart: () => this.beginCountdown(),
    });

    window.addEventListener("resize", this.resize);
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  private newWorld(seed: number): void {
    this.world = new World(seed, this.events);
    this.acc = 0;
    this.renderer.setWorld(this.world);
  }

  private onAction(): void {
    if (this.state === "ready") this.beginCountdown();
    else if (this.state === "dead" && !this.room && this.deadFor > RETRY_GUARD) this.beginCountdown();
  }

  private beginCountdown(): void {
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
    this.input.reset();
    // En una sala todos reciben los mismos vitrales.
    this.newWorld(this.room ? hash(`${this.room.code}:${this.room.round()}`) : (Math.random() * 2 ** 32) >>> 0);
    this.hud.sync(this.world);
    this.hud.hide();
    this.hud.showPlay(true);
    this.hud.showCountdown(COUNTDOWN_LABELS[0]);
  }

  private die(): void {
    this.state = "dead";
    this.deadFor = 0;
    this.input.reset();
    SoundEffects.playLose();
    this.hud.showPlay(false);
    const { score } = this.world;
    const isNewBest = score > this.best;
    if (isNewBest) {
      this.best = score;
      localStorage.setItem(BEST_KEY, String(score));
    }
    this.hud.showGameOver(this.world, this.best, isNewBest, !this.room);
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking("block-paddle", score);
  }

  private tick = (now: number): void => {
    const dt = Math.min(Math.max(0, now - this.lastTime) / 1000, MAX_DT);
    this.lastTime = now;
    if (this.state === "countdown") this.updateCountdown(dt);
    else if (this.state === "dead") this.deadFor += dt;
    if (this.state !== "dead") this.advance(dt);
    this.renderer.render(dt, Math.min(1, this.acc / STEP));
    requestAnimationFrame(this.tick);
  };

  private advance(dt: number): void {
    const { state } = this;
    this.acc += dt;
    while (this.acc >= STEP && this.state === state) {
      this.acc -= STEP;
      if (state === "ready") this.demo();
      if (state === "countdown") this.world.warmUp();
      else this.world.step();
    }
    if (this.state === "playing") this.hud.sync(this.world);
  }

  /** Detras de la pantalla de inicio la barra juega sola. */
  private demo(): void {
    const w = this.world;
    let low = w.balls[0];
    for (const b of w.balls) if (b.vy > 0 && b.y > low.y) low = b;
    if (low && low.held <= 0) {
      const target = low.x + Math.sin(w.time * 1.7) * w.paddleW * 0.36;
      w.setPaddle(w.paddleX + (target - w.paddleX) * 0.05);
    }
  }

  private updateCountdown(dt: number): void {
    this.countdownTime += dt;
    const index = Math.floor(this.countdownTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.state = "playing";
      this.hud.showCountdown(null);
      this.hud.toast(`Vitral ${roman(1)}`);
    } else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }

  /** La demo del inicio se ve pero no suena ni anuncia nada. */
  private get loud(): boolean {
    return this.state === "playing";
  }

  private readonly events: WorldEvents = {
    onBreak: (cell, block, points, mult, x, y) => {
      this.renderer.broke(cell, block, x, y);
      if (!this.loud) return;
      this.renderer.fx.label(cellX(cell), cellY(cell), points, mult);
      if (block.kind === IRON) SoundEffects.playIron();
      else SoundEffects.playGlass(mult);
    },
    onCrack: (cell, block, _points, _mult, x, y) => {
      this.renderer.cracked(cell, block, x, y);
      if (this.loud) SoundEffects.playCrack();
    },
    onExplode: (cell) => {
      this.renderer.exploded(cell);
      if (this.loud) SoundEffects.playExplosion();
    },
    onIron: (x, y) => {
      this.renderer.fx.spark(x, y, STEEL, 4);
      if (this.loud) SoundEffects.playIron();
    },
    onWall: (x, y) => {
      this.renderer.fx.ring(x, y, 10, 90, 0.18, WARM, 0.35);
      if (this.loud) SoundEffects.playWall();
    },
    onPaddle: (x) => {
      this.renderer.paddleHit(x);
      if (this.loud) SoundEffects.playPaddle();
    },
    onCapsule: () => {},
    onPower: (power, x) => {
      this.renderer.fx.ring(x, this.world.balls[0]?.y ?? 700, 30, 260, 0.35, WARM, 0.8);
      if (!this.loud) return;
      this.hud.toast(POWER_NAME[power]);
      SoundEffects.playPower();
    },
    onBallLost: (_x, last) => {
      if (last && this.loud && this.world.lives > 1) SoundEffects.playCandleOut();
    },
    onWaveClear: (_wave, points) => {
      this.renderer.waveCleared();
      if (!this.loud) return;
      this.hud.toast("Vitral completo", `+${points}`);
      SoundEffects.playWaveClear();
    },
    onWave: (wave) => {
      if (this.loud) this.hud.toast(`Vitral ${roman(wave)}`);
    },
    onOver: () => {
      if (this.state === "ready") this.newWorld(DEMO_SEED);
      else this.die();
    },
  };

  private resize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
    this.hud.place(this.renderer.layout);
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
