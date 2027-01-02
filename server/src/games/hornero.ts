import type { Server } from "socket.io";
import type { HrInit, HrPhase, HrSnap, HrState } from "../protocol.js";
import { GameRoom, registerGame, type RoomSim } from "../rooms.js";
import { COLS, HIT_DIST, ROWS, TRAP_TIME } from "./hornero/constants.js";
import { LEVELS } from "./hornero/levels.js";
import { FOE_KINDS, FOE_MODES, FOOD_KINDS, MUD, POWER_KINDS, World } from "./hornero/World.js";

/**
 * Hornero en sala: todos en el MISMO mapa, Don Overo persiguiendo a uno por vez, y al
 * que lo toca un bicho queda afuera. Limpio el patio, los que siguen pasan al siguiente.
 *
 * Hibrido, como Derrumbe:
 *  - El barro, la comida y los bichos son estado compartido: los corre este sim con la
 *    misma clase `World` del cliente (copia literal, ver scripts/sync-hornero.sh).
 *  - Cada cliente mueve su hornero sin esperar al server y juzga su propio choque contra
 *    lo que ve en su pantalla. Asi la latencia no mata a nadie por algo que no vio.
 *  - Red de seguridad: con un bicho encima durante `STUCK_MS` se lo saca igual. Cubre a
 *    la pestaña en segundo plano y al desconectado, que no van a declarar su choque.
 */

const MAX_SEATS = 8;
const STEP = 1 / 60;
/** Un snapshot cada tres pasos: 20 Hz exactos sobre el reloj de la simulacion. */
const SNAP_STEPS = 3;
const PREROLL_MS = 3000;
const START_GRACE_MS = 8000;
const MATCH_MAX_S = 180;
/** Lo que se festeja un patio limpio antes de cambiar de mapa. */
const CLEAR_S = 1.8;
/** El ultimo en pie sigue este rato: asi siempre suma mas que el segundo. */
const LAP_S = 4;
const STUCK_MS = 700;
const DISCONNECT_KILL_MS = 10_000;
/** En el mapa compartido el dia es mas corto y Don Overo se va enojando. */
const DAY_S = 75;
const RAGE_PER_S = 0.03;
const RAGE_MAX = 3.1;
/** El puntaje es sobre todo aguantar: diez segundos valen como 25 comidas. */
const POINTS_PER_S = 50;
const POINTS_PER_FOOD = 20;
const ACT_COOLDOWN_MS = 90;
const ACT_REACH = 1.6;

interface Seat {
  nickname: string;
  alive: boolean;
  /** Segundos aguantados (se congela al quedar afuera). */
  time: number;
  stuckMs: number;
  goneAt: number;
  actAt: number;
}

export class HorneroSim implements RoomSim {
  private readonly room: GameRoom;
  private round = -1;
  private phase: HrPhase = "waiting";
  private seats: Seat[] = [];
  private world: World | null = null;
  private seed = 1;
  private shift = 0;
  private starters = 0;
  private launchAt = 0;
  private elapsed = 0;
  private clearT = 0;
  private lapT = 0;
  private acc = 0;
  private steps = 0;
  private lastTick = 0;
  private lastState = 0;
  private loop: ReturnType<typeof setInterval> | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(room: GameRoom) {
    this.room = room;
  }

  join(nickname: string, roster: string[], meta?: unknown): void {
    const round = Math.trunc(num(meta, "round") ?? 0);
    // El GameRoom puede sobrevivir a la ronda anterior: una mas nueva la tira.
    if (round > this.round) {
      this.round = round;
      this.reset(roster);
    }
    if (round !== this.round || !this.world) return;
    const index = this.seats.findIndex((s) => s.nickname === nickname);
    if (index >= 0) this.seats[index].goneAt = 0;
    const bird = this.world.birds[index];
    const init: HrInit = {
      seat: index,
      seats: this.seats.map((s) => s.nickname),
      seed: this.seed,
      shift: this.shift,
      level: this.world.level,
      x: bird?.x ?? 0,
      y: bird?.y ?? 0,
      ...this.state(),
    };
    this.room.emitTo(nickname, "hr:init", init);
    this.broadcastState();
    if (this.phase !== "waiting") return;
    if (!this.startTimer) this.startTimer = setTimeout(() => this.launch(), START_GRACE_MS);
    if (this.seats.length > 0 && this.seats.every((s) => this.room.isConnected(s.nickname))) this.launch();
  }

