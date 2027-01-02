import { HOOK_R, MINE_D, MINE_W, PIVOT_X, PIVOT_Y, SWING_AMP } from "./constants";
import { hashSeed, mulberry32 } from "./rng";

export type ItemKind =
  | "pepita"
  | "pepa"
  | "pepon"
  | "diamante"
  | "piedra"
  | "pedron"
  | "hueso"
  | "bota"
  | "heladera"
  | "cofre"
  | "barril"
  | "topo";

export interface ItemDef {
  /** Radio de enganche. */
  r: number;
  value: number;
  /** Velocidad a la que sube enganchado (unidades por segundo): el peso. */
  reel: number;
  /** Basura: con espacio se suelta. */
  junk: boolean;
  name: string;
}

export const ITEMS: Record<ItemKind, ItemDef> = {
  pepita: { r: 0.34, value: 50, reel: 10, junk: false, name: "PEPITA" },
  pepa: { r: 0.54, value: 120, reel: 6, junk: false, name: "PEPA DE ORO" },
  pepon: { r: 0.95, value: 350, reel: 2.7, junk: false, name: "¡PEPÓN!" },
  diamante: { r: 0.3, value: 400, reel: 12, junk: false, name: "¡DIAMANTE!" },
  piedra: { r: 0.52, value: 15, reel: 4.2, junk: true, name: "PIEDRA" },
  pedron: { r: 0.86, value: 25, reel: 2.3, junk: true, name: "PEDRÓN" },
  hueso: { r: 0.46, value: 5, reel: 10, junk: true, name: "HUESO" },
  bota: { r: 0.44, value: 1, reel: 9, junk: true, name: "BOTA VIEJA" },
  heladera: { r: 0.82, value: 10, reel: 2.5, junk: true, name: "HELADERA" },
  cofre: { r: 0.56, value: 0, reel: 7, junk: false, name: "COFRE" },
  barril: { r: 0.5, value: 0, reel: 0, junk: false, name: "¡PUM!" },
  topo: { r: 0.46, value: 500, reel: 9, junk: false, name: "¡TOPO LADRÓN!" },
};

/** Lo que trae adentro un cofre o una heladera; se ve recien al llegar arriba. */
export interface Surprise {
  value: number;
  name: string;
  kind: "plata" | "joya" | "media" | "murcielagos" | "sanguche" | "nada";
}

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  rot: number;
  /** Variante de dibujo. */
  v: number;
  surprise: Surprise | null;
  /** Topo: hacia donde arranca y su velocidad. */
  vx: number;
  taken: boolean;
}

/** Que hay en cada capa. El orden importa: lo grande se ubica primero. */
const RECIPES: [ItemKind, number][][] = [
  [["pepon", 1], ["pedron", 2], ["piedra", 4], ["pepa", 4], ["cofre", 1], ["bota", 1], ["hueso", 1], ["pepita", 4]],
  [["topo", 1], ["pepon", 1], ["heladera", 1], ["pedron", 2], ["barril", 2], ["piedra", 3], ["pepa", 3], ["cofre", 1], ["hueso", 1], ["pepita", 3], ["diamante", 2]],
  [["topo", 2], ["pepon", 2], ["pedron", 2], ["heladera", 1], ["barril", 3], ["piedra", 2], ["pepa", 3], ["cofre", 1], ["bota", 1], ["diamante", 3]],
];

/** Profundidad minima y maxima (0-1) de cada cosa: lo bueno esta abajo. */
const DEPTH: Partial<Record<ItemKind, [number, number]>> = {
  pepon: [0.5, 0.88],
  diamante: [0.62, 0.95],
  topo: [0.3, 0.8],
  pepita: [0.14, 0.75],
  heladera: [0.3, 0.8],
  piedra: [0.14, 0.6],
  pedron: [0.2, 0.7],
  barril: [0.3, 0.75],
};

function chestSurprise(rnd: () => number): Surprise {
  const p = rnd();
  if (p < 0.3) return { value: 600, name: "¡UN TESORO!", kind: "joya" };
  if (p < 0.65) return { value: 250, name: "PLATA VIEJA", kind: "plata" };
  if (p < 0.85) return { value: 2, name: "UNA MEDIA SUCIA", kind: "media" };
  return { value: 0, name: "¡MURCIÉLAGOS!", kind: "murcielagos" };
}

