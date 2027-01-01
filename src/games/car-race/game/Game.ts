import { getNickname } from "../../../shared/nickname";
import { fetchRoomState, sanitizeCode } from "../../../shared/room/api";
import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { clearRoomRun, loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import { isGameServerConfigured, resolveGameServerUrl } from "../../../shared/server-status";
import { getSupabase } from "../../../shared/supabase";
import {
  CAMERA_KEY,
  MAX_CATCH_UP,
  NET_IDLE_MS,
  NET_SEND_MS,
  NET_SEND_SERVER_MS,
  STEP_DT,
  bestKey,
  colorFor,
  formatRaceTime,
  hashStr,
  wrapAngle,
} from "./constants";
import { Controls } from "./Controls";
import { Ghost, GhostRecorder } from "./Ghost";
import { Hud, type StartInfo, type TrackCard } from "./Hud";
import { MapVote } from "./MapVote";
import { buildObstacles } from "./obstacles";
import { RaceChannel } from "./RaceChannel";
import { RaceSim } from "./RaceSim";
import { RaceSocket } from "./RaceSocket";
import type { RaceLink, RacePayload } from "./RaceTransport";
import { Remotes } from "./Remotes";
import type { CameraMode } from "./render/Camera";
import { LEVEL_COLORS } from "./render/Particles";
import { Renderer, type Frame } from "./render/Renderer";
import { EngineSound, SoundEffects } from "./SoundEffects";
import { TRACK_DEFS, buildTrack, trackPreview } from "./tracks";

type State = "loading" | "mapvote" | "ready" | "countdown" | "racing" | "finished";

/**
 * Carrera en curso persistida en sala, para sobrevivir un F5 (ver roomRun.ts).
 * No se guarda la posicion del auto: al retomar vuelve a la grilla y hay que
 * rehacer los sectores de la vuelta. Lo que NO se reinicia es el cronometro:
 * `startEpoch` es un instante de reloj de pared, asi que recargar cuesta el tiempo
 * real que tardo. Sin esto, recargar reiniciaba el reloj y mejoraba el tiempo
 * reportado, porque el ranking es `direction: "lower"`.
 */
interface SavedRun {
  trackIdx: number;
  lap: number;
  startEpoch: number;
}

const COUNTDOWN_SEC = 3;
/** Despues de la meta, lo que se aprieta sigue siendo de la carrera: no reinicia. */
const FINISH_LOCK_MS = 900;
/** px/s a km/h del velocimetro (el tope sin turbo da 235). */
const KMH = 0.5;
/** Velocidad del paseo de camara del menu (px/s). */
const TOUR_SPEED = 150;
/** Lo que se puede mover un dedo sin dejar de ser un toque. */
const TAP_SLOP = 12;

export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hud: Hud;
  private readonly controls: Controls;
  private readonly renderer = new Renderer();
  private readonly engine = new EngineSound();
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;
  private readonly roomCode: string | null;
  private readonly me: string;
  private readonly cards: TrackCard[];

  private sim!: RaceSim;
  private trackIdx = 0;
  private state: State = "loading";

  private readonly remotes = new Remotes();
  private link: RaceLink | null = null;
  private vote: MapVote | null = null;
  private roomSeed = 0;
  /** Timer del heartbeat de posicion (fuera del rAF, ver `heartbeat`). */
  private netTimer: ReturnType<typeof setInterval> | null = null;
  /** Ultimo snapshot realmente emitido, para no repetir uno igual. */
  private lastSent: RacePayload | null = null;
  private lastSentAt = 0;

  private countdownLeft = 0;
  private startTime = 0;
  /** Instante de largada en reloj de pared (epoch), para el resume tras un F5. */
  private startEpoch = 0;
  private finalMs = 0;
  private finishedAt = 0;
  private best = 0;
  /** Resultado de la ultima carrera, para reponer su ranking al volver a el. */
  private lastResult: { trackId: string; ms: number } | null = null;

  private readonly recorder = new GhostRecorder();
  private ghost: Ghost | null = null;

  private lastTime = 0;
  /** Tiempo real todavia sin simular (siempre menos de un paso al dibujar). */
  private pending = 0;
  private prevX = 0;
  private prevY = 0;
  private prevAngle = 0;
  private flame = 0;
  private flameColor = "#9fe8ff";
  private wrongWay = 0;
  private scrapeTimer = 0;
  private tourS = 0;
  private readonly tour = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };
  private readonly frame: Frame;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;

    this.me = getNickname() ?? "yo";
    this.cards = TRACK_DEFS.map((_, i) => trackPreview(i));
    this.hud = new Hud(
      container,
      () => this.onAction(),
      () => this.toggleCamera(),
    );
    this.controls = new Controls(container);
    this.frame = {
      me: {
        x: 0,
        y: 0,
        angle: 0,
        vx: 0,
        vy: 0,
        speed: 0,
        slip: 0,
        level: 0,
        drifting: false,
        steer: 0,
        braking: false,
        flame: 0,
        flameColor: this.flameColor,
        lights: 1,
      },
      color: colorFor(this.me),
      remotes: this.remotes.list,
      ghost: null,
      draft: 0,
      draftFrom: null,
      tour: null,
    };

    const rawCode = new URLSearchParams(window.location.search).get("room");
    this.roomCode = rawCode ? sanitizeCode(rawCode) : null;
    this.room = initRoomMode("car-race", { getScore: () => Math.round(this.elapsedMs()) });

    if (this.room) {
      container.classList.add("in-room");
      this.renderer.topInset = 34;
    }

    // Selector de circuito: solo en modo solo (en sala se vota).
    if (!this.room) this.hud.buildMapSelector(this.cards, (idx) => this.onSelectMap(idx));

    this.bindInput(container);
    window.addEventListener("pagehide", (e) => {
      // `persisted` = la pagina se va al bfcache y puede volver viva: ahi no se toca
      // nada, solo se suelta el enlace cuando se descarta de verdad.
      if (!e.persisted) this.dispose();
    });
    this.resize();
    window.addEventListener("resize", () => this.resize());

    void this.boot();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.tick(t));
  }

  // ---------- Entrada ----------

  private bindInput(container: HTMLElement): void {
    window.addEventListener("keydown", (e) => {
      // Escribir el nombre en el ranking no maneja, y Enter o Espacio sobre un boton
      // enfocado del menu son ese boton (elegir circuito), no largar.
      const el = e.target instanceof Element ? e.target : null;
      const driving = this.state === "racing" || this.state === "countdown";
      if (el?.closest("input, textarea") || (!driving && el?.closest("button, a"))) return;
      if (this.controls.key(e.code, true)) e.preventDefault();
      else if (e.key === "Enter" && !e.repeat) this.onAction();
      else if (e.code === "KeyC" && !e.repeat) this.toggleCamera();
    });
    window.addEventListener("keyup", (e) => {
      this.controls.key(e.code, false);
    });

    // El toque de arranque va sobre el container (el overlay tapa al canvas) y se
    // ignoran los botones, que ya tienen su handler. Cuenta al LEVANTAR el dedo y solo
    // si no se movio: el menu se desplaza en el celular y arrastrar no es largar.
    let tap: { id: number; x: number; y: number } | null = null;
    container.addEventListener("pointerdown", (e) => {
      const onControl = (e.target as HTMLElement).closest("button, a, input, .pad");
      tap = onControl ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    container.addEventListener("pointerup", (e) => {
      if (tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < TAP_SLOP) this.onAction();
      tap = null;
    });
    container.addEventListener("pointercancel", () => (tap = null));
  }

  private toggleCamera(): void {
    const mode: CameraMode = this.renderer.camera.mode === "chase" ? "north" : "chase";
    localStorage.setItem(CAMERA_KEY, mode);
    this.applyCamera();
  }

  /** Sin preferencia guardada: en pantalla parada la pista gira, acostada no. */
  private applyCamera(): void {
    const saved = localStorage.getItem(CAMERA_KEY);
    const upright = window.innerHeight > window.innerWidth;
    const mode: CameraMode = saved === "chase" || saved === "north" ? saved : upright ? "chase" : "north";
    this.renderer.camera.mode = mode;
    this.hud.setCamera(mode);
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.applyCamera();
    this.renderer.resize(w, h, dpr);
  }

  // ---------- Arranque y sala ----------

  /**
   * Abre el enlace de sala. Con game server configurado va por el (namespace
   * `/carrace`); si no, cae al broadcast de Supabase. La decision es por
   * CONFIGURACION y no en runtime a proposito: la env es la misma para todos los
   * clientes del deploy, asi que todos coinciden en el mismo transporte. Caer al
   * otro porque a este cliente le fallo la conexion partiria la sala en dos
   * grupos que no se ven — un bug mudo, peor que quedarse sin rivales en pantalla.
   * Ver [RaceTransport](RaceTransport.ts).
   */
  private async openLink(round: number, roster: string[]): Promise<{ link: RaceLink; sendMs: number }> {
    const url = isGameServerConfigured() ? await resolveGameServerUrl() : null;
    if (!url) return { link: new RaceChannel(this.roomCode!, round), sendMs: NET_SEND_MS };
    const socket = new RaceSocket(url, this.roomCode!, this.me, roster, round);
    await socket.connect();
    return { link: socket, sendMs: NET_SEND_SERVER_MS };
  }

  private async boot(): Promise<void> {
    if (this.roomCode && getSupabase()) {
      await this.bootRoom(this.roomCode);
      return;
    }
    this.setupTrack(Math.floor(Math.random() * TRACK_DEFS.length));
    if (this.room) return;
    this.state = "ready";
    this.hud.showStart(this.startInfo());
    this.hud.setSelectedMap(this.trackIdx);
    this.hud.showRankingReadonly("car-race", this.track.def.id);
  }

  private async bootRoom(code: string): Promise<void> {
    const state = await fetchRoomState(code);
    const round = state?.room.current_round ?? 0;
    // Seed determinista de sala: mismas obras y mismo circuito por defecto para todos.
    const seed = (this.roomSeed = hashStr(`${code}:${round}`));
    const fallback = seed % TRACK_DEFS.length;
    this.vote = new MapVote({
      tracks: TRACK_DEFS.length,
      me: this.me,
      isHost: !!state && state.room.host === this.me,
      players: state?.players.length ?? 1,
      seed,
      fallback,
      onDecided: (idx) => {
        this.setupTrack(idx);
        this.beginCountdown();
      },
    });

    const { link, sendMs } = await this.openLink(round, state?.players ?? []);
    this.link = this.vote.link = link;
    link.onVote((v) => this.vote?.receive(v.p, v.m));
    link.onMap((m) => this.vote?.announce(m.m));
    link.onPos((p) => {
      if (p.p !== this.me) this.remotes.receive(p);
    });
    // Heartbeat por timer, no por rAF: una pestania de fondo lo frena y el auto
    // desaparece de la pantalla del resto.
    this.netTimer = setInterval(() => this.heartbeat(), sendMs);

    // La carrera (empezando por la votacion) no arranca hasta que la sala pasa a
    // 'playing': antes esta el briefing, cubierto por el overlay de RoomMode. El estado
    // 'loading' deja el circuito por defecto de fondo sin correr nada.
    this.setupTrack(fallback);
    this.state = "loading";
  }

  private startMapVote(): void {
    this.state = "mapvote";
    this.hud.showMapVote(this.cards, (idx) => {
      this.vote?.cast(idx);
      this.refreshVote();
    });
    this.refreshVote();
    this.vote?.start();
  }

  private refreshVote(): void {
    const v = this.vote;
    if (!v) return;
    const info = v.mine === null ? "Elegí un circuito" : `Votaste ${TRACK_DEFS[v.mine].name}`;
    this.hud.updateMapVote(v.counts(), v.mine ?? -1, `${info} · ${v.secondsLeft} s`);
  }

  /**
   * Retoma la carrera guardada de esta ronda tras un reload. El auto vuelve a la
   * grilla y los sectores de la vuelta en curso se rehacen, pero el reloj arranca
   * donde estaba: `startTime` se retrasa por el tiempo real ya corrido, asi
   * recargar no lo reinicia (seria ventaja: el ranking es "lower").
   */
  private resumeSavedRun(): boolean {
    const s = loadRoomRun<SavedRun>(this.room!, "car-race");
    if (!s || !Number.isFinite(s.trackIdx) || !Number.isFinite(s.startEpoch)) return false;
    if (!Number.isFinite(s.lap) || s.lap < 0) return false;
    if (s.trackIdx < 0 || s.trackIdx >= TRACK_DEFS.length) return false;

    this.vote?.skip();
    // setupTrack -> placeAtGrid ya deja el auto en la grilla con la vuelta en 0 y `s`
    // justo antes de la meta (no pisar ese valor: en 0 no se detectaria el cruce).
    // Solo hay que restaurar la vuelta.
    this.setupTrack(s.trackIdx);
    if (s.lap >= this.track.def.laps) return false; // ya deberia haber reportado

    this.sim.lap = s.lap;
    this.startEpoch = s.startEpoch;
    this.startTime = performance.now() - (Date.now() - s.startEpoch);
    this.state = "racing";
    this.hud.hideOverlay();
    this.hud.setLap(s.lap + 1, this.track.def.laps);
    return true;
  }

  /** Snapshot de la carrera. No hace nada fuera de sala. */
  private saveRun(startEpoch = this.startEpoch): void {
    if (!this.room) return;
    this.startEpoch = startEpoch;
    const data: SavedRun = { trackIdx: this.trackIdx, lap: this.sim.lap, startEpoch };
    saveRoomRun(this.room, "car-race", data);
  }

  // ---------- Circuito ----------

  private get track() {
    return this.sim.track;
  }

  /**
   * Arma circuito y obstaculos. En sala las obras y flechas salen de la ronda; en
   * solo son SIEMPRE las mismas por circuito: si cambiaran en cada carrera, ni el
   * fantasma ni el ranking compararian lo mismo.
   */
  private setupTrack(idx: number): void {
    this.trackIdx = idx;
    const track = buildTrack(idx);
    const seed = this.room ? `obs:${this.roomSeed}` : `solo:${track.def.id}`;
    const obstacles = buildObstacles(track, hashStr(seed));
    this.sim = new RaceSim(track, obstacles);
    this.renderer.setTrack(track, obstacles);
    this.tourS = 0;

    const id = track.def.id;
    this.best = Number(localStorage.getItem(bestKey(id))) || 0;
    this.ghost = this.room ? null : Ghost.load(id);
    this.hud.setTrack(track.def.name, track.theme.name, track.theme.accent);
    this.placeAtGrid();
  }

  private placeAtGrid(): void {
    this.sim.placeAtGrid((hashStr(this.me) % 5) - 2);
    this.recorder.reset();
    this.pending = 0;
    this.rememberPose();
    this.flame = this.wrongWay = 0;
    this.renderer.effects.clear();
    this.renderer.camera.snap();
    this.hud.setLap(1, this.track.def.laps);
    this.hud.setTime(formatRaceTime(0));
    this.hud.setReference(this.best > 0 ? `Récord ${formatRaceTime(this.best)}` : "");
    this.hud.setSpeed(0, false);
    this.hud.setCharge(0, 0);
    this.hud.setStatus(null);
    this.hud.hideDelta();
  }

  private startInfo(): StartInfo {
    const { def, theme } = this.track;
    return {
      track: def.name,
      place: theme.name,
      laps: def.laps,
      best: this.best > 0 ? formatRaceTime(this.best) : "Sin tiempo",
    };
  }

  private onSelectMap(idx: number): void {
    if (this.room || (this.state !== "ready" && this.state !== "finished")) return;
    if (idx !== this.trackIdx) this.setupTrack(idx);
    this.state = "ready";
    const info = this.startInfo();
    this.hud.setSelectedMap(idx);
    // El ranking sigue al circuito elegido. Si es el que acabo de correr, se muestra
    // con el puntaje logrado (formulario de nombre); si no, solo lectura.
    if (this.lastResult?.trackId === this.track.def.id) {
      this.hud.showRanking("car-race", this.lastResult.ms, this.track.def.id);
    } else {
      this.hud.showStart(info);
      this.hud.showRankingReadonly("car-race", this.track.def.id);
    }
  }

  // ---------- Carrera ----------

  private onAction(): void {
    // En modo sala se corre una sola carrera por ronda: sin reintento.
    if (this.room) return;
    if (this.state !== "ready" && this.state !== "finished") return;
    if (performance.now() - this.finishedAt < FINISH_LOCK_MS) return;
    this.placeAtGrid();
    this.beginCountdown();
  }

  private beginCountdown(): void {
    this.state = "countdown";
    this.countdownLeft = COUNTDOWN_SEC;
    this.lastResult = null;
    this.lastSent = null; // arranca de cero: el keepalive no debe callar la largada
    this.hud.hideOverlay();
  }

  private go(now: number): void {
    this.state = "racing";
    this.startTime = now;
    this.pending = 0;
    this.saveRun(Date.now());
    if (this.hud.showCountdown("¡YA!")) SoundEffects.playCountdownTick();
    window.setTimeout(() => this.hud.hideCountdown(), 700);
  }

  private elapsedMs(): number {
    if (this.state === "racing") return performance.now() - this.startTime;
    if (this.state === "finished") return this.finalMs;
    return 0;
  }

  private tick(now: number): void {
    const real = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    // Se simula hasta MAX_CATCH_UP; el cronometro es reloj de pared y cobra el resto.
    const dt = Math.min(real, MAX_CATCH_UP);
    if (this.sim) {
      this.update(dt, now);
      this.fillFrame();
      this.renderer.draw(this.ctx, this.frame, dt);
    }
    requestAnimationFrame((t) => this.tick(t));
  }

  private update(dt: number, now: number): void {
    switch (this.state) {
      case "loading":
        // Un F5 vuelve a caer aca con la sala todavia en 'playing'. Si esta carrera ya
        // estaba corriendo se retoma: la votacion de circuito ya paso.
        if (this.room?.status() === "playing" && !this.resumeSavedRun()) this.startMapVote();
        this.advanceTour(dt);
        return;
      case "mapvote":
        this.refreshVote();
        this.vote?.tick();
        this.advanceTour(dt);
        return;
      case "ready":
        this.advanceTour(dt);
        return;
      case "countdown":
        this.remotes.update(dt);
        this.countdownLeft -= dt;
        if (this.countdownLeft <= 0) this.go(now);
        else if (this.hud.showCountdown(String(Math.ceil(this.countdownLeft)))) SoundEffects.playCountdownTick();
        return;
      case "racing":
      case "finished":
        this.remotes.update(dt);
        this.simulate(dt, now);
        this.updateBoard(dt, now);
    }
  }

  private rememberPose(): void {
    const { car } = this.sim;
    this.prevX = car.x;
    this.prevY = car.y;
    this.prevAngle = car.angle;
  }

  /** Corre los pasos fijos que entran en el tiempo de este cuadro. */
  private simulate(dt: number, now: number): void {
    this.pending += dt;
    const input = this.controls.read();
    while (this.pending >= STEP_DT) {
      this.pending -= STEP_DT;
      this.rememberPose();
      if (this.state === "finished") {
        this.sim.coast();
        continue;
      }
      if (this.room) this.remotes.updateDraft(this.sim.car, this.sim.s, STEP_DT);
      const { car } = this.sim;
      this.recorder.step(car.x, car.y, car.angle);
      this.sim.step(input, this.remotes.draft);
      this.handleEvents(now);
    }
  }

  /** Sonido, particulas, parciales y vueltas de lo que paso en el ultimo paso. */
  private handleEvents(now: number): void {
    const { car, events: ev } = this.sim;
    const { particles } = this.renderer.effects;
    if (ev.scraping) {
      this.scrapeTimer = 0.07;
      const strong = ev.hit > 0;
      if (strong || Math.random() < 0.4) {
        particles.scrape(ev.hitX + Math.cos(car.angle) * 12, ev.hitY + Math.sin(car.angle) * 12, ev.hitNx, ev.hitNy, car.vx, car.vy, strong ? 6 + Math.round(ev.hit / 22) : 1);
      }
      if (strong) {
        SoundEffects.playHit(ev.hit);
        this.renderer.camera.hit(Math.min(1, 0.25 + ev.hit / 380));
      }
      if (ev.lostDrift) SoundEffects.playLost();
    }
    if (ev.levelUp > 0) {
      SoundEffects.playCharge(ev.levelUp);
      particles.burst(ev.levelUp, car.x - Math.cos(car.angle) * 30, car.y - Math.sin(car.angle) * 30, 6 + ev.levelUp * 3);
    }
    if (ev.turbo > 0) {
      SoundEffects.playTurbo(ev.turbo);
      this.flameColor = LEVEL_COLORS[ev.turbo - 1];
      particles.burst(ev.turbo, car.x - Math.cos(car.angle) * 30, car.y - Math.sin(car.angle) * 30, 8 + ev.turbo * 5);
    }
    if (ev.boostPad) {
      SoundEffects.playBoostPad();
      this.flameColor = this.track.theme.accent;
    }
    if (ev.split) this.onSplit(now - this.startTime - (this.pending + ev.overshoot * STEP_DT) * 1000, ev.lapDone);
  }

  /** Cierre de sector o de vuelta. `ms` es el instante exacto del cruce. */
  private onSplit(ms: number, lapDone: boolean): void {
    const mine = this.recorder.splits;
    mine.push(ms);
    const ref = this.ghost?.splits[mine.length - 1];
    const diff = ref === undefined ? null : ms - ref;
    if (diff !== null) this.hud.showDelta(diff);

    if (lapDone && this.sim.finished) {
      this.finishRace(ms);
    } else if (lapDone) {
      this.saveRun(); // la vuelta ganada tiene que sobrevivir un F5
      SoundEffects.playLap();
    } else {
      SoundEffects.playSplit(diff === null ? null : diff <= 0);
    }
  }

  private finishRace(ms: number): void {
    this.finalMs = ms;
    this.state = "finished";
    this.finishedAt = performance.now();
    this.remotes.draft = 0;
    SoundEffects.playFinish();
    // Aviso inmediato de llegada al resto de la sala.
    this.emitPos();

    const score = Math.round(ms);
    const { id, name } = this.track.def;
    if (this.room) {
      // La carrera de la ronda termino: un reload ya no debe retomarla.
      clearRoomRun(this.room, "car-race");
      this.room.reportScore(score, { variant: id });
      return;
    }

    const isRecord = this.best === 0 || score < this.best;
    if (isRecord) {
      this.best = score;
      localStorage.setItem(bestKey(id), String(score));
      this.recorder.save(id, score);
      this.ghost = Ghost.load(id);
    }
    this.hud.showGameOver(formatRaceTime(score), formatRaceTime(this.best), isRecord, true, name);
    this.lastResult = { trackId: id, ms: score };
    this.hud.showRanking("car-race", score, id);
  }

  // ---------- Tablero y cuadro ----------

  private updateBoard(dt: number, now: number): void {
    const { hud, sim, remotes } = this;
    const { car } = sim;
    const laps = this.track.def.laps;
    const racing = this.state === "racing";
    hud.setTime(formatRaceTime(racing ? now - this.startTime : this.finalMs));
    hud.setLap(sim.lap + 1, laps);
    hud.setSpeed(Math.round(Math.hypot(car.vx, car.vy) * KMH), car.boosting);
    hud.setCharge(car.chargeLevel, car.level);
    this.controls.setCharge(car.chargeLevel / 3, car.level);

    const back = Math.cos(wrapAngle(Math.atan2(car.vy, car.vx) - sim.proj.angle)) < -0.3;
    this.wrongWay = racing && back && car.speed > 80 ? this.wrongWay + dt : 0;
    if (this.wrongWay > 0.7) hud.setStatus("CONTRAMANO", true);
    else hud.setStatus(remotes.draft > 0.35 ? "REBUFO" : null);

    if (remotes.list.length > 0) {
      // El progreso propio se compara REDONDEADO igual que el que viaja por la red:
      // con precision total contra el ajeno redondeado, un empate en la grilla se
      // rompia para el lado equivocado en los dos clientes a la vez.
      const total = racing ? sim.lap + Number(sim.s.toFixed(4)) : laps;
      hud.setPos(`${remotes.rank(total, laps)}/${remotes.list.length + 1}`);
    } else {
      hud.setPos(null);
    }

    this.flame += ((car.boosting && racing ? 1 : 0) - this.flame) * (1 - Math.exp(-(car.boosting ? 20 : 6) * dt));
    this.scrapeTimer -= dt;
    if (racing && !document.hidden) {
      this.engine.update(car.speed, !car.braking, car.slip, this.scrapeTimer > 0, Math.max(car.boosting ? 1 : 0, remotes.draft * 0.7));
    } else {
      this.engine.stop();
    }
  }

  private advanceTour(dt: number): void {
    const t = this.track;
    this.tourS = (this.tourS + (TOUR_SPEED * dt) / t.total) % 1;
    const p = t.pointAt(this.tourS, this.tour);
    this.tour.vx = Math.cos(p.angle) * TOUR_SPEED;
    this.tour.vy = Math.sin(p.angle) * TOUR_SPEED;
  }

  /** Estado a dibujar: el auto va interpolado entre los dos ultimos pasos. */
  private fillFrame(): void {
    const { car } = this.sim;
    const f = this.frame;
    const a = Math.min(1, this.pending / STEP_DT);
    const m = f.me;
    m.x = this.prevX + (car.x - this.prevX) * a;
    m.y = this.prevY + (car.y - this.prevY) * a;
    m.angle = this.prevAngle + wrapAngle(car.angle - this.prevAngle) * a;
    m.vx = car.vx;
    m.vy = car.vy;
    m.speed = car.speed;
    m.slip = car.slip;
    m.level = car.level;
    m.drifting = car.drifting;
    m.steer = car.steer;
    m.braking = car.braking && this.state !== "countdown";
    m.flame = this.flame;
    m.flameColor = this.flameColor;
    f.draft = this.remotes.draft;
    f.draftFrom = this.remotes.draftFrom;
    f.ghost = this.state === "racing" && this.ghost ? this.ghost.at(this.lastTime - this.startTime) : null;
    f.tour = this.state === "loading" || this.state === "mapvote" || this.state === "ready" ? this.tour : null;
  }

  // ---------- Red ----------

  /**
   * Heartbeat de posicion. Corre sobre `setInterval` y no sobre el loop de
   * `requestAnimationFrame` a proposito: el navegador frena el rAF en pestanias
   * de fondo, asi que un jugador con la pestania detras dejaba de emitir y
   * desaparecia de la pantalla de todos al vencer `REMOTE_STALE_MS`.
   */
  private heartbeat(): void {
    if (this.state === "racing" || this.state === "countdown" || this.state === "finished") this.emitPos();
  }

  private emitPos(): void {
    if (!this.link) return;
    const { car } = this.sim;
    const payload: RacePayload = {
      p: this.me,
      x: Math.round(car.x),
      y: Math.round(car.y),
      a: Number(wrapAngle(car.angle).toFixed(3)),
      l: this.sim.lap,
      s: Number(this.sim.s.toFixed(4)),
      f: this.state === "finished",
    };

    // Un auto quieto (en el countdown, o ya terminado) no necesita repetir el
    // mismo snapshot 10 veces por segundo: baja a un keepalive. Con la sala
    // llena esto es la diferencia entre rozar el tope de mensajes/s y no.
    const now = Date.now();
    const last = this.lastSent;
    const same =
      last !== null &&
      last.x === payload.x &&
      last.y === payload.y &&
      last.a === payload.a &&
      last.l === payload.l &&
      last.f === payload.f;
    if (same && now - this.lastSentAt < NET_IDLE_MS) return;

    this.lastSent = payload;
    this.lastSentAt = now;
    this.link.send(payload);
  }

  private dispose(): void {
    if (this.netTimer !== null) clearInterval(this.netTimer);
    this.netTimer = null;
    this.link?.dispose();
    this.engine.stop();
  }
}
