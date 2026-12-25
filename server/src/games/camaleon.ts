import type { Server } from "socket.io";
import { GameRoom, registerGame, type RoomSim } from "../rooms.js";
import type { CmPhase, CmPos, CmReason, CmRole, CmShot, CmState } from "../protocol.js";

/**
 * Camaleon en sala: escondida con pintura (clon del genero de MECCHA CHAMELEON).
 *
 * Hibrido, como Derrumbe. El server es duenio de lo que tiene que ser igual para
 * todos: las tandas (quien se esconde y quien busca), el reloj de cada fase, el mapa,
 * la pintura de cada uno, las bolitas del que busca, a quien encontraron y los
 * puntos. El movimiento lo simula cada cliente y aca solo se reenvia, y la punteria
 * la calcula el que dispara (rayo exacto contra su pantalla): juzgarla en el server
 * pediria tener aca la geometria de los mapas. Se valida lo que arruinaria la partida
 * ajena: rol, fase, enfriamiento, bolitas, que el tiro salga de donde esta el que
 * dispara y que pegue donde esta plantado el otro. Mismo nivel de confianza que ya
 * acepta el repo para los puntajes.
 *
 * Lo que un jugador no tiene que ver NO se le manda: mientras los demas se pintan, el
 * que busca recorre la casa vacia y no recibe ni posiciones ni pinturas. Le llegan
 * recien cuando arranca la busqueda.
 *
 * La pintura es binario opaco (la comprime el cliente): se guarda la ultima de cada
 * uno y se reenvia, sin abrirla.
 *
 * El server no conoce los mapas, solo sus ids (MAP_IDS, duplicados del cliente).
 */

const MAX_SEATS = 8;
const POSES = 10;
export const MAP_IDS = ["casa", "almacen", "club"];

/** Todo el tuning, junto y pisable: los chequeos corren la partida entera en segundos. */
export interface CamaleonConfig {
  /** Cuanto se espera a los que faltan conectarse antes de largar. */
  startGraceMs: number;
  /** Cartel del rol y vista aerea; los ultimos 3 s son la cuenta regresiva. */
  introMs: number;
  paintMs: number;
  /** Con dos tandas la partida es corta: se pinta mas tranquilo. */
  paintBonusMs: number;
  /** Cuando todos marcaron LISTO, a la fase de pintura le queda esto. */
  readyCutMs: number;
  /** "Punto y coma": nadie se mueve mas y llegan las ultimas pinturas. */
  lockMs: number;
  /** Busqueda: base + extra * (escondidos / buscadores), acotada. */
  huntBaseMs: number;
  huntPerHiderMs: number;
  huntMinMs: number;
  huntMaxMs: number;
  /** Al final se presenta a cada uno que se salvo y despues la tabla. */
  revealPerSurvivorMs: number;
  revealMaxShowMs: number;
  revealTableMs: number;
  /** Tanda sin nadie que busque: se corta despues de esto. */
  goneMs: number;
  tickMs: number;
  snapMs: number;
  stateSyncMs: number;
  shotCooldownMs: number;
  whistleCooldownMs: number;
  /** Chiflidos automaticos: cuando a la busqueda le queda esto. */
  autoWhistleMs: number[];
  ammoBase: number;
  ammoPerHider: number;
  /** Mapa y orden de buscadores fijos (solo pruebas). */
  maps: string[] | null;
  shuffle: boolean;
}

export const CAMALEON_CONFIG: CamaleonConfig = {
  startGraceMs: 12_000,
  introMs: 7000,
  paintMs: 75_000,
  paintBonusMs: 15_000,
  readyCutMs: 3000,
  lockMs: 3500,
  huntBaseMs: 45_000,
  huntPerHiderMs: 20_000,
  huntMinMs: 60_000,
  huntMaxMs: 90_000,
  revealPerSurvivorMs: 3200,
  revealMaxShowMs: 11_000,
  revealTableMs: 4500,
  goneMs: 8000,
  tickMs: 50,
  snapMs: 66,
  stateSyncMs: 1000,
  shotCooldownMs: 350,
  whistleCooldownMs: 6000,
  autoWhistleMs: [20_000, 10_000],
  ammoBase: 5,
  ammoPerHider: 2,
  maps: null,
  shuffle: true,
};

