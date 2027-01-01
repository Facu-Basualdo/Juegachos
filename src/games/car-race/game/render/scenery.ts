import { hashStr, rng, wrapAngle } from "../constants";
import type { Track } from "../tracks";

/**
 * Que hay alrededor de la pista. Se genera una vez por circuito, siempre igual (seed
 * = id del circuito): es decorado puro, no choca con nada. Lo dibujan `Ground` (las
 * luces que caen al piso) y `Props` (lo que tiene altura).
 */
export type PropKind = "building" | "stand" | "tree" | "tank" | "lamp" | "billboard" | "board" | "boat";

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  angle: number;
  /** Medidas de la base (en `tree`, `tank` y `lamp`, w es el diametro). */
  w: number;
  h: number;
  /** Altura como escala de perspectiva: el techo se dibuja a (1 + tall) del centro. */
  tall: number;
  /** Neon propio y variante del dibujo. */
  color: string;
  variant: number;
  sign: string;
  /** Radio que lo encierra, para descartar lo que no se ve. */
  reach: number;
}

/** Luz que llega al piso: la usan los charcos de luz y los reflejos sobre la calle. */
export interface GroundLight {
  x: number;
  y: number;
  color: string;
  size: number;
  /** Hacia donde se estira el reflejo (adentro de la calle) y cuanto; 0 = no llega. */
  toRoad: number;
  reach: number;
}

export interface Scenery {
  props: Prop[];
  lights: GroundLight[];
  /** Y a partir de la cual hay agua (puerto), o Infinity. */
  waterY: number;
}

/** Lo que se ve mas alla del trazado, para que la pantalla nunca quede vacia. */
export const WORLD_MARGIN = 760;
/** Lo mas lejos del centro de la vista que se ve una base: con esto se calcula cuanto
 *  puede inclinarse un edificio sin tapar la calle. */
const VIEW_REACH = 560;

