import * as THREE from "three";
import type { LimbPose, PoseDef } from "./poses";
import type { Vec3 } from "./CamaleonProtocol";

/**
 * El maniqui: 17 piezas rigidas (como el muñeco articulado de los dibujantes), cada una
 * un "loft" de elipses a lo largo de su eje. Todo lo de aca es estatico y compartido por
 * todos los cuerpos:
 *
 * - la malla (un solo BufferGeometry, con la pieza de cada vertice en un atributo),
 * - el atlas donde se pinta (una isla rectangular por pieza: horizontal = la vuelta,
 *   vertical = el largo) y, por cada texel, su punto y su normal sobre la pieza,
 * - una malla mas gruesa para los rayos (pintar, disparar, apuntar).
 *
 * El reparto del atlas se calcula al cargar solo con + - * / y raices, que dan lo mismo
 * en todos los navegadores: la pintura viaja como lista de texels, asi que dos clientes
 * con islas distintas se verian pintados cualquier cosa.
 */

/** Lado del atlas de pintura (cuadrado). */
export const ATLAS = 320;
/** Texels de borde de cada isla (los cubren los mipmaps y el filtrado). */
const GUTTER = 2;
/** Medio ancho de las ranuras de las articulaciones, en metros. */
const SEAM_WIDTH = 0.0075;

/** Anillo del perfil: posicion en el eje, radios en x y en z, y corrimiento del centro en z. */
type Ring = [t: number, rx: number, rz: number, oz?: number];

interface PartDef {
  name: string;
  parent: number;
  /** Articulacion, en el marco de la pieza de la que cuelga. */
  at: Vec3;
  rings: Ring[];
  /** Peso de resolucion en el atlas (lo que casi no se ve lleva menos). */
  detail?: number;
  /** Ranuras de la articulacion: alturas (en el eje) donde va la linea fina. */
  seams?: number[];
}

export const PART = {
  pelvis: 0, abdomen: 1, chest: 2, neck: 3, head: 4,
  armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10,
  thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16,
} as const;

const UPPER_ARM: Ring[] = [
  [0.062, 0, 0], [0.054, 0.037, 0.037], [0.027, 0.059, 0.06], [-0.008, 0.062, 0.064], [-0.05, 0.055, 0.058],
  [-0.12, 0.052, 0.056], [-0.2, 0.046, 0.049], [-0.25, 0.043, 0.045], [-0.29, 0.03, 0.031], [-0.304, 0, 0],
];
const FOREARM: Ring[] = [
  [0.044, 0, 0], [0.036, 0.028, 0.028], [0.012, 0.046, 0.047], [-0.02, 0.048, 0.05], [-0.07, 0.047, 0.05],
  [-0.14, 0.041, 0.043], [-0.2, 0.035, 0.037], [-0.235, 0.033, 0.035], [-0.258, 0.021, 0.022], [-0.268, 0, 0],
];
const HAND: Ring[] = [
  [0.026, 0, 0], [0.02, 0.02, 0.022], [-0.008, 0.028, 0.038], [-0.05, 0.03, 0.05], [-0.09, 0.027, 0.05],
  [-0.128, 0.021, 0.041], [-0.155, 0.012, 0.024], [-0.166, 0, 0],
];
const THIGH: Ring[] = [
  [0.08, 0, 0], [0.069, 0.046, 0.046], [0.035, 0.08, 0.083], [-0.02, 0.089, 0.095], [-0.1, 0.084, 0.091],
  [-0.2, 0.074, 0.079], [-0.3, 0.063, 0.067], [-0.37, 0.058, 0.06], [-0.415, 0.042, 0.043], [-0.434, 0, 0],
];
const SHIN: Ring[] = [
  [0.056, 0, 0], [0.046, 0.034, 0.034], [0.015, 0.056, 0.057], [-0.03, 0.058, 0.062, -0.002], [-0.1, 0.058, 0.066, -0.007],
  [-0.18, 0.052, 0.058, -0.006], [-0.28, 0.042, 0.045, -0.002], [-0.35, 0.039, 0.041], [-0.383, 0.026, 0.026], [-0.394, 0, 0],
];
/** El pie es un loft que va hacia adelante: su eje "abajo" es la punta y su +z es arriba. */
const FOOT: Ring[] = [
  [0.07, 0, 0, -0.043], [0.063, 0.028, 0.024, -0.045], [0.034, 0.044, 0.037, -0.038], [0, 0.049, 0.04, -0.035],
  [-0.05, 0.053, 0.035, -0.04], [-0.1, 0.057, 0.028, -0.047], [-0.145, 0.053, 0.022, -0.053], [-0.172, 0.037, 0.016, -0.059],
  [-0.186, 0, 0, -0.062],
];