// ---- Puntos ----
const HIDE_TIME = 60;
const HIDE_SURVIVE = 40;
const WHISTLE_CAP = 40;
const SEEK_FOUND = 100;
const SEEK_TIME = 40;
const SEEK_CATCH = 10;

// ---- Validaciones ----
const PAINT_MAX_BYTES = 420_000;
const PAINT_MIN_MS = 350;
/** Un telefono lento puede mandar la ultima pintura ya empezada la busqueda. */
const PAINT_LATE_MS = 4000;
const SHOT_ORIGIN_SLACK = 3;
const HIT_RADIUS = 1.5;
const HIT_BELOW = -0.6;
const HIT_ABOVE = 2.3;
const WORLD_LIMIT = 40;

interface Seat {
  nickname: string;
  /**
   * Entro a ESTA partida. Estar conectado no alcanza: en la revancha, el que sigue
   * mirando el tablero final todavia tiene abierto el socket de la partida anterior.
   */
  joined: boolean;
  role: CmRole;
  pos: CmPos;
  /** Ya declaro su lugar en esta tanda (si no, no hay nada que devolverle en un F5). */
  placed: boolean;
  ready: boolean;
  paint: Uint8Array | null;
  lastPaint: number;
  found: number;
  by: number;
  foundAt: number;
  ammo: number;
  lastShot: number;
  catches: number;
  whistle: number;
  lastWhistle: number;
  gain: number;
  total: number;
  /** Cuantas tandas busco (para repartir si falta alguien). */
  sought: number;
}

/** Ultimo mapa jugado por codigo de sala: la revancha no arranca en el mismo. */
const lastMapByCode = new Map<string, string>();

export class CamaleonSim implements RoomSim {
  private readonly room: GameRoom;
  private readonly cfg: CamaleonConfig;

  private round = -1;
  /** Numero de esta partida. Lo pone el server y cada pestana lo recuerda (ver `isNew`). */
  private match = 0;
  private seats: Seat[] = [];

  private phase: CmPhase = "waiting";
  private phaseEndsAt = 0;
  private phaseMs = 0;
  private turn = 0;
  private plan: number[][] = [];
  private maps: string[] = [];
  private reason: CmReason = "";
  private huntStart = 0;
  private foundCount = 0;
  private emptySince = 0;
  private autoLeft: number[] = [];

  private loop: ReturnType<typeof setInterval> | null = null;
  private firstJoinAt = 0;
  private lastSnap = 0;
  private lastState = 0;

  constructor(room: GameRoom, cfg: CamaleonConfig = CAMALEON_CONFIG) {
    this.room = room;
    this.cfg = cfg;
  }

  // ---------- Contrato ----------

  join(nickname: string, roster: string[], meta?: unknown): void {
    const round = readInt(meta, "round") ?? 0;
    if (this.isNew(round, readInt(meta, "match") ?? 0)) {
      this.match = Math.max(Date.now(), this.match + 1);
      this.round = round;
      this.reset(roster);
    }
    if (round !== this.round) return;

    const index = this.seats.findIndex((s) => s.nickname === nickname);
    const seat = this.seats[index];
    if (seat) seat.joined = true;
    this.room.emitTo(nickname, "cm:init", {
      match: this.match,
      seat: index,
      seats: this.seats.map((s) => s.nickname),
      me: seat && seat.placed && seat.role !== "out" ? seat.pos : null,
      ...this.stateFields(),
    });
    // Lo que ya pinto (F5) y lo que ya le toca ver de los demas.
    if (seat) this.sendPaintsTo(index, true);
    if (this.phase === "waiting" && this.firstJoinAt === 0) this.firstJoinAt = Date.now();
    this.broadcastState();
    this.tryLaunch(false);
  }