export function buildScenery(track: Track): Scenery {
  const th = track.theme;
  const rand = rng(hashStr(`barrio:${track.def.id}`));
  const half = track.def.width / 2;
  const props: Prop[] = [];
  const lights: GroundLight[] = [];
  const b = track.bounds;
  const waterY = th.feature === "harbor" ? b.maxY + half + 150 : Infinity;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  /** El cartel que esta mas lejos de uno igual: el barrio no repite nombres juntos. */
  const signFor = (x: number, y: number): string => {
    let best = "";
    let far = -1;
    for (const sign of th.signs) {
      let d = Infinity;
      for (const p of props) if (p.sign === sign) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
      if (d > far) {
        far = d;
        best = sign;
      }
    }
    return best;
  };

  const collides = (x: number, y: number, r: number): boolean => {
    for (const p of props) {
      if (p.kind === "lamp" || p.kind === "board") continue;
      const d = r + p.reach * 0.86;
      if ((p.x - x) ** 2 + (p.y - y) ** 2 < d * d) return true;
    }
    return false;
  };
  /** Del borde del asfalto al punto mas cercano de la base. */
  const clearance = (x: number, y: number, angle: number, w: number, h: number): number => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let min = Infinity;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;
        const px = (i * w) / 2;
        const py = (j * h) / 2;
        min = Math.min(min, track.distanceTo(x + cos * px - sin * py, y + sin * px + cos * py));
      }
    }
    return min - half;
  };
  const add = (p: Omit<Prop, "reach">): Prop => {
    const prop = { ...p, reach: p.kind === "tree" || p.kind === "tank" ? p.w / 2 : Math.hypot(p.w, p.h) / 2 };
    props.push(prop);
    return prop;
  };
  /** Cuanto puede asomar algo a esa distancia de la calle sin taparla. */
  const tallFor = (clear: number, max: number): number => Math.max(0.03, Math.min(max, (clear - 14) / VIEW_REACH));

  const place = (x: number, y: number, angle: number, near: boolean): boolean => {
    if (y > waterY - 70) return false;
    const green = th.foliage !== null && rand() < th.green;
    if (green) {
      const size = 46 + rand() * 44;
      if (collides(x, y, size * 0.5)) return false;
      const clear = track.distanceTo(x, y) - half - size / 2;
      if (clear < 26) return false;
      add({ kind: "tree", x, y, angle: rand() * 6.28, w: size, h: size, tall: tallFor(clear, 0.16), color: pick(th.neons), variant: Math.floor(rand() * 3), sign: "" });
      return true;
    }
    if (th.feature === "slag" && rand() < 0.3) {
      const size = 80 + rand() * 80;
      if (collides(x, y, size * 0.5)) return false;
      const clear = track.distanceTo(x, y) - half - size / 2;
      if (clear < 30) return false;
      const chimney = size < 105;
      add({ kind: "tank", x, y, angle: 0, w: chimney ? size * 0.55 : size, h: size, tall: tallFor(clear, chimney ? 0.5 : 0.16), color: pick(th.neons), variant: chimney ? 1 : 0, sign: "" });
      return true;
    }
    const w = th.lot[0] + rand() * (th.lot[1] - th.lot[0]);
    const h = th.lot[0] * 0.8 + rand() * (th.lot[1] - th.lot[0]) * 0.8;
    if (collides(x, y, Math.hypot(w, h) * 0.43)) return false;
    const clear = clearance(x, y, angle, w, h);
    if (clear < 34) return false;
    const signed = near && rand() < 0.75;
    const color = pick(th.neons);
    add({
      kind: "building",
      x,
      y,
      angle,
      w,
      h,
      tall: tallFor(clear, th.tall * (0.55 + rand() * 0.6)),
      color,
      variant: Math.floor(rand() * 6),
      sign: signed ? signFor(x, y) : "",
    });
    return true;
  };

  // --- Curvas fuertes: paneles de flechas del lado de afuera, antes de que lleguen ---
  const ds = 24;
  const n = Math.round(track.total / ds);
  for (let i = 0; i < n; i++) {
    const s = i / n;
    const turn = track.turnBetween(s - 30 / track.total, 60) / 60;
    if (Math.abs(turn) < 1 / 210 || i % 3 !== 0) continue;
    const p = track.pointAt(s);
    const side = -Math.sign(turn);
    const off = half + 20;
    const x = p.x - Math.sin(p.angle) * off * side;
    const y = p.y + Math.cos(p.angle) * off * side;
    if (track.distanceTo(x, y) < off - 4) continue;
    add({ kind: "board", x, y, angle: p.angle, w: 40, h: 6, tall: 0.035, color: th.kerb[1], variant: turn > 0 ? 1 : -1, sign: "" });
  }

  // --- Luminarias, alternando de lado ---
  const lampGap = 250;
  const lamps = Math.round(track.total / lampGap);
  for (let i = 0; i < lamps; i++) {
    const p = track.pointAt((i + 0.5) / lamps);
    const side = i % 2 === 0 ? 1 : -1;
    const off = half + 24;
    const x = p.x - Math.sin(p.angle) * off * side;
    const y = p.y + Math.cos(p.angle) * off * side;
    if (track.distanceTo(x, y) < off - 4) continue;
    const toRoad = p.angle - (Math.PI / 2) * side;
    add({ kind: "lamp", x, y, angle: toRoad, w: 12, h: 12, tall: 0.11, color: th.lamp, variant: 0, sign: "" });
    lights.push({ x: x + Math.cos(toRoad) * 46, y: y + Math.sin(toRoad) * 46, color: th.lamp, size: 150, toRoad, reach: track.def.width * 0.8 });
  }

  // --- Carteles grandes ---
  const bills = Math.round(track.total / 820);
  for (let i = 0; i < bills; i++) {
    const s = (i + 0.3 + rand() * 0.3) / bills;
    const p = track.pointAt(s);
    if (Math.abs(track.turnBetween(s - 80 / track.total, 160)) > 0.4) continue;
    const side = rand() < 0.5 ? 1 : -1;
    const off = half + 62;
    const x = p.x - Math.sin(p.angle) * off * side;
    const y = p.y + Math.cos(p.angle) * off * side;
    if (track.distanceTo(x, y) < off - 6 || collides(x, y, 70)) continue;
    const color = pick(th.neons);
    add({ kind: "billboard", x, y, angle: p.angle, w: 138, h: 14, tall: 0.085, color, variant: i, sign: signFor(x, y) });
    lights.push({ x, y, color, size: 130, toRoad: p.angle - (Math.PI / 2) * side, reach: track.def.width * 1.05 });
  }

  // --- Tribunas ---
  const stands = th.feature === "stands" ? 9 : 2;
  for (let i = 0; i < stands; i++) {
    const s = i === 0 ? 0.985 : i === 1 && stands === 2 ? 0.02 : i / stands + 0.02;
    const p = track.pointAt(s);
    for (const side of i % 2 === 0 ? [1, -1] : [-1, 1]) {
      const off = half + 88;
      const x = p.x - Math.sin(p.angle) * off * side;
      const y = p.y + Math.cos(p.angle) * off * side;
      if (clearance(x, y, p.angle, 230, 84) < 30 || collides(x, y, 110)) continue;
      // El lado de la gente mira a la pista: por eso la tribuna gira segun el lado.
      add({ kind: "stand", x, y, angle: p.angle + (side > 0 ? 0 : Math.PI), w: 230, h: 84, tall: 0.07, color: th.neons[0], variant: i, sign: "" });
      lights.push({ x, y, color: th.neons[1], size: 190, toRoad: p.angle - (Math.PI / 2) * side, reach: track.def.width * 0.9 });
      break;
    }
  }

  // --- Primera fila, alineada a la calle ---
  for (const side of [1, -1]) {
    for (let d = 0; d < track.total; d += th.lot[0] * 0.55) {
      const p = track.pointAt(d / track.total);
      const off = half + 44 + th.lot[1] / 2 + rand() * 24;
      place(p.x - Math.sin(p.angle) * off * side, p.y + Math.cos(p.angle) * off * side, p.angle, true);
    }
  }
  // --- El resto de la ciudad ---
  const step = th.lot[1] * 0.82;
  for (let y = b.minY - WORLD_MARGIN; y < b.maxY + WORLD_MARGIN; y += step) {
    for (let x = b.minX - WORLD_MARGIN; x < b.maxX + WORLD_MARGIN; x += step) {
      place(x + (rand() - 0.5) * step * 0.4, y + (rand() - 0.5) * step * 0.4, Math.round(rand() * 3) * 0.12 - 0.18, false);
    }
  }
  if (waterY < Infinity) {
    for (let x = b.minX - WORLD_MARGIN; x < b.maxX + WORLD_MARGIN; x += 130 + rand() * 90) {
      const size = 70 + rand() * 90;
      const y = waterY + size * 0.55 + 24 + rand() * 40;
      add({ kind: "boat", x, y, angle: Math.PI / 2 + (rand() - 0.5) * 0.2, w: size, h: size * 0.34, tall: 0.04, color: pick(th.neons), variant: Math.floor(rand() * 2), sign: "" });
    }
  }

  // Luz de los carteles de fachada: llega a la calle solo si el edificio esta cerca.
  for (const p of props) {
    if (p.kind !== "building" || !p.sign) continue;
    const near = track.project(p.x, p.y, null, { s: 0, dist: 0, x: 0, y: 0, angle: 0 });
    const toRoad = Math.atan2(near.y - p.y, near.x - p.x);
    const edge = Math.abs(wrapAngle(toRoad - p.angle)) % Math.PI;
    const depth = edge > Math.PI / 4 && edge < (Math.PI * 3) / 4 ? p.h / 2 : p.w / 2;
    lights.push({
      x: p.x + Math.cos(toRoad) * depth,
      y: p.y + Math.sin(toRoad) * depth,
      color: p.color,
      size: 120,
      toRoad,
      reach: near.dist - depth - half < 90 ? track.def.width * 0.95 : 0,
    });
  }
  return { props, lights, waterY };
}
