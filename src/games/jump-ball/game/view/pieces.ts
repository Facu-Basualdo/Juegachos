import type * as THREE from "three";
import { Rng } from "../rng";
import { MeshBuilder, type V3 } from "./MeshBuilder";

/**
 * Las piezas del camino. Todas miden 1 de medio ancho (la instancia las estira a la
 * medida de la baldosa), con la cara de arriba en y = 0. Cada una se reconoce por la
 * silueta: ver DESIGN.md.
 */

const GRASS = 0x86c95a;
const GRASS_LIGHT = 0xa6dd6c;
const GRASS_EDGE = 0x5fa850;
const GRASS_DARK = 0x3f7f4c;
const DIRT = 0xa9714f;
const ROCK = 0x8d6474;
const ROCK_DEEP = 0x5c4369;

/** Largo (z) de una isla respecto de su medio ancho de referencia. */
const RZ = 1.3;

function ring(n: number, r: (i: number) => number, y: (i: number) => number, rz = RZ): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([Math.cos(a) * r(i), y(i), Math.sin(a) * r(i) * rz]);
  }
  return out;
}

/** Pedazo de tierra arrancado: pasto, labio, y raiz de roca que se afina. */
export function addIsland(b: MeshBuilder, rng: Rng, o: { n?: number; rz?: number; depth?: number; bare?: boolean } = {}): number[] {
  const n = o.n ?? 14;
  const rz = o.rz ?? RZ;
  const depth = o.depth ?? 2.2;
  const r = Array.from({ length: n }, () => rng.range(0.93, 1.04));
  // Los costados van justos: ahi es donde se lee si se llega o no.
  r[0] = r[n / 2] = 1;
  const top = o.bare ? 0x6f5468 : GRASS;
  const light = o.bare ? 0x7d6075 : GRASS_LIGHT;
  const edge = o.bare ? 0x574059 : GRASS_EDGE;
  const drip = o.bare ? 0x4a3652 : GRASS_DARK;
  const inner = ring(n, (i) => r[i] * 0.66, () => 0, rz);
  const rim = ring(n, (i) => r[i] * 0.95, () => 0, rz);
  const lip = ring(n, (i) => r[i] * 1.0, () => -0.09, rz);
  const fall = Array.from({ length: n }, () => rng.range(0.2, 0.46));
  const skirt = ring(n, (i) => r[i] * 0.95, (i) => -fall[i], rz);
  b.fan(inner, [0, 0, 0], light, true);
  b.band(inner, rim, top, (i) => 0.97 + 0.06 * (Math.floor(i) % 2));
  b.band(rim, lip, edge);
  b.band(lip, skirt, drip);
  const jag = (a: number, c: number): number[] => Array.from({ length: n }, () => rng.range(a, c));
  const k0 = jag(0.84, 0.92), k1 = jag(0.62, 0.8), k2 = jag(0.3, 0.46);
  const y1 = jag(0.34, 0.46), y2 = jag(0.66, 0.8);
  const a0 = ring(n, (i) => r[i] * k0[i], (i) => -fall[i] * 0.8, rz);
  const a1 = ring(n, (i) => r[i] * k1[i], (i) => -depth * y1[i], rz);
  const a2 = ring(n, (i) => r[i] * k2[i], (i) => -depth * y2[i], rz);
  const facet = (i: number): number => 0.86 + 0.2 * Math.abs(Math.sin(i * 12.9));
  b.band(a0, a1, o.bare ? ROCK_DEEP : DIRT, facet);
  b.band(a1, a2, ROCK, facet);
  b.fan(a2, [rng.range(-0.1, 0.1), -depth, rng.range(-0.1, 0.1)], ROCK_DEEP, false, facet);
  return r;
}

function addTuft(b: MeshBuilder, x: number, z: number, h: number, hex: number): void {
  for (let i = -1; i <= 1; i++) {
    b.sway = 0;
    const w = 0.045;
    const dx = i * 0.06;
    b.tri([x + dx - w, -0.01, z], [x + dx + w, -0.01, z], [x + dx + i * 0.07, h * (i === 0 ? 1 : 0.72), z - 0.02], hex);
    b.tri([x + dx + w, -0.01, z], [x + dx - w, -0.01, z], [x + dx + i * 0.07, h * (i === 0 ? 1 : 0.72), z - 0.02], hex, 0.8);
  }
}