  /**
   * Si el que entra viene a otra partida. El GameRoom puede sobrevivir a la anterior
   * (basta alguien mirando el tablero final) y la ronda no alcanza para distinguirlas:
   * tras "Volver a la sala" la revancha vuelve a ser la 1. Por eso cada pestana manda el
   * numero de la partida en la que estaba (`known`), o 0 si en esta ronda no entro a
   * ninguna; la sala se lo hace olvidar cuando termina.
   */
  private isNew(round: number, known: number): boolean {
    if (this.seats.length === 0 || round > this.round) return true;
    // Terminada: el que estuvo recarga para ver el final; los demas vienen a la revancha.
    if (this.phase === "over") return known !== this.match;
    // Una pagina vieja que se reconecta trae el numero de la suya: no arranca nada.
    return round < this.round && known === 0;
  }

  leave(): void {
    if (this.phase !== "waiting" && this.phase !== "over") this.broadcastState();
  }

  message(nickname: string, event: string, payload: unknown): void {
    const index = this.seats.findIndex((s) => s.nickname === nickname);
    if (index < 0) return;
    switch (event) {
      case "cm:pos":
        return this.onPos(index, payload);
      case "cm:paint":
        return this.onPaint(index, payload);
      case "cm:ready":
        return this.onReady(index, payload);
      case "cm:shot":
        return this.onShot(index, payload);
      case "cm:whistle":
        return this.onWhistle(index);
    }
  }