const PARTS: PartDef[] = [
  {
    name: "pelvis", parent: -1, at: [0, 0, 0], seams: [0.066],
    rings: [
      [0.092, 0, 0], [0.086, 0.066, 0.056], [0.054, 0.12, 0.094], [0.01, 0.146, 0.111], [-0.035, 0.142, 0.109],
      [-0.08, 0.106, 0.088], [-0.108, 0.054, 0.049], [-0.117, 0, 0],
    ],
  },
  {
    name: "abdomen", parent: 0, at: [0, 0.07, 0], detail: 0.8,
    rings: [
      [0.082, 0, 0], [0.072, 0.054, 0.046], [0.036, 0.1, 0.083], [0, 0.11, 0.09], [-0.035, 0.1, 0.083],
      [-0.062, 0.054, 0.046], [-0.072, 0, 0],
    ],
  },
  {
    name: "chest", parent: 1, at: [0, 0.06, 0], seams: [0.026],
    rings: [
      [0.322, 0, 0], [0.317, 0.05, 0.045], [0.302, 0.098, 0.07], [0.274, 0.141, 0.09], [0.23, 0.165, 0.105],
      [0.18, 0.171, 0.114, 0.003], [0.12, 0.161, 0.114, 0.004], [0.06, 0.14, 0.104, 0.002], [0.015, 0.114, 0.089], [-0.017, 0.074, 0.06],
      [-0.03, 0, 0],
    ],
  },
  { name: "neck", parent: 2, at: [0, 0.3, 0], detail: 0.8, rings: [[0.1, 0.04, 0.042], [0.06, 0.043, 0.045], [0.01, 0.05, 0.052], [-0.03, 0.06, 0.06]] },
  {
    name: "head", parent: 3, at: [0, 0.066, 0.006],
    rings: [
      [0.262, 0, 0], [0.254, 0.046, 0.053], [0.228, 0.078, 0.09], [0.182, 0.097, 0.111], [0.128, 0.101, 0.115],
      [0.076, 0.089, 0.102, 0.002], [0.034, 0.067, 0.078, 0.006], [0.006, 0.037, 0.044, 0.009], [-0.005, 0, 0, 0.01],
    ],
  },
  { name: "armL", parent: 2, at: [0.194, 0.236, 0], rings: UPPER_ARM, seams: [-0.052, -0.245] },
  { name: "foreL", parent: 5, at: [0, -0.27, 0], rings: FOREARM, seams: [-0.04, -0.228] },
  { name: "handL", parent: 6, at: [0, -0.24, 0], rings: HAND },
  { name: "armR", parent: 2, at: [-0.194, 0.236, 0], rings: UPPER_ARM, seams: [-0.052, -0.245] },
  { name: "foreR", parent: 8, at: [0, -0.27, 0], rings: FOREARM, seams: [-0.04, -0.228] },
  { name: "handR", parent: 9, at: [0, -0.24, 0], rings: HAND },
  { name: "thighL", parent: 0, at: [0.087, -0.045, 0], rings: THIGH, seams: [-0.352] },
  { name: "shinL", parent: 11, at: [0, -0.39, 0], rings: SHIN, seams: [-0.048, -0.336] },
  { name: "footL", parent: 12, at: [0, -0.37, 0], rings: FOOT },
  { name: "thighR", parent: 0, at: [-0.087, -0.045, 0], rings: THIGH, seams: [-0.352] },
  { name: "shinR", parent: 14, at: [0, -0.39, 0], rings: SHIN, seams: [-0.048, -0.336] },
  { name: "footR", parent: 15, at: [0, -0.37, 0], rings: FOOT },
];

export const PART_COUNT = PARTS.length;

/**
 * Las partes que se pintan de un toque. El cuello va con la cabeza y la panza con la cadera:
 * sueltos son dos franjas a las que nadie les acierta con el dedo.
 */
export const ZONES: readonly (readonly number[])[] = [
  [PART.head, PART.neck], [PART.chest], [PART.abdomen, PART.pelvis],
  [PART.armL], [PART.foreL], [PART.handL], [PART.armR], [PART.foreR], [PART.handR],
  [PART.thighL], [PART.shinL], [PART.footL], [PART.thighR], [PART.shinR], [PART.footR],
];
export const ZONE_OF: readonly number[] = PARTS.map((_, p) => ZONES.findIndex((z) => z.includes(p)));

