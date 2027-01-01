import type { Rock } from "../sim/types";

/**
 * Rocas como poliedros de alambre que ruedan en 3D. Cada malla es un icosaedro (las
 * grandes, subdividido) con los vertices corridos; hay un puiado precalculado y cada roca
 * elige una por su `shape`. Por cuadro se giran los vertices y se clasifica cada arista:
 * silueta, arista de adelante o arista de atras.
 */
interface Mesh {
  verts: Float32Array;
  faces: Uint16Array;
  /** a, b, cara1, cara2 */
  edges: Uint16Array;
  /** Cuan marcado es el quiebre de cada arista (0 plano, 1 filo). */
  crease: Float32Array;
}

export const EDGE_BACK = 0;
export const EDGE_FRONT = 1;
export const EDGE_OUTLINE = 2;

export type EdgeSink = (x0: number, y0: number, x1: number, y1: number, kind: number, crease: number, index: number, total: number) => void;

const VARIANTS = 10;
const T = (1 + Math.sqrt(5)) / 2;
const BASE_VERTS = [-1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, 0, 0, -1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, T, 0, -1, T, 0, 1, -T, 0, -1, -T, 0, 1];
const BASE_FACES = [
  0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
];

function seeded(seed: number): () => number {
  let a = seed * 7919 + 13;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildMesh(seed: number, detailed: boolean): Mesh {
  const rng = seeded(seed + (detailed ? 500 : 0));
  const verts: number[] = [];
  const push = (x: number, y: number, z: number): number => {
    const l = Math.hypot(x, y, z);
    verts.push(x / l, y / l, z / l);
    return verts.length / 3 - 1;
  };
  for (let i = 0; i < 12; i++) push(BASE_VERTS[i * 3], BASE_VERTS[i * 3 + 1], BASE_VERTS[i * 3 + 2]);
  let faces = BASE_FACES.slice();
  if (detailed) {
    const mids = new Map<number, number>();
    const mid = (a: number, b: number): number => {
      const key = a < b ? a * 1000 + b : b * 1000 + a;
      const known = mids.get(key);
      if (known !== undefined) return known;
      const m = push(verts[a * 3] + verts[b * 3], verts[a * 3 + 1] + verts[b * 3 + 1], verts[a * 3 + 2] + verts[b * 3 + 2]);
      mids.set(key, m);
      return m;
    };
    const next: number[] = [];
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
      const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = next;
  }
  // Mordiscos: direcciones donde la roca esta hundida, mas algo de ruido por vertice.
  const dents = Array.from({ length: detailed ? 7 : 3 }, () => {
    const a = rng() * Math.PI * 2;
    const z = rng() * 2 - 1;
    const s = Math.sqrt(1 - z * z);
    return [Math.cos(a) * s, Math.sin(a) * s, z, 0.2 + rng() * 0.26];
  });
  const stretch = [0.94 + rng() * 0.26, 0.78 + rng() * 0.2, 0.86 + rng() * 0.24];
  for (let i = 0; i < verts.length; i += 3) {
    let r = 1.13 + (rng() - 0.5) * (detailed ? 0.2 : 0.42);
    for (const [dx, dy, dz, depth] of dents) {
      const dot = verts[i] * dx + verts[i + 1] * dy + verts[i + 2] * dz;
      if (dot > 0.6) r -= ((dot - 0.6) / 0.4) * depth;
    }
    for (let k = 0; k < 3; k++) verts[i + k] *= r * stretch[k];
  }

  const normals: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3];
    const ux = verts[b] - verts[a], uy = verts[b + 1] - verts[a + 1], uz = verts[b + 2] - verts[a + 2];
    const vx = verts[c] - verts[a], vy = verts[c + 1] - verts[a + 1], vz = verts[c + 2] - verts[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / l, ny / l, nz / l);
  }
  const seen = new Map<number, number>();
  const edges: number[] = [];
  const crease: number[] = [];
  for (let f = 0; f < faces.length / 3; f++) {
    for (let k = 0; k < 3; k++) {
      const a = faces[f * 3 + k];
      const b = faces[f * 3 + ((k + 1) % 3)];
      const key = a < b ? a * 1000 + b : b * 1000 + a;
      const other = seen.get(key);
      if (other === undefined) {
        seen.set(key, f);
        continue;
      }
      edges.push(a, b, other, f);
      const dot = normals[f * 3] * normals[other * 3] + normals[f * 3 + 1] * normals[other * 3 + 1] + normals[f * 3 + 2] * normals[other * 3 + 2];
      crease.push(Math.max(0, Math.min(1, (0.97 - dot) / (detailed ? 0.3 : 0.55))));
    }
  }
  return { verts: new Float32Array(verts), faces: new Uint16Array(faces), edges: new Uint16Array(edges), crease: new Float32Array(crease) };
}

const plain = Array.from({ length: VARIANTS }, (_, i) => buildMesh(i, false));
const detailed = Array.from({ length: VARIANTS }, (_, i) => buildMesh(i, true));

const px = new Float32Array(64);
const py = new Float32Array(64);
const front = new Uint8Array(96);

/** Recorre las aristas de una roca ya proyectadas, en coordenadas del campo. */
export function eachEdge(rock: Rock, sink: EdgeSink): void {
  const mesh = (rock.size >= 3 ? detailed : plain)[rock.shape % VARIANTS];
  const { verts, faces, edges, crease } = mesh;
  const cs = Math.cos(rock.spin), ss = Math.sin(rock.spin);
  const ct = Math.cos(rock.tumble), st = Math.sin(rock.tumble);
  for (let i = 0, v = 0; i < verts.length; i += 3, v++) {
    // Rueda sobre un eje del plano y gira sobre el que mira a la camara.
    const y = verts[i + 1] * ct - verts[i + 2] * st;
    const x = verts[i];
    px[v] = rock.x + (x * cs - y * ss) * rock.r;
    py[v] = rock.y + (x * ss + y * cs) * rock.r;
  }
  for (let f = 0; f < faces.length / 3; f++) {
    const a = faces[f * 3], b = faces[f * 3 + 1], c = faces[f * 3 + 2];
    front[f] = (px[b] - px[a]) * (py[c] - py[a]) - (py[b] - py[a]) * (px[c] - px[a]) > 0 ? 1 : 0;
  }
  const total = edges.length / 4;
  for (let e = 0; e < total; e++) {
    const a = edges[e * 4], b = edges[e * 4 + 1];
    const sum = front[edges[e * 4 + 2]] + front[edges[e * 4 + 3]];
    sink(px[a], py[a], px[b], py[b], (sum === 1 ? EDGE_OUTLINE : sum === 2 ? EDGE_FRONT : EDGE_BACK), crease[e], e, total);
  }
}