/** Isla comun. El adorno va solo en el borde: el medio es de la sombra. */
export function islandGeometry(seed: number): THREE.BufferGeometry {
  const rng = new Rng(seed);
  const b = new MeshBuilder();
  const r = addIsland(b, rng);
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, Math.PI * 2);
    const k = r[Math.floor((a / (Math.PI * 2)) * r.length)] * rng.range(0.82, 0.93);
    const x = Math.cos(a) * k;
    const z = Math.sin(a) * k * RZ;
    if (i < 5) addTuft(b, x, z, rng.range(0.16, 0.28), i % 2 ? GRASS_EDGE : 0x74bd57);
    else if (i < 8) {
      addTuft(b, x, z, 0.14, GRASS_DARK);
      b.glow = 1;
      b.blob(x, 0.2, z, 0.06, 0.06, 0.06, rng.pick([0xffe7b0, 0xffb3c4, 0xfff4e0]));
      b.glow = 0;
    } else b.blob(x, 0.03, z, 0.13, 0.09, 0.11, 0xb7a0a8, ROCK);
  }
  return b.build();
}

/** Hongo: el sombrero abombado sobresale de todo lo demas. */
export function mushroomGeometry(): THREE.BufferGeometry {
  const rng = new Rng(77);
  const b = new MeshBuilder();
  b.at(0, -0.95, 0, 0.62, 0.8);
  addIsland(b, rng, { rz: 1, depth: 1.5 });
  b.at(0, 0, 0);
  const n = 18;
  const cap = (k: number, y: number): V3[] => ring(n, () => k, () => y, 1);
  b.cone(0, -1, 0, 0.3, 0.24, 0.7, 10, 0xffe9cf);
  b.fan(cap(0.95, -0.44), [0, -0.3, 0], 0xf3c9a8, false, (i) => 0.85 + 0.2 * (i % 2));
  const RED = 0xe8434a;
  b.glow = 0.3;
  b.band(cap(1, -0.36), cap(0.95, -0.44), 0xb32b45);
  b.band(cap(0.95, -0.2), cap(1, -0.36), RED, () => 0.92);
  b.band(cap(0.72, -0.02), cap(0.95, -0.2), RED);
  b.band(cap(0.38, 0.09), cap(0.72, -0.02), 0xf4575a);
  b.fan(cap(0.38, 0.09), [0, 0.12, 0], 0xf4575a, true);
  // Lunares: casquetes apenas levantados, grandes, para que se lean de lejos.
  b.glow = 1;
  const dot = (a: number, k: number, y: number, s: number): void =>
    b.blob(Math.cos(a) * k, y, Math.sin(a) * k, s, 0.06, s, 0xfff3dc);
  dot(0.4, 0.06, 0.1, 0.2);
  for (let i = 0; i < 6; i++) dot((i / 6) * Math.PI * 2 + 0.3, 0.68, -0.03, 0.15 + 0.03 * (i % 2));
  return b.build();
}

/** Laja: losa chata partida en pedazos, con luz entre medio y sin raiz. */
export function slabGeometry(seed: number): THREE.BufferGeometry {
  const rng = new Rng(seed);
  const b = new MeshBuilder();
  const n = 7;
  const outer = ring(n * 2, () => rng.range(0.94, 1.02), () => 0, 1.15);
  outer[0][0] = 1;
  outer[n][0] = -1;
  const core = ring(n, () => rng.range(0.36, 0.48), () => 0, 1.15);
  const slab = (pts: V3[], top: number): void => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[2], 0) / pts.length;
    const len = Math.hypot(cx, cz) || 1;
    b.chunk = [(cx / len) * rng.range(0.5, 1), rng.range(0, 1), (cz / len) * rng.range(0.5, 1)];
    const drop = rng.range(0, 0.05);
    const shrink = (p: V3, y: number, k: number): V3 => [cx + (p[0] - cx) * k, y - drop, cz + (p[2] - cz) * k];
    const up = pts.map((p) => shrink(p, 0, 0.86));
    const lip = pts.map((p) => shrink(p, -0.06, 0.92));
    const down = pts.map((p) => shrink(p, -0.34, 0.8));
    b.fan(up, [cx, -drop, cz], top, true);
    b.band(up, lip, 0xf0dfe4);
    b.band(lip, down, 0x8a7196);
    b.fan(down, [cx, -0.38, cz], 0x5f4b78, false);
  };
  slab(core, 0xd3bfca);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    slab([core[i], outer[i * 2], outer[i * 2 + 1], outer[(i * 2 + 2) % (n * 2)], core[j]], i % 2 ? 0xc4aebd : 0xb8a1b4);
  }
  return b.build();
}

/** Piedritas que unen dos lajas de la misma hilera: avisan que caen juntas. */
export function linkGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const rng = new Rng(5);
  for (let i = -2; i <= 2; i++) {
    b.chunk = [rng.range(-0.6, 0.6), rng.range(0, 1), 0];
    b.blob(rng.range(-0.1, 0.1), -0.16, i * 0.21, 0.13, 0.08, 0.075, 0xd3bfca, 0x6f5a86);
  }
  return b.build();
}