  dispose(): void {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  // ---------- Mensajes ----------

  private onPos(index: number, payload: unknown): void {
    const seat = this.seats[index];
    if (seat.role === "out") return;
    // El que se escondio queda plantado: despues del "punto y coma" su lugar no cambia.
    if (seat.role === "hide" && this.phase !== "paint" && this.phase !== "lock") return;
    // El que busca si se mueve entre fases: en el "punto y coma" vuelve a la puerta.
    if (seat.role === "seek" && this.phase !== "paint" && this.phase !== "lock" && this.phase !== "hunt") return;
    const x = readNumber(payload, "x");
    const y = readNumber(payload, "y");
    const z = readNumber(payload, "z");
    if (x === null || y === null || z === null) return;
    seat.pos = {
      x: clamp(x, -WORLD_LIMIT, WORLD_LIMIT),
      y: clamp(y, -2, 12),
      z: clamp(z, -WORLD_LIMIT, WORLD_LIMIT),
      r: readNumber(payload, "r") ?? 0,
      p: clamp(readNumber(payload, "p") ?? 0, -1.6, 1.6),
      s: clamp(readInt(payload, "s") ?? 0, 0, POSES - 1),
      m: (readInt(payload, "m") ?? 0) & 1,
    };
    seat.placed = true;
  }

  private onPaint(index: number, payload: unknown): void {
    const seat = this.seats[index];
    if (seat.role !== "hide" || !(payload instanceof Uint8Array)) return;
    const now = Date.now();
    const late = this.phase === "hunt" && now - this.huntStart < PAINT_LATE_MS;
    if (this.phase !== "paint" && this.phase !== "lock" && !late) return;
    if (payload.byteLength === 0 || payload.byteLength > PAINT_MAX_BYTES) return;
    // El ultimo envio (el del "punto y coma") nunca se descarta por apuro.
    if (this.phase === "paint" && now - seat.lastPaint < PAINT_MIN_MS) return;
    seat.lastPaint = now;
    seat.paint = payload;
    this.seats.forEach((other, i) => {
      if (i !== index && this.canSee(i, index)) this.room.emitTo(other.nickname, "cm:paint", { seat: index, d: payload });
    });
  }

  private onReady(index: number, payload: unknown): void {
    const seat = this.seats[index];
    if (this.phase !== "paint" || seat.role !== "hide") return;
    const on = !!payload && typeof payload === "object" && (payload as { on?: unknown }).on === true;
    if (seat.ready === on) return;
    seat.ready = on;
    this.cutPaintIfReady();
    this.broadcastState();
  }

  private onShot(index: number, payload: unknown): void {
    const seat = this.seats[index];
    const now = Date.now();
    if (this.phase !== "hunt" || seat.role !== "seek") return;
    if (seat.ammo <= 0 || now - seat.lastShot < this.cfg.shotCooldownMs) return;
    const o = readVec(payload, "o");
    const h = readVec(payload, "h");
    const n = readVec(payload, "n");
    if (!o || !h || !n) return;
    if (Math.hypot(o[0] - seat.pos.x, o[2] - seat.pos.z) > SHOT_ORIGIN_SLACK) return;

    seat.lastShot = now;
    seat.ammo--;

    const t = readInt(payload, "t") ?? -1;
    const target = this.seats[t];
    const hit =
      !!target &&
      target.role === "hide" &&
      target.found < 0 &&
      Math.hypot(h[0] - target.pos.x, h[2] - target.pos.z) <= HIT_RADIUS &&
      h[1] - target.pos.y >= HIT_BELOW &&
      h[1] - target.pos.y <= HIT_ABOVE;
    if (hit) {
      target.found = this.foundCount++;
      target.by = index;
      target.foundAt = now;
      seat.catches++;
      // El tiro que acierta se devuelve, con una de yapa.
      seat.ammo += 2;
    }
    const shot: CmShot = { seat: index, o, h, n, t: hit ? t : -1, ammo: seat.ammo };
    this.room.broadcast("cm:shot", shot);
    this.broadcastState();
    this.checkHuntEnd();
  }

  private onWhistle(index: number): void {
    const seat = this.seats[index];
    const now = Date.now();
    if (this.phase !== "hunt" || seat.role !== "hide" || seat.found >= 0) return;
    if (now - seat.lastWhistle < this.cfg.whistleCooldownMs) return;
    seat.lastWhistle = now;
    const pts = Math.min(whistlePoints(this.nearestSeeker(seat)), WHISTLE_CAP - seat.whistle);
    seat.whistle += pts;
    seat.gain = seat.whistle;
    this.room.broadcast("cm:whistle", { seat: index, pts, auto: false });
    this.broadcastState();
  }

  // ---------- Ciclo ----------

  private reset(roster: string[]): void {
    this.dispose();
    this.seats = roster.slice(0, MAX_SEATS).map((nickname) => ({
      nickname,
      joined: false,
      role: "out",
      pos: { x: 0, y: 0, z: 0, r: 0, p: 0, s: 0, m: 0 },
      placed: false,
      ready: false,
      paint: null,
      lastPaint: 0,
      found: -1,
      by: -1,
      foundAt: 0,
      ammo: -1,
      lastShot: 0,
      catches: 0,
      whistle: 0,
      lastWhistle: 0,
      gain: 0,
      total: 0,
      sought: 0,
    }));
    this.phase = "waiting";
    this.phaseEndsAt = 0;
    this.phaseMs = 0;
    this.turn = 0;
    this.plan = [];
    this.maps = [];
    this.reason = "";
    this.foundCount = 0;
    this.emptySince = 0;
    this.firstJoinAt = 0;
    this.loop = setInterval(() => this.tick(), this.cfg.tickMs);
  }

  /** Larga cuando estan todos, o al vencer la espera con los que haya. */
  private tryLaunch(graceOver: boolean): void {
    if (this.phase !== "waiting" || this.seats.length === 0) return;
    const here = this.connected();
    if (!graceOver && here.length < this.seats.length) return;
    if (here.length < 2) {
      // Una prorroga: un telefono lento puede tardar mas que la espera en cargar.
      if (graceOver && Date.now() - this.firstJoinAt >= this.cfg.startGraceMs * 2) this.finish("alone");
      return;
    }
    const players = this.cfg.shuffle ? shuffled(here) : here;
    this.plan = planTurns(players);
    this.maps = this.pickMaps(this.plan.length);
    lastMapByCode.set(this.room.code, this.maps[this.maps.length - 1]);
    this.startTurn(0);
  }

  private pickMaps(count: number): string[] {
    if (this.cfg.maps) return Array.from({ length: count }, (_, i) => this.cfg.maps![i % this.cfg.maps!.length]);
    const last = lastMapByCode.get(this.room.code);
    const list = shuffled(MAP_IDS);
    // El ultimo que jugo esta sala va al final: con dos tandas ni aparece.
    if (last) list.sort((a, b) => Number(a === last) - Number(b === last));
    return Array.from({ length: count }, (_, i) => list[i % list.length]);
  }

  private startTurn(turn: number): void {
    const here = this.connected();
    if (here.length < 2) {
      this.finish("alone");
      return;
    }
    this.turn = turn;
    this.reason = "";
    this.foundCount = 0;
    this.emptySince = 0;

    // Si los que buscaban se fueron, busca el conectado que menos busco.
    let seekers = this.plan[turn].filter((i) => here.includes(i));
    if (seekers.length === 0) {
      const later = new Set(this.plan.slice(turn + 1).flat());
      const free = [...here].sort((a, b) => this.seats[a].sought - this.seats[b].sought || Number(later.has(a)) - Number(later.has(b)));
      seekers = [free[0]];
    }
    // Nunca todos buscando: tiene que quedar alguien para esconderse.
    while (seekers.length >= here.length) seekers.pop();

    const hiders = here.length - seekers.length;
    const ammo = this.cfg.ammoBase + this.cfg.ammoPerHider * Math.ceil(hiders / seekers.length);
    this.seats.forEach((seat, i) => {
      seat.role = !here.includes(i) ? "out" : seekers.includes(i) ? "seek" : "hide";
      if (seat.role === "seek") seat.sought++;
      seat.placed = false;
      seat.ready = false;
      seat.paint = null;
      seat.lastPaint = 0;
      seat.found = -1;
      seat.by = -1;
      seat.foundAt = 0;
      seat.ammo = seat.role === "seek" ? ammo : -1;
      seat.lastShot = 0;
      seat.catches = 0;
      seat.whistle = 0;
      seat.lastWhistle = 0;
      seat.gain = 0;
    });
    this.setPhase("intro", this.cfg.introMs);
  }

  private setPhase(phase: CmPhase, ms: number): void {
    this.phase = phase;
    this.phaseMs = Math.round(ms);
    this.phaseEndsAt = Date.now() + ms;
    this.broadcastState();
  }

  private tick(): void {
    const now = Date.now();
    if (this.phase === "waiting") {
      if (this.firstJoinAt > 0 && now - this.firstJoinAt >= this.cfg.startGraceMs) this.tryLaunch(true);
      return;
    }
    if (this.phase === "over") return;

    if (now >= this.phaseEndsAt) {
      if (this.phase === "intro") this.setPhase("paint", this.cfg.paintMs + (this.plan.length < 3 ? this.cfg.paintBonusMs : 0));
      else if (this.phase === "paint") this.setPhase("lock", this.cfg.lockMs);
      else if (this.phase === "lock") this.startHunt();
      else if (this.phase === "hunt") this.endHunt("time");
      else if (this.phase === "reveal") this.nextTurn();
    } else if (this.phase === "hunt") {
      this.autoWhistles(now);
    }
    this.watchEmpty(now);

    if ((this.phase as CmPhase) === "over") return;
    if (now - this.lastSnap >= this.cfg.snapMs) {
      this.lastSnap = now;
      this.sendSnaps();
    }
    if (now - this.lastState >= this.cfg.stateSyncMs) this.broadcastState();
  }

  /** Con todos los conectados listos no hay a quien esperar. */
  private cutPaintIfReady(): void {
    if (this.phase !== "paint") return;
    const hiders = this.seats.filter((s) => s.role === "hide" && this.here(s));
    if (hiders.length === 0 || !hiders.every((s) => s.ready)) return;
    this.phaseEndsAt = Math.min(this.phaseEndsAt, Date.now() + this.cfg.readyCutMs);
  }

  private startHunt(): void {
    // El que nunca llego a pararse en el mapa no tiene cuerpo que encontrar: si se quedara
    // jugando se salvaria gratis.
    for (const seat of this.seats) if (seat.role === "hide" && !seat.placed) seat.role = "out";
    const hiders = this.seats.filter((s) => s.role === "hide").length;
    if (hiders === 0) {
      this.endHunt("gone");
      return;
    }
    const seekers = Math.max(1, this.seats.filter((s) => s.role === "seek").length);
    const ms = clamp(
      this.cfg.huntBaseMs + (this.cfg.huntPerHiderMs * hiders) / seekers,
      this.cfg.huntMinMs,
      this.cfg.huntMaxMs,
    );
    this.huntStart = Date.now();
    this.autoLeft = this.cfg.autoWhistleMs.filter((v) => v < ms);
    this.setPhase("hunt", ms);
    // Recien ahora los que buscan reciben a los escondidos, con su pintura.
    this.seats.forEach((seat, i) => {
      if (seat.role === "seek") this.sendPaintsTo(i, false);
    });
    this.sendSnaps();
  }

  /** En la recta final chiflan todos los que quedan, de a uno, para que no se muera la tanda. */
  private autoWhistles(now: number): void {
    const left = this.phaseEndsAt - now;
    if (this.autoLeft.length === 0 || left > this.autoLeft[0]) return;
    this.autoLeft.shift();
    let k = 0;
    this.seats.forEach((seat, i) => {
      if (seat.role !== "hide" || seat.found >= 0) return;
      setTimeout(() => {
        if (this.phase === "hunt" && seat.found < 0) this.room.broadcast("cm:whistle", { seat: i, pts: 0, auto: true });
      }, 450 * k++);
    });
  }

  /** Corta la tanda si se fueron todos los que buscan, y la partida si queda uno solo. */
  private watchEmpty(now: number): void {
    if (this.phase === "over" || this.phase === "waiting") return;
    const here = this.connected();
    const noSeeker =
      (this.phase === "paint" || this.phase === "lock" || this.phase === "hunt") &&
      !here.some((i) => this.seats[i].role === "seek");
    const noHider =
      (this.phase === "paint" || this.phase === "lock") && !here.some((i) => this.seats[i].role === "hide");
    if (here.length >= 2 && !noSeeker && !noHider) {
      this.emptySince = 0;
      return;
    }
    if (this.emptySince === 0) this.emptySince = now;
    if (now - this.emptySince < this.cfg.goneMs) return;
    this.emptySince = 0;
    if (here.length < 2) this.finish("alone");
    else this.endHunt("gone");
  }

  private checkHuntEnd(): void {
    if (this.phase !== "hunt") return;
    const hiders = this.seats.filter((s) => s.role === "hide");
    if (hiders.every((s) => s.found >= 0)) this.endHunt("all");
    // El que se desconecto con bolitas en la mano no alarga la tanda.
    else if (this.seats.every((s) => s.role !== "seek" || s.ammo <= 0 || !this.here(s))) this.endHunt("ammo");
  }

  private endHunt(reason: CmReason): void {
    const now = Date.now();
    const wasHunt = this.phase === "hunt";
    const huntMs = wasHunt ? this.phaseMs : 0;
    const elapsed = wasHunt ? clamp(now - this.huntStart, 0, huntMs) : 0;
    this.reason = reason;

    const hiders = this.seats.filter((s) => s.role === "hide");
    const found = hiders.filter((s) => s.found >= 0).length;
    for (const seat of this.seats) {
      if (reason === "gone" && !this.here(seat)) {
        seat.gain = 0;
      } else if (seat.role === "hide") {
        const lived = seat.found >= 0 && huntMs > 0 ? clamp((seat.foundAt - this.huntStart) / huntMs, 0, 1) : 1;
        seat.gain = hiderScore(lived, seat.found < 0, seat.whistle);
      } else if (seat.role === "seek") {
        const left = huntMs > 0 ? 1 - elapsed / huntMs : 0;
        seat.gain = seekerScore(found, hiders.length, left, seat.catches);
      } else {
        seat.gain = 0;
      }
    }
    const alive = hiders.length - found;
    const show = Math.min(alive * this.cfg.revealPerSurvivorMs, this.cfg.revealMaxShowMs);
    this.setPhase("reveal", show + this.cfg.revealTableMs);
    // Al final todos ven a todos: el que busco se entera de donde estaban.
    this.sendSnaps();
  }

  private nextTurn(): void {
    this.bank();
    if (this.turn + 1 >= this.plan.length) this.finish("");
    else this.startTurn(this.turn + 1);
  }

  /** Pasa los puntos de la tanda al total. */
  private bank(): void {
    for (const seat of this.seats) {
      seat.total += seat.gain;
      seat.gain = 0;
    }
  }

  private finish(reason: CmReason): void {
    if (this.phase === "over") return;
    // Cortada en plena tanda: lo que se jugo de ella cuenta como esta.
    this.bank();
    this.reason = reason;
    this.phase = "over";
    this.phaseMs = 0;
    this.phaseEndsAt = 0;
    this.broadcastState();
    this.dispose();
  }

  // ---------- Salida ----------

  /** Quien puede ver a quien en esta fase. */
  private canSee(viewer: number, target: number): boolean {
    const a = this.seats[viewer].role;
    const b = this.seats[target].role;
    if (b === "out" || viewer === target) return false;
    if (this.phase === "paint" || this.phase === "lock") return a === "seek" ? b === "seek" : b === "hide";
    return this.phase === "hunt" || this.phase === "reveal";
  }

  private sendPaintsTo(viewer: number, own: boolean): void {
    this.seats.forEach((seat, i) => {
      if (!seat.paint) return;
      if (i === viewer ? own : this.canSee(viewer, i)) {
        this.room.emitTo(this.seats[viewer].nickname, "cm:paint", { seat: i, d: seat.paint });
      }
    });
  }

  private sendSnaps(): void {
    this.seats.forEach((viewer, v) => {
      if (!this.here(viewer)) return;
      const p: number[] = [];
      this.seats.forEach((seat, i) => {
        if (!seat.placed || !this.canSee(v, i)) return;
        const q = seat.pos;
        p.push(i, round3(q.x), round3(q.y), round3(q.z), round3(q.r), round3(q.p), q.s, q.m);
      });
      if (p.length > 0) this.room.emitTo(viewer.nickname, "cm:snap", { p });
    });
  }

  private stateFields(): CmState {
    return {
      phase: this.phase,
      msLeft: this.phase === "waiting" || this.phase === "over" ? 0 : Math.max(0, Math.round(this.phaseEndsAt - Date.now())),
      phaseMs: this.phaseMs,
      turn: this.turn,
      turns: this.plan.length,
      map: this.maps[this.turn] ?? "",
      next: this.maps[this.turn + 1] ?? "",
      role: this.seats.map((s) => s.role),
      ready: this.seats.map((s) => s.ready),
      found: this.seats.map((s) => s.found),
      by: this.seats.map((s) => s.by),
      ammo: this.seats.map((s) => s.ammo),
      gain: this.seats.map((s) => s.gain),
      total: this.seats.map((s) => s.total),
      on: this.seats.map((s) => this.here(s)),
      reason: this.reason,
    };
  }

  private broadcastState(): void {
    this.lastState = Date.now();
    this.room.broadcast("cm:state", this.stateFields());
  }

  private here(seat: Seat): boolean {
    return seat.joined && this.room.isConnected(seat.nickname);
  }

  private connected(): number[] {
    const out: number[] = [];
    this.seats.forEach((s, i) => {
      if (this.here(s)) out.push(i);
    });
    return out;
  }

  private nearestSeeker(from: Seat): number {
    let best = Infinity;
    for (const seat of this.seats) {
      if (seat.role !== "seek" || !seat.placed) continue;
      best = Math.min(best, Math.hypot(seat.pos.x - from.pos.x, seat.pos.z - from.pos.z));
    }
    return best;
  }
}

// ---------- Reglas puras (las usa el chequeo) ----------

/**
 * Quien busca en cada tanda: cada jugador busca UNA vez. Con 2 y con 4 alcanzan dos
 * tandas; con el resto son tres, repartidos lo mas parejo posible. Siempre queda mas
 * gente escondida que buscando (salvo 2 y 4, que son mitad y mitad).
 */
export function planTurns(players: number[]): number[][] {
  const n = players.length;
  const turns = n === 2 || n === 4 ? 2 : 3;
  const out: number[][] = [];
  let at = 0;
  for (let t = 0; t < turns; t++) {
    const size = Math.ceil((n - at) / (turns - t));
    out.push(players.slice(at, at + size));
    at += size;
  }
  return out;
}

export function hiderScore(lived: number, survived: boolean, whistle: number): number {
  return Math.round(HIDE_TIME * lived) + (survived ? HIDE_SURVIVE : 0) + whistle;
}

export function seekerScore(found: number, hiders: number, timeLeft: number, catches: number): number {
  if (hiders === 0) return 0;
  const all = found === hiders;
  return Math.round((SEEK_FOUND * found) / hiders + (all ? SEEK_TIME * timeLeft : 0)) + SEEK_CATCH * catches;
}

/** Cuanto mas cerca esta el que busca, mas vale animarse a chiflar. */
export function whistlePoints(distance: number): number {
  return distance <= 3 ? 12 : distance <= 6 ? 8 : 4;
}

// ---------- Utilidades ----------

function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function readNumber(payload: unknown, key: string): number | null {
  if (payload && typeof payload === "object" && key in payload) {
    const v = (payload as Record<string, unknown>)[key];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

function readInt(payload: unknown, key: string): number | null {
  const v = readNumber(payload, key);
  return v === null ? null : Math.trunc(v);
}

function readVec(payload: unknown, key: string): [number, number, number] | null {
  if (!payload || typeof payload !== "object") return null;
  const v = (payload as Record<string, unknown>)[key];
  if (!Array.isArray(v) || v.length !== 3) return null;
  if (!v.every((c) => typeof c === "number" && Number.isFinite(c) && Math.abs(c) <= WORLD_LIMIT * 2)) return null;
  return [round3(v[0]), round3(v[1]), round3(v[2])];
}

function parseJoin(payload: unknown): { nickname: string; roster: string[] } | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const nickname = typeof p.nickname === "string" ? p.nickname : null;
  if (!nickname) return null;
  const roster = Array.isArray(p.roster) ? p.roster.filter((x): x is string => typeof x === "string") : [];
  return { nickname, roster };
}

/** Engancha el juego en el namespace `/camaleon`. `overrides` es solo para las pruebas. */
export function registerCamaleon(io: Server, overrides: Partial<CamaleonConfig> = {}): void {
  const cfg = { ...CAMALEON_CONFIG, ...overrides };
  registerGame(io, "/camaleon", "cm:join", parseJoin, (room) => new CamaleonSim(room, cfg));
}
