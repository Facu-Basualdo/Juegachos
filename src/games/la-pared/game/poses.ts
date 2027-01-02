/**
 * El cuerpo como numeros: una pose son cinco valores, el esqueleto sale de ellos y el
 * agujero de la pared es el mismo esqueleto engordado. Asi la silueta y el muñeco
 * nunca pueden decir cosas distintas.
 *
 * Se mira de atras: la izquierda de la pantalla es el brazo izquierdo.
 */

/** 0 = abajo, 1 = al costado, 2 = arriba. */
export type Arm = 0 | 1 | 2;
/** 0 = parado, 1 = abiertas, 2 = una pierna levantada. */
export type Legs = 0 | 1 | 2;

export interface Pose {
  l: Arm;
  r: Arm;
  legs: Legs;
  /** Agachado. */
  c: 0 | 1;
}

export const REST: Pose = { l: 0, r: 0, legs: 0, c: 0 };

/** Las cinco cosas que se pueden cambiar, cada una con su tecla. */
export type Part = "left" | "right" | "lift" | "open" | "crouch";

export function toggle(p: Pose, part: Part): Pose {
  switch (part) {
    case "left":
      return { ...p, l: ((p.l + 1) % 3) as Arm };
    case "right":
      return { ...p, r: ((p.r + 1) % 3) as Arm };
    case "lift":
      return { ...p, legs: p.legs === 2 ? 0 : 2 };
    case "open":
      return { ...p, legs: p.legs === 1 ? 0 : 1 };
    case "crouch":
      return { ...p, c: p.c ? 0 : 1 };
  }
}

export function same(a: Pose, b: Pose): boolean {
  return a.l === b.l && a.r === b.r && a.legs === b.legs && a.c === b.c;
}

/** Que partes estan mal, para señalarlas en rojo. */
export function wrongParts(a: Pose, b: Pose): { l: boolean; r: boolean; legs: boolean; c: boolean } {
  return { l: a.l !== b.l, r: a.r !== b.r, legs: a.legs !== b.legs, c: a.c !== b.c };
}

/** Cuantas teclas hay que tocar desde la pose de descanso. */
export function keysFor(p: Pose): number {
  return p.l + p.r + (p.legs ? 1 : 0) + p.c;
}

export function encode(p: Pose): number {
  return p.l + p.r * 3 + p.legs * 9 + p.c * 27;
}

export function decode(n: number): Pose {
  const v = Math.max(0, Math.min(53, Math.floor(n) || 0));
  return { l: (v % 3) as Arm, r: (Math.floor(v / 3) % 3) as Arm, legs: (Math.floor(v / 9) % 3) as Legs, c: v >= 27 ? 1 : 0 };
}

/**
 * Las poses elegidas a mano, de la mas facil a la mas rebuscada. No estan todas las
 * combinaciones: solo las que se reconocen de un vistazo.
 */
const P = (l: Arm, r: Arm, legs: Legs, c: 0 | 1 = 0): Pose => ({ l, r, legs, c });
export const POSES: Pose[][] = [
  // Una o dos teclas.
  [P(1, 1, 0), P(0, 0, 1), P(0, 0, 0, 1), P(1, 0, 0), P(0, 1, 0), P(0, 0, 2), P(1, 0, 1), P(0, 1, 1)],
  // Tres o cuatro.
  [P(2, 2, 0), P(1, 1, 1), P(2, 1, 0), P(1, 2, 0), P(1, 1, 2), P(1, 1, 0, 1), P(2, 0, 1), P(0, 2, 1), P(2, 0, 2), P(1, 0, 1, 1), P(0, 2, 0, 1)],
  // Cinco o seis.
  [P(2, 2, 1), P(2, 2, 2), P(2, 2, 0, 1), P(2, 1, 2), P(1, 2, 1), P(1, 2, 2), P(2, 1, 1), P(2, 2, 1, 1), P(1, 1, 1, 1), P(2, 0, 1, 1), P(1, 2, 0, 1), P(2, 1, 2, 1), P(1, 1, 2, 1)],
];

// ---------- Esqueleto ----------

/** Pose continua (para animar entre una y otra). */
export interface Shape {
  l: number;
  r: number;
  open: number;
  lift: number;
  c: number;
}

export function shapeOf(p: Pose): Shape {
  return { l: p.l, r: p.r, open: p.legs === 1 ? 1 : 0, lift: p.legs === 2 ? 1 : 0, c: p.c };
}

