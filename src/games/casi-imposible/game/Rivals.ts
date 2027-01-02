import { PLAYER_HALF } from "./constants";

/** Colores de los demas. Sin rojo (sos vos), azul (mata), verde (refugio) ni dorado. */
const COLORS = ["#8a3ffc", "#0b7285", "#5c4033", "#c026d3", "#111827", "#7a6a00", "#6b7280"];

export interface Rival {
  name: string;
  color: string;
  /** Nivel de la ronda (0-based); `total` cuando termino. */
  level: number;
  deaths: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  seenAt: number;
}

/** Mensaje en vivo (`RoomMode.broadcastLive`). Posicion siempre con el mapa acostado. */
export interface CiLive {
  [key: string]: string | number | boolean;
  g: "ci";
  r: number;
  lv: number;
  x: number;
  y: number;
  d: number;
}

const STALE_MS = 8000;
/** Mas lejos que esto de golpe es una muerte o un nivel nuevo: salta, no se desliza. */
const JUMP = 2.2;

/**
 * Los demas de la sala. Cada uno juega sus propios niveles con sus propias bolitas; de
 * los otros solo llega por donde andan. No chocan con nadie: es una carrera.
 */
export class Rivals {
  readonly list: Rival[];

  constructor(names: string[]) {
    this.list = names.map((name, i) => ({
      name, color: COLORS[i % COLORS.length], level: 0, deaths: 0, x: 0, y: 0, sx: 0, sy: 0, seenAt: 0,
    }));
  }

  apply(name: string, m: CiLive): void {
    const v = this.list.find((q) => q.name === name);
    if (!v) return;
    if (v.seenAt === 0 || m.lv !== v.level || m.d !== v.deaths || Math.hypot(m.x - v.sx, m.y - v.sy) > JUMP) {
      v.sx = m.x;
      v.sy = m.y;
    }
    v.x = m.x;
    v.y = m.y;
    v.level = m.lv;
    v.deaths = m.d;
    v.seenAt = performance.now();
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-7 * dt);
    for (const v of this.list) {
      v.sx += (v.x - v.sx) * k;
      v.sy += (v.y - v.sy) * k;
    }
  }

  visible(v: Rival, level: number): boolean {
    return v.seenAt > 0 && v.level === level && performance.now() - v.seenAt < STALE_MS;
  }
}

/** Cuanto se ve un fantasma segun lo cerca que este de uno: encima, casi nada. */
export function ghostAlpha(dist: number): number {
  const near = PLAYER_HALF * 2;
  return 0.14 + 0.56 * Math.min(1, Math.max(0, (dist - near) / 1.6));
}

export function parseLive(data: Record<string, unknown>, round: number): CiLive | null {
  if (data.g !== "ci" || data.r !== round) return null;
  const n = (k: string): number | null => (typeof data[k] === "number" && Number.isFinite(data[k]) ? (data[k] as number) : null);
  const lv = n("lv");
  const x = n("x");
  const y = n("y");
  if (lv === null || x === null || y === null) return null;
  return { g: "ci", r: round, lv, x, y, d: n("d") ?? 0 };
}
