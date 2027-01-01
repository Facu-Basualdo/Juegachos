import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { BEST_SCORE_KEY, DEATH_TIME, POINTS_EYE, POINTS_ORB } from "./constants";
import { DEMO_SKILL, Pilot } from "./course/Pilot";
import { seedFrom } from "./course/rng";
import { Run, type RunListener } from "./course/Run";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { SoundEffects } from "./SoundEffects";
import { Stage } from "./view/Stage";
import { zoneAt, zoneTitle } from "./view/zones";

const GAME_ID = "neon-cylinder";

type GameState = "ready" | "countdown" | "playing" | "dying" | "gameover";

/** Cuenta antes de cada partida: una etiqueta cada COUNTDOWN_STEP segundos. */
const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
const COUNTDOWN_STEP = 0.75;
const ORB_COLOR = "#d9ff3d";

/** Une la simulacion (`Run`), el dibujo (`Stage`), el HUD y los estados de la partida. */
export class Game {
  private readonly stage: Stage;
  private readonly input: InputController;
  private readonly hud: Hud;
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;
  private readonly pilot = new Pilot(DEMO_SKILL);

  private state: GameState = "ready";
  private run: Run;
  private best: number;
  private countdownTime = 0;
  private lastCountdownIndex = -1;
  private dyingTime = 0;
  private melody = 0;
  private lastTime = performance.now();

  constructor(container: HTMLElement) {
    this.stage = new Stage(container, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.input = new InputController(container);
    this.hud = new Hud(container, () => this.handleActivate());
    this.best = Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0);
    this.run = this.newRun(null);
    this.hud.showStart(this.best);

    this.room = initRoomMode(GAME_ID, {
      // Antes de arrancar `run` es la demo: su puntaje no es de nadie.
      getScore: () => (this.state === "ready" || this.state === "countdown" ? 0 : this.run.score),
      onStart: () => this.beginCountdown(),
    });
    requestAnimationFrame(this.tick);
  }

  private handleActivate(): void {
    if (this.state !== "ready" && this.state !== "gameover") return;
    // En modo sala se juega una sola partida por ronda: sin reintento.
    if (this.room && this.state === "gameover") return;
    this.beginCountdown();
  }

  /** Recorrido nuevo. Sin `listener` es la demo del inicio, que no suena ni cuenta. */
  private newRun(listener: RunListener | null): Run {
    // En sala la semilla sale del codigo y la ronda: todos corren el mismo tunel.
    const seed = this.room && listener ? seedFrom(`${this.room.code}:${this.room.round()}`) : (Math.random() * 2 ** 32) >>> 0;
    this.stage.reset();
    this.hud.setAccent(zoneAt(0).accent);
    return new Run(seed, listener);
  }

  private beginCountdown(): void {
    this.run = this.newRun(this.listener);
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
    this.melody = 0;
    this.hud.setScore(0);
    this.hud.setZone(zoneTitle(0));
    this.hud.showPlay();
  }

  private readonly listener: RunListener = {
    onJump: () => {
      SoundEffects.jump();
      this.stage.burstAt(this.run.angle + Math.PI, zoneAt(this.run.zone).lip, 10, 5, 0.22, 0.35);
    },
    onGate: (_gate, eye) => {
      const zone = zoneAt(this.run.zone);
      if (eye) {
        SoundEffects.eye(zone.root);
        this.hud.pop(`Por el ojo +${POINTS_EYE}`);
      }
      SoundEffects.gate(zone.root, zone.notes, this.melody++);
    },
    onOrb: () => {
      SoundEffects.orb(zoneAt(this.run.zone).root);
      this.stage.burstAt(this.run.angle, ORB_COLOR, 18, 7, 0.3, 0.5);
      this.hud.pop(`+${POINTS_ORB}`);
    },
    onCrash: (gate) => {
      SoundEffects.crash();
      this.stage.shatter(this.run, gate.index);
      this.state = "dying";
      this.dyingTime = 0;
    },
    onZone: (zone) => {
      SoundEffects.zone(zoneAt(zone).root);
      this.hud.setAccent(zoneAt(zone).accent);
      this.hud.setZone(zoneTitle(zone));
      this.hud.announceZone(zoneTitle(zone));
    },
  };

  private endGame(): void {
    this.state = "gameover";
    const score = this.run.score;
    const record = score > this.best;
    if (record) {
      this.best = score;
      localStorage.setItem(BEST_SCORE_KEY, String(score));
    }
    this.hud.showGameOver(score, this.best, record, zoneTitle(this.run.zone));
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking(GAME_ID, score);
  }

  private readonly tick = (now: number): void => {
    requestAnimationFrame(this.tick);
    const real = Math.max(0, (now - this.lastTime) / 1000);
    const dt = Math.min(real, 0.05);
    this.lastTime = now;
    let steer = 0;

    switch (this.state) {
      case "ready":
        this.pilot.think(this.run);
        steer = this.pilot.steer;
        this.run.advance(dt, steer, this.pilot.jump);
        this.hud.setAccent(zoneAt(this.run.zone).accent);
        if (!this.run.alive) this.run = this.newRun(null);
        break;
      case "countdown":
        this.tickCountdown(dt);
        break;
      case "playing":
        steer = this.input.direction;
        this.run.advance(dt, steer, this.input.consumeJump());
        this.hud.setScore(this.run.score);
        break;
      case "dying":
        this.dyingTime += dt;
        if (this.dyingTime >= DEATH_TIME) this.endGame();
        break;
      case "gameover":
        break;
    }

    this.stage.render(this.run, steer, dt);
    if (real < 0.25) this.stage.probe(real);
  };

  private tickCountdown(dt: number): void {
    const index = Math.floor(this.countdownTime / COUNTDOWN_STEP);
    this.countdownTime += dt;
    if (index >= COUNTDOWN_LABELS.length) {
      this.hud.showCountdown(null);
      this.input.consumeJump();
      this.state = "playing";
    } else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.countdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }
}
