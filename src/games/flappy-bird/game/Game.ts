import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import {
  GAME_OVER_DELAY_MS,
  HIT_STOP,
  MAX_FRAME,
  RETRY_LOCK_MS,
  SPEED_START,
  STAGE_COLUMNS,
  START_Y,
  STEP,
} from "./constants";
import { Fall } from "./Fall";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import type { Column, Fruit } from "./sim/Course";
import { hashSeed } from "./sim/rng";
import { Run, type RunEvents } from "./sim/Run";
import { SoundEffects } from "./SoundEffects";
import { FEATHERS, type Mood } from "./view/BirdView";
import { lightAt, placeAt } from "./view/landscapes";
import { Renderer, type Shot } from "./view/Renderer";
import { Viewport } from "./view/Viewport";

type State = "ready" | "countdown" | "playing" | "falling" | "dead";

const GAME_ID = "flappy-bird";
/** Temporada 2: la curva y el puntaje cambiaron, el record viejo no se compara. */
const BEST_KEY = "flappy-bird:best:2";

/** Cuenta previa: una etiqueta cada COUNTDOWN_STEP segundos. */
const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
const COUNTDOWN_STEP = 0.75;
const COUNTDOWN_TIME = COUNTDOWN_LABELS.length * COUNTDOWN_STEP;
const IDLE_SCROLL = 70;

/** Estados, reloj y cableado entre la simulacion, el dibujo, el sonido y la sala. */
export class Game implements RunEvents {
  private readonly canvas = document.createElement("canvas");
  private readonly view = new Viewport();
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly input: InputController;
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  private state: State = "ready";
  private run: Run | null = null;
  private readonly fall = new Fall();
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private lastTime = performance.now();
  /** Tiempo real todavia no simulado. */
  private pending = 0;
  private clock = 0;
  private countdownTime = 0;
  private lastCountdownIndex = -1;
  /** Distancia del paisaje acumulada antes de la partida actual. */
  private scrollBase = 0;
  private freeze = 0;
  private shake = 0;
  private stage = 0;
  private deadAt = 0;
  private overTimer = 0;
  private readonly shot: Shot = {
    run: null, dist: 0, time: 0, scroll: 0, birdX: 0, birdY: START_Y, spin: 0, mood: "vuela", shakeX: 0, shakeY: 0,
  };

  constructor(container: HTMLElement) {
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.fit();
    this.renderer = new Renderer(this.canvas.getContext("2d", { alpha: false })!, this.view);

    this.renderer.scenery.onArrive = (stage) => {
      if (this.state !== "playing" || stage === 0) return;
      this.announce(stage);
      SoundEffects.playStage();
    };

    this.hud = new Hud(container);
    this.hud.setBest(this.best);
    this.hud.showScore(false);
    this.hud.showStart();

    this.room = initRoomMode(GAME_ID, {
      getScore: () => this.run?.score ?? 0,
      onStart: () => this.beginCountdown(),
    });

    // Sobre el container y no el canvas: las pantallas de inicio y final lo tapan, y en el
    // celular tocar ahi es la unica forma de arrancar.
    this.input = new InputController(container, () => this.onFlap(), () => this.hud.scrolls);
    window.addEventListener("resize", this.resize);
    requestAnimationFrame(this.tick);
  }

  private onFlap(): void {
    switch (this.state) {
      case "ready":
        this.beginCountdown();
        break;
      case "playing":
        this.flap();
        break;
      case "dead":
        // En modo sala se juega una sola partida por ronda: sin reintento.
        if (this.room) return;
        if (performance.now() - this.deadAt > RETRY_LOCK_MS) this.beginCountdown();
        break;
    }
  }

  private flap(): void {
    const run = this.run!;
    run.flap();
    this.renderer.bird.flap();
    this.renderer.particles.puff(run.dist, run.y, -run.speed);
    SoundEffects.playFlap();
  }

  /** Recorrido nuevo y cuenta 3-2-1-YA. En una sala todos vuelan el mismo. */
  private beginCountdown(): void {
    window.clearTimeout(this.overTimer);
    const before = this.scrollBase + (this.run?.dist ?? 0);
    const seed = this.room ? hashSeed(`${this.room.code}:${this.room.round()}`) : Math.floor(Math.random() * 2 ** 32);
    this.run = new Run(seed);
    // Durante la cuenta la partida esta "antes de cero": el paisaje sigue sin saltos.
    this.scrollBase = before + COUNTDOWN_TIME * SPEED_START;
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
    this.pending = 0;
    this.freeze = 0;
    this.shake = 0;
    this.stage = 0;
    this.renderer.reset();
    this.renderer.bird.hovering = true;
    this.hud.clearPlace();
    this.hud.showScore(false);
    this.hud.hide();
  }

  private start(): void {
    this.state = "playing";
    this.renderer.bird.hovering = false;
    this.hud.setScore(0);
    this.hud.showScore(true);
    this.hud.showCountdown(null);
    this.announce(0);
    // Sale con un aleteo de regalo: la mano todavia no esta en ritmo.
    this.flap();
  }

  private announce(stage: number): void {
    this.hud.showPlace(placeAt(stage).name, lightAt(stage).label);
  }