// ---------- Superficie de una pieza ----------

/** Perfil suavizado y reparametrizado por largo: `at(v)` con v en 0..1 de punta a punta. */
class Profile {
  readonly length: number;
  readonly perimeter: number;
  private readonly table: Float64Array;
  private readonly n: number;

  constructor(rings: Ring[]) {
    const sub = 12;
    const dense: number[][] = [];
    const get = (i: number): number[] => {
      const r = rings[Math.max(0, Math.min(rings.length - 1, i))];
      return [r[0], r[1], r[2], r[3] ?? 0];
    };
    for (let i = 0; i < rings.length - 1; i++) {
      const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      for (let k = 0; k < sub; k++) dense.push(b.map((_, j) => catmull(a[j], b[j], c[j], d[j], k / sub)));
    }
    dense.push(get(rings.length - 1));
    for (const p of dense) {
      p[1] = Math.max(0, p[1]);
      p[2] = Math.max(0, p[2]);
    }
    const acc = [0];
    for (let i = 1; i < dense.length; i++) {
      const dt = dense[i][0] - dense[i - 1][0];
      const dr = (dense[i][1] + dense[i][2] - dense[i - 1][1] - dense[i - 1][2]) / 2;
      acc.push(acc[i - 1] + Math.sqrt(dt * dt + dr * dr));
    }
    this.length = acc[acc.length - 1];
    let per = 0;
    for (const p of dense) per = Math.max(per, ellipsePerimeter(p[1], p[2]));
    this.perimeter = per;

    this.n = 96;
    this.table = new Float64Array((this.n + 1) * 4);
    let j = 0;
    for (let i = 0; i <= this.n; i++) {
      const s = (this.length * i) / this.n;
      while (j < acc.length - 2 && acc[j + 1] < s) j++;
      const f = acc[j + 1] > acc[j] ? (s - acc[j]) / (acc[j + 1] - acc[j]) : 0;
      for (let c = 0; c < 4; c++) this.table[i * 4 + c] = dense[j][c] + (dense[j + 1][c] - dense[j][c]) * f;
    }
  }

  private sample(v: number, c: number): number {
    const x = Math.max(0, Math.min(1, v)) * this.n;
    const i = Math.min(this.n - 1, Math.floor(x));
    const f = x - i;
    return this.table[i * 4 + c] * (1 - f) + this.table[(i + 1) * 4 + c] * f;
  }