function fridgeSurprise(rnd: () => number): Surprise {
  const p = rnd();
  if (p < 0.34) return { value: 700, name: "¡LA PLATA ESTABA FRÍA!", kind: "plata" };
  if (p < 0.6) return { value: 60, name: "UN SÁNGUCHE DE 1974", kind: "sanguche" };
  return { value: 10, name: "HELADERA VACÍA", kind: "nada" };
}

/** Cosas buenas que tienen que quedar a tiro apenas empieza una capa. */
const MIN_REACHABLE = 3;

/**
 * Capa `layer` de la mina de `seed`. Pura: la misma semilla da siempre lo mismo. Si a la
 * primera quedo casi todo tapado por piedras, se sortea otra (hasta doce veces).
 */
export function buildLayer(seed: number, layer: number): Item[] {
  let best: Item[] = [];
  let most = -1;
  for (let k = 0; k < 12; k++) {
    const items = drawLayer(seed, layer, k);
    const n = reachableGoods(items);
    if (n > most) [best, most] = [items, n];
    if (n >= MIN_REACHABLE) break;
  }
  return best;
}

/** Cuantas cosas de valor son lo primero que toca el gancho en algun angulo. */
function reachableGoods(items: Item[]): number {
  const seen = new Set<number>();
  for (let a = -SWING_AMP; a <= SWING_AMP; a += 0.025) {
    const dx = Math.sin(a);
    const dy = Math.cos(a);
    let first: Item | null = null;
    let near = 1e9;
    for (const it of items) {
      const ox = it.x - PIVOT_X;
      const oy = it.y - PIVOT_Y;
      const along = ox * dx + oy * dy;
      const off = Math.abs(ox * dy - oy * dx);
      const r = ITEMS[it.kind].r + HOOK_R;
      if (off < r && along - r < near) [first, near] = [it, along - r];
    }
    if (first && (ITEMS[first.kind].value >= 50 || first.kind === "cofre")) seen.add(first.id);
  }
  return seen.size;
}

function drawLayer(seed: number, layer: number, attempt: number): Item[] {
  const rnd = mulberry32(hashSeed(`${seed}:${layer}:${attempt}`));
  const out: Item[] = [];
  let id = layer * 100;
  for (const [kind, count] of RECIPES[Math.min(layer, RECIPES.length - 1)]) {
    const def = ITEMS[kind];
    const [d0, d1] = DEPTH[kind] ?? [0.16, 0.92];
    for (let n = 0; n < count; n++) {
      let gap = 0.32;
      for (let tries = 0; tries < 400; tries++) {
        if (tries % 80 === 79) gap *= 0.6;
        const x = def.r + 0.15 + rnd() * (MINE_W - 2 * def.r - 0.3);
        const y = Math.max(def.r + 0.8, d0 * MINE_D + rnd() * (d1 - d0) * MINE_D);
        if (y > MINE_D - def.r - 0.1) continue;
        // Que el gancho llegue: el balanceo tiene un angulo maximo.
        if (Math.abs(Math.atan2(x - PIVOT_X, y - PIVOT_Y)) > 1.08) continue;
        // El topo recorre todo el ancho: mientras se pueda, su tunel queda despejado.
        if (tries < 200 && out.some((o) => (o.kind === "topo" || kind === "topo") && Math.abs(o.y - y) < ITEMS[o.kind].r + def.r + 0.05)) continue;
        if (out.some((o) => Math.hypot(o.x - x, o.y - y) < ITEMS[o.kind].r + def.r + gap)) continue;
        out.push({
          id: id++,
          kind,
          x,
          y,
          rot: (rnd() - 0.5) * 0.9,
          v: Math.floor(rnd() * 3),
          surprise: kind === "cofre" ? chestSurprise(rnd) : kind === "heladera" ? fridgeSurprise(rnd) : null,
          vx: kind === "topo" ? (rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 0.7) : 0,
          taken: false,
        });
        break;
      }
    }
  }
  return out;
}

/** Donde esta el topo a los `t` segundos de la capa: va y viene por su tunel. */
export function moleX(it: Item, t: number): number {
  const lo = 0.9;
  const span = MINE_W - 1.8;
  const raw = it.x - lo + it.vx * t;
  const m = ((raw % (2 * span)) + 2 * span) % (2 * span);
  return lo + (m <= span ? m : 2 * span - m);
}

/** Para que lado mira el topo en ese momento. */
export function moleDir(it: Item, t: number): number {
  const span = MINE_W - 1.8;
  const raw = it.x - 0.9 + it.vx * t;
  const m = ((raw % (2 * span)) + 2 * span) % (2 * span);
  return (m <= span ? 1 : -1) * Math.sign(it.vx || 1);
}
