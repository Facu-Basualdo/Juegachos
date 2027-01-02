import { fetchRoomState } from "../../../shared/room/api";
import { initRoomMode, isRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { FlipChannel } from "../net/FlipChannel";
import { Outbox } from "../net/wire";
import { P_MOTE, P_PUFF, P_SPARK } from "../render/Particles";
import { Quality } from "../render/Quality";
import { Renderer, TRAIL_LEN, xAtF, type Frame } from "../render/Renderer";
import { CAT_H, FLOOR_Y, STEPS_PER_SEC, SUB } from "../sim/constants";
import { Course } from "../sim/Course";
import { ALIVE, DEAD_CRASH, Runner } from "../sim/Runner";
import { hashStr } from "../sim/rng";
import { metersAt } from "../sim/track";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { Rivals } from "./Rivals";
import { SoundEffects } from "./SoundEffects";

type State = "ready" | "countdown" | "playing" | "paused" | "dead";

const GAME_ID = "patas-arriba";
const BEST_KEY = "patas-arriba:best";

/** Cuenta regresiva: larga la primera vez, corta al reintentar o al volver de la pausa. */
const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
const COUNTDOWN_STEP = 0.75;
const COUNTDOWN_STEP_AGAIN = 0.38;

const STEPS_PER_MS = STEPS_PER_SEC / 1000;
/** Un cuadro mas largo que esto, jugando solo, no se le cobra al jugador. */
const HITCH_MS = 120;
/** Espera despues de perder antes de aceptar el reintento (que no salga sin querer). */
const RETRY_MS = 380;
const NET_TICK_MS = 60;
const SHAKE_S = 0.32;

/** Orquesta la partida: estados, reloj, simulacion a paso fijo, dibujo y sala. */
export class Game {
  private readonly course = new Course();
  private readonly runner = new Runner(this.course);
  private readonly quality = new Quality();
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly input: InputController;
  private readonly rivals: Rivals;
  private readonly room: RoomMode | null;
  private readonly reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly frame: Frame;

  private state: State = "ready";
  /** Momento (performance.now) del paso 0. Todo el tiempo de juego sale de aca. */
  private startAt = 0;
  private lastFrame = 0;
  private countdownAt = 0;
  private countdownStep = COUNTDOWN_STEP;
  private countdownIndex = -1;
  /** Paso en el que quedo la partida pausada, o -1 si la cuenta es de una nueva. */
  private resumeStep = -1;
  private diedAt = 0;

  /** Toques pendientes, como numeros de paso (cola fija). */
  private readonly presses = new Int32Array(8);
  private pressCount = 0;

  /** Centro del cuerpo (px) en el paso anterior y en el actual. */
  private prevC = FLOOR_Y - CAT_H / 2;
  private curC = this.prevC;
  private readonly trail = new Float32Array(TRAIL_LEN);

  private score = 0;
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private shake = 0;
  private camOffset = 0;
  private camFocus = "";
  private worldN = 0;
  private nextMote = 0;

  // --- Sala ---
  private roomSeed = 0;
  private channel: FlipChannel | null = null;
  private outbox: Outbox | null = null;
  private netTimer: ReturnType<typeof setInterval> | null = null;

  constructor(container: HTMLElement) {
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    container.append(canvas);

    this.renderer = new Renderer(canvas, this.quality, this.reduced, isRoomMode());
    this.quality.onResolution = this.resize;
    this.hud = new Hud(container);
    this.hud.setBest(this.best);
    this.hud.showStart();

    this.room = initRoomMode(GAME_ID, {
      getScore: () => this.score,
      onStart: () => this.beginCountdown(),
      onReportedWaiting: () => this.state === "dead",
    });
    this.rivals = new Rivals(this.course, this.room?.me ?? "");
    this.course.reset(this.newSeed());
    this.runner.reset();
    if (this.room) void this.setupRoom(this.room);

    this.frame = {
      course: this.course,
      n: 0,
      camX: 0,
      me: { runner: this.runner, n: 0, cy: this.curC, deadFor: -1, name: "", color: -1 },
      sitting: true,
      rivals: this.rivals.views,
      rivalCount: 0,
      trail: this.trail,
      trailFrom: 0,
      time: 0,
      shakeX: 0,
      shakeY: 0,
    };

    this.input = new InputController(container, (at) => this.onPress(at));
    this.resize();
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.lastFrame = performance.now();
    requestAnimationFrame(this.tick);
  }

  // ------------------------------------------------------------------- input

  private onPress(at: number): void {
    const now = performance.now();
    switch (this.state) {
      case "ready":
      case "paused":
        this.beginCountdown();
        return;
      case "dead":
        // En sala se juega una sola partida por ronda.
        if (!this.room && now - this.diedAt > RETRY_MS) this.beginCountdown();
        return;
      case "playing": {
        // Un `timeStamp` raro (o de otro reloj) no puede mandar el toque a cualquier lado.
        const t = at > now - 250 && at <= now ? at : now;
        const step = Math.floor((t - this.startAt) * STEPS_PER_MS) + 1;
        if (this.pressCount < this.presses.length) {
          this.presses[this.pressCount++] = Math.max(step, this.runner.n + 1);
        }
      }
    }
  }

  private onVisibility = (): void => {
    if (!document.hidden) return;
    // Solo: se pausa. En sala el reloj sigue (lo empuja `netTick`), asi esconder la
    // pestana no da ventaja.
    if (this.room) return;
    if (this.state === "playing") this.pause(this.runner.n);
    else if (this.state === "countdown" && this.resumeStep >= 0) this.pause(this.resumeStep);
  };

  private pause(step: number): void {
    this.state = "paused";
    this.resumeStep = step;
    this.hud.showCountdown(null);
    this.hud.showPause();
  }

  // -------------------------------------------------------------------- sala

  private newSeed(): number {
    if (this.room) return this.roomSeed || hashStr(`${this.room.code}:${this.room.round()}`);
    return Math.floor(Math.random() * 2 ** 32);
  }

  /** Semilla compartida de la ronda y canal de inversiones. */
  private async setupRoom(room: RoomMode): Promise<void> {
    this.netTimer = setInterval(this.netTick, NET_TICK_MS);
    const state = await fetchRoomState(room.code);
    const round = state?.room.current_round ?? room.round();
    this.roomSeed = hashStr(`${room.code}:${round}`);
    this.rivals.setSeats(state?.players ?? room.players());
    for (const name of this.rivals.others) this.renderer.prepareRival(this.rivals.colorOf(name), name);
    if (this.state === "ready") {
      this.course.reset(this.roomSeed);
      this.runner.reset();
    }
    this.channel = new FlipChannel(room.code, round, (m) => this.rivals.receive(m, performance.now()));
  }

  /** En setInterval y no en el rAF, que el navegador frena en pestanas de fondo. */
  private netTick = (): void => {
    const now = performance.now();
    if (document.hidden) this.advance(now);
    if (!this.channel || !this.outbox) return;
    if (this.state !== "playing" && this.state !== "dead") return;
    const m = this.outbox.poll(now, this.runner.n);
    if (m && this.channel.send(m)) this.outbox.sent(now);
  };

  // ------------------------------------------------------------------ partida

  private beginCountdown(): void {
    const again = this.state !== "ready" && !this.room;
    if (this.state !== "paused") {
      this.resumeStep = -1;
      this.course.reset(this.newSeed());
      this.runner.reset();
      this.prevC = this.curC = FLOOR_Y - CAT_H / 2;
      this.renderer.particles.clear();
      this.frame.trailFrom = 0;
      this.frame.sitting = true;
      this.frame.me.deadFor = -1;
      this.score = 0;
      this.shake = 0;
      this.camOffset = 0;
      this.camFocus = "";
      this.hud.setScore(0);
      this.hud.showScore(false);
      this.hud.hideSpectate();
      this.hud.clearRanking();
      if (this.room) this.outbox = new Outbox(this.room.me, Math.floor(Math.random() * 1e9));
    }
    this.pressCount = 0;
    this.state = "countdown";
    this.countdownStep = again ? COUNTDOWN_STEP_AGAIN : COUNTDOWN_STEP;
    this.countdownAt = performance.now();
    this.countdownIndex = -1;
    this.hud.hide();
  }

  private start(at: number): void {
    this.state = "playing";
    this.startAt = this.resumeStep >= 0 ? at - this.resumeStep / STEPS_PER_MS : at;
    this.resumeStep = -1;
    this.frame.sitting = false;
    this.hud.showScore(true);
    this.hud.showCountdown(null);
  }

  private die(): void {
    const now = performance.now();
    const crash = this.runner.dead === DEAD_CRASH;
    this.state = "dead";
    this.diedAt = now;
    this.frame.me.deadFor = 0;
    this.shake = this.reduced ? 0 : SHAKE_S;
    this.outbox?.die(this.runner.n);
    this.hud.showScore(false);
    SoundEffects.playDeath(crash);
    this.burst(crash);

    const record = this.score > this.best;
    if (record) {
      this.best = this.score;
      localStorage.setItem(BEST_KEY, String(this.best));
      this.hud.setBest(this.best);
    }
    if (this.room) {
      this.hud.showSpectate(`llegaste a los ${this.score} m · mirando a los demás`);
      this.room.reportScore(this.score);
    } else {
      this.hud.showGameOver(this.score, this.best, record, crash);
      this.hud.showRanking(GAME_ID, this.score);
    }
  }

  // --------------------------------------------------------------- simulacion

  /** Lleva la cuenta regresiva y la partida hasta el momento `now`. */
  private advance(now: number): void {
    if (this.state === "countdown") {
      const t = (now - this.countdownAt) / 1000;
      const index = Math.floor(t / this.countdownStep);
      if (index >= COUNTDOWN_LABELS.length) {
        this.start(this.countdownAt + COUNTDOWN_LABELS.length * this.countdownStep * 1000);
      } else if (index !== this.countdownIndex) {
        this.countdownIndex = index;
        SoundEffects.playCountdownTick();
        this.hud.showCountdown(COUNTDOWN_LABELS[index]);
      }
    }
    if (this.state !== "playing") return;
    const target = Math.floor((now - this.startAt) * STEPS_PER_MS);
    const r = this.runner;
    while (r.n < target) {
      const press = this.pressCount > 0 && this.presses[0] <= r.n + 1;
      if (press) {
        this.pressCount--;
        this.presses.copyWithin(0, 1, this.pressCount + 1);
      }
      const airborne = r.on < 0;
      const flipped = r.step(press);
      this.prevC = this.curC;
      this.curC = r.y / SUB - (r.dir * CAT_H) / 2;
      this.trail[r.n % TRAIL_LEN] = this.curC;
      if (flipped) this.onFlip();
      else if (airborne && r.on >= 0) this.onLand();
      if (r.dead !== ALIVE) break;
    }
    this.setScore(metersAt(r.n));
    if (r.dead !== ALIVE) this.die();
  }

  private setScore(m: number): void {
    if (m === this.score) return;
    if (Math.floor(m / 100) > Math.floor(this.score / 100)) SoundEffects.playMilestone();
    this.score = m;
    this.hud.setScore(m);
  }

  private onFlip(): void {
    const r = this.runner;
    this.outbox?.flip(r.n);
    SoundEffects.playFlip(r.dir < 0);
    if (!this.quality.ambient) return;
    const x = xAtF(r.n);
    // El polvo queda en la terraza que se deja.
    const y = this.curC - (r.dir * CAT_H) / 2;
    for (let i = 0; i < 6; i++) {
      const a = Math.random();
      this.renderer.particles.add(P_PUFF, x - 14 + a * 22, y, -60 + a * 150, r.dir * (20 + Math.random() * 50), 9 + Math.random() * 8, 0.32 + Math.random() * 0.2);
    }
  }

  private onLand(): void {
    const r = this.runner;
    SoundEffects.playLand();
    if (!this.quality.ambient) return;
    const x = xAtF(r.n);
    const y = r.y / SUB;
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      this.renderer.particles.add(P_PUFF, x + side * 10, y - r.dir * 3, 90 + side * (60 + Math.random() * 110), -r.dir * (10 + Math.random() * 45), 8 + Math.random() * 9, 0.28 + Math.random() * 0.22);
    }
  }

  private burst(crash: boolean): void {
    const x = xAtF(this.runner.n);
    const y = Math.max(-230, Math.min(230, this.curC));
    const count = this.quality.ambient ? 26 : 10;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const v = 130 + Math.random() * 260;
      const kind = i % 3 === 0 ? P_PUFF : P_SPARK;
      this.renderer.particles.add(kind, x + (crash ? 14 : 0), y, Math.cos(a) * v, Math.sin(a) * v, kind === P_PUFF ? 18 : 5, 0.4 + Math.random() * 0.4, i % 2);
    }
  }

  // --------------------------------------------------------------------- loop

  private tick = (stamp: number): void => {
    requestAnimationFrame(this.tick);
    // Algunos navegadores pasan un `stamp` apenas distinto de performance.now().
    const now = Math.max(stamp, this.lastFrame);
    const gap = now - this.lastFrame;
    this.lastFrame = now;
    if (!this.room && gap > HITCH_MS) {
      this.startAt += gap - 16;
      this.countdownAt += gap - 16;
    }
    this.advance(now);
    this.compose(now, Math.min(gap / 1000, 0.1));
    this.renderer.draw(this.frame);
    this.quality.frame(gap);
  };

  /** Arma lo que se ve en este cuadro: el gato interpolado, la camara y los rivales. */
  private compose(now: number, dt: number): void {
    const f = this.frame;
    const me = f.me;
    f.time = now / 1000;
    if (this.state === "playing") {
      // Se dibuja entre el paso anterior y el actual: fluido a cualquier frecuencia.
      const t = Math.max(0, Math.min(1, (now - this.startAt) * STEPS_PER_MS - this.runner.n));
      me.n = Math.max(0, this.runner.n - 1 + t);
      me.cy = this.prevC + (this.curC - this.prevC) * t;
      this.worldN = me.n;
    } else if (this.state === "dead") {
      me.n = this.runner.n;
      me.cy = this.curC;
      me.deadFor += dt;
      this.worldN += dt * STEPS_PER_SEC;
    } else if (this.state === "ready" || this.resumeStep < 0) {
      me.n = 0;
      me.cy = this.curC;
      this.worldN = 0;
    }

    const running = this.state === "playing" || this.state === "countdown";
    if (this.room) this.rivals.update(now, dt, running ? me.n : -1, this.worldN);
    f.rivalCount = this.rivals.count;

    let focusN = me.n;
    let focus = "me";
    if (this.state === "dead" && this.room && me.deadFor > 1.1) {
      const lead = this.rivals.leader();
      if (lead) {
        focusN = lead.n;
        focus = lead.name;
        this.worldN = lead.n;
      } else if (this.camFocus !== "" && this.camFocus !== "me") focus = "nadie";
    }
    this.moveCamera(focusN, focus, dt);
    f.n = this.worldN;

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const a = 7 * (this.shake / SHAKE_S);
      f.shakeX = Math.sin(now * 0.09) * a;
      f.shakeY = Math.cos(now * 0.117) * a;
    } else f.shakeX = f.shakeY = 0;

    this.renderer.particles.update(dt);
    if (this.quality.ambient && !this.reduced && now > this.nextMote) {
      this.nextMote = now + 170;
      const warm = Math.random();
      this.renderer.particles.add(P_MOTE, f.camX + Math.random() * this.renderer.viewW * 1.3, -130 + warm * 260, -12 - Math.random() * 20, warm > 0.5 ? -14 : 12, 2 + Math.random() * 1.6, 2.6);
    }
  }

  /** Sigue al foco. Al cambiar de gato no salta: arrastra la diferencia y la afloja. */
  private moveCamera(n: number, focus: string, dt: number): void {
    const f = this.frame;
    if (focus === "nadie") return;
    const target = xAtF(n) - this.renderer.viewW * this.renderer.catAt;
    if (focus !== this.camFocus) {
      this.camOffset = this.camFocus === "" ? 0 : f.camX - target;
      this.camFocus = focus;
    }
    this.camOffset -= this.camOffset * Math.min(1, dt * 3.5);
    f.camX = target + this.camOffset;
  }

  private resize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  dispose(): void {
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.input.dispose();
    if (this.netTimer !== null) clearInterval(this.netTimer);
    this.channel?.dispose();
  }
}