  leave(nickname: string): void {
    const seat = this.seats.find((s) => s.nickname === nickname);
    if (seat) seat.goneAt = Date.now();
    this.broadcastState();
  }

  message(nickname: string, event: string, payload: unknown): void {
    const index = this.seats.findIndex((s) => s.nickname === nickname);
    const seat = this.seats[index];
    if (!seat || !seat.alive || !this.world || this.phase !== "playing") return;
    if (event === "hr:dead") {
      this.kill(index);
      return;
    }
    const x = num(payload, "x");
    const y = num(payload, "y");
    const d = num(payload, "d");
    if (x === null || y === null || d === null) return;
    const dir = Math.trunc(d) & 3;
    if (event === "hr:pos") {
      // De una foto del mapa anterior: todavia no se entero del cambio.
      if (num(payload, "l") !== this.world.level) return;
      this.world.placeBird(index, clamp(x, 0, COLS - 1), clamp(y, 0, ROWS - 1), dir);
    } else if (event === "hr:act") {
      if (num(payload, "l") !== this.world.level) return;
      const now = Date.now();
      const bird = this.world.birds[index];
      const cx = Math.trunc(clamp(x, 0, COLS - 1));
      const cy = Math.trunc(clamp(y, 0, ROWS - 1));
      if (now - seat.actAt < ACT_COOLDOWN_MS || Math.hypot(bird.px - cx, bird.py - cy) > ACT_REACH) return;
      seat.actAt = now;
      this.world.workFrom(cx, cy, dir);
    }
  }

  dispose(): void {
    if (this.loop) clearInterval(this.loop);
    if (this.startTimer) clearTimeout(this.startTimer);
    this.loop = null;
    this.startTimer = null;
  }

  // ---------- Ciclo ----------

  private reset(roster: string[]): void {
    this.dispose();
    this.phase = "waiting";
    this.seats = roster.slice(0, MAX_SEATS).map((nickname) => ({ nickname, alive: true, time: 0, stuckMs: 0, goneAt: 0, actAt: 0 }));
    this.seed = 1 + Math.floor(Math.random() * 1e9);
    // Los mapas van de mas facil a mas dificil: se arranca en la primera mitad.
    this.shift = Math.floor(Math.random() * (LEVELS.length / 2));
    this.world = this.seats.length > 0 ? new World(this.seed, this.seats.length, 0, "server", this.shift) : null;
    if (this.world) this.world.timeLeft = DAY_S;
    this.elapsed = 0;
    this.clearT = 0;
    this.lapT = 0;
    this.acc = 0;
    this.steps = 0;
  }

  private launch(): void {
    if (this.phase !== "waiting" || !this.world) return;
    if (this.startTimer) clearTimeout(this.startTimer);
    this.startTimer = null;
    this.seats.forEach((s, i) => {
      if (this.room.isConnected(s.nickname)) return;
      s.alive = false;
      this.world!.birds[i].deadT = Infinity;
    });
    this.starters = this.alive();
    this.phase = "preroll";
    this.launchAt = Date.now() + PREROLL_MS;
    this.lastTick = Date.now();
    this.loop = setInterval(() => this.tick(), 15);
    this.broadcastState();
  }

  private tick(): void {
    const now = Date.now();
    if (this.phase === "preroll") {
      if (now < this.launchAt) return;
      this.phase = "playing";
      this.lastTick = now;
      this.broadcastState();
    }
    if (this.phase !== "playing") return;
    this.acc += Math.min(0.25, (now - this.lastTick) / 1000);
    this.lastTick = now;
    while (this.acc >= STEP && this.phase === "playing") {
      this.acc -= STEP;
      this.step();
    }
    if (now - this.lastState >= 1000) this.broadcastState();
  }

  private step(): void {
    const w = this.world!;
    this.elapsed += STEP;
    w.rage = Math.min(RAGE_MAX, this.elapsed * RAGE_PER_S);
    w.step(STEP);
    w.events.length = 0;

    if (w.phase === "clear") {
      this.clearT += STEP;
      if (this.clearT >= CLEAR_S) {
        this.clearT = 0;
        w.load(w.level + 1);
        w.timeLeft = DAY_S;
      }
    } else this.watch();

    // El snapshot se decide adentro del bucle de pasos: afuera, el espaciado queda a
    // merced del timer de Node y los bichos se ven a los tirones.
    if (++this.steps % SNAP_STEPS === 0) this.room.broadcast("hr:snap", this.snap());

    if (this.elapsed >= MATCH_MAX_S) this.finish();
    else if (this.starters >= 2 && this.alive() === 1) {
      this.lapT += STEP;
      if (this.lapT >= LAP_S) this.finish();
    }
  }

