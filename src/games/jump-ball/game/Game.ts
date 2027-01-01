import * as THREE from "three";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import {
  BALL_RADIUS,
  BEST_SCORE_KEY,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  FALL_TIME,
  MAX_DT,
  SPEED_START,
  SPEED_TOP,
  STEER_SPEED,
} from "./constants";
import { tileX, type Gem, type Row, type Tile } from "./course.types";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { speedAt } from "./pace";
import { hashSeed } from "./rng";
import { Run, tileUnder, type RunEvents } from "./Run";
import { SoundEffects } from "./SoundEffects";
import { Tips } from "./tips";
import { env, moodStarting, setMood } from "./view/atmosphere";
import { Ball } from "./view/Ball";
import { CameraRig } from "./view/CameraRig";
import { IslandField } from "./view/IslandField";
import { LandingMarker } from "./view/LandingMarker";
import { Particles } from "./view/Particles";
import { Scenery } from "./view/Scenery";
import { Sky } from "./view/Sky";
import { Trail } from "./view/Trail";
import { createWorldMaterial } from "./view/worldMaterial";

const GAME_ID = "jump-ball";
type GameState = "ready" | "countdown" | "playing" | "falling" | "gameover";

/** Lo que tarda un piquito en el lugar (inicio y cuenta regresiva). */
const IDLE_HOP = 0.75;
/** Alto de la cara de arriba de cada baldosa, para apoyar la sombra encima. */
const TOP: Record<Tile["kind"], number> = { isla: 0.02, hongo: 0.15, laja: 0.02, balsa: 0.02, zarza: 0.03 };

