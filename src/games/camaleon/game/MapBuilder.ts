import { MATERIALS } from "./materials";

/**
 * Arma un escenario a partir de datos: cajas, torneados (botellas, macetas, patas),
 * esferas y telas. No usa three ni el DOM, porque lo corren DOS programas: el juego (que
 * lo dibuja) y el horneador de luz (`scripts/camaleon/bake.ts`, en Node). Por eso tambien
 * el reparto del lightmap se calcula aca, solo con cuentas que dan igual en todos los
 * motores: si el navegador repartiera distinto que el horneador, la luz caeria en
 * cualquier lado (`layoutHash` lo controla).
 *
 * Medidas en metros. En las cajas `y` es la BASE, no el centro.
 */

export const LIGHTMAP = 1024;

export type Tint = string;
export type FaceName = "px" | "nx" | "py" | "ny" | "pz" | "nz";

/**
 * Como se apoya la textura en una cara:
 * - `world`: alineada al mundo (paredes y pisos: el dibujo sigue de una caja a otra),
 * - `local`: centrada en la cara (muebles),
 * - `fit`: la textura entera estirada a la cara (cuadros, carteles),
 * - un rectangulo `[u0, v0, u1, v1]` de la textura (etiquetas de productos).
 */
export type UvMode = "world" | "local" | "fit" | [number, number, number, number];

export interface FaceSpec {
  mat?: string;
  tint?: Tint;
  uv?: UvMode;
}

export interface BoxOpts {
  yaw?: number;
  tint?: Tint;
  uv?: UvMode;
  /** Choca (default true). */
  solid?: boolean;
  /** Caras con otro material, o `null` para no dibujarlas (tapadas). */
  faces?: Partial<Record<FaceName, FaceSpec | null>>;
  /** Inclinacion alrededor del eje x local (radianes): respaldos, tapas. No afecta el choque. */
  tilt?: number;
  /** Se esconde en las vistas desde arriba. */
  roof?: boolean;
  /** Resolucion del lightmap respecto de lo normal. */
  lm?: number;
}

export interface Solid {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  yaw: number;
}

/** Una grilla de vertices: es a la vez lo que se dibuja y una isla del lightmap. */
export interface Patch {
  mat: string;
  tint: Tint;
  roof: boolean;
  nu: number;
  nv: number;
  pos: number[];
  nor: number[];
  uv: number[];
  /** Tamaño real, para darle resolucion en el lightmap. */
  w: number;
  h: number;
  lm: number;
  /** Frente de una tela u hoja: el reves es la pieza siguiente, espejada en u. */
  thin?: boolean;
  cx: number;
  cy: number;
  cw: number;
  ch: number;
}

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** Rectangulo luminoso: dos lados (para lamparas redondas, un cuadradito). */
  ux: number;
  uz: number;
  color: [number, number, number];
}

/** Abertura por la que entra luz de cielo (ventana, patio): el horneador la muestrea. */
export interface Portal {
  p: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
}

