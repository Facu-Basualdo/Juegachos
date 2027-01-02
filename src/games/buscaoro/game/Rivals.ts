import type { LootKind } from "./models";
import { ITEMS, type ItemKind } from "./Mine";

/**
 * Los demas mineros de la sala. No se simula nada de ellos: cada uno avisa que
 * engancho y que gano, y aca se anima. Un mensaje perdido se tapa con el siguiente,
 * porque todos llevan el puntaje completo.
 */
export interface Rival {
  name: string;
  /** Asiento en la sala: define el color del pañuelo. */
  seat: number;
  score: number;
  /** Numero del ultimo mensaje aplicado (llegan desordenados). */
  seq: number;
  finished: boolean;
  /** Animacion del gancho: 0 = arriba. */
  depth: number;
  from: number;
  t: number;
  down: number;
  up: number;
  kind: ItemKind | null;
  v: number;
  mood: "calm" | "strain" | "happy" | "sad" | "soot";
  moodT: number;
  crank: number;
  pop: string;
  popT: number;
  popGood: boolean;
  loot: LootKind | null;
}

export interface BoLive {
  [key: string]: string | number | boolean;
  g: "bo";
  /** Ronda, para descartar lo que quedo de la anterior. */
  r: number;
  /** Numero de mensaje. */
  n: number;
  /** h = engancho, m = nada, b = llego arriba, x = exploto, r = solto, p = sigo aca. */
  k: "h" | "m" | "b" | "x" | "r" | "p";
  s: number;
  /** Cosa enganchada, variante y cuanto tarda en subir. */
  i: string;
  v: number;
  u: number;
  /** Texto y botin de lo que llego arriba. */
  w: number;
  l: string;
  /** 1 = ya termino. */
  e: number;
}

const DOWN_TIME = 0.4;

export class Rivals {
  readonly list: Rival[];
  private readonly byName = new Map<string, Rival>();

  constructor(players: string[], me: string) {
    this.list = players
      .map((name, seat) => ({ name, seat }))
      .filter((p) => p.name !== me)
      .map(({ name, seat }) => ({
        name,
        seat,
        score: 0,
        seq: -1,
        finished: false,
        depth: 0,
        from: 0,
        t: 99,
        down: 0,
        up: 1,
        kind: null,
        v: 0,
        mood: "calm" as const,
        moodT: 0,
        crank: 0,
        pop: "",
        popT: 0,
        popGood: true,
        loot: null,
      }));
    for (const r of this.list) this.byName.set(r.name, r);
  }

  apply(name: string, m: BoLive): void {
    const r = this.byName.get(name);
    if (!r || m.n <= r.seq) return;
    r.seq = m.n;
    r.score = m.s;
    if (m.e) r.finished = true;
    switch (m.k) {
      case "h":
        r.kind = m.i in ITEMS ? (m.i as ItemKind) : null;
        r.v = m.v;
        this.drop(r, m.u);
        break;
      case "m":
        r.kind = null;
        this.drop(r, m.u);
        break;
      case "r":
        r.kind = null;
        break;
      case "b": {
        r.t = 99;
        r.kind = null;
        const good = m.w >= 50;
        r.loot = (m.l || null) as LootKind | null;
        r.pop = `+$${Math.round(m.w).toLocaleString("es-AR")}`;
        r.popT = 1.4;
        r.popGood = good;
        r.mood = good ? "happy" : "sad";
        r.moodT = 1;
        break;
      }
      case "x":
        r.t = 99;
        r.kind = null;
        r.pop = "¡PUM!";
        r.popT = 1.4;
        r.popGood = false;
        r.mood = "soot";
        r.moodT = 1.6;
        break;
    }
  }

  private drop(r: Rival, up: number): void {
    r.t = 0;
    r.down = DOWN_TIME;
    r.up = Math.max(0.3, up - DOWN_TIME);
  }

  update(dt: number): void {
    for (const r of this.list) {
      r.t += dt;
      if (r.t < r.down) r.depth = r.t / r.down;
      else if (r.t < r.down + r.up) r.depth = 1 - (r.t - r.down) / r.up;
      else r.depth = 0;
      const hauling = r.t >= r.down && r.t < r.down + r.up;
      if (hauling) r.crank += dt * (r.kind ? 1.5 + ITEMS[r.kind].reel : 12);
      if (r.moodT > 0) {
        r.moodT -= dt;
      } else {
        r.mood = hauling && r.kind && ITEMS[r.kind].reel < 5 ? "strain" : "calm";
      }
      if (r.popT > 0) {
        r.popT -= dt;
        if (r.popT <= 0) r.loot = null;
      }
    }
  }

  allFinished(): boolean {
    return this.list.every((r) => r.finished);
  }
}

/** Valida un mensaje de la sala; null si no es de este juego o de esta ronda. */
export function parseLive(d: Record<string, unknown>, round: number): BoLive | null {
  if (d.g !== "bo" || d.r !== round || typeof d.k !== "string" || !"hmbxrp".includes(d.k)) return null;
  const num = (k: string): number => (typeof d[k] === "number" && Number.isFinite(d[k]) ? (d[k] as number) : 0);
  const str = (k: string): string => (typeof d[k] === "string" ? (d[k] as string).slice(0, 20) : "");
  return {
    g: "bo",
    r: round,
    n: num("n"),
    k: d.k as BoLive["k"],
    s: num("s"),
    i: str("i"),
    v: num("v"),
    u: num("u"),
    w: num("w"),
    l: str("l"),
    e: num("e"),
  };
}
