import type { Socket } from "socket.io-client";
import { resolveGameServerUrl } from "../../../shared/server-status";
import { NET_DELAY, NET_SEND, TRAP_TIME } from "./constants";
import type { HrInit, HrSnap, HrState } from "./HorneroProtocol";
import { FOE_KINDS, FOE_MODES, FOOD_KINDS, POWER_KINDS, World, type Food } from "./World";

export interface ArenaHooks {
  /** Hay mundo nuevo (al entrar, al reconectar). */
  onWorld(world: World, init: HrInit): void;
  onState(state: HrState): void;
  /** El server paso al mapa siguiente. */
  onLevel(): void;
  onClear(): void;
  onPower(kind: "mate" | "siesta", x: number, y: number, mine: boolean): void;
}

/**
 * El mapa compartido visto desde un jugador. Recibe los snapshots del server y los vuelca
 * en un `World` en modo "client", que solo mueve al hornero propio.
 *
 * Bichos, comida y companeros se dibujan `NET_DELAY` segundos en el pasado, interpolando
 * sobre el reloj del SERVER (no sobre la hora de llegada, que tiembla con la red). El
 * barro se aplica apenas llega, para que las paredes ajenas frenen enseguida.
 */
export class Arena {
  world: World | null = null;
  state: HrState | null = null;
  seat = -1;
  /** `performance.now()` de la largada, mientras dura la cuenta regresiva. */
  launchAt = 0;

  private socket: Socket | null = null;
  private init: HrInit | null = null;
  private snaps: HrSnap[] = [];
  private offset = Infinity;
  private sendT = 0;
  private idle = 0;
  private lastSent = "";
  private cleared = false;
  /** Comida que se ve comida aca y el server todavia no confirmo. */
  private readonly eaten = new Map<number, number>();
  private readonly hooks: ArenaHooks;

  constructor(hooks: ArenaHooks) {
    this.hooks = hooks;
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  get over(): boolean {
    return this.state?.phase === "over";
  }

  async connect(code: string, nickname: string, roster: string[], round: number): Promise<void> {
    if (this.socket) return;
    const url = await resolveGameServerUrl();
    if (!url) return;
    const { io } = await import("socket.io-client");
    const socket = io(`${url.replace(/\/$/, "")}/hornero`, { transports: ["websocket"], reconnection: true });
    this.socket = socket;
    socket.on("connect", () => socket.emit("hr:join", { code, nickname, roster, round }));
    socket.on("hr:init", (m: HrInit) => this.onInit(m));
    socket.on("hr:state", (m: HrState) => this.onState(m));
    socket.on("hr:snap", (m: HrSnap) => this.onSnap(m));
  }

  sendDead(): void {
    this.socket?.emit("hr:dead", {});
  }

  sendAct(x: number, y: number, d: number): void {
    // Primero la posicion: el server frena la hilera donde haya alguien parado.
    this.sendPos();
    this.socket?.emit("hr:act", { x, y, d, l: this.world?.level ?? 0 });
  }

  private onInit(m: HrInit): void {
    this.init = m;
    this.seat = m.seat;
    this.snaps = [];
    this.offset = Infinity;
    this.eaten.clear();
    this.cleared = false;
    const w = new World(m.seed, m.seats.length, m.level, "client", m.shift);
    w.names = m.seats;
    w.me = Math.max(0, m.seat);
    w.foods = [];
    w.foes = [];
    if (m.seat >= 0 && m.phase === "playing") w.resetBird(m.seat, m.x, m.y);
    if (m.seat < 0) w.me = -1;
    this.world = w;
    this.hooks.onWorld(w, m);
    this.onState(m);
  }

  private onState(m: HrState): void {
    this.state = m;
    if (m.phase === "preroll") this.launchAt = performance.now() + m.msLeft;
    this.world?.birds.forEach((b, i) => {
      if (!m.alive[i]) b.deadT = Infinity;
    });
    this.hooks.onState(m);
  }

  private onSnap(m: HrSnap): void {
    const w = this.world;
    if (!w || !this.init) return;
    const last = this.snaps[this.snaps.length - 1];
    if (last && m.t <= last.t) return;
    // El minimo de (llegada - reloj del server) es la muestra que menos demora comio.
    const lag = performance.now() / 1000 - m.t;
    this.offset = lag < this.offset ? lag : this.offset + (lag - this.offset) * 0.002;

    if (m.level !== w.level) {
      w.load(m.level);
      w.foods = [];
      w.foes = [];
      this.snaps = [];
      this.eaten.clear();
      this.cleared = false;
      this.hooks.onLevel();
    }
    this.snaps.push(m);
    if (this.snaps.length > 30) this.snaps.shift();

    w.applyMud((i) => ((parseInt(m.mud[i >> 2], 16) >> (i & 3)) & 1) === 1);
    w.timeLeft = m.day;
    w.night = m.day <= 0;
    w.siestaT = m.siesta;
    w.target = m.target;
    const before = w.power;
    w.power = m.power.length ? { kind: POWER_KINDS[m.power[0]], x: m.power[1], y: m.power[2], t: m.power[3] } : null;
    if (before && !w.power && before.t > 0.3) {
      // La levanto alguien: el que esta encima.
      const by = w.birds.reduce((a, b) => (dist(b, before) < dist(a, before) ? b : a));
      const mine = by.id === w.me;
      if (mine && before.kind === "mate") by.mateT = 7;
      this.hooks.onPower(before.kind, before.x, before.y, mine);
    }
    if (m.clear && !this.cleared) {
      this.cleared = true;
      this.hooks.onClear();
    }
  }

  /** Una vez por cuadro: posiciones ajenas al instante que se dibuja, y envio de la propia. */
  update(dt: number): void {
    const w = this.world;
    if (!w || this.snaps.length === 0) return;
    const now = performance.now() / 1000;
    const t = now - this.offset - NET_DELAY;
    while (this.snaps.length > 2 && this.snaps[1].t <= t) this.snaps.shift();
    const a = this.snaps[0];
    const b = this.snaps[1] ?? a;
    const k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
    this.placeFoes(w, a, b, k);
    this.placeFoods(w, a, b, k, now);
    w.birds.forEach((bird, i) => {
      if (i === w.me || bird.deadT > 0) return;
      const o = i * 4;
      bird.safeT = 0;
      w.placeBird(i, lerp(a.birds[o], b.birds[o], k), lerp(a.birds[o + 1], b.birds[o + 1], k), b.birds[o + 2]);
    });

    this.sendT -= dt;
    this.idle += dt;
    if (this.sendT <= 0) {
      this.sendT = NET_SEND;
      this.sendPos();
    }
  }

  private placeFoes(w: World, a: HrSnap, b: HrSnap, k: number): void {
    const n = b.foes.length / 6;
    w.foes.length = Math.min(w.foes.length, n);
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      const f = w.foeAt(i, FOE_KINDS[b.foes[o]]);
      const from = a.foes[o] === b.foes[o] ? a.foes : b.foes;
      // Al reaparecer en su esquina no cruza el mapa: salta.
      const far = Math.abs(from[o + 3] - b.foes[o + 3]) + Math.abs(from[o + 4] - b.foes[o + 4]) > 150;
      const x = far ? b.foes[o + 3] / 100 : lerp(from[o + 3], b.foes[o + 3], k);
      const y = far ? b.foes[o + 4] / 100 : lerp(from[o + 4], b.foes[o + 4], k);
      const d = Math.hypot(x - f.px, y - f.py);
      f.walk += Math.min(1, d);
      f.moving = d > 0.002;
      f.px = f.ox = x;
      f.py = f.oy = y;
      f.dir = b.foes[o + 2];
      f.mode = FOE_MODES[b.foes[o + 1]];
      const extra = b.foes[o + 5] / 100;
      f.modeT = extra;
      f.digTotal = 1;
      f.trapT = f.mode === "walk" ? extra * TRAP_TIME : 0;
      if (f.mode === "dig") {
        f.digX = Math.round(x) + [0, 1, 0, -1][f.dir];
        f.digY = Math.round(y) + [-1, 0, 1, 0][f.dir];
      }
    }
  }