/** Junta todo: estados, bucle, y lo que se ve y suena con cada cosa que pasa en `Run`. */
export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly field: IslandField;
  private readonly scenery: Scenery;
  private readonly ball: Ball;
  private readonly trail = new Trail();
  private readonly marker = new LandingMarker();
  private readonly particles = new Particles();
  private readonly input: InputController;
  private readonly hud: Hud;
  private readonly tips = new Tips();
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;

  private state: GameState = "ready";
  private run: Run;
  private best = Number(localStorage.getItem(BEST_SCORE_KEY) ?? 0);
  private time = 0;
  /** Tiempo en el estado actual. */
  private stateTime = 0;
  private lastTime = performance.now();
  private countdownIndex = -1;
  private landings = 0;
  private gemStreak = 0;
  private lastGemAt = 0;
  private lastX = 0;
  private yaw = Math.PI;
  private moodMetres = 0;
  private moodIndex = 0;
  // Caida.
  private fallY = 0;
  private fallVy = 0;
  private fallVx = 0;
  private drift = 0;
  private thorn = false;

  private readonly events: RunEvents = {
    onLand: (tile, row) => this.onLand(tile, row),
    onGem: (gem) => this.onGem(gem),
    onDie: (thorn) => this.onDie(thorn),
  };

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.append(this.renderer.domElement);

    const matte = createWorldMaterial();
    const shiny = createWorldMaterial(0.35);
    this.field = new IslandField(matte, shiny);
    this.scenery = new Scenery(matte);
    this.ball = new Ball(shiny);
    this.scene.add(
      new Sky().object,
      this.scenery.object,
      this.field.object,
      this.ball.object,
      this.marker.object,
      this.trail.mesh,
      this.particles.points,
    );
    this.run = new Run(this.newSeed(null), this.events);

    this.input = new InputController(container);
    this.hud = new Hud(container, () => this.handleActivate());
    this.hud.showStart(this.best);
    window.addEventListener("keydown", (e) => {
      if (this.state === "ready" && /^(Arrow(Left|Right)|Key[AD])$/.test(e.code)) this.handleActivate();
    });

    this.room = initRoomMode(GAME_ID, {
      getScore: () => this.run.score,
      onStart: () => this.beginCountdown(),
    });

    this.onResize();
    window.addEventListener("resize", this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  /** En una sala todos corren el mismo recorrido; solo, uno nuevo cada vez. */
  private newSeed(room: RoomMode | null): number {
    return room ? hashSeed(`${room.code}:${room.round()}`) : Math.floor(Math.random() * 4294967296);
  }

  private handleActivate(): void {
    if (this.state !== "ready" && this.state !== "gameover") return;
    // En modo sala se juega una sola partida por ronda: sin reintento.
    if (this.state === "gameover" && (this.room || this.stateTime < 0.5)) return;
    this.beginCountdown();
  }

  private enter(state: GameState): void {
    this.state = state;
    this.stateTime = 0;
  }

  private beginCountdown(): void {
    // Solo, la primera partida usa el recorrido que ya se ve en la pantalla de inicio.
    if (this.room || this.state !== "ready") this.run = new Run(this.newSeed(this.room), this.events);
    this.landings = this.gemStreak = 0;
    this.lastX = 0;
    this.drift = 0;
    this.moodMetres = 0;
    this.moodIndex = 0;
    this.countdownIndex = -1;
    this.trail.clear();
    this.particles.clear();
    this.rig.reset();
    this.tips.restart();
    this.hud.setStats(0, 0, 0);
    this.hud.showPlaying();
    SoundEffects.setWind(0.6);
    this.enter("countdown");
  }

  private readonly tick = (): void => {
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, MAX_DT);
    this.lastTime = now;
    this.time += dt;
    this.stateTime += dt;

    switch (this.state) {
      case "ready":
        this.standBy(dt, Math.PI);
        break;
      case "countdown":
        this.updateCountdown(dt);
        break;
      case "playing":
        this.updatePlaying(dt);
        break;
      case "falling":
        this.updateFall(dt);
        if (this.stateTime >= FALL_TIME) this.finish();
        break;
      case "gameover":
        this.updateFall(dt);
        break;
    }

    const distance = this.run.distance + this.drift;
    env.uTime.value = this.time;
    env.uScroll.value = distance;
    setMood(distance);
    this.field.update(this.run, distance, this.time);
    this.scenery.update(distance, this.time);
    this.particles.update(dt, distance);
    const k = this.state === "ready" ? 0 : (speedAt(this.run.elapsed) - SPEED_START) / (SPEED_TOP - SPEED_START);
    const y = this.state === "falling" || this.state === "gameover" ? Math.max(-6, this.fallY) : this.ball.object.position.y;
    this.rig.update(dt, this.run.x, y, k, this.state !== "ready");
    this.particles.resize(this.renderer.domElement.height, this.rig.camera.fov);
    this.renderer.render(this.scene, this.rig.camera);
  };

  /** Piquitos en el lugar; `yaw` es para donde mira. */
  private standBy(dt: number, yaw: number): void {
    const p = (this.stateTime % IDLE_HOP) / IDLE_HOP;
    const before = ((this.stateTime - dt + IDLE_HOP) % IDLE_HOP) / IDLE_HOP;
    if (p < before) this.ball.hit(0.2);
    this.yaw += (yaw - this.yaw) * (1 - Math.exp(-dt * 7));
    const y = BALL_RADIUS + 4 * p * (1 - p) * 0.75;
    this.ball.pose(0, y, 0, 0, (1 - 2 * p) * 0.6, this.yaw, 0, dt);
    this.marker.hideAim();
    this.marker.stand(0, TOP.isla, 0.62 - 0.3 * 4 * p * (1 - p));
  }

  private updateCountdown(dt: number): void {
    const index = Math.floor(this.stateTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.hud.showCountdown(null);
      this.input.reset();
      this.ball.hit(0.3);
      this.enter("playing");
      return;
    }
    if (index !== this.countdownIndex) {
      this.countdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
    this.standBy(dt, index === 0 ? Math.PI : 0);
  }

  private updatePlaying(dt: number): void {
    const run = this.run;
    run.advance(dt, this.input.steering);
    if (this.state !== "playing") return;

    const vx = dt > 0 ? (run.x - this.lastX) / dt : 0;
    this.lastX = run.x;
    const p = run.phase;
    const flip = run.spring ? Math.PI * 2 * THREE.MathUtils.smoothstep(p, 0.12, 0.88) : 0;
    this.ball.pose(run.x, run.y, 0, THREE.MathUtils.clamp(vx, -STEER_SPEED, STEER_SPEED), 1 - 2 * p, 0, flip, dt);
    this.trail.update(run.x, run.y, run.distance, dt);

    const target = tileUnder(run.to, run.x, run.elapsed);
    const solid = target !== null && target.kind !== "zarza";
    this.marker.aim(run.x, run.distance - run.to.z, target ? TOP[target.kind] : 0.02, p, solid, dt);
    const from = tileUnder(run.from, run.x, run.elapsed);
    const gone = run.distance - run.from.z;
    this.marker.stand(run.x, 0.03, from && from.kind !== "hongo" ? 0.6 * Math.max(0, 1 - gone / 1.2) : 0);

    this.hud.setStats(run.score, run.metres, run.gems);
    const mood = moodStarting(this.moodMetres, run.distance);
    this.moodMetres = run.distance;
    if (mood) {
      this.moodIndex++;
      this.hud.toast(mood, true);
    }
  }

  private onLand(tile: Tile, row: Row): void {
    this.landings++;
    const x = this.run.x;
    const spring = tile.kind === "hongo";
    this.ball.hit(spring ? 0.48 : 0.34);
    SoundEffects.playHop(this.landings, this.moodIndex);
    if (spring) {
      SoundEffects.playSpring();
      this.particles.burst(14, x, 0.2, row.z, { speed: 4.5, up: 3, size: 0.2, life: 0.5, hex: 0xffe9cf, flat: true });
    } else if (tile.kind === "laja") {
      SoundEffects.playCrumble();
      this.rig.bump(0.07);
      this.particles.burst(16, x, 0, row.z, { speed: 3.4, up: 2.4, size: 0.26, life: 0.7, hex: 0xd3bfca });
    } else {
      const hex = tile.kind === "balsa" ? 0xe8b06d : 0xa6dd6c;
      this.particles.burst(8, x, 0.05, row.z, { speed: 3.2, up: 2.6, size: 0.13, life: 0.45, hex });
      this.particles.burst(7, x, 0.05, row.z, { speed: 3.6, up: 0.5, size: 0.24, life: 0.32, hex: 0xffe3bd, fall: 0, flat: true });
    }
    const tip = this.tips.next(this.run.course, row.index);
    if (tip) this.hud.toast(tip);
  }

  private onGem(gem: Gem): void {
    this.gemStreak = this.time - this.lastGemAt < 2.2 ? this.gemStreak + 1 : 0;
    this.lastGemAt = this.time;
    SoundEffects.playGem(this.gemStreak);
    const x = gem.tile ? tileX(gem.tile, gem.t) : gem.x;
    this.particles.burst(12, x, gem.y, this.run.distance, { speed: 4.2, up: 3.2, size: 0.15, life: 0.5, hex: 0x8ffff4, fall: 0.5 });
  }

  private onDie(thorn: Tile | null): void {
    this.thorn = thorn !== null;
    this.fallY = BALL_RADIUS;
    this.fallVx = THREE.MathUtils.clamp((this.run.x - this.lastX) * 30, -5, 5);
    // La zarza la escupe para arriba; en el vacio sigue de largo.
    this.fallVy = thorn ? 10 : -7;
    if (thorn) {
      this.fallVx = this.run.x >= tileX(thorn, this.run.elapsed) ? 5 : -5;
      this.ball.hit(0.45);
      this.particles.burst(20, this.run.x, 0.6, this.run.distance, { speed: 5, up: 5, size: 0.17, life: 0.6, hex: 0xff6a3c });
    }
    this.rig.bump(thorn ? 0.3 : 0.12);
    SoundEffects.playFall(this.thorn);
    SoundEffects.setWind(0);
    this.marker.hideAim();
    this.marker.stand(0, 0, 0);
    this.enter("falling");
  }

  private updateFall(dt: number): void {
    const speed = speedAt(this.run.elapsed) * (this.thorn ? 0.3 : 0.75);
    this.drift += speed * Math.exp(-this.stateTimeFalling() * 4.5) * dt;
    const before = this.fallY;
    if (this.fallY > -40) {
      this.fallVy -= 34 * dt;
      this.fallY += this.fallVy * dt;
      this.run.x += this.fallVx * dt;
    }
    if (before > -13 && this.fallY <= -13) {
      const m = this.run.distance + this.drift;
      this.particles.burst(26, this.run.x, -13, m, { speed: 7, up: 8, size: 1.5, life: 0.9, hex: 0xffe6d4, fall: 0.8 });
    }
    const t = this.stateTimeFalling();
    this.ball.pose(this.run.x, this.fallY, 0, 0, this.thorn ? 0 : -0.8, 0, t * (this.thorn ? 11 : 5), dt);
    this.trail.update(this.run.x, this.fallY, this.run.distance + this.drift, dt);
  }

  private stateTimeFalling(): number {
    return this.state === "gameover" ? FALL_TIME + this.stateTime : this.stateTime;
  }

  private finish(): void {
    const { score, metres, gems } = this.run;
    const record = score > this.best;
    if (record) {
      this.best = score;
      localStorage.setItem(BEST_SCORE_KEY, String(score));
    }
    this.enter("gameover");
    this.hud.showGameOver({ score, metres, gems, best: this.best, record, thorn: this.thorn, retry: !this.room });
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking(GAME_ID, score);
  }

  private readonly onResize = (): void => {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setSize(w, h);
    this.rig.resize(w, h);
  };
}