  // --- Lo que avisa la simulacion ---

  onPass(column: Column): void {
    SoundEffects.playScore(column.index % STAGE_COLUMNS);
    this.hud.setScore(this.run!.score);
    this.stage = Math.floor(column.index / STAGE_COLUMNS);
  }

  onFruit(fruit: Fruit): void {
    SoundEffects.playFruit();
    this.renderer.ate(fruit.x, fruit.y, fruit.stage);
    this.hud.setScore(this.run!.score);
  }

  onCrash(what: "columna" | "suelo"): void {
    const run = this.run!;
    this.state = "falling";
    this.freeze = HIT_STOP;
    this.shake = 1;
    this.fall.start(run.y, what === "suelo");
    this.renderer.crash(run.dist, run.y);
    SoundEffects.playHit();
    this.hud.showScore(false);
    this.hud.clearPlace();
    // Con setTimeout y no con el bucle: en una pestania de fondo no hay cuadros, y en una
    // sala el puntaje tiene que llegar igual.
    this.overTimer = window.setTimeout(() => this.finish(), GAME_OVER_DELAY_MS);
  }

  private finish(): void {
    const run = this.run!;
    this.state = "dead";
    this.deadAt = performance.now();
    const isBest = run.score > this.best;
    if (isBest) {
      this.best = run.score;
      localStorage.setItem(BEST_KEY, String(this.best));
      this.hud.setBest(this.best);
    }
    this.hud.showGameOver({
      score: run.score,
      best: this.best,
      isBest,
      columns: run.passed,
      fruits: run.fruits,
      place: placeAt(this.stage).phrase,
    });
    if (this.room) this.room.reportScore(run.score);
    else {
      if (run.score >= 10) window.setTimeout(() => SoundEffects.playStamp(), 260);
      this.hud.showRanking(GAME_ID, run.score);
    }
  }

  // --- Bucle ---

  private tick = (now: number): void => {
    const dt = Math.min((now - this.lastTime) / 1000, MAX_FRAME);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    this.clock += dt;
    this.shake *= Math.exp(-9 * dt);
    if (this.freeze > 0) {
      // Pausa seca del golpe: no se mueve nada.
      this.freeze -= dt;
      return;
    }
    if (this.state === "countdown") this.updateCountdown(dt);
    else if (this.state === "ready") this.scrollBase += IDLE_SCROLL * dt;
    else if (this.state === "playing") this.simulate(dt);
    else if (this.fall.update(dt) && !this.fall.landed) {
      SoundEffects.playThud();
      this.renderer.particles.feathers(this.run!.dist + this.fall.x, this.fall.y, 4, FEATHERS, 150);
    }
    this.renderer.bird.update(dt, this.state === "playing" ? this.run!.v : 0, this.mood());
    this.renderer.update(dt);
  }

  private simulate(dt: number): void {
    const run = this.run!;
    this.pending += dt;
    while (this.pending >= STEP && !run.over) {
      this.pending -= STEP;
      run.step(this);
    }
  }

  private updateCountdown(dt: number): void {
    this.countdownTime += dt;
    const index = Math.floor(this.countdownTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) this.start();
    else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }

  private mood(): Mood {
    if (this.state === "falling" || this.state === "dead") return "golpe";
    if (this.state !== "playing") return "vuela";
    const v = this.run!.v;
    return v < -120 ? "sube" : v > 520 ? "cae" : "vuela";
  }

  private render(): void {
    const { shot, run, view } = this;
    shot.run = run;
    shot.mood = this.mood();
    shot.spin = 0;
    shot.birdX = view.birdX;
    if (run && this.state !== "countdown" && this.state !== "ready") {
      const k = run.over ? 1 : this.pending / STEP;
      shot.dist = run.prevDist + (run.dist - run.prevDist) * k;
      shot.time = run.prevTime + (run.time - run.prevTime) * k;
      shot.birdY = run.prevY + (run.y - run.prevY) * k;
      if (run.over) {
        shot.birdX += this.fall.x;
        shot.birdY = this.fall.y;
        shot.spin = this.fall.spin;
      }
    } else {
      shot.dist = this.state === "countdown" ? (this.countdownTime - COUNTDOWN_TIME) * SPEED_START : 0;
      shot.time = this.state === "countdown" ? this.countdownTime - COUNTDOWN_TIME : 0;
      shot.birdY = START_Y + Math.sin(this.clock * 3.8) * 7;
    }
    shot.scroll = this.scrollBase + shot.dist;
    const jolt = this.calm.matches ? 0 : this.shake * 9;
    shot.shakeX = Math.sin(this.clock * 71) * jolt;
    shot.shakeY = Math.cos(this.clock * 57) * jolt * 0.7;
    this.renderer.draw(shot);
  }

  private fit(): void {
    this.view.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    this.canvas.width = this.view.pixelWidth;
    this.canvas.height = this.view.pixelHeight;
  }

  private resize = (): void => {
    this.fit();
    this.renderer.resized();
    this.hud.layout();
  };

  dispose(): void {
    window.clearTimeout(this.overTimer);
    window.removeEventListener("resize", this.resize);
    this.input.dispose();
  }
}