  /** El choque lo declara cada cliente; esto es para el que no lo va a declarar. */
  private watch(): void {
    const w = this.world!;
    const now = Date.now();
    this.seats.forEach((s, i) => {
      if (!s.alive) return;
      const b = w.birds[i];
      b.safeT = Math.max(0, b.safeT - STEP);
      const hit = b.safeT <= 0 && w.touched(b, HIT_DIST * 0.8);
      s.stuckMs = hit ? s.stuckMs + STEP * 1000 : 0;
      if (s.stuckMs > STUCK_MS || (s.goneAt > 0 && now - s.goneAt > DISCONNECT_KILL_MS)) this.kill(i);
    });
  }

  private kill(index: number): void {
    const seat = this.seats[index];
    if (!seat.alive) return;
    seat.alive = false;
    seat.time = this.elapsed;
    this.world!.birds[index].deadT = Infinity;
    if (this.alive() === 0) this.finish();
    else this.broadcastState();
  }

  private finish(): void {
    if (this.phase === "over") return;
    this.phase = "over";
    for (const s of this.seats) if (s.alive) s.time = this.elapsed;
    this.broadcastState();
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private alive(): number {
    return this.seats.filter((s) => s.alive).length;
  }

  // ---------- Salida ----------

  private state(): HrState {
    return {
      phase: this.phase,
      msLeft:
        this.phase === "preroll"
          ? Math.max(0, this.launchAt - Date.now())
          : this.phase === "playing"
            ? Math.max(0, Math.round((MATCH_MAX_S - this.elapsed) * 1000))
            : 0,
      alive: this.seats.map((s) => s.alive),
      scores: this.seats.map((s, i) =>
        Math.round((s.alive ? this.elapsed : s.time) * POINTS_PER_S) + (this.world?.birds[i].points ?? 0) * POINTS_PER_FOOD,
      ),
      on: this.seats.map((s) => this.room.isConnected(s.nickname)),
    };
  }

  private broadcastState(): void {
    this.lastState = Date.now();
    this.room.broadcast("hr:state", this.state());
  }

  private snap(): HrSnap {
    const w = this.world!;
    let mud = "";
    for (let i = 0; i < w.cells.length; i += 4) {
      let v = 0;
      for (let k = 0; k < 4; k++) if (w.cells[i + k] === MUD) v |= 1 << k;
      mud += v.toString(16);
    }
    const c = (n: number) => Math.round(n * 100);
    return {
      t: Math.round(this.elapsed * 1000) / 1000,
      level: w.level,
      clear: w.phase === "clear",
      day: Math.round(w.timeLeft * 10) / 10,
      siesta: Math.max(0, Math.round(w.siestaT * 10) / 10),
      target: w.target,
      mud,
      foes: w.foes.flatMap((f) => [
        FOE_KINDS.indexOf(f.kind),
        FOE_MODES.indexOf(f.mode),
        f.dir,
        c(f.px),
        c(f.py),
        f.mode === "dig" ? c(f.modeT / f.digTotal) : f.mode === "spawn" ? c(f.modeT) : c(f.trapT / TRAP_TIME),
      ]),
      foods: w.foods.flatMap((f) => [
        f.id,
        FOOD_KINDS.indexOf(f.kind),
        c(f.px),
        c(f.py),
        f.kind === "lombriz" ? c(f.t % 4.6) : f.moving ? 1 : 0,
      ]),
      power: w.power ? [POWER_KINDS.indexOf(w.power.kind), w.power.x, w.power.y, Math.round(w.power.t * 10) / 10] : [],
      birds: w.birds.flatMap((b, i) => [c(b.px), c(b.py), b.dir, this.seats[i].alive ? 1 : 0]),
    };
  }
}

function num(payload: unknown, key: string): number | null {
  if (!payload || typeof payload !== "object") return null;
  const v = (payload as Record<string, unknown>)[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function parseJoin(payload: unknown): { nickname: string; roster: string[] } | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.nickname !== "string" || !p.nickname) return null;
  return {
    nickname: p.nickname,
    roster: Array.isArray(p.roster) ? p.roster.filter((x): x is string => typeof x === "string") : [],
  };
}

/** Engancha el juego en el namespace `/hornero`. */
export function registerHornero(io: Server): void {
  registerGame(io, "/hornero", "hr:join", parseJoin, (room) => new HorneroSim(room));
}