/** Puntos del cuerpo: x, y de cada articulacion. */
export interface Joints {
  hipY: number;
  head: [number, number];
  shL: [number, number];
  shR: [number, number];
  elL: [number, number];
  elR: [number, number];
  haL: [number, number];
  haR: [number, number];
  hipL: [number, number];
  hipR: [number, number];
  knL: [number, number];
  knR: [number, number];
  ftL: [number, number];
  ftR: [number, number];
}

const THIGH = 0.47;
const SHIN = 0.47;
const ARM = 0.4;
/** Angulo del brazo (0 = colgando) para abajo, costado y arriba. */
const ARM_ANGLE = [0.24, Math.PI / 2, Math.PI - 0.42];

function armAngle(v: number): number {
  const i = Math.max(0, Math.min(1, Math.floor(v)));
  const k = Math.max(0, Math.min(1, v - i));
  return ARM_ANGLE[i] + (ARM_ANGLE[i + 1] - ARM_ANGLE[i]) * k;
}

/** Rodilla de una pierna de dos huesos, siempre doblada hacia afuera (`side`). */
function knee(hx: number, hy: number, fx: number, fy: number, side: number): [number, number] {
  const dx = fx - hx;
  const dy = fy - hy;
  const d = Math.min(THIGH + SHIN - 0.001, Math.hypot(dx, dy) || 0.001);
  const a = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, THIGH * THIGH - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const px = -uy * side;
  const py = ux * side;
  const s = px * side >= 0 ? 1 : -1;
  return [hx + ux * a + px * h * s, hy + uy * a + py * h * s];
}

export function skeleton(s: Shape): Joints {
  const hipY = 1.02 - 0.46 * s.c - 0.1 * s.open;
  const spread = 0.17 + 0.5 * s.open + 0.12 * s.c;
  const shY = hipY + 0.6;
  const hipL: [number, number] = [-0.15, hipY];
  const hipR: [number, number] = [0.15, hipY];
  const ftL: [number, number] = [-spread, 0.1];
  // Pierna levantada: el muslo sale al costado y la pantorrilla cuelga.
  const upR: [number, number] = [0.15 + THIGH + 0.02, hipY - SHIN + 0.12];
  const ftR: [number, number] = [spread + (upR[0] - spread) * s.lift, 0.1 + (upR[1] - 0.1) * s.lift];
  const knL = knee(hipL[0], hipL[1], ftL[0], ftL[1], -1);
  let knR = knee(hipR[0], hipR[1], ftR[0], ftR[1], 1);
  const out: [number, number] = [0.15 + THIGH, hipY + 0.1];
  knR = [knR[0] + (out[0] - knR[0]) * s.lift, knR[1] + (out[1] - knR[1]) * s.lift];
  const arm = (side: number, v: number): [[number, number], [number, number], [number, number]] => {
    const a = armAngle(v);
    const sh: [number, number] = [side * 0.32, shY];
    const el: [number, number] = [sh[0] + side * Math.sin(a) * ARM, sh[1] - Math.cos(a) * ARM];
    const ha: [number, number] = [el[0] + side * Math.sin(a + 0.08) * ARM, el[1] - Math.cos(a + 0.08) * ARM];
    return [sh, el, ha];
  };
  const [shL, elL, haL] = arm(-1, s.l);
  const [shR, elR, haR] = arm(1, s.r);
  return { hipY, head: [0, shY + 0.42], shL, shR, elL, elR, haL, haR, hipL, hipR, knL, knR, ftL, ftR };
}

/** Radios de cada parte del cuerpo (los usan el muñeco y el agujero). */
export const R = { torso: 0.33, head: 0.3, arm: 0.125, leg: 0.16, foot: 0.17 };

function seg(px: number, py: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
}

/** Distancia con signo al contorno del cuerpo (negativa adentro). */
export function bodyDistance(j: Joints, x: number, y: number): number {
  return Math.min(
    seg(x, y, [0, j.hipY + 0.02], [0, j.hipY + 0.5]) - R.torso,
    Math.hypot(x - j.head[0], y - j.head[1]) - R.head,
    seg(x, y, j.shL, j.elL) - R.arm,
    seg(x, y, j.elL, j.haL) - R.arm,
    seg(x, y, j.shR, j.elR) - R.arm,
    seg(x, y, j.elR, j.haR) - R.arm,
    seg(x, y, j.hipL, j.knL) - R.leg,
    seg(x, y, j.knL, j.ftL) - R.leg,
    seg(x, y, j.hipR, j.knR) - R.leg,
    seg(x, y, j.knR, j.ftR) - R.leg,
  );
}

