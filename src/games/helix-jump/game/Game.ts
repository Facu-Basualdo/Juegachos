import * as THREE from "three";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import {
  BALL_DISTANCE,
  BALL_RADIUS,
  BEST_SCORE_KEY,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  DEATH_PAUSE,
  FLOORS_AHEAD,
  MAX_FRAME_DT,
} from "./constants";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { BallView } from "./scene/BallView";
import { Debris } from "./scene/Debris";
import { Particles } from "./scene/Particles";
import { Stage } from "./scene/Stage";
import { THEMES, levelOf, themeOf } from "./scene/themes";
import { TowerView } from "./scene/TowerView";
import { Surface, surfaceAt } from "./sim/floor";
import { hashSeed } from "./sim/rng";
import { Simulation, floorTop, type SimListener } from "./sim/Simulation";
import { SoundEffects } from "./SoundEffects";

type GameState = "ready" | "countdown" | "playing" | "dying" | "gameover";

/** Cada cuantas unidades de caida la estela deja una bolita. */
const TRAIL_GAP = 0.19;
const TRAIL_GAP_FIRE = 0.13;
/** Recien aparecido el game over, un toque de mas no reinicia. */
const RETRY_DELAY = 0.45;
const MENU_SHIFT = 0.2;
const WIDE_LAYOUT = "(min-width: 900px)";

/** Junta la simulacion con lo que se ve y se oye, y lleva los estados de la partida. */
export class Game implements SimListener {
  private readonly stage: Stage;
  private readonly tower = new TowerView();
  private readonly ball = new BallView();
  private readonly particles = new Particles();
  private readonly debris = new Debris();
  private readonly sound = new SoundEffects();
  private readonly sim: Simulation;
  private readonly hud: Hud;
  private readonly input: InputController;
  private readonly room: RoomMode | null;
  private readonly wide = window.matchMedia(WIDE_LAYOUT);