  private placeFoods(w: World, a: HrSnap, b: HrSnap, k: number, now: number): void {
    const old = new Map(w.foods.map((f) => [f.id, f]));
    const from = new Map<number, number>();
    for (let o = 0; o < a.foods.length; o += 5) from.set(a.foods[o], o);
    const me = w.birds[w.me];
    const next: Food[] = [];
    for (let o = 0; o < b.foods.length; o += 5) {
      const id = b.foods[o];
      const p = from.get(id);
      const x = p === undefined ? b.foods[o + 2] / 100 : lerp(a.foods[p + 2], b.foods[o + 2], k);
      const y = p === undefined ? b.foods[o + 3] / 100 : lerp(a.foods[p + 3], b.foods[o + 3], k);
      const kind = FOOD_KINDS[b.foods[o + 1]];
      const extra = b.foods[o + 4];
      const f: Food =
        old.get(id) ??
        { id, kind, x, y, tx: x, ty: y, p: 0, moving: false, dir: 2, px: x, py: y, ox: x, oy: y, t: 0, up: true, born: w.time };
      old.delete(id);
      f.px = f.ox = x;
      f.py = f.oy = y;
      f.x = Math.round(x);
      f.y = Math.round(y);
      f.moving = kind !== "lombriz" && extra === 1;
      if (kind === "lombriz") {
        f.t = extra / 100;
        f.up = f.t < 3;
      }
      // Lo que uno pisa desaparece en el acto; si el server no lo confirma, vuelve.
      const guess = this.eaten.get(id);
      if (guess !== undefined) {
        if (now < guess) continue;
        this.eaten.delete(id);
      } else if (me && me.deadT <= 0 && f.up && Math.hypot(me.px - x, me.py - y) < 0.5) {
        this.eaten.set(id, now + 0.6);
        this.bite(w, f, true);
        continue;
      }
      next.push(f);
    }
    // Lo que ya no esta y no lo comi yo, se lo comio otro.
    for (const f of old.values()) this.bite(w, f, false);
    w.foods = next;
  }

  private bite(w: World, f: Food, mine: boolean): void {
    if (mine) {
      w.combo = w.time - this.biteAt < 1.5 ? w.combo + 1 : 1;
      this.biteAt = w.time;
    }
    w.events.push({ t: "eat", x: f.px, y: f.py, pts: mine ? 20 : 0, mult: 1, combo: w.combo });
  }

  private biteAt = -9;

  private sendPos(): void {
    const w = this.world;
    const b = w?.birds[w.me];
    if (!w || !b || b.deadT > 0 || !this.socket?.connected) return;
    const msg = { x: Math.round(b.px * 100) / 100, y: Math.round(b.py * 100) / 100, d: b.dir, l: w.level };
    const sig = JSON.stringify(msg);
    if (sig === this.lastSent && this.idle < 0.5) return;
    this.lastSent = sig;
    this.idle = 0;
    this.socket.emit("hr:pos", msg);
  }
}

function lerp(a: number, b: number, k: number): number {
  return (a + (b - a) * k) / 100;
}

function dist(b: { px: number; py: number }, p: { x: number; y: number }): number {
  return Math.hypot(b.px - p.x, b.py - p.y);
}