  /** Punto y normal en (u, v): u da la vuelta (0 = adelante, 0.25 = izquierda), v baja por el eje. */
  point(u: number, v: number, pos: THREE.Vector3, normal: THREE.Vector3): void {
    const th = u * Math.PI * 2;
    const sn = Math.sin(th);
    const cs = Math.cos(th);
    const rx = this.sample(v, 1);
    const rz = this.sample(v, 2);
    pos.set(rx * sn, this.sample(v, 0), this.sample(v, 3) + rz * cs);
    const e = 0.006;
    const v0 = Math.max(0, v - e);
    const v1 = Math.min(1, v + e);
    const dt = this.sample(v1, 0) - this.sample(v0, 0);
    const drx = this.sample(v1, 1) - this.sample(v0, 1);
    const drz = this.sample(v1, 2) - this.sample(v0, 2);
    const doz = this.sample(v1, 3) - this.sample(v0, 3);
    // dS/dv x dS/du (con radio minimo: en las puntas la vuelta se achica a cero).
    const ax = drx * sn;
    const ay = dt;
    const az = doz + drz * cs;
    const bx = Math.max(rx, 1e-4) * cs;
    const bz = -Math.max(rz, 1e-4) * sn;
    normal.set(ay * bz, az * bx - ax * bz, -ay * bx).normalize();
  }
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** Ramanujan: solo raices, igual en todos los motores. */
function ellipsePerimeter(a: number, b: number): number {
  return 3.14159265 * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

// ---------- Atlas ----------

interface Island {
  x: number;
  y: number;
  w: number;
  h: number;
}

function packIslands(profiles: Profile[]): Island[] {
  const order = PARTS.map((_, i) => i);
  const sizes = (density: number): { w: number; h: number }[] =>
    PARTS.map((p, i) => {
      const d = density * (p.detail ?? 1);
      return {
        w: Math.max(8, Math.floor(profiles[i].perimeter * d)),
        h: Math.max(8, Math.floor(profiles[i].length * d)),
      };
    });
  /** Estantes de alto decreciente; null si no entra. */
  const tryPack = (density: number): Island[] | null => {
    const s = sizes(density);
    const sorted = [...order].sort((a, b) => s[b].h - s[a].h || s[b].w - s[a].w || a - b);
    const out: Island[] = new Array<Island>(PARTS.length);
    const shelves: { y: number; h: number; x: number }[] = [];
    let top = 0;
    for (const i of sorted) {
      const w = s[i].w + GUTTER * 2;
      const h = s[i].h + GUTTER * 2;
      let shelf = shelves.find((q) => q.h >= h && q.x + w <= ATLAS);
      if (!shelf) {
        if (top + h > ATLAS || w > ATLAS) return null;
        shelf = { y: top, h, x: 0 };
        shelves.push(shelf);
        top += h;
      }
      out[i] = { x: shelf.x + GUTTER, y: shelf.y + GUTTER, w: s[i].w, h: s[i].h };
      shelf.x += w;
    }
    return out;
  };
  let lo = 40;
  let hi = 600;
  let best = tryPack(lo)!;
  for (let k = 0; k < 16; k++) {
    const mid = (lo + hi) / 2;
    const res = tryPack(mid);
    if (res) {
      best = res;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return best;
}

// ---------- Datos compartidos ----------

/** Todos los texels pintables, agrupados por pieza (`start[p] .. start[p + 1]`). */
export interface Texels {
  count: number;
  start: Uint32Array;
  /** Indice en el atlas (y * ATLAS + x). */
  index: Uint32Array;
  /** Punto y normal sobre la pieza (marco local), de a tres. */
  pos: Float32Array;
  nor: Float32Array;
  /** Borde de las islas: que texel copia cada uno. */
  gutterDst: Uint32Array;
  gutterSrc: Uint32Array;
  /** Ancho de la isla de cada pieza (para el codec). */
  width: Uint16Array;
  /** Cuanto oscurece la ranura en cada texel (255 = nada). Va en el alfa de la pintura. */
  seam: Uint8Array;
}

/** Malla gruesa de una pieza para los rayos: triangulos sueltos y su esfera. */
export interface RayPart {
  tris: Float32Array;
  cx: number;
  cy: number;
  cz: number;
  r: number;
}

export interface Probe {
  part: number;
  x: number;
  y: number;
  z: number;
  r: number;
}

interface Shared {
  geometry: THREE.BufferGeometry;
  texels: Texels;
  ray: RayPart[];
  probes: Probe[];
  /** Vertices de la malla (para apoyar cada pose en su punto mas bajo). */
  verts: Float32Array;
  vertPart: Uint8Array;
}

let shared: Shared | null = null;

export function mannequin(): Shared {
  shared ??= build();
  return shared;
}

function build(): Shared {
  const profiles = PARTS.map((p) => new Profile(p.rings));
  const islands = packIslands(profiles);
  const pos = new THREE.Vector3();
  const nor = new THREE.Vector3();

  // Malla.
  const vp: number[] = [];
  const vn: number[] = [];
  const vt: number[] = [];
  const vb: number[] = [];
  const index: number[] = [];
  const SEG = 22;
  profiles.forEach((prof, p) => {
    const isl = islands[p];
    const rows = Math.max(9, Math.min(20, Math.round(prof.length / 0.024)));
    const base = vp.length / 3;
    for (let j = 0; j <= rows; j++) {
      // Mas anillos cerca de las puntas, donde se redondea.
      const f = j / rows;
      const v = f - Math.sin(f * Math.PI * 2) * 0.055;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG;
        prof.point(u, v, pos, nor);
        vp.push(pos.x, pos.y, pos.z);
        vn.push(nor.x, nor.y, nor.z);
        vt.push((isl.x + u * isl.w) / ATLAS, (isl.y + v * isl.h) / ATLAS);
        vb.push(p);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < SEG; i++) {
        const a = base + j * (SEG + 1) + i;
        const b = a + SEG + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vp, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(vn, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(vt, 2));
  geometry.setAttribute("part", new THREE.Float32BufferAttribute(vb, 1));
  geometry.setIndex(index);

  // Texels.
  const start = new Uint32Array(PART_COUNT + 1);
  let count = 0;
  islands.forEach((isl, p) => {
    start[p] = count;
    count += isl.w * isl.h;
  });
  start[PART_COUNT] = count;
  const tIndex = new Uint32Array(count);
  const tPos = new Float32Array(count * 3);
  const tNor = new Float32Array(count * 3);
  const width = new Uint16Array(PART_COUNT);
  const seam = new Uint8Array(count).fill(255);
  const gDst: number[] = [];
  const gSrc: number[] = [];
  let k = 0;
  islands.forEach((isl, p) => {
    width[p] = isl.w;
    for (let y = 0; y < isl.h; y++) {
      for (let x = 0; x < isl.w; x++) {
        profiles[p].point((x + 0.5) / isl.w, (y + 0.5) / isl.h, pos, nor);
        tIndex[k] = (isl.y + y) * ATLAS + isl.x + x;
        tPos.set([pos.x, pos.y, pos.z], k * 3);
        tNor.set([nor.x, nor.y, nor.z], k * 3);
        for (const at of PARTS[p].seams ?? []) {
          const d = Math.abs(pos.y - at) / SEAM_WIDTH;
          if (d < 1) seam[k] = Math.min(seam[k], 255 - Math.round(255 * (1 - d) * (1 + d)));
        }
        k++;
      }
    }
    // Borde: a los costados sigue la vuelta (la costura cierra); arriba y abajo, repite.
    for (let y = -GUTTER; y < isl.h + GUTTER; y++) {
      for (let x = -GUTTER; x < isl.w + GUTTER; x++) {
        if (x >= 0 && x < isl.w && y >= 0 && y < isl.h) continue;
        const sx = ((x % isl.w) + isl.w) % isl.w;
        const sy = Math.max(0, Math.min(isl.h - 1, y));
        gDst.push((isl.y + y) * ATLAS + isl.x + x);
        gSrc.push((isl.y + sy) * ATLAS + isl.x + sx);
      }
    }
  });

  // Malla gruesa para los rayos.
  const ray = profiles.map((prof) => {
    const seg = 14;
    const rows = Math.max(6, Math.min(12, Math.round(prof.length / 0.045)));
    const grid: Vec3[][] = [];
    for (let j = 0; j <= rows; j++) {
      const row: Vec3[] = [];
      for (let i = 0; i <= seg; i++) {
        prof.point(i / seg, j / rows, pos, nor);
        row.push([pos.x, pos.y, pos.z]);
      }
      grid.push(row);
    }
    const tris: number[] = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < seg; i++) {
        const [a, b, c, d] = [grid[j][i], grid[j + 1][i], grid[j][i + 1], grid[j + 1][i + 1]];
        tris.push(...a, ...b, ...c, ...c, ...b, ...d);
      }
    }
    let lo = Infinity;
    let hi = -Infinity;
    let cz = 0;
    for (const row of grid) {
      lo = Math.min(lo, row[0][1]);
      hi = Math.max(hi, row[0][1]);
      cz += (row[0][2] + row[seg / 2][2]) / 2 / grid.length;
    }
    const cy = (lo + hi) / 2;
    let r = 0;
    for (const row of grid) for (const q of row) r = Math.max(r, Math.hypot(q[0], q[1] - cy, q[2] - cz));
    return { tris: new Float32Array(tris), cx: 0, cy, cz, r: r + 0.002 };
  });

  // Bolitas de choque: tres por pieza larga, una en las cortas.
  const probes: Probe[] = [];
  PARTS.forEach((def, p) => {
    if (def.name === "neck" || def.name === "abdomen") return;
    const long = profiles[p].length > 0.3 && def.name !== "head" && def.name !== "pelvis";
    for (const v of long ? [0.2, 0.5, 0.8] : [0.5]) {
      profiles[p].point(0, v, pos, nor);
      const front = pos.z;
      profiles[p].point(0.5, v, pos, nor);
      const back = pos.z;
      profiles[p].point(0.25, v, pos, nor);
      const y = pos.y;
      const rx = Math.abs(pos.x);
      const wide = rx > (front - back) * 0.62;
      const r = Math.min(rx, (front - back) / 2) * 0.86;
      // El pecho y la cadera son mas anchos que profundos: dos bolitas, una por lado.
      for (const s of wide ? [-1, 1] : [0]) probes.push({ part: p, x: s * (rx - r), y, z: (front + back) / 2, r });
    }
  });

  return {
    geometry,
    texels: {
      count,
      start,
      index: tIndex,
      pos: tPos,
      nor: tNor,
      gutterDst: Uint32Array.from(gDst),
      gutterSrc: Uint32Array.from(gSrc),
      width,
      seam,
    },
    ray,
    probes,
    verts: new Float32Array(vp),
    vertPart: Uint8Array.from(vb),
  };
}

// ---------- Esqueleto ----------

const DEG = Math.PI / 180;
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Una pose lista para interpolar: giro local de cada pieza y altura de la cadera. */
export interface PoseData {
  quats: THREE.Quaternion[];
  /** Altura de la cadera para que el punto mas bajo toque el piso. */
  lift: number;
  /** Cuanto sobresale hacia atras (para apoyarse contra una pared). */
  back: number;
  /** Alto total (para la camara y para pasar por abajo de cosas). */
  height: number;
  /** Bolitas de choque en el marco del cuerpo: x, y, z, r. */
  probes: Float32Array;
}

function limbQuat(limb: LimbPose, mirror: boolean): THREE.Quaternion {
  const s = mirror ? -1 : 1;
  const y = new THREE.Vector3(-limb.dir[0] * s, -limb.dir[1], -limb.dir[2]).normalize();
  const z = new THREE.Vector3(limb.front[0] * s, limb.front[1], limb.front[2]);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function bend(deg: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(X_AXIS, deg * DEG);
}

export function buildPose(def: PoseDef): PoseData {
  const q: THREE.Quaternion[] = Array.from({ length: PART_COUNT }, () => new THREE.Quaternion());
  q[PART.pelvis].setFromEuler(new THREE.Euler(def.root[0] * DEG, def.root[1] * DEG, def.root[2] * DEG));
  q[PART.abdomen].copy(bend(def.spine));
  q[PART.chest].copy(bend(def.chest));
  q[PART.neck].copy(bend(def.neck));
  q[PART.head].copy(bend(def.head));
  const arm = (base: number, limb: LimbPose, mirror: boolean): void => {
    q[base].copy(limbQuat(limb, mirror));
    q[base + 1].copy(bend(-limb.bend));
    const tip = limb.tip ?? 0;
    // Con la mano muy quebrada apoya la palma: gira un cuarto sobre su eje.
    if (Math.abs(tip) > 45) q[base + 2].setFromAxisAngle(Y_AXIS, (Math.PI / 2) * (mirror ? -1 : 1)).premultiply(bend(tip));
    else q[base + 2].copy(bend(tip));
  };
  const leg = (base: number, limb: LimbPose, mirror: boolean): void => {
    q[base].copy(limbQuat(limb, mirror));
    q[base + 1].copy(bend(limb.bend));
    q[base + 2].copy(bend(-90 + (limb.tip ?? 0)));
  };
  arm(PART.armL, def.arm, false);
  arm(PART.armR, def.armR ?? def.arm, true);
  leg(PART.thighL, def.leg, false);
  leg(PART.thighR, def.legR ?? def.leg, true);

  const mats = Array.from({ length: PART_COUNT }, () => new THREE.Matrix4());
  solve(q, 0, mats);
  const { verts, vertPart, probes } = mannequin();
  const v = new THREE.Vector3();
  let min = Infinity;
  let max = -Infinity;
  let back = 0;
  for (let i = 0; i < vertPart.length; i++) {
    v.fromArray(verts, i * 3).applyMatrix4(mats[vertPart[i]]);
    min = Math.min(min, v.y);
    max = Math.max(max, v.y);
    back = Math.max(back, -v.z);
  }
  const out = new Float32Array(probes.length * 4);
  probes.forEach((p, i) => {
    v.set(p.x, p.y, p.z).applyMatrix4(mats[p.part]);
    out.set([v.x, v.y - min, v.z, p.r], i * 4);
  });
  return { quats: q, lift: -min, back, height: max - min, probes: out };
}

const _local = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/** Cinematica directa: giros locales -> matriz de cada pieza en el marco del cuerpo. */
export function solve(quats: THREE.Quaternion[], lift: number, out: THREE.Matrix4[]): void {
  for (let i = 0; i < PART_COUNT; i++) {
    const def = PARTS[i];
    _pos.set(def.at[0], def.at[1] + (def.parent < 0 ? lift : 0), def.at[2]);
    _local.compose(_pos, quats[i], _one);
    if (def.parent < 0) out[i].copy(_local);
    else out[i].multiplyMatrices(out[def.parent], _local);
  }
}