/** Contorno del agujero de una pose: el cuerpo engordado `grow`. */
export function holeOutline(p: Pose, grow = 0.13, step = 0.045): [number, number][] {
  return holeOutlines(p, [0], grow, step)[0];
}

/**
 * Contornos de los agujeros de toda la pared, uno por concursante en `xs`: marching
 * squares sobre la distancia al cuerpo mas cercano. Se calculan juntos porque los
 * brazos al costado de dos vecinos se tocan, y dos agujeros encimados rompian la pared:
 * asi salen unidos en uno solo.
 */
export function holeOutlines(p: Pose, xs: number[], grow = 0.13, step = 0.045): [number, number][][] {
  const j = skeleton(shapeOf(p));
  const x0 = Math.min(...xs) - 1.5;
  const y0 = -0.4;
  const nx = Math.ceil((Math.max(...xs) + 1.5 - x0) / step);
  const ny = Math.ceil(3.3 / step);
  const f = new Float32Array((nx + 1) * (ny + 1));
  for (let ix = 0; ix <= nx; ix++) {
    const x = x0 + ix * step;
    const near = xs.filter((c) => Math.abs(c - x) < 1.6);
    for (let iy = 0; iy <= ny; iy++) {
      let d = 1;
      for (const c of near) d = Math.min(d, bodyDistance(j, x - c, y0 + iy * step));
      f[iy * (nx + 1) + ix] = d - grow;
    }
  }
  const key = (a: number, b: number) => a * 100003 + b;
  const next = new Map<number, number>();
  const pts = new Map<number, [number, number]>();
  const edge = (ax: number, ay: number, bx: number, by: number): number => {
    const ia = ay * (nx + 1) + ax;
    const ib = by * (nx + 1) + bx;
    const k = key(Math.min(ia, ib), Math.max(ia, ib));
    if (!pts.has(k)) {
      const t = f[ia] / (f[ia] - f[ib]);
      pts.set(k, [x0 + (ax + (bx - ax) * t) * step, y0 + (ay + (by - ay) * t) * step]);
    }
    return k;
  };
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const i = y * (nx + 1) + x;
      const a = f[i] < 0;
      const b = f[i + 1] < 0;
      const c = f[i + nx + 2] < 0;
      const d = f[i + nx + 1] < 0;
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const E = () => edge(x, y, x + 1, y);
      const F = () => edge(x + 1, y, x + 1, y + 1);
      const G = () => edge(x, y + 1, x + 1, y + 1);
      const H = () => edge(x, y, x, y + 1);
      // Se recorre dejando el interior a la izquierda.
      const link = (p0: number, p1: number) => next.set(p0, p1);
      switch (code) {
        case 1: link(E(), H()); break;
        case 2: link(F(), E()); break;
        case 3: link(F(), H()); break;
        case 4: link(G(), F()); break;
        case 5: link(E(), F()); link(G(), H()); break;
        case 6: link(G(), E()); break;
        case 7: link(G(), H()); break;
        case 8: link(H(), G()); break;
        case 9: link(E(), G()); break;
        case 10: link(H(), E()); link(F(), G()); break;
        case 11: link(F(), G()); break;
        case 12: link(H(), F()); break;
        case 13: link(E(), F()); break;
        case 14: link(H(), E()); break;
      }
    }
  }
  // Los lazos que giran al reves son islas de pared sueltas en el aire: se descartan.
  const loops: { pts: [number, number][]; area: number }[] = [];
  while (next.size) {
    const loop: [number, number][] = [];
    let k: number | undefined = next.keys().next().value as number;
    while (k !== undefined && next.has(k)) {
      loop.push(pts.get(k)!);
      const n: number = next.get(k)!;
      next.delete(k);
      k = n;
    }
    let area = 0;
    for (let i = 0; i < loop.length; i++) {
      const [ax, ay] = loop[i];
      const [bx, by] = loop[(i + 1) % loop.length];
      area += ax * by - bx * ay;
    }
    loops.push({ pts: loop, area });
  }
  const big = loops.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a));
  return loops
    .filter((l) => Math.sign(l.area) === Math.sign(big.area) && Math.abs(l.area) > 0.5)
    .map(({ pts: q }) =>
      // Se sacan los puntos que casi no doblan: menos triangulos, mismo dibujo.
      q.filter((v, i) => {
        const a = q[(i + q.length - 1) % q.length];
        const b = q[(i + 1) % q.length];
        return Math.abs((v[0] - a[0]) * (b[1] - v[1]) - (v[1] - a[1]) * (b[0] - v[0])) > 1e-5 || i % 6 === 0;
      }),
    );
}