/** Balsa: tablones a lo largo, cabezales con farol, sobre la soga. */
export function raftGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, hex: number): void => {
    const c = (sx: number, sy: number, sz: number): V3 => [x + sx * hx, y + sy * hy, z + sz * hz];
    b.quad(c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1), hex);
    b.quad(c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1), hex, 0.72);
    b.quad(c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1), hex, 0.72);
    b.quad(c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), hex, 0.8);
    b.quad(c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1), hex, 0.8);
    b.quad(c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1), hex, 0.5);
  };
  const wood = [0xe0a35f, 0xcf8e4e, 0xe8b06d, 0xd6984f, 0xc98447];
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 0.42;
    box((i % 2 ? 0.03 : -0.03), -0.07, z, 0.95 - 0.02 * (i % 2), 0.07, 0.19, wood[i]);
  }
  box(-0.62, -0.19, 0, 0.09, 0.06, 1.06, 0x8a5636);
  box(0.62, -0.19, 0, 0.09, 0.06, 1.06, 0x8a5636);
  for (const s of [-1, 1]) {
    // Cabezal: dos postes y una polea que cuelga de la soga, al costado de la pisada.
    box(s * 0.93, 0.1, -0.88, 0.05, 0.2, 0.05, 0x8a5636);
    box(s * 0.93, 0.1, 0.88, 0.05, 0.2, 0.05, 0x8a5636);
    b.glow = 1;
    b.blob(s * 0.93, 0.36, -0.88, 0.09, 0.11, 0.09, 0xffd98a);
    b.blob(s * 0.93, 0.36, 0.88, 0.09, 0.11, 0.09, 0xffd98a);
    b.glow = 0;
    b.blob(s * 0.6, -0.36, 0, 0.09, 0.15, 0.15, 0x6d4a5a);
  }
  return b.build();
}

/** Soga: largo 2 (x de -1 a 1), se estira al recorrido de la balsa. */
export function ropeGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const a = 0.045;
  const sec: [number, number][] = [[a, 0], [0, a], [-a, 0], [0, -a]];
  const N = 8;
  const at = (i: number, k: number): V3 => {
    const x = -1 + (2 * i) / N;
    return [x, sec[k][0] - 0.12 * (1 - x * x), sec[k][1]];
  };
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      b.quad(at(i, k), at(i, m), at(i + 1, m), at(i + 1, k), 0xf4dcae, i % 2 ? 1 : 0.82);
    }
  }
  return b.build();
}

/** Poste de la punta de la soga, sobre su propia piedra flotante. */
export function postGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  b.at(0, -0.55, 0, 0.34, 0.5);
  addIsland(b, new Rng(31), { n: 8, rz: 1 });
  b.at(0, 0, 0);
  b.cone(0, -0.6, 0, 0.09, 0.07, 0.75, 6, 0x8a5636, [0, 0], 0xc98447);
  return b.build();
}

/** Zarza: piedra pelada con un manojo de puas que apuntan para todos lados. */
export function thornGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const rng = new Rng(13);
  addIsland(b, rng, { bare: true, depth: 1.8 });
  const spike = (x: number, z: number, r: number, h: number, lx: number, lz: number): void => {
    b.cone(x, -0.04, z, r, r * 0.45, h * 0.62, 5, 0x3d2149, [lx * 0.55, lz * 0.55]);
    b.glow = 0.55;
    b.cone(x + lx * 0.55, h * 0.62 - 0.04, z + lz * 0.55, r * 0.45, 0, h * 0.5, 5, 0xff4f5e, [lx * 0.5, lz * 0.5]);
    b.glow = 0;
  };
  spike(0, 0, 0.24, 1.35, 0.03, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    spike(c * 0.42, s * 0.5, 0.19, rng.range(0.85, 1.1), c * 0.5, s * 0.5);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    spike(c * 0.74, s * 0.94, 0.12, rng.range(0.45, 0.65), c * 0.42, s * 0.42);
  }
  return b.build();
}

/** Gema: cristal alargado de seis caras. */
export function gemGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const mid = ring(6, () => 0.27, () => 0.1, 1);
  const low = ring(6, () => 0.27, () => -0.06, 1);
  b.glow = 1.35;
  b.fan(mid, [0, 0.44, 0], 0x4ff0e6, true, (i) => [1, 0.72, 1.15, 0.8, 1, 0.66][i]);
  b.band(mid, low, 0x9cfff6, (i) => 0.85 + 0.2 * (Math.floor(i) % 2));
  b.fan(low, [0, -0.44, 0], 0x16b8cf, false, (i) => [0.8, 1.1, 0.7, 1, 0.75, 1.05][i]);
  return b.build();
}