  private state: GameState = "ready";
  private stateTime = 0;
  private idleTime = 0;
  private best = Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0);
  private isRecord = false;
  private countdownIndex = -1;
  private lastTime = performance.now();
  private trailY = 0;
  private readonly projected = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.stage = new Stage(container);
    this.stage.scene.add(
      this.tower.object,
      this.ball.object,
      this.ball.shadow,
      this.particles.object,
      this.debris.object,
    );
    this.sim = new Simulation(this);
    this.hud = new Hud(container);
    this.input = new InputController(
      container,
      () => this.stage.rig.pixelsPerUnit(),
      () => this.activate(),
    );

    this.resetRun();
    this.hud.showStart(this.best);
    this.stage.rig.setMenuShift(this.menuShift(), true);
    this.wide.addEventListener("change", () => {
      if (this.state === "ready" || this.state === "gameover") {
        this.stage.rig.setMenuShift(this.menuShift(), true);
      }
    });

    this.room = initRoomMode("helix-jump", {
      getScore: () => this.sim.score,
      onStart: () => this.beginCountdown(),
    });

    const tick = (): void => {
      requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, MAX_FRAME_DT);
      this.lastTime = now;
      this.update(dt);
    };
    requestAnimationFrame(tick);
  }

  private menuShift(): number {
    return this.wide.matches ? MENU_SHIFT : 0;
  }

  private activate(): void {
    if (this.state === "ready") this.beginCountdown();
    else if (this.state === "gameover" && !this.room && this.stateTime > RETRY_DELAY) this.beginCountdown();
  }

  private setState(state: GameState): void {
    this.state = state;
    this.stateTime = 0;
  }

  /** En una sala todos bajan la misma torre: la semilla es el codigo y la ronda. */
  private seed(): number {
    if (this.room) return hashSeed(`${this.room.code}:${this.room.round()}`);
    return (Math.random() * 0xffffffff) >>> 0;
  }

  private resetRun(): void {
    this.sim.reset(this.seed());
    this.tower.clear();
    this.particles.clear();
    this.debris.clear();
    this.ball.reset(THEMES[0].ball);
    this.stage.setTheme(THEMES[0], true);
    this.stage.rig.reset(0);
    this.trailY = this.sim.y;
  }

  private beginCountdown(): void {
    this.resetRun();
    this.hud.hideOverlay();
    this.hud.setScore(0, false);
    this.hud.setProgress(0);
    this.hud.setStreak(0, 0);
    this.stage.rig.setMenuShift(0);
    this.countdownIndex = -1;
    this.setState("countdown");
  }

  // --- Lo que avisa la simulacion ---------------------------------------------

  onBounce(floor: number, ringAngle: number): void {
    const { ball } = themeOf(floor);
    this.ball.bounce();
    this.tower.addSplat(floor, ringAngle, 0.86 + Math.random() * 0.2, ball);
    this.particles.splash(floorTop(floor) + 0.05, ball, 7, 1.9);
    if (this.state === "playing") this.sound.bounce();
  }

  onPass(floor: number, points: number, combo: number): void {
    this.tower.retract(floor);
    this.scored(points, combo);
    this.sound.pass(combo);
  }

  onFire(): void {
    this.sound.fire();
  }

  onBreak(floor: number, points: number, combo: number): void {
    const spec = this.sim.tower.get(floor);
    this.debris.shatter(spec, this.tower.ringColor(floor), this.sim.rotation, this.sim.time);
    this.tower.remove(floor);
    this.ball.bounce();
    this.particles.splash(floorTop(floor), this.tower.ringColor(floor), 14, 3.4);
    this.stage.rig.shake(0.24);
    this.sound.shatter();
    this.scored(points, combo);
  }

  onDeath(floor: number): void {
    const { ball } = themeOf(floor);
    this.ball.explode();
    this.particles.splash(floorTop(floor) + 0.15, ball, 34, 3.6);
    this.tower.addSplat(floor, -this.sim.rotation, 1.5, ball);
    this.stage.rig.shake(0.34);
    this.sound.death();
    this.setState("dying");

    this.isRecord = this.sim.score > this.best;
    if (this.isRecord) {
      this.best = this.sim.score;
      localStorage.setItem(BEST_SCORE_KEY, String(this.best));
    }
    // En la sala se avisa ya: si la pestana queda de fondo, la pausa no corre.
    this.room?.reportScore(this.sim.score);
  }

  private scored(points: number, combo: number): void {
    const { sim } = this;
    this.hud.setScore(sim.score);
    this.hud.setProgress(sim.next);

    // Un lado cada vez: en una racha larga los carteles no se pisan.
    const side = combo % 2 === 0 ? -1 : 1;
    const p = this.projected.set(side * 1.15, sim.y, BALL_DISTANCE).project(this.stage.rig.camera);
    const x = ((p.x + 1) / 2) * window.innerWidth;
    const y = ((1 - p.y) / 2) * window.innerHeight;
    this.hud.float(`+${points}`, x, y, sim.fire > 0);

    // La pelota y el cielo cambian al entrar al nivel: `next` es el piso que viene.
    if (levelOf(sim.next) !== levelOf(sim.next - 1)) this.levelUp();
  }

  private levelUp(): void {
    const theme = themeOf(this.sim.next);
    this.stage.setTheme(theme);
    this.ball.setColor(theme.ball);
    this.particles.confetti(this.sim.y - 2, [theme.ball, ...theme.floors, 0xffffff], 44);
    this.hud.showToast(`NIVEL ${levelOf(this.sim.next) + 1}`);
    this.sound.levelUp();
  }

  // --- Cuadro a cuadro ----------------------------------------------------------

  private update(dt: number): void {
    const { sim } = this;
    this.stateTime += dt;
    let rotation = sim.drawRotation;
    let y = sim.drawY;

    switch (this.state) {
      case "ready": {
        // De muestra: pica en la largada mientras la torre se hamaca sin llegar al hueco.
        this.idleTime += dt;
        const sway = Math.sin(this.idleTime * 0.45) * 1.7;
        const delta = sway - sim.drawRotation;
        sim.advance(dt, { direction: 0, takeDrag: () => delta });
        this.input.takeDrag();
        rotation = sim.drawRotation;
        y = sim.drawY;
        break;
      }
      case "countdown":
        this.updateCountdown();
        // Ya se puede acomodar la torre con el dedo mientras corre la cuenta.
        if (this.state === "countdown") sim.turnOnly(dt, this.input);
        rotation = sim.drawRotation;
        y = sim.y + Math.sin(this.stateTime * 5) * 0.06;
        break;
      case "playing":
        sim.advance(dt, this.input);
        sim.tower.forgetBefore(sim.next - 2);
        rotation = sim.drawRotation;
        y = sim.drawY;
        this.hud.setStreak(sim.combo, sim.fire);
        this.emitTrail(y);
        break;
      case "dying":
        if (this.stateTime > DEATH_PAUSE) this.showGameOver();
        this.input.takeDrag();
        break;
      case "gameover":
        this.input.takeDrag();
        break;
    }

    this.tower.update(dt, sim.tower, sim.next, rotation, sim.drawTime);
    this.tower.setPillarColor(this.stage.pillarColor);
    this.ball.update(dt, y, this.state === "countdown" ? 0 : sim.vy, sim.fire > 0, this.landingY(rotation));
    this.particles.update(dt);
    this.debris.update(dt);
    this.stage.render(dt, y);
  }

  private updateCountdown(): void {
    const index = Math.floor(this.stateTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.hud.showCountdown(null);
      this.setState("playing");
      return;
    }
    if (index === this.countdownIndex) return;
    this.countdownIndex = index;
    this.sound.playCountdownTick();
    this.hud.showCountdown(COUNTDOWN_LABELS[index]);
  }

  private showGameOver(): void {
    const { score, next } = this.sim;
    this.setState("gameover");
    this.stage.rig.setMenuShift(this.menuShift());
    this.hud.showGameOver(score, this.best, this.isRecord, next, !this.room);
    if (!this.room) this.hud.showRanking("helix-jump", score);
  }

  /** Estela por distancia recorrida, no por cuadro: se ve igual a cualquier fps. */
  private emitTrail(y: number): void {
    const { sim } = this;
    if (sim.vy > 0 || (sim.combo === 0 && sim.fire === 0)) {
      this.trailY = y;
      return;
    }
    const fire = sim.fire > 0;
    const gap = fire ? TRAIL_GAP_FIRE : TRAIL_GAP;
    const color = themeOf(sim.next).ball;
    while (this.trailY - y > gap) {
      this.trailY -= gap;
      this.particles.trail(this.trailY + BALL_RADIUS * 0.4, color, fire);
    }
  }

  /** Cara de arriba del primer piso macizo que hay justo abajo de la pelota. */
  private landingY(rotation: number): number | null {
    const { sim } = this;
    if (sim.dead) return null;
    for (let i = sim.next; i < sim.next + FLOORS_AHEAD; i++) {
      if (surfaceAt(sim.tower.get(i), -rotation, sim.drawTime) !== Surface.Gap) return floorTop(i);
    }
    return null;
  }
}
