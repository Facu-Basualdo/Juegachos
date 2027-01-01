import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { BEST_KEY, COUNTDOWN_LABELS, COUNTDOWN_STEP } from "./constants";
import { Effects } from "./Effects";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { SoundEffects } from "./SoundEffects";
import type { ShipControls } from "./sim/types";
import { World } from "./sim/World";
import { Backdrop } from "./view/Backdrop";
import { BeamRenderer, tubePoint, type FrameLook } from "./view/BeamRenderer";
import { Debris } from "./view/Debris";
import { Scene } from "./view/Scene";
import { TubeHud } from "./view/TubeHud";

/** `dying` = el estallido final se ve entero antes del cartel. */
type State = "ready" | "countdown" | "playing" | "dying" | "gameover";

const DYING_TIME = 1.25;
/** El que venia disparando no reinicia sin querer apenas aparece el cartel. */
const RESTART_GUARD = 0.7;

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly world = new World();
  private readonly beam: BeamRenderer;
  private readonly scene: Scene;
  private readonly backdrop = new Backdrop();
  private readonly debris = new Debris();
  private readonly tubeHud: TubeHud;
  private readonly effects: Effects;
  private readonly hud: Hud;
  private readonly input: InputController;
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;

  private state: State = "ready";
  /** Segundos en el estado actual. */
  private stateTime = 0;
  private best = Number(localStorage.getItem(BEST_KEY) || 0);
  private lastCountdownIndex = -1;
  private lastTime = performance.now();
  private powerOn = 0;
  private beatIn = 0;
  private beatHigh = false;
  private readonly controls: ShipControls = { turn: 0, aim: null, thrust: false, fire: false };
  private readonly pointer = { x: 0, y: 0 };
  private readonly look: FrameLook = { dt: 0, driftX: 0, driftY: 0, shakeX: 0, shakeY: 0, flash: [0, 0, 0], powerOn: 1 };

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.beam = new BeamRenderer(this.canvas);
    this.scene = new Scene(this.beam);
    this.tubeHud = new TubeHud(this.beam);
    this.effects = new Effects(this.debris, this.tubeHud);

    this.input = new InputController(this.canvas, container, () => this.handleStart());
    this.hud = new Hud(container);

    // El toque arranca desde cualquier lado de la pantalla. Va sobre el container: el
    // cartel de inicio tapa al canvas.
    container.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("button, a, input")) return;
      this.handleStart();
    });
    // Notebook tactil: el panel aparece con el primer dedo.
    window.addEventListener("touchstart", () => this.showDeck(), { once: true, passive: true });
    if (window.matchMedia("(pointer: coarse)").matches) document.body.classList.add("has-deck");

    this.room = initRoomMode("asteroids", {
      getScore: () => this.world.score,
      onStart: () => this.beginCountdown(),
    });

    window.addEventListener("resize", this.resize);
    this.resize();
    this.world.seedAttract();
    this.hud.showStart(this.best);
    if (!this.beam.ok) this.hud.showUnsupported();
    requestAnimationFrame(this.tick);
  }

  private showDeck(): void {
    if (document.body.classList.contains("has-deck")) return;
    document.body.classList.add("has-deck");
    this.resize();
  }

  private setState(state: State): void {
    this.state = state;
    this.stateTime = 0;
  }

  private handleStart(): void {
    if (!this.beam.ok) return;
    if (this.state === "gameover") {
      // En una sala se juega una sola partida por ronda.
      if (this.room || this.stateTime < RESTART_GUARD) return;
    } else if (this.state !== "ready") return;
    this.beginCountdown();
  }

  private beginCountdown(): void {
    this.setState("countdown");
    this.lastCountdownIndex = -1;
    this.hud.hide();
    this.world.reset();
    this.debris.clear();
    this.tubeHud.reset();
    this.effects.reset();
    this.input.release();
  }

  private finish(): void {
    this.setState("gameover");
    const score = this.world.score;
    const isRecord = score > this.best;
    if (isRecord) {
      this.best = score;
      localStorage.setItem(BEST_KEY, String(score));
    }
    this.hud.showGameOver(score, this.best, this.world.wave, isRecord);
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking("asteroids", score);
  }

  /** El campo conserva el area y toma la forma del tubo (la pantalla menos el panel). */
  private readonly resize = (): void => {
    const w = window.innerWidth;
    const full = window.innerHeight;
    const portrait = full > w;
    const deck = document.body.classList.contains("has-deck");
    document.body.classList.toggle("deck-below", deck && portrait);
    const h = deck && portrait ? full - this.input.deck.offsetHeight : full;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.world.setAspect(w / h);
    this.beam.resize(w, h, this.world.w, this.world.h);

    const px = this.world.w / w;
    const narrow = Math.min(w, h) < 560;
    this.scene.px = px * (narrow ? 0.85 : 1);
    this.tubeHud.px = px;
    this.tubeHud.narrow = narrow;
    // En una sala, la tira de arriba ocupa el centro: en pantallas angostas se baja todo.
    const strip = new URLSearchParams(window.location.search).has("room") && w < 720;
    this.tubeHud.top = strip ? 62 : 20;
    this.tubeHud.leftTop = strip ? 66 : 62;
    this.tubeHud.bottom = narrow ? 30 : 36;
  };

  private readonly tick = (now: number): void => {
    requestAnimationFrame(this.tick);
    const real = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(0.1, real);
    this.stateTime += dt;
    this.update(dt);
    this.draw(dt, real);
  };

  private update(dt: number): void {
    const { world } = this;
    switch (this.state) {
      case "countdown": {
        const index = Math.floor(this.stateTime / COUNTDOWN_STEP);
        if (index >= COUNTDOWN_LABELS.length) {
          this.hud.showCountdown(null);
          this.setState("playing");
          this.beatIn = 0;
          world.begin();
          break;
        }
        if (index !== this.lastCountdownIndex) {
          this.lastCountdownIndex = index;
          SoundEffects.playCountdownTick();
          this.hud.showCountdown(COUNTDOWN_LABELS[index]);
        }
        break;
      }
      case "playing":
        this.readControls();
        world.update(dt, this.controls);
        this.beat(dt);
        this.exhaust(dt);
        if (world.over) this.setState("dying");
        break;
      case "dying":
        world.drift(dt);
        if (this.stateTime >= DYING_TIME) this.finish();
        break;
      default:
        world.drift(dt);
    }
    for (const e of world.events) if (e.type === "waveStart") this.backdrop.travel(e.wave);
    this.effects.consume(world);
    this.effects.update(dt);
    this.debris.update(dt);
    this.tubeHud.update(dt, world.score);

    const playing = this.state === "playing";
    const ship = world.ship;
    this.backdrop.update(dt, playing && ship.alive ? ship.vx : 0, playing && ship.alive ? ship.vy : 0);
    SoundEffects.setLoops(
      playing && ship.alive && ship.thrusting,
      playing && world.enemies.some((e) => e.kind === "saucer" && e.trace <= 0),
    );
  }

  private readControls(): void {
    const { controls, input, world } = this;
    controls.turn = input.turn;
    controls.thrust = input.thrust;
    controls.fire = input.takeFire();
    controls.aim = null;
    if (input.aiming && controls.turn === 0) {
      // El mouse apunta a lo que se ve: se deshace la curva del vidrio.
      tubePoint(input.mouseX / this.canvas.clientWidth, input.mouseY / this.canvas.clientHeight, this.pointer);
      const dx = this.pointer.x * world.w - world.ship.x;
      const dy = this.pointer.y * world.h - world.ship.y;
      if (dx * dx + dy * dy > 100) controls.aim = Math.atan2(dy, dx);
    }
  }

  /** El latido: se acelera con lo que va durando la oleada y con lo llena que esta. */
  private beat(dt: number): void {
    this.beatIn -= dt;
    if (this.beatIn > 0 || !this.world.ship.alive) return;
    const crowd = Math.min(1, (this.world.rocks.length + this.world.enemies.length * 3) / 24);
    this.beatIn = (1.05 - 0.5 * crowd) / Math.min(1.5, this.world.pressure);
    this.beatHigh = !this.beatHigh;
    SoundEffects.playBeat(this.beatHigh);
  }

  private exhaustDebt = 0;

  private exhaust(dt: number): void {
    const s = this.world.ship;
    if (!s.alive || !s.thrusting) return;
    this.exhaustDebt += dt * 55;
    const n = Math.floor(this.exhaustDebt);
    this.exhaustDebt -= n;
    if (n === 0) return;
    const c = Math.cos(s.angle);
    const k = Math.sin(s.angle);
    this.debris.sparks(s.x - c * 20, s.y - k * 20, n, 230, 0.4, [0.3, 0.55, 1], 0.8, s.angle + Math.PI, 0.55, s.vx * 0.5, s.vy * 0.5);
  }

  private draw(dt: number, real: number): void {
    if (!this.beam.ok) return;
    const { world, beam, scene, look } = this;
    this.powerOn = Math.min(1, this.powerOn + dt / 0.55);
    beam.begin();
    scene.defaultWidth();
    this.backdrop.draw(beam, world.w, world.h, this.scene.px);
    scene.defaultWidth();

    const inRun = this.state === "countdown" || this.state === "playing" || this.state === "dying";
    // En la cuenta, el haz traza la nave; recien con el YA se trazan las rocas.
    scene.shipReveal = this.state === "countdown" ? Math.min(1, this.stateTime / 1.6) : 1;
    scene.draw(world, this.debris, dt, inRun);
    if (inRun) this.tubeHud.draw(world, this.best);

    look.dt = Math.max(0.001, Math.min(0.2, real));
    const side = Math.min(world.w, world.h);
    look.driftX = (this.backdrop.driftX * 0.05) / side;
    look.driftY = (this.backdrop.driftY * 0.05) / side;
    look.shakeX = this.effects.shakeX;
    look.shakeY = this.effects.shakeY;
    look.flash = this.effects.flash;
    look.powerOn = 1 - Math.pow(1 - this.powerOn, 3);
    beam.present(look);
  }
}