export interface Prop {
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface Spot {
  x: number;
  z: number;
  yaw: number;
  y?: number;
}

/** Zona con nombre (para saber en que ambiente esta alguien). */
export interface Room {
  name: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface BuiltMap {
  patches: Patch[];
  solids: Solid[];
  lamps: Lamp[];
  portals: Portal[];
  props: Prop[];
  rooms: Room[];
  hiderSpawns: Spot[];
  /** Puerta por la que entran los que buscan. */
  seekerSpawns: Spot[];
  sun: { dir: [number, number, number]; color: [number, number, number] };
  sky: [number, number, number];
  bounds: { x0: number; z0: number; x1: number; z1: number };
  height: number;
  layoutHash: number;
}

type V3 = [number, number, number];

const FACE_AXES: Record<FaceName, { n: V3; u: V3; v: V3 }> = {
  px: { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  nx: { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  py: { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  ny: { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  pz: { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  nz: { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
};
const FACES = Object.keys(FACE_AXES) as FaceName[];

export class MapBuilder {
  readonly patches: Patch[] = [];
  readonly solids: Solid[] = [];
  readonly lamps: Lamp[] = [];
  readonly portals: Portal[] = [];
  readonly props: Prop[] = [];
  readonly rooms: Room[] = [];
  readonly hiderSpawns: Spot[] = [];
  readonly seekerSpawns: Spot[] = [];
  sun: BuiltMap["sun"] = { dir: [0.4, -0.8, 0.3], color: [9, 7.6, 5.6] };
  sky: V3 = [1.6, 1.9, 2.3];
  bounds: BuiltMap["bounds"] = { x0: -6, z0: -4.5, x1: 6, z1: 4.5 };
  height = 2.7;

  // Marco actual (los muebles se dibujan en su propio marco y se apoyan con `at`).
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private cos = 1;
  private sin = 0;
  private yaw = 0;
  private seed = 1;

  /** Dibuja en el marco de un mueble: origen en (x, y, z) y girado `yaw`. */
  at(x: number, y: number, z: number, yaw: number, draw: () => void): void {
    const prev = [this.ox, this.oy, this.oz, this.cos, this.sin, this.yaw];
    const p = this.world(x, y, z);
    [this.ox, this.oy, this.oz] = p;
    this.yaw += yaw;
    this.cos = Math.cos(this.yaw);
    this.sin = Math.sin(this.yaw);
    draw();
    [this.ox, this.oy, this.oz, this.cos, this.sin, this.yaw] = prev;
  }

  /** Un objeto con nombre: "piedra libre para Ana, al lado de ...". */
  prop(label: string, draw: () => void): void {
    const from = this.patches.length;
    draw();
    const b: Prop = { label, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };
    for (let i = from; i < this.patches.length; i++) {
      const p = this.patches[i].pos;
      for (let k = 0; k < p.length; k += 3) {
        b.minX = Math.min(b.minX, p[k]);
        b.maxX = Math.max(b.maxX, p[k]);
        b.minY = Math.min(b.minY, p[k + 1]);
        b.maxY = Math.max(b.maxY, p[k + 1]);
        b.minZ = Math.min(b.minZ, p[k + 2]);
        b.maxZ = Math.max(b.maxZ, p[k + 2]);
      }
    }
    if (from < this.patches.length) this.props.push(b);
  }

  /** Azar propio y sembrado: el mapa sale igual en todas las maquinas. */
  rnd(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }

  reseed(seed: number): void {
    this.seed = seed;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.rnd() * list.length))];
  }

  // ---------- Piezas ----------

  /** Caja apoyada en `y`, de `w` (x) por `h` (y) por `d` (z), centrada en (x, z). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: string, opts: BoxOpts = {}): void {
    const yaw = opts.yaw ?? 0;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const tc = Math.cos(opts.tilt ?? 0);
    const ts = Math.sin(opts.tilt ?? 0);
    const place = (lx: number, ly: number, lz: number): V3 => {
      // La inclinacion gira alrededor del borde de abajo.
      const ty = ly * tc - lz * ts;
      const tz = ly * ts + lz * tc;
      return this.world(x + lx * c + tz * s, y + ty, z - lx * s + tz * c);
    };
    const turn = (n: V3): V3 => {
      const ty = n[1] * tc - n[2] * ts;
      const tz = n[1] * ts + n[2] * tc;
      return this.rotate([n[0] * c + tz * s, ty, -n[0] * s + tz * c]);
    };
    for (const name of FACES) {
      const spec = opts.faces?.[name];
      if (spec === null) continue;
      const { n, u, v } = FACE_AXES[name];
      const fw = Math.abs(u[0]) * w + Math.abs(u[2]) * d;
      const fh = Math.abs(v[1]) * h + Math.abs(v[2]) * d;
      if (fw < 1e-4 || fh < 1e-4) continue;
      const m = spec?.mat ?? mat;
      const mode = spec?.uv ?? opts.uv ?? "local";
      const corner = (a: number, b: number): V3 =>
        place(
          (n[0] * w + u[0] * a * w + v[0] * b * w) / 2,
          h / 2 + (n[1] * h + v[1] * b * h) / 2,
          (n[2] * d + u[2] * a * d + v[2] * b * d) / 2,
        );
      const p00 = corner(-1, -1);
      const p10 = corner(1, -1);
      const p01 = corner(-1, 1);
      const p11 = corner(1, 1);
      const uv = this.faceUv(mode, m, fw, fh, p00, p10, p01, p11, turn(u), turn(v));
      this.push({
        mat: m, tint: spec?.tint ?? opts.tint ?? "#ffffff", roof: opts.roof ?? false,
        nu: 1, nv: 1,
        pos: [...p00, ...p10, ...p01, ...p11],
        nor: repeat(turn(n), 4),
        uv, w: fw, h: fh, lm: opts.lm ?? 1,
      });
    }
    if (opts.solid ?? true) this.solid(x, y, z, w, h, d, yaw);
  }

  /** Solo choque, sin dibujar nada (vidrios, volumenes simplificados). */
  solid(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): void {
    const p = this.world(x, y + h / 2, z);
    this.solids.push({ x: p[0], y: p[1], z: p[2], hx: w / 2, hy: h / 2, hz: d / 2, yaw: this.yaw + yaw });
  }

  /**
   * Torneado: gira un perfil `[radio, altura]` alrededor del eje vertical. Donde el perfil
   * quiebra mucho corta en otra pieza, asi el borde se ve filoso.
   */
  lathe(x: number, y: number, z: number, profile: [number, number][], mat: string, opts: { tint?: Tint; seg?: number; uv?: "wrap" | "local"; solid?: boolean; lm?: number; sx?: number; sz?: number } = {}): void {
    const seg = opts.seg ?? 10;
    const sx = opts.sx ?? 1;
    const sz = opts.sz ?? 1;
    const runs: [number, number][][] = [[profile[0]]];
    for (let i = 1; i < profile.length; i++) {
      const run = runs[runs.length - 1];
      run.push(profile[i]);
      if (i < profile.length - 1) {
        const a = Math.atan2(profile[i][1] - profile[i - 1][1], profile[i][0] - profile[i - 1][0]);
        const b = Math.atan2(profile[i + 1][1] - profile[i][1], profile[i + 1][0] - profile[i][0]);
        let d = Math.abs(a - b);
        if (d > Math.PI) d = 2 * Math.PI - d;
        if (d > 0.85) runs.push([profile[i]]);
      }
    }
    const size = MATERIALS[mat]?.size ?? [1, 1];
    for (const run of runs) {
      const nv = run.length - 1;
      let len = 0;
      let rMax = 0;
      const acc = [0];
      for (let i = 0; i < run.length; i++) {
        rMax = Math.max(rMax, run[i][0]);
        if (i > 0) {
          const dr = run[i][0] - run[i - 1][0];
          const dy = run[i][1] - run[i - 1][1];
          len += Math.sqrt(dr * dr + dy * dy);
          acc.push(len);
        }
      }
      if (len < 1e-4 || rMax < 1e-4) continue;
      const around = 6.2831853 * rMax;
      // La vuelta entera cierra el dibujo: cantidad entera de repeticiones.
      const reps = Math.max(1, Math.round(around / size[0]));
      const flat = Math.abs(run[nv][1] - run[0][1]) < 1e-4;
      const pos: number[] = [];
      const nor: number[] = [];
      const uv: number[] = [];
      for (let j = 0; j <= nv; j++) {
        const [r, h] = run[j];
        // Normal suavizada del perfil (hacia afuera, recorriendolo de abajo hacia arriba).
        const a = run[Math.max(0, j - 1)];
        const b = run[Math.min(nv, j + 1)];
        const dr = b[0] - a[0];
        const dy = b[1] - a[1];
        const l = Math.hypot(dr, dy) || 1;
        for (let i = 0; i <= seg; i++) {
          const th = (i / seg) * Math.PI * 2;
          const cs = Math.cos(th);
          const sn = Math.sin(th);
          pos.push(...this.world(x + sn * r * sx, y + h, z + cs * r * sz));
          nor.push(...this.rotate(norm([(sn * dy) / l / sx, -dr / l, (cs * dy) / l / sz])));
          if (flat || opts.uv === "local") uv.push((sn * r * sx) / size[0] + 0.5, flat ? (-cs * r * sz) / size[1] + 0.5 : h / size[1]);
          else uv.push((i / seg) * reps, (run[0][1] + acc[j]) / size[1]);
        }
      }
      this.push({ mat, tint: opts.tint ?? "#ffffff", roof: false, nu: seg, nv, pos, nor, uv, w: around, h: len, lm: opts.lm ?? 1 });
    }
    if (opts.solid) {
      let r = 0;
      let top = 0;
      for (const q of profile) {
        r = Math.max(r, q[0]);
        top = Math.max(top, q[1]);
      }
      this.solid(x, y, z, r * 1.8 * sx, top, r * 1.8 * sz);
    }
  }

  cyl(x: number, y: number, z: number, r: number, h: number, mat: string, opts: { tint?: Tint; seg?: number; top?: boolean; solid?: boolean; lm?: number; r2?: number } = {}): void {
    const profile: [number, number][] = [[r, 0], [opts.r2 ?? r, h]];
    if (opts.top ?? true) profile.push([0, h]);
    this.lathe(x, y, z, profile, mat, opts);
  }

  sphere(x: number, y: number, z: number, r: number, mat: string, opts: { tint?: Tint; seg?: number; sy?: number; solid?: boolean } = {}): void {
    const n = Math.max(3, Math.round((opts.seg ?? 8) / 2) + 1);
    const profile: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      profile.push([Math.sin(a) * r, r - Math.cos(a) * r * (opts.sy ?? 1)]);
    }
    this.lathe(x, y - r, z, profile, mat, { tint: opts.tint, seg: opts.seg ?? 8, solid: opts.solid });
  }

  /** Barra entre dos puntos (caños, patas inclinadas, palos): prisma de `sides` caras. */
  bar(a: V3, b: V3, r: number, mat: string, opts: { tint?: Tint; sides?: number; r2?: number } = {}): void {
    const sides = opts.sides ?? 6;
    const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ref: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(ref, d));
    const v = cross(d, u);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const size = MATERIALS[mat]?.size ?? [1, 1];
    for (let j = 0; j <= 1; j++) {
      const c = j === 0 ? a : b;
      const rr = j === 0 ? r : (opts.r2 ?? r);
      for (let i = 0; i <= sides; i++) {
        const th = (i / sides) * Math.PI * 2;
        const cs = Math.cos(th);
        const sn = Math.sin(th);
        const n: V3 = [u[0] * cs + v[0] * sn, u[1] * cs + v[1] * sn, u[2] * cs + v[2] * sn];
        pos.push(...this.world(c[0] + n[0] * rr, c[1] + n[1] * rr, c[2] + n[2] * rr));
        nor.push(...this.rotate(n));
        uv.push(i / sides, (j * len) / size[1]);
      }
    }
    this.push({ mat, tint: opts.tint ?? "#ffffff", roof: false, nu: sides, nv: 1, pos, nor, uv, w: 6.2831853 * r, h: len, lm: 0.7 });
  }

  /**
   * Tela: grilla entre cuatro esquinas (abajo izq, abajo der, arriba izq, arriba der) con
   * pliegues. Se ve de los dos lados.
   */
  cloth(p00: V3, p10: V3, p01: V3, p11: V3, mat: string, opts: { tint?: Tint; folds?: number; depth?: number; uv?: UvMode; nu?: number; nv?: number } = {}): void {
    const nu = opts.nu ?? Math.max(4, (opts.folds ?? 0) * 4);
    const nv = opts.nv ?? 1;
    const w = Math.hypot(p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]);
    const h = Math.hypot(p01[0] - p00[0], p01[1] - p00[1], p01[2] - p00[2]);
    const n = norm(cross([p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]], [p01[0] - p00[0], p01[1] - p00[1], p01[2] - p00[2]]));
    const depth = opts.depth ?? 0;
    const folds = opts.folds ?? 0;
    const size = MATERIALS[mat]?.size ?? [1, 1];
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const wave = Math.sin(u * folds * Math.PI * 2) * depth;
        const slope = (Math.cos(u * folds * Math.PI * 2) * depth * folds * Math.PI * 2) / Math.max(w, 0.01);
        const at = (k: number): number =>
          (p00[k] * (1 - u) + p10[k] * u) * (1 - v) + (p01[k] * (1 - u) + p11[k] * u) * v + n[k] * wave;
        const du = norm([p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]]);
        pos.push(...this.world(at(0), at(1), at(2)));
        nor.push(...this.rotate(norm([n[0] - du[0] * slope, n[1] - du[1] * slope, n[2] - du[2] * slope])));
        if (opts.uv === "fit") uv.push(u, v);
        else uv.push((u * w) / size[0], (v * h) / size[1]);
      }
    }
    const base = { mat, tint: opts.tint ?? "#ffffff", roof: false, nu, nv, w, h, lm: 1 };
    this.push({ ...base, thin: true, pos, nor, uv });
    // El reves: misma grilla recorrida al otro lado.
    const pos2: number[] = [];
    const nor2: number[] = [];
    const uv2: number[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = nu; i >= 0; i--) {
        const k = j * (nu + 1) + i;
        pos2.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
        nor2.push(-nor[k * 3], -nor[k * 3 + 1], -nor[k * 3 + 2]);
        uv2.push(uv[k * 2], uv[k * 2 + 1]);
      }
    }
    this.push({ ...base, pos: pos2, nor: nor2, uv: uv2 });
  }

  /** Triangulo o cuadrilatero suelto, de los dos lados (hojas, banderines). */
  leaf(a: V3, b: V3, c: V3, d: V3, mat: string, tint: Tint = "#ffffff"): void {
    const n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const h = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const front = [a, b, c, d];
    const back = [b, a, d, c];
    for (const [list, s] of [[front, 1], [back, -1]] as const) {
      this.push({
        mat, tint, roof: false, nu: 1, nv: 1,
        pos: list.flatMap((q) => this.world(q[0], q[1], q[2])),
        nor: repeat(this.rotate([n[0] * s, n[1] * s, n[2] * s]), 4),
        uv: [0, 0, 1, 0, 0, 1, 1, 1],
        w, h, lm: 0.6, thin: s === 1,
      });
    }
  }

  /** Luz de lampara: un cuadradito que mira para abajo. */
  lamp(x: number, y: number, z: number, size: number, color: V3): void {
    const p = this.world(x, y, z);
    this.lamps.push({ x: p[0], y: p[1], z: p[2], ux: size, uz: size, color });
  }

  portal(p: V3, u: V3, v: V3): void {
    this.portals.push({ p, u, v });
  }

  // ---------- Paredes ----------

  /**
   * Pared recta sobre un eje, con aberturas. `a` y `b` son los extremos; el grosor va
   * centrado. `sideA` es la cara que mira a la izquierda yendo de `a` a `b` (vista desde
   * arriba, con -z al norte), `sideB` la otra. `dado` parte la pared en zocalo alto
   * (friso) y paño, como en las casas y almacenes viejos.
   */
  wall(
    a: [number, number],
    b: [number, number],
    h: number,
    sideA: WallSide,
    sideB: WallSide,
    openings: { at: number; w: number; y0: number; y1: number }[] = [],
    opts: { t?: number; y?: number; cap?: Tint } = {},
  ): void {
    const t = opts.t ?? 0.14;
    const y = opts.y ?? 0;
    const horizontal = Math.abs(b[1] - a[1]) < 1e-6;
    const len = horizontal ? b[0] - a[0] : b[1] - a[1];
    const sign = Math.sign(len);
    const total = Math.abs(len);
    const dado = Math.max(sideA.dado ?? 0, sideB.dado ?? 0);
    // Cortes en largo (aberturas) y en alto (aberturas y friso): una grilla de paños.
    const uniq = (list: number[]): number[] => [...new Set(list.map((v) => Math.round(v * 1e4) / 1e4))].sort((p, q) => p - q);
    const xs = uniq([0, total, ...openings.flatMap((o) => [o.at - o.w / 2, o.at + o.w / 2])]);
    const ys = uniq([0, h, ...(dado > 0 ? [dado] : []), ...openings.flatMap((o) => [o.y0, o.y1])]).filter((v) => v >= 0 && v <= h);
    const full = (i: number, j: number): boolean => {
      if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false;
      const mx = (xs[i] + xs[i + 1]) / 2;
      const my = (ys[j] + ys[j + 1]) / 2;
      return !openings.some((o) => Math.abs(mx - o.at) < o.w / 2 && my > o.y0 && my < o.y1);
    };
    // Izquierda yendo hacia +x es -z; yendo hacia +z es +x.
    const left: FaceName = horizontal ? (sign > 0 ? "nz" : "pz") : sign > 0 ? "px" : "nx";
    const right: FaceName = horizontal ? (sign > 0 ? "pz" : "nz") : sign > 0 ? "nx" : "px";
    const start: FaceName = horizontal ? (sign > 0 ? "nx" : "px") : sign > 0 ? "nz" : "pz";
    const end: FaceName = horizontal ? (sign > 0 ? "px" : "nx") : sign > 0 ? "pz" : "nz";
    const jamb: FaceSpec = { mat: "revoque", tint: opts.cap ?? "#efe3c8", uv: "world" };
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < ys.length - 1; j++) {
        if (!full(i, j)) continue;
        const mid = ((xs[i] + xs[i + 1]) / 2) * sign;
        const span = xs[i + 1] - xs[i];
        const low = ys[j + 1] <= dado + 1e-4;
        const spec = (side: WallSide): FaceSpec =>
          low && side.dadoMat ? { mat: side.dadoMat, tint: side.dadoTint, uv: "world" } : { mat: side.mat, tint: side.tint, uv: "world" };
        const faces: Partial<Record<FaceName, FaceSpec | null>> = {
          [left]: spec(sideA),
          [right]: spec(sideB),
          // Los cantos solo se dibujan donde dan a una abertura (o a la punta de la pared).
          [start]: full(i - 1, j) ? null : jamb,
          [end]: full(i + 1, j) ? null : jamb,
          // Arriba de todo la pared se ve cortada (la vista desde arriba, sin techo).
          py: full(i, j + 1) ? null : j === ys.length - 2 ? { mat: "canto" } : jamb,
          ny: full(i, j - 1) || j === 0 ? null : jamb,
        };
        this.box(
          horizontal ? a[0] + mid : a[0], y + ys[j], horizontal ? a[1] : a[1] + mid,
          horizontal ? span : t, ys[j + 1] - ys[j], horizontal ? t : span,
          "revoque", { faces, uv: "world" },
        );
      }
    }
  }

  // ---------- Interno ----------

  private world(x: number, y: number, z: number): V3 {
    return [this.ox + x * this.cos + z * this.sin, this.oy + y, this.oz - x * this.sin + z * this.cos];
  }

  private rotate(n: V3): V3 {
    return [n[0] * this.cos + n[2] * this.sin, n[1], -n[0] * this.sin + n[2] * this.cos];
  }

  private faceUv(mode: UvMode, mat: string, w: number, h: number, p00: V3, p10: V3, p01: V3, p11: V3, u: V3, v: V3): number[] {
    if (mode === "fit") return [0, 0, 1, 0, 0, 1, 1, 1];
    if (Array.isArray(mode)) return [mode[0], mode[1], mode[2], mode[1], mode[0], mode[3], mode[2], mode[3]];
    const size = MATERIALS[mat]?.size ?? [1, 1];
    if (mode === "world") {
      const dot = (p: V3, q: V3): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
      return [p00, p10, p01, p11].flatMap((p) => [dot(p, u) / size[0], dot(p, v) / size[1]]);
    }
    const a = w / size[0] / 2;
    const b = h / size[1] / 2;
    return [0.5 - a, 0.5 - b, 0.5 + a, 0.5 - b, 0.5 - a, 0.5 + b, 0.5 + a, 0.5 + b];
  }

  private push(p: Omit<Patch, "cx" | "cy" | "cw" | "ch">): void {
    if (!MATERIALS[p.mat]) throw new Error(`Camaleon: material desconocido "${p.mat}"`);
    this.patches.push({ ...p, cx: 0, cy: 0, cw: 0, ch: 0 });
  }

  build(): BuiltMap {
    const layoutHash = packLightmap(this.patches);
    return {
      patches: this.patches,
      solids: this.solids,
      lamps: this.lamps,
      portals: this.portals,
      props: this.props,
      rooms: this.rooms,
      hiderSpawns: this.hiderSpawns,
      seekerSpawns: this.seekerSpawns,
      sun: this.sun,
      sky: this.sky,
      bounds: this.bounds,
      height: this.height,
      layoutHash,
    };
  }
}

