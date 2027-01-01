import {
  BEST_KEY, COUNTDOWN_LABELS, COUNTDOWN_STEP, DEATH_HOLD_S, DISPLAY_LATENCY_S, MAX_DT, RESTART_GUARD_S,
} from "./constants";
import { Effects } from "./Effects";
import { Hud } from "./Hud";
import { computeLayout } from "./Layout";
import { Mechanism, type TapResult } from "./Mechanism";
import { onRing, Renderer, ringWidth, type Scene } from "./Renderer";
import { SoundEffects } from "./SoundEffects";
import { STAGE_MOON, STAGES } from "./stages";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";

type State = "ready" | "countdown" | "playing" | "dying" | "dead";

const PULSE_DECAY = 7;
const BELL_DECAY = 3.5;
const SHAKE_DECAY = 6;

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly fx: Effects;
  private readonly room: RoomMode | null;
  private readonly reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly mech = new Mechanism({
    onTick: () => this.onTick(),
    onBounce: (angle) => this.onBounce(angle),
    onPass: (hadStreak) => this.onPass(hadStreak),
  });

  private state: State = "ready";
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  /** Reloj del juego en segundos. Lo comparten el dibujo y el juicio del toque. */
  private time = 0;
  private lastFrame = performance.now();
  private stateFor = 0;
  private lastCountdownIndex = -1;
  private oddTick = false;
  private newBest = false;
  private readonly scene: Scene;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.renderer = new Renderer(this.canvas);
    this.fx = new Effects(this.reduced);
    this.hud = new Hud(container);
    this.hud.showStart(this.best);
    this.mech.reset(0);
    this.scene = {
      mech: this.mech, time: 0, showZones: true, showScore: false, miss: null, pulse: 0, bell: 0, shake: 0,
    };

    this.room = initRoomMode("ring-runner", {
      getScore: () => this.mech.score,
      onStart: () => this.beginCountdown(),
    });

    this.bindInputs(container);
    this.resize();
    window.addEventListener("resize", this.resize);
    requestAnimationFrame(this.tick);
  }

  private bindInputs(container: HTMLElement): void {
    window.addEventListener("keydown", (e) => {
      if (e.key !== " " && e.key !== "Enter") return;
      if (e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      // Mantener apretado repite la tecla: sin este filtro el segundo golpe mataba.
      if (!e.repeat) this.onAction(e.timeStamp);
    });
    // Sobre el container y no sobre el canvas: el overlay lo tapa.
    container.addEventListener("pointerdown", (e) => {
      if ((e.target as Element | null)?.closest(".mg-lb")) return;
      this.onAction(e.timeStamp);
    });
  }

  private onAction(stamp: number): void {
    switch (this.state) {
      case "ready":
        this.beginCountdown();
        break;
      case "playing":
        this.attempt(stamp);
        break;
      case "dead":
        // En modo sala se juega una sola partida por ronda: sin reintento.
        if (this.room) return;
        if (this.stateFor > RESTART_GUARD_S) this.beginCountdown();
        break;
    }
  }

  private setState(state: State): void {
    this.state = state;
    this.stateFor = 0;
  }

  private beginCountdown(): void {
    this.setState("countdown");
    this.lastCountdownIndex = -1;
    this.mech.reset(this.time);
    this.renderer.closeCovers();
    this.fx.clear();
    this.scene.miss = null;
    this.scene.showScore = false;
    this.scene.shake = this.scene.bell = this.scene.pulse = 0;
    this.hud.hide();
    this.hud.showStage(0, false);
    this.hud.showCountdown(COUNTDOWN_LABELS[0]);
  }

  /** Pasa la hora del evento al reloj del juego y juzga ahi, no en el cuadro. */
  private attempt(stamp: number): void {
    const since = (stamp - this.lastFrame) / 1000;
    const at = this.time + Math.max(-MAX_DT, Math.min(since, MAX_DT)) - DISPLAY_LATENCY_S;
    // Se pone al dia hasta el toque (rebotes incluidos) antes de mirar donde quedo la aguja.
    if (at > this.time) this.mech.advance(at);
    const ring = this.mech.active;
    const dir = this.mech.dir;
    const res = this.mech.tap(at);
    if (res.kind === "ignored") return;
    if (res.kind === "miss") {
      this.die(res, at);
      return;
    }
    const spot = onRing(ring, res.angle);
    SoundEffects.playHit(this.mech.hits, res.perfect, this.mech.streak);
    this.fx.close(res.zoneAngle, res.zoneHalf, spot.r, ringWidth(ring), res.perfect);
    this.fx.burst(res.angle, spot.r, dir, res.perfect ? 20 : 10, res.perfect);
    if (res.perfect) {
      const label = onRing(ring, res.angle, -44);
      this.fx.float(label.x, label.y, `+${res.points}`, true);
    }
    this.scene.pulse = 1;
    this.scene.bell = 1;
    if (res.stageUp) {
      SoundEffects.playStage();
      this.hud.showStage(this.mech.stage, true);
    }
  }

  private onTick(): void {
    if (this.state !== "playing") return;
    this.oddTick = !this.oddTick;
    SoundEffects.playTick(this.oddTick);
  }

  private onBounce(angle: number): void {
    if (this.state !== "playing") return;
    SoundEffects.playBounce();
    this.fx.burst(angle, onRing(this.mech.active, 0).r, this.mech.dir, 7, false);
    if (!this.reduced) this.scene.shake = Math.max(this.scene.shake, 0.22);
  }

  private onPass(hadStreak: boolean): void {
    if (this.state === "playing" && hadStreak) SoundEffects.playPass();
  }

  private die(res: TapResult, at: number): void {
    this.setState("dying");
    // El reloj queda clavado en el instante del toque: se ve exactamente lo que se juzgo.
    this.time = at;
    this.scene.miss = res;
    this.scene.shake = this.reduced ? 0 : 1;
    SoundEffects.playMiss();
    const score = this.mech.score;
    this.newBest = score > this.best;
    if (this.newBest) {
      this.best = score;
      localStorage.setItem(BEST_KEY, String(score));
    }
    if (this.room) this.room.reportScore(score);
  }

  private showGameOver(): void {
    this.setState("dead");
    this.hud.hideStage();
    this.hud.showGameOver(this.mech.score, this.best, this.newBest, this.describeMiss(), !this.room);
    if (!this.room) this.hud.showRanking("ring-runner", this.mech.score);
  }

  private describeMiss(): string {
    const stage = STAGES[this.mech.stage];
    const ms = Math.round(Math.abs(this.scene.miss?.offBy ?? 0) * 1000);
    const side = (this.scene.miss?.offBy ?? 0) < 0 ? "antes" : "tarde";
    const how = ms < 400 ? `Tocaste ${ms} ms ${side}` : "Tocaste lejos de la ventana";
    return `${how}. Llegaste a la complicación ${stage.numeral}: ${stage.name}.`;
  }

  private tick = (now: number): void => {
    const dt = Math.max(0, Math.min((now - this.lastFrame) / 1000, MAX_DT));
    this.lastFrame = now;
    this.update(dt);
    this.renderer.draw(this.scene, this.fx);
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    const { scene, mech } = this;
    this.stateFor += dt;
    scene.pulse *= Math.exp(-PULSE_DECAY * dt);
    scene.bell *= Math.exp(-BELL_DECAY * dt);
    scene.shake *= Math.exp(-SHAKE_DECAY * dt);
    if (scene.shake < 0.01) scene.shake = 0;
    this.fx.update(dt);

    const running = this.state === "ready" || this.state === "playing";
    if (running) {
      this.time += dt;
      mech.advance(this.time);
    } else if (this.state === "countdown") {
      this.time += dt;
      mech.holdAt(this.time);
      this.updateCountdown();
    } else if (this.state === "dying" && this.stateFor > DEATH_HOLD_S) {
      this.showGameOver();
    }
    scene.time = this.time;
    scene.showScore = this.state !== "ready" && this.state !== "countdown";
    // En la pantalla de inicio la esfera se muestra completa, con todo abierto.
    const stage = this.state === "ready" ? STAGE_MOON : mech.stage;
    this.renderer.update(dt, stage, running ? mech.dir * mech.speed : 0);
  }

  private updateCountdown(): void {
    const index = Math.floor(this.stateFor / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.setState("playing");
      this.hud.showCountdown(null);
    } else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }

  private resize = (): void => {
    const layout = computeLayout(window.innerWidth, window.innerHeight);
    this.renderer.resize(layout);
    this.hud.place(layout);
  };
}
