import { CAR_RADIUS, WALL_MARGIN, rng } from "./constants";
import type { Track } from "./tracks";

/**
 * Obra al costado: un trapecio apoyado contra la pared, con la cara larga hacia el
 * centro de la pista y las puntas en cunia a 45 grados. Antes era un muro suelto y el
 * auto podia quedar trabado en el hueco entre el muro y la pared (medido con el
 * piloto automatico): apoyado contra la pared no hay hueco, y las puntas desvian.
 */
export interface Barrier {
  x: number;
  y: number;
  angle: number;
  /** Mitad del largo de la cara que mira a la pista. */
  half: number;
  /** De que lado esta: 1 a la derecha del sentido de marcha, -1 a la izquierda. */
  side: number;
  /** De la cara a la pared (lo que ocupa a lo ancho). */
  depth: number;
}

export interface BoostPad {
  x: number;
  y: number;
  angle: number;
}

export interface Obstacles {
  barriers: Barrier[];
  boosts: BoostPad[];
}

/** La cara de la obra pasa estos px al centro respecto de su eje. */
const BARRIER_FACE = 12;
export const BOOST_RADIUS = 46;
/** Distancia al centro de la flecha a la que se activa. */
export const BOOST_TRIGGER = BOOST_RADIUS * 0.6;

/** Curvatura [0,1] de la centerline en el progreso s. */
function curvatureAtS(track: Track, s: number): number {
  const m = track.pts.length;
  const idx = Math.floor((((s % 1) + 1) % 1) * m) % m;
  return track.curvature[idx];
}

/** Punto desplazado perpendicularmente a la pista (lane en px, + a la derecha). */
function offset(track: Track, s: number, lane: number): { x: number; y: number; angle: number } {
  const p = track.pointAt(s);
  const perp = p.angle + Math.PI / 2;
  return { x: p.x + Math.cos(perp) * lane, y: p.y + Math.sin(perp) * lane, angle: p.angle };
}

const DIAG = Math.SQRT1_2;

/** Contacto de un circulo con una obra: normal hacia afuera y penetracion. */
export interface BarrierHit {
  nx: number;
  ny: number;
  depth: number;
}

/**
 * Circulo de radio r contra el trapecio. Como el trapecio es convexo, alcanza con la
 * cara que menos penetra (frente o una de las dos puntas).
 */
export function hitBarrier(b: Barrier, x: number, y: number, r: number, out: BarrierHit): boolean {
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const dx = x - b.x;
  const dy = y - b.y;
  const u = dx * cos + dy * sin;
  // w crece hacia el centro de la pista, con 0 en la cara.
  const w = (dx * sin - dy * cos) * b.side - BARRIER_FACE;
  // Del otro lado de la pared puede pasar otro tramo del circuito: la obra no llega.
  if (w < -b.depth) return false;
  const end = u < 0 ? -1 : 1;
  const face = w - r;
  const tip = ((u * end - b.half) + w) * DIAG - r;
  const d = Math.max(face, tip);
  if (d >= 0) return false;
  const nu = face > tip ? 0 : end * DIAG;
  const nw = (face > tip ? 1 : DIAG) * b.side;
  out.nx = nu * cos + nw * sin;
  out.ny = nu * sin - nw * cos;
  out.depth = -d;
  return true;
}

/** Ancho libre minimo (para el centro del auto) que tiene que dejar una obra. */
const MIN_FREE_LANE = 40;
/** Distancia desde la meta sin obras (px). */
const FIRST_BARRIER = 800;

/** El paso mas angosto que deja una obra, recorriendo la pista a lo largo de ella. */
function freeLane(track: Track, b: Barrier, s: number): number {
  const reach = b.half + b.depth + 60;
  const edge = track.def.width / 2 - WALL_MARGIN;
  const hit: BarrierHit = { nx: 0, ny: 0, depth: 0 };
  let narrowest = Infinity;
  for (let u = -reach; u <= reach; u += 12) {
    const p = track.pointAt(s + u / track.total);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    let run = 0;
    let best = 0;
    for (let lane = -edge; lane <= edge; lane += 4) {
      run = hitBarrier(b, p.x + nx * lane, p.y + ny * lane, CAR_RADIUS, hit) ? 0 : run + 4;
      if (run > best) best = run;
    }
    if (best < narrowest) narrowest = best;
  }
  return narrowest;
}

/**
 * Genera los obstaculos de una pista de forma determinista (misma seed -> mismo
 * layout, clave para el modo sala). En las rectas coloca:
 *  - flechas de turbo (recompensa),
 *  - obras a un lado (obligan a trazar).
 * Deja libre la zona de largada.
 */
export function buildObstacles(track: Track, seed: number): Obstacles {
  const rand = rng(seed);
  const barriers: Barrier[] = [];
  const boosts: BoostPad[] = [];
  const half = track.def.width / 2;

  const STEP = 0.007;
  let cooldown = 0;

  for (let s = 0.06; s < 0.94; s += STEP) {
    if (cooldown > 0) {
      cooldown -= STEP;
      continue;
    }
    // Solo en rectas: flecha u obra.
    if (curvatureAtS(track, s) < 0.12) {
      const roll = rand();
      if (roll < 0.34) {
        const p = offset(track, s, (rand() - 0.5) * half * 0.4);
        boosts.push({ x: p.x, y: p.y, angle: p.angle });
        cooldown = 0.1;
      } else if (roll < 0.64) {
        const side = rand() < 0.5 ? -1 : 1;
        const p = offset(track, s, side * half * 0.5);
        const barrier: Barrier = {
          x: p.x,
          y: p.y,
          angle: p.angle,
          half: half * 0.4,
          side,
          depth: half * 0.5 + BARRIER_FACE,
        };
        // Las puntas son rectas y la pista no: pegada a una horquilla cerrada podria
        // tapar todo el ancho. Ahi no va (la seed sigue dando el mismo layout).
        // Tampoco apenas se larga, con todos en paralelo y sin haber doblado todavia.
        if (s * track.total > FIRST_BARRIER && freeLane(track, barrier, s) >= MIN_FREE_LANE) barriers.push(barrier);
        cooldown = 0.12;
      }
    }
  }

  return { barriers, boosts };
}
