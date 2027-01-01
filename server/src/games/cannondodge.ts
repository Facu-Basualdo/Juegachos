import type { Server } from "socket.io";
import { GameRoom, registerGame, type RoomSim } from "../rooms.js";
import type { CdPos } from "../protocol.js";

/**
 * Cannon Dodge en sala: RELAY de posiciones, igual que Neon Drift (`carrace.ts`).
 * Cada cliente simula su propia isla (los mismos cañones y balas para todos, por
 * semilla `codigo:ronda`) y difunde donde esta su pirata; el server la reenvia al
 * resto. No hay fisica ni puntaje aca: los puntajes los sigue reportando cada
 * cliente a Supabase.
 *
 * Por que existe: con el broadcast de Supabase una sala llena manda 8 x 10/s = 80
 * mensajes/s por canal, pegado al tope de ~100 de Realtime. Al pasarse, Realtime
 * cerraba el socket y los piratas de todos desaparecian a mitad de la ronda (el
 * reporte del issue #164). Aca el tope es el server y socket.io reconecta solo.
 *
 * Lo que si recuerda: la ultima posicion de cada pirata de la ronda, para
 * ponerle la isla al dia al que se conecta tarde o reconecta tras un corte (sin
 * eso, los quietos y los hundidos — que solo mandan un keepalive por segundo — no
 * aparecian hasta su siguiente envio).
 */

/** Separacion minima entre dos posiciones del mismo jugador (ms). El cliente manda
 *  cada ~66 ms; esto solo frena a un cliente roto o malicioso que inunde la sala. */
const MIN_POS_GAP_MS = 30;

export class CannonDodgeSim implements RoomSim {
  private readonly room: GameRoom;
  /** Ronda en curso: las posiciones son de ESTA ronda y de ninguna otra. */
  private round = -1;
  /** Ronda declarada por cada jugador, para descartar mensajes de una ronda vieja. */
  private readonly roundByPlayer = new Map<string, number>();
  /** Ultima posicion conocida de cada pirata en la ronda. */
  private readonly lastPos = new Map<string, CdPos>();
  /** Hora del ultimo `cd:pos` aceptado de cada jugador (anti-inundacion). */
  private readonly lastAt = new Map<string, number>();

  constructor(room: GameRoom) {
    this.room = room;
  }

  join(nickname: string, _roster: string[], meta?: unknown): void {
    const round = readInt(meta, "round") ?? 0;
    this.roundByPlayer.set(nickname, round);

    // Entre rondas el GameRoom puede sobrevivir (no todos navegan a la vez): una
    // ronda mas nueva descarta las posiciones de la anterior.
    if (round > this.round) {
      this.round = round;
      this.lastPos.clear();
      this.lastAt.clear();
    }
    if (round !== this.round) return;

    // Ponerle la isla al dia al que entra: donde esta cada pirata conectado.
    for (const [player, pos] of this.lastPos) {
      if (player === nickname || !this.room.isConnected(player)) continue;
      this.room.emitTo(nickname, "cd:pos", pos);
    }
  }

  leave(nickname: string): void {
    this.roundByPlayer.delete(nickname);
    // La ultima posicion NO se borra: si vuelve (F5) no se pierde el naufragio.
  }

  message(nickname: string, event: string, payload: unknown): void {
    if (event !== "cd:pos") return;
    // Mensaje de una ronda que ya no es la de la sala: se descarta.
    if ((this.roundByPlayer.get(nickname) ?? -1) !== this.round) return;

    const now = Date.now();
    if (now - (this.lastAt.get(nickname) ?? 0) < MIN_POS_GAP_MS) return;
    const pos = parsePos(payload);
    if (!pos) return;
    this.lastAt.set(nickname, now);

    // El nickname lo estampa el server: nadie mueve el pirata ajeno. Va a toda la
    // sala, emisor incluido (el cliente descarta el propio por nickname).
    const msg: CdPos = { ...pos, p: nickname };
    this.lastPos.set(nickname, msg);
    this.room.broadcast("cd:pos", msg);
  }

  dispose(): void {
    // Sin timers ni simulacion: no hay nada que liberar.
  }
}

/** Snapshot saneado (sin el `p`, que lo pone el server). */
function parsePos(payload: unknown): Omit<CdPos, "p"> | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const x = num(p.x);
  const y = num(p.y);
  const a = num(p.a);
  if (x === null || y === null || a === null) return null;
  return { x, y, a, alive: p.alive === true };
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function readInt(payload: unknown, key: string): number | null {
  if (payload && typeof payload === "object" && key in payload) {
    const v = (payload as Record<string, unknown>)[key];
    if (typeof v === "number" && Number.isFinite(v)) return Math.trunc(v);
  }
  return null;
}

/** Roster + nickname del mensaje de join. */
function parseJoin(payload: unknown): { nickname: string; roster: string[] } | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const nickname = typeof p.nickname === "string" ? p.nickname : null;
  if (!nickname) return null;
  const roster = Array.isArray(p.roster)
    ? p.roster.filter((x): x is string => typeof x === "string")
    : [];
  return { nickname, roster };
}

/** Engancha el juego en el namespace `/cannondodge`. */
export function registerCannonDodge(io: Server): void {
  registerGame(io, "/cannondodge", "cd:join", parseJoin, (room) => new CannonDodgeSim(room));
}