export interface WallSide {
  mat: string;
  tint?: Tint;
  /** Altura del friso y su material. */
  dado?: number;
  dadoMat?: string;
  dadoTint?: Tint;
}

// ---------- Reparto del lightmap ----------

/**
 * Cada pieza lleva un rectangulo del lightmap con la resolucion que le toca por tamaño.
 * Se busca la mayor densidad que entra. Devuelve un resumen del reparto: va guardado con
 * la luz horneada, y si no coincide es que el mapa cambio y hay que hornear de nuevo.
 */
function packLightmap(patches: Patch[]): number {
  const order = patches.map((_, i) => i);
  const tryPack = (density: number, commit: boolean): boolean => {
    const w: number[] = [];
    const h: number[] = [];
    for (const p of patches) {
      const d = MATERIALS[p.mat].glow !== undefined ? 0 : density * p.lm * (p.roof ? 0.45 : 1);
      // El resto evita que un redondeo en el ultimo bit cambie el tamaño.
      w.push(Math.min(LIGHTMAP - 2, Math.max(2, Math.ceil(p.w * d - 1e-6))) + 2);
      h.push(Math.min(LIGHTMAP - 2, Math.max(2, Math.ceil(p.h * d - 1e-6))) + 2);
    }
    const sorted = [...order].sort((a, b) => h[b] - h[a] || w[b] - w[a] || a - b);
    let x = 0;
    let y = 0;
    let shelf = 0;
    for (const i of sorted) {
      if (x + w[i] > LIGHTMAP) {
        x = 0;
        y += shelf;
        shelf = 0;
      }
      if (shelf === 0) shelf = h[i];
      if (y + shelf > LIGHTMAP) return false;
      if (commit) {
        patches[i].cx = x + 1;
        patches[i].cy = y + 1;
        patches[i].cw = w[i] - 2;
        patches[i].ch = h[i] - 2;
      }
      x += w[i];
    }
    return true;
  };
  let lo = 4;
  let hi = 200;
  for (let k = 0; k < 14; k++) {
    const mid = (lo + hi) / 2;
    if (tryPack(mid, false)) lo = mid;
    else hi = mid;
  }
  tryPack(lo, true);
  let hash = 2166136261;
  for (const p of patches) {
    for (const v of [p.cx, p.cy, p.cw, p.ch, p.nu, p.nv]) {
      hash ^= v;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
  }
  return hash;
}

/** Coordenada de lightmap (0..1) de un vertice de la grilla: cae en el centro de su texel. */
export function lightmapUv(p: Patch, i: number, j: number): [number, number] {
  const u = p.cx + 0.5 + (i / p.nu) * (p.cw - 1);
  const v = p.cy + 0.5 + (j / p.nv) * (p.ch - 1);
  return [u / LIGHTMAP, v / LIGHTMAP];
}

function repeat(v: V3, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(v[0], v[1], v[2]);
  return out;
}

function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
