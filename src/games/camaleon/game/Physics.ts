import type { Solid } from "./MapBuilder";

/**
 * Choques contra cajas quietas (metodo aprobado: controlador cinematico de paso fijo,
 * igual que La Feria, sin motor de fisica). Todo el escenario son cajas con giro
 * alrededor de Y; contra ellas chocan los cuerpos, la camara y la busqueda de paredes.
 */
export interface Box extends Solid {
  cos: number;
  sin: number;
  /** Radio en planta, para descartar rapido. */
  reach: number;
}

export interface RayHit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
}

export class CollisionWorld {
  readonly boxes: Box[];
  private readonly near: Box[] = [];

  constructor(solids: Solid[]) {
    this.boxes = solids.map((s) => ({ ...s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), reach: Math.hypot(s.hx, s.hz) }));
  }

  /** Cajas a menos de `r` en planta. Reusa la lista: no guardarla. */
  around(x: number, z: number, r: number): Box[] {
    this.near.length = 0;
    for (const b of this.boxes) {
      const d = b.reach + r;
      const dx = b.x - x;
      const dz = b.z - z;
      if (dx * dx + dz * dz < d * d) this.near.push(b);
    }
    return this.near;
  }

  /**
   * Primer choque de un rayo (direccion unitaria), o null. La camara tira varios por
   * cuadro contra todas las cajas: no reserva memoria hasta tener el resultado.
   */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
    let limit = max;
    let found: Box | null = null;
    let axis = 0;
    const flat = Math.hypot(dx, dz) || 1e-9;
    for (const b of this.boxes) {
      const rx = ox - b.x;
      const rz = oz - b.z;
      // En planta el rayo pasa lejos, o la caja quedo atras.
      if (Math.abs(rx * dz - rz * dx) > b.reach * flat) continue;
      const along = -(rx * dx + rz * dz);
      if (along < -b.reach * flat || along > (limit * flat + b.reach) * flat) continue;

      // Entrada y salida por cada par de caras, en el marco de la caja.
      let t0 = 0;
      let t1 = limit;
      let side = -1;
      const ex = dx * b.cos - dz * b.sin;
      const lx = rx * b.cos - rz * b.sin;
      if (Math.abs(ex) < 1e-9) {
        if (Math.abs(lx) > b.hx) continue;
      } else {
        const c = -lx / ex;
        const r = b.hx / Math.abs(ex);
        if (c - r > t0) {
          t0 = c - r;
          side = 0;
        }
        if (c + r < t1) t1 = c + r;
        if (t0 > t1) continue;
      }
      const ly = oy - b.y;
      if (Math.abs(dy) < 1e-9) {
        if (Math.abs(ly) > b.hy) continue;
      } else {
        const c = -ly / dy;
        const r = b.hy / Math.abs(dy);
        if (c - r > t0) {
          t0 = c - r;
          side = 1;
        }
        if (c + r < t1) t1 = c + r;
        if (t0 > t1) continue;
      }
      const ez = dx * b.sin + dz * b.cos;
      const lz = rx * b.sin + rz * b.cos;
      if (Math.abs(ez) < 1e-9) {
        if (Math.abs(lz) > b.hz) continue;
      } else {
        const c = -lz / ez;
        const r = b.hz / Math.abs(ez);
        if (c - r > t0) {
          t0 = c - r;
          side = 2;
        }
        if (c + r < t1) t1 = c + r;
        if (t0 > t1) continue;
      }
      // Arrancando adentro de una caja no hay cara de entrada: se ignora.
      if (side < 0 || t0 >= limit) continue;
      limit = t0;
      axis = side;
      found = b;
    }
    if (!found) return null;
    if (axis === 1) return { t: limit, nx: 0, ny: dy > 0 ? -1 : 1, nz: 0 };
    if (axis === 0) {
      const n = dx * found.cos - dz * found.sin > 0 ? -1 : 1;
      return { t: limit, nx: n * found.cos, ny: 0, nz: -n * found.sin };
    }
    const n = dx * found.sin + dz * found.cos > 0 ? -1 : 1;
    return { t: limit, nx: n * found.sin, ny: 0, nz: n * found.cos };
  }
}

/**
 * Cuanto hay que correr en planta una bolita para sacarla de una caja (null si no la
 * toca). Lo que apenas se apoya arriba o abajo no cuenta: se esta parado, no chocando.
 *
 * `ax, az` es de donde sale esa parte (el eje del cuerpo). Si en el medio esta la caja, la
 * bolita vuelve por la cara por la que entro: las paredes son finitas, y un brazo que ya
 * paso la mitad tiraba del cuerpo entero para el otro lado.
 */
export function pushOut(b: Box, x: number, y: number, z: number, r: number, ax: number, az: number): { x: number; z: number } | null {
  const dy = Math.abs(y - b.y) - b.hy;
  if (dy >= r) return null;
  const rx = x - b.x;
  const rz = z - b.z;
  const lx = rx * b.cos - rz * b.sin;
  const lz = rx * b.sin + rz * b.cos;
  const ox = Math.abs(lx) - b.hx;
  const oz = Math.abs(lz) - b.hz;
  if (ox >= r || oz >= r) return null;
  // Radio que le queda a la altura del borde de la caja.
  const reach = dy > 0 ? Math.sqrt(r * r - dy * dy) : r;
  let px = 0;
  let pz = 0;
  const sx = (ax - b.x) * b.cos - (az - b.z) * b.sin;
  const sz = (ax - b.x) * b.sin + (az - b.z) * b.cos;
  const face = entry(sx, sz, lx, lz, b.hx, b.hz);
  if (face && dy <= -r * 0.35) {
    if (face === "x") px = Math.sign(sx) * (b.hx + reach) - lx;
    else pz = Math.sign(sz) * (b.hz + reach) - lz;
  } else if (ox > 0 && oz > 0) {
    const d = Math.hypot(ox, oz);
    if (d >= reach) return null;
    const k = (reach - d) / (d || 1);
    px = Math.sign(lx) * ox * k;
    pz = Math.sign(lz) * oz * k;
  } else if (ox > 0) {
    if (ox >= reach) return null;
    px = Math.sign(lx) * (reach - ox);
  } else if (oz > 0) {
    if (oz >= reach) return null;
    pz = Math.sign(lz) * (reach - oz);
  } else {
    // El centro cae adentro de la planta: apoyado arriba (o rozando abajo) no se empuja.
    if (dy > -r * 0.35) return null;
    if (ox > oz) px = (lx >= 0 ? 1 : -1) * (reach - ox);
    else pz = (lz >= 0 ? 1 : -1) * (reach - oz);
  }
  return { x: px * b.cos + pz * b.sin, z: -px * b.sin + pz * b.cos };
}

/** Cara (del eje x o del z) por la que un segmento que arranca afuera entra al rectangulo, o null si no lo cruza. */
function entry(sx: number, sz: number, x: number, z: number, hx: number, hz: number): "x" | "z" | null {
  let t0 = 0;
  let t1 = 1;
  let face: "x" | "z" | null = null;
  for (const [axis, from, to, half] of [["x", sx, x, hx], ["z", sz, z, hz]] as const) {
    const d = to - from;
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(from) >= half) return null;
      continue;
    }
    const near = (-Math.sign(d) * half - from) / d;
    const far = (Math.sign(d) * half - from) / d;
    if (near > t0) {
      t0 = near;
      face = axis;
    }
    t1 = Math.min(t1, far);
    if (t0 >= t1) return null;
  }
  return face;
}
