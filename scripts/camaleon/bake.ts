/**
 * Hornea la luz de los escenarios de Camaleon: sol, cielo por las ventanas, lamparas y
 * tres rebotes que se llevan el color de lo que tocan. El juego no calcula luz: usa esto.
 *
 *   npx tsx scripts/camaleon/bake.ts [mapa...]   hornea (todos si no se dice cual)
 *   npx tsx scripts/camaleon/bake.ts --check     controla que cada mapa tenga su luz al dia
 *   BORRADOR=1 ...                               rapido y con ruido, para acomodar cosas
 *
 * Hay que correrlo cada vez que se toca un mapa. Detalles en README.md.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { LIGHTMAP, type BuiltMap, type Patch } from "../../src/games/camaleon/game/MapBuilder";
import { MAPS } from "../../src/games/camaleon/game/maps";
import { MATERIALS } from "../../src/games/camaleon/game/materials";

const DRAFT = Boolean(process.env.BORRADOR);
/** Muestras por texel. */
const SUN_RAYS = DRAFT ? 4 : 24;
const LAMP_RAYS = DRAFT ? 2 : 10;
const SKY_RAYS = DRAFT ? 4 : 20;
const BOUNCE_RAYS = DRAFT ? [24, 24] : [96, 128, 288];
/** Cuanta luz deja pasar una tela o una hoja. */
const THROUGH = 0.38;
/** Tamaño angular del sol (borde de las manchas de luz). */
const SUN_SOFT = 0.012;
/** El rango que guarda la imagen: tiene que ser el `LIGHT_RANGE` de `World.ts`. */
const LIGHT_RANGE = 1.5;

const OUT = fileURLToPath(new URL("../../public/camaleon/", import.meta.url));
/** Con que se horneo cada mapa (ver `fingerprint`). Se commitea junto con la luz. */
const NOTES = fileURLToPath(new URL("./horneado.json", import.meta.url));
const N = LIGHTMAP * LIGHTMAP;

// ---------- Escena para trazar rayos ----------

const linear = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];

class Scene {
  readonly map: BuiltMap;
  readonly albedo: Float32Array;
  /** Triangulos: vertice + dos lados, ya en el orden del arbol. */
  private readonly tri: Float32Array;
  /** Pieza, celda y mitad de cada triangulo, para saber que texel se toco. */
  private readonly ref: Int32Array;
  private readonly box: Float32Array;
  private readonly link: Int32Array;
  private readonly stack = new Int32Array(64);
  // Ultimo choque.
  t = 0;
  hit = -1;
  u = 0;
  v = 0;
  front = false;

  constructor(map: BuiltMap) {
    this.map = map;
    this.albedo = new Float32Array(map.patches.length * 3);
    const verts: number[] = [];
    const refs: number[] = [];
    map.patches.forEach((p, k) => {
      const a = linear(MATERIALS[p.mat].avg);
      const b = linear(p.tint);
      for (let c = 0; c < 3; c++) this.albedo[k * 3 + c] = a[c] * b[c] * 0.92;
      // Lo que brilla solo (cielo pintado, tulipas) no tapa la luz.
      if (MATERIALS[p.mat].glow !== undefined) return;
      const row = p.nu + 1;
      const put = (i: number): void => void verts.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]);
      for (let j = 0; j < p.nv; j++) {
        for (let i = 0; i < p.nu; i++) {
          const q = j * row + i;
          put(q);
          put(q + 1);
          put(q + row);
          refs.push(k, i, j, 0);
          put(q + 1);
          put(q + row + 1);
          put(q + row);
          refs.push(k, i, j, 1);
        }
      }
    });
    const count = refs.length / 4;
    const order = Array.from({ length: count }, (_, i) => i);
    const boxes: number[] = [];
    const links: number[] = [];
    const cen = (i: number, a: number): number => (verts[i * 9 + a] + verts[i * 9 + 3 + a] + verts[i * 9 + 6 + a]) / 3;
    const bounds = (from: number, to: number): number[] => {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = from; i < to; i++) {
        for (let v = 0; v < 3; v++) {
          for (let a = 0; a < 3; a++) {
            const x = verts[order[i] * 9 + v * 3 + a];
            if (x < b[a]) b[a] = x;
            if (x > b[a + 3]) b[a + 3] = x;
          }
        }
      }
      return b;
    };
    const area = (b: number[]): number => {
      const x = b[3] - b[0];
      const y = b[4] - b[1];
      const z = b[5] - b[2];
      return x * y + y * z + z * x;
    };
    const build = (from: number, to: number): number => {
      const node = links.length / 2;
      const b = bounds(from, to);
      boxes.push(...b);
      links.push(0, 0);
      const leaf = (): number => {
        links[node * 2] = -1 - from;
        links[node * 2 + 1] = to - from;
        return node;
      };
      if (to - from <= 4) return leaf();
      // Corte por superficie (SAH) con cubetas, en el mejor eje.
      let best = area(b) * (to - from);
      let axis = -1;
      let cut = 0;
      for (let a = 0; a < 3; a++) {
        const list = order.slice(from, to).map((i) => cen(i, a));
        const lo = Math.min(...list);
        const hi = Math.max(...list);
        if (hi - lo < 1e-6) continue;
        for (let k = 1; k < 12; k++) {
          const at = lo + ((hi - lo) * k) / 12;
          const L = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
          const R = [...L];
          let nl = 0;
          for (let i = from; i < to; i++) {
            const t = order[i];
            const side = list[i - from] < at ? L : R;
            if (side === L) nl += 1;
            for (let v = 0; v < 9; v++) {
              const x = verts[t * 9 + v];
              const e = v % 3;
              if (x < side[e]) side[e] = x;
              if (x > side[e + 3]) side[e + 3] = x;
            }
          }
          if (nl === 0 || nl === to - from) continue;
          const cost = area(L) * nl + area(R) * (to - from - nl) + area(b) * 0.6;
          if (cost < best) {
            best = cost;
            axis = a;
            cut = at;
          }
        }
      }
      if (axis < 0) {
        if (to - from <= 12) return leaf();
        axis = 0;
        const s = order.slice(from, to).sort((x, y) => cen(x, 0) - cen(y, 0));
        s.forEach((v, i) => (order[from + i] = v));
        const mid = (from + to) >> 1;
        links[node * 2] = build(from, mid);
        links[node * 2 + 1] = build(mid, to);
        return node;
      }
      let mid = from;
      for (let i = from; i < to; i++) {
        if (cen(order[i], axis) < cut) {
          [order[i], order[mid]] = [order[mid], order[i]];
          mid += 1;
        }
      }
      links[node * 2] = build(from, mid);
      links[node * 2 + 1] = build(mid, to);
      return node;
    };
    build(0, count);
    this.box = new Float32Array(boxes);
    for (let i = 0; i < this.box.length; i += 6) {
      for (let a = 0; a < 3; a++) {
        this.box[i + a] -= 1e-4;
        this.box[i + 3 + a] += 1e-4;
      }
    }
    this.link = new Int32Array(links);
    this.tri = new Float32Array(count * 9);
    this.ref = new Int32Array(count * 4);
    order.forEach((t, i) => {
      for (let a = 0; a < 3; a++) {
        this.tri[i * 9 + a] = verts[t * 9 + a];
        this.tri[i * 9 + 3 + a] = verts[t * 9 + 3 + a] - verts[t * 9 + a];
        this.tri[i * 9 + 6 + a] = verts[t * 9 + 6 + a] - verts[t * 9 + a];
      }
      for (let a = 0; a < 4; a++) this.ref[i * 4 + a] = refs[t * 4 + a];
    });
  }

  /** Primer choque (`any` = alcanza con saber si algo tapa). */
  trace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, any: boolean): boolean {
    const { box, link, tri, stack } = this;
    const ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx);
    const iy = 1 / (Math.abs(dy) < 1e-9 ? 1e-9 : dy);
    const iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz);
    let best = max;
    this.hit = -1;
    let sp = 0;
    stack[sp++] = 0;
    while (sp > 0) {
      const n = stack[--sp];
      const b = n * 6;
      let t1 = (box[b] - ox) * ix;
      let t2 = (box[b + 3] - ox) * ix;
      let near = t1 < t2 ? t1 : t2;
      let far = t1 < t2 ? t2 : t1;
      t1 = (box[b + 1] - oy) * iy;
      t2 = (box[b + 4] - oy) * iy;
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      if (t1 > near) near = t1;
      if (t2 < far) far = t2;
      t1 = (box[b + 2] - oz) * iz;
      t2 = (box[b + 5] - oz) * iz;
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      if (t1 > near) near = t1;
      if (t2 < far) far = t2;
      if (far < 0 || near > far || near > best) continue;
      const l = link[n * 2];
      if (l >= 0) {
        stack[sp++] = l;
        stack[sp++] = link[n * 2 + 1];
        continue;
      }
      const from = -1 - l;
      const to = from + link[n * 2 + 1];
      for (let i = from; i < to; i++) {
        const k = i * 9;
        const e1x = tri[k + 3], e1y = tri[k + 4], e1z = tri[k + 5];
        const e2x = tri[k + 6], e2y = tri[k + 7], e2z = tri[k + 8];
        const px = dy * e2z - dz * e2y;
        const py = dz * e2x - dx * e2z;
        const pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det;
        const sx = ox - tri[k], sy = oy - tri[k + 1], sz = oz - tri[k + 2];
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y;
        const qy = sz * e1x - sx * e1z;
        const qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t <= 0) continue;
        const front = det > 0;
        // Telas y hojas tienen dos caras en el mismo lugar: vale la que mira al rayo.
        if (t < best - 1e-5 || (this.hit >= 0 && front && !this.front && t < best + 1e-5)) {
          best = t;
          this.hit = i;
          this.u = u;
          this.v = v;
          this.front = front;
          if (any) return true;
        }
      }
    }
    this.t = best;
    return this.hit >= 0;
  }

  /** Texel del lightmap que corresponde al ultimo choque. */
  texel(): number {
    const r = this.hit * 4;
    const p = this.map.patches[this.ref[r]];
    // Mitad 0: (p00, p10, p01). Mitad 1: (p10, p11, p01).
    const a = this.ref[r + 3] === 0 ? this.u : 1 - this.v;
    const b = this.ref[r + 3] === 0 ? this.v : this.u + this.v;
    const x = p.cx + Math.round(((this.ref[r + 1] + a) / p.nu) * (p.cw - 1));
    const y = p.cy + Math.round(((this.ref[r + 2] + b) / p.nv) * (p.ch - 1));
    return y * LIGHTMAP + x;
  }

  patchOfHit(): number {
    return this.ref[this.hit * 4];
  }
}

// ---------- Azar parejo ----------

let seed = 1;
function rnd(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Secuencia R2: cubre el cuadrado mucho mas parejo que el azar. */
const R2A = 0.7548776662466927;
const R2B = 0.5698402909980532;

/** Punto y normal de una pieza en coordenadas de grilla (0..1). */
const at = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, gx: 0, gy: 0, gz: 0 };
function surface(p: Patch, s: number, t: number): void {
  const fi = Math.min(p.nu - 1, Math.floor(s * p.nu));
  const fj = Math.min(p.nv - 1, Math.floor(t * p.nv));
  const a = s * p.nu - fi;
  const b = t * p.nv - fj;
  const row = p.nu + 1;
  const i00 = fj * row + fi;
  const [i0, i1, i2, w1, w2] = a + b <= 1 ? [i00, i00 + 1, i00 + row, a, b] : [i00 + row + 1, i00 + row, i00 + 1, 1 - a, 1 - b];
  const w0 = 1 - w1 - w2;
  const P = p.pos;
  const M = p.nor;
  at.x = P[i0 * 3] * w0 + P[i1 * 3] * w1 + P[i2 * 3] * w2;
  at.y = P[i0 * 3 + 1] * w0 + P[i1 * 3 + 1] * w1 + P[i2 * 3 + 1] * w2;
  at.z = P[i0 * 3 + 2] * w0 + P[i1 * 3 + 2] * w1 + P[i2 * 3 + 2] * w2;
  let nx = M[i0 * 3] * w0 + M[i1 * 3] * w1 + M[i2 * 3] * w2;
  let ny = M[i0 * 3 + 1] * w0 + M[i1 * 3 + 1] * w1 + M[i2 * 3 + 1] * w2;
  let nz = M[i0 * 3 + 2] * w0 + M[i1 * 3 + 2] * w1 + M[i2 * 3 + 2] * w2;
  let l = Math.hypot(nx, ny, nz) || 1;
  at.nx = nx / l;
  at.ny = ny / l;
  at.nz = nz / l;
  // Normal de la cara plana, para no arrancar rayos hacia adentro.
  const ax = P[i1 * 3] - P[i0 * 3], ay = P[i1 * 3 + 1] - P[i0 * 3 + 1], az = P[i1 * 3 + 2] - P[i0 * 3 + 2];
  const bx = P[i2 * 3] - P[i0 * 3], by = P[i2 * 3 + 1] - P[i0 * 3 + 1], bz = P[i2 * 3 + 2] - P[i0 * 3 + 2];
  nx = ay * bz - az * by;
  ny = az * bx - ax * bz;
  nz = ax * by - ay * bx;
  l = Math.hypot(nx, ny, nz);
  if (l < 1e-12) {
    at.gx = at.nx;
    at.gy = at.ny;
    at.gz = at.nz;
  } else {
    const s2 = nx * at.nx + ny * at.ny + nz * at.nz < 0 ? -1 : 1;
    at.gx = (nx / l) * s2;
    at.gy = (ny / l) * s2;
    at.gz = (nz / l) * s2;
  }
  const off = 0.0015;
  at.x += at.gx * off;
  at.y += at.gy * off;
  at.z += at.gz * off;
}

/** Color del cielo segun hacia donde se mira; para abajo, la vereda que devuelve luz. */
function skyColor(map: BuiltMap, dy: number, out: Float32Array): void {
  const [r, g, b] = map.sky;
  if (dy < 0) {
    out[0] = r * 0.42;
    out[1] = g * 0.34;
    out[2] = b * 0.25;
    return;
  }
  const h = 1 - Math.min(1, dy * 1.6);
  out[0] = r * (0.85 + 0.35 * h);
  out[1] = g * (0.9 + 0.2 * h);
  out[2] = b * (1 + 0.02 * h);
}

// ---------- Etapas ----------

interface Buffers {
  sun: Float32Array;
  soft: Float32Array;
  bounce: Float32Array;
  /** Luz total de la vuelta anterior: lo que devuelven las cosas al rebotar. */
  total: Float32Array;
}

const SKY = new Float32Array(3);

function direct(scene: Scene, buf: Buffers, k: number, y: number): void {
  const map = scene.map;
  const p = map.patches[k];
  const [sx, sy, sz] = norm(map.sun.dir);
  for (let x = 0; x < p.cw; x++) {
    const o = ((p.cy + y) * LIGHTMAP + p.cx + x) * 3;
    let r = 0, g = 0, b = 0;
    const j0 = rnd();
    const j1 = rnd();
    const place = (n: number): void => {
      const a = (j0 + n * R2A) % 1;
      const c = (j1 + n * R2B) % 1;
      surface(p, inside((x + a - 0.5) / Math.max(1, p.cw - 1), p.w), inside((y + c - 0.5) / Math.max(1, p.ch - 1), p.h));
    };
    // Sol.
    for (let n = 0; n < SUN_RAYS; n++) {
      place(n);
      const dx = -sx + (rnd() - 0.5) * 2 * SUN_SOFT;
      const dy = -sy + (rnd() - 0.5) * 2 * SUN_SOFT;
      const dz = -sz + (rnd() - 0.5) * 2 * SUN_SOFT;
      const cos = dx * at.nx + dy * at.ny + dz * at.nz;
      if (cos <= 0 || dx * at.gx + dy * at.gy + dz * at.gz <= 0) continue;
      if (!scene.trace(at.x, at.y, at.z, dx, dy, dz, 60, true)) {
        r += cos * map.sun.color[0];
        g += cos * map.sun.color[1];
        b += cos * map.sun.color[2];
      }
    }
    buf.sun[o] = r / SUN_RAYS;
    buf.sun[o + 1] = g / SUN_RAYS;
    buf.sun[o + 2] = b / SUN_RAYS;
    r = g = b = 0;
    // Lamparas.
    for (const lamp of map.lamps) {
      const area = lamp.ux * lamp.uz;
      for (let n = 0; n < LAMP_RAYS; n++) {
        place(n);
        const lx = lamp.x + (((j0 + n * R2B) % 1) - 0.5) * lamp.ux - at.x;
        const ly = lamp.y - at.y;
        const lz = lamp.z + (((j1 + n * R2A) % 1) - 0.5) * lamp.uz - at.z;
        const d2 = lx * lx + ly * ly + lz * lz;
        if (d2 > 90) continue;
        const d = Math.sqrt(d2);
        const cos = (lx * at.nx + ly * at.ny + lz * at.nz) / d;
        // La lampara mira para abajo; un resto sale para los costados (la tulipa).
        const from = Math.max(0.16, ly / d);
        if (cos <= 0) continue;
        if (scene.trace(at.x, at.y, at.z, lx / d, ly / d, lz / d, d - 0.03, true)) continue;
        const w = (cos * from * area) / (Math.PI * Math.max(0.05, d2) * LAMP_RAYS);
        r += lamp.color[0] * w * 12;
        g += lamp.color[1] * w * 12;
        b += lamp.color[2] * w * 12;
      }
    }
    // Cielo, apuntando a las aberturas por las que entra.
    for (const q of map.portals) {
      const nx = q.u[1] * q.v[2] - q.u[2] * q.v[1];
      const ny = q.u[2] * q.v[0] - q.u[0] * q.v[2];
      const nz = q.u[0] * q.v[1] - q.u[1] * q.v[0];
      const area = Math.hypot(nx, ny, nz);
      for (let n = 0; n < SKY_RAYS; n++) {
        place(n);
        const a = (j0 + n * R2B) % 1;
        const c = (j1 + n * R2A) % 1;
        const lx = q.p[0] + q.u[0] * a + q.v[0] * c - at.x;
        const ly = q.p[1] + q.u[1] * a + q.v[1] * c - at.y;
        const lz = q.p[2] + q.u[2] * a + q.v[2] * c - at.z;
        const d2 = lx * lx + ly * ly + lz * lz;
        const d = Math.sqrt(d2) || 1e-6;
        const dx = lx / d, dy = ly / d, dz = lz / d;
        const cos = dx * at.nx + dy * at.ny + dz * at.nz;
        if (cos <= 0 || dx * at.gx + dy * at.gy + dz * at.gz <= 0) continue;
        const cosQ = Math.abs(dx * nx + dy * ny + dz * nz) / area;
        if (cosQ < 1e-3) continue;
        if (scene.trace(at.x, at.y, at.z, dx, dy, dz, 60, true)) continue;
        // Un rayo que cruza dos aberturas se cuenta una sola vez.
        const crossed = portalsCrossed(map, at.x, at.y, at.z, dx, dy, dz);
        skyColor(map, dy, SKY);
        const w = (cos * cosQ * area) / (Math.PI * Math.max(0.02, d2) * SKY_RAYS * Math.max(1, crossed));
        r += SKY[0] * w;
        g += SKY[1] * w;
        b += SKY[2] * w;
      }
    }
    buf.soft[o] = r;
    buf.soft[o + 1] = g;
    buf.soft[o + 2] = b;
  }
}

function portalsCrossed(map: BuiltMap, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  let n = 0;
  for (const q of map.portals) {
    const nx = q.u[1] * q.v[2] - q.u[2] * q.v[1];
    const ny = q.u[2] * q.v[0] - q.u[0] * q.v[2];
    const nz = q.u[0] * q.v[1] - q.u[1] * q.v[0];
    const den = dx * nx + dy * ny + dz * nz;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((q.p[0] - ox) * nx + (q.p[1] - oy) * ny + (q.p[2] - oz) * nz) / den;
    if (t <= 0) continue;
    const hx = ox + dx * t - q.p[0];
    const hy = oy + dy * t - q.p[1];
    const hz = oz + dz * t - q.p[2];
    const uu = q.u[0] ** 2 + q.u[1] ** 2 + q.u[2] ** 2;
    const vv = q.v[0] ** 2 + q.v[1] ** 2 + q.v[2] ** 2;
    const a = (hx * q.u[0] + hy * q.u[1] + hz * q.u[2]) / uu;
    const b = (hx * q.v[0] + hy * q.v[1] + hz * q.v[2]) / vv;
    if (a >= 0 && a <= 1 && b >= 0 && b <= 1) n += 1;
  }
  return n;
}

function gather(scene: Scene, buf: Buffers, k: number, y: number, rays: number): void {
  const map = scene.map;
  const p = map.patches[k];
  for (let x = 0; x < p.cw; x++) {
    const o = ((p.cy + y) * LIGHTMAP + p.cx + x) * 3;
    let r = 0, g = 0, b = 0;
    const j0 = rnd();
    const j1 = rnd();
    for (let n = 0; n < rays; n++) {
      const a = (j0 + n * R2A) % 1;
      const c = (j1 + n * R2B) % 1;
      surface(p, inside((x + rnd() - 0.5) / Math.max(1, p.cw - 1), p.w), inside((y + rnd() - 0.5) / Math.max(1, p.ch - 1), p.h));
      // Direccion con densidad coseno alrededor de la normal.
      const phi = a * Math.PI * 2;
      const s = Math.sqrt(c);
      const lx = Math.cos(phi) * s;
      const lz = Math.sin(phi) * s;
      const ly = Math.sqrt(1 - c);
      const { nx, ny, nz } = at;
      const h = Math.abs(ny) > 0.95 ? 0 : 1;
      let tx = h ? nz : 0, ty = h ? 0 : -nz, tz = h ? -nx : ny;
      const tl = Math.hypot(tx, ty, tz);
      tx /= tl;
      ty /= tl;
      tz /= tl;
      const bx = ny * tz - nz * ty;
      const by = nz * tx - nx * tz;
      const bz = nx * ty - ny * tx;
      const dx = tx * lx + nx * ly + bx * lz;
      const dy = ty * lx + ny * ly + by * lz;
      const dz = tz * lx + nz * ly + bz * lz;
      if (dx * at.gx + dy * at.gy + dz * at.gz <= 0) continue;
      if (scene.trace(at.x, at.y, at.z, dx, dy, dz, 60, false)) {
        if (!scene.front) continue;
        const q = scene.texel() * 3;
        const m = scene.patchOfHit() * 3;
        r += buf.total[q] * scene.albedo[m];
        g += buf.total[q + 1] * scene.albedo[m + 1];
        b += buf.total[q + 2] * scene.albedo[m + 2];
      } else if (portalsCrossed(map, at.x, at.y, at.z, dx, dy, dz) === 0) {
        skyColor(map, dy, SKY);
        r += SKY[0];
        g += SKY[1];
        b += SKY[2];
      }
    }
    buf.bounce[o] = r / rays;
    buf.bounce[o + 1] = g / rays;
    buf.bounce[o + 2] = b / rays;
  }
}

/**
 * Deja la muestra 4 mm adentro de la pieza: justo en el canto, un rayo se escapa por la
 * junta (la pared con el techo) y pinta una linea de luz que no existe.
 */
function inside(v: number, size: number): number {
  const e = Math.min(0.25, 0.004 / size);
  return v < e ? e : v > 1 - e ? 1 - e : v;
}

function norm(v: readonly number[]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

// ---------- Hilos ----------

interface Job {
  stage: "direct" | "gather";
  rays: number;
}
interface Shared {
  id: string;
  buffers: Record<keyof Buffers, SharedArrayBuffer>;
  counter: SharedArrayBuffer;
}

const views = (s: Shared["buffers"]): Buffers => ({
  sun: new Float32Array(s.sun), soft: new Float32Array(s.soft), bounce: new Float32Array(s.bounce), total: new Float32Array(s.total),
});

/** Renglones de lightmap a calcular: la unidad de trabajo. */
function rows(map: BuiltMap): [number, number][] {
  const out: [number, number][] = [];
  map.patches.forEach((p, k) => {
    if (MATERIALS[p.mat].glow !== undefined) return;
    for (let y = 0; y < p.ch; y++) out.push([k, y]);
  });
  return out;
}

if (!isMainThread) {
  const shared = workerData as Shared;
  const scene = new Scene(MAPS[shared.id].build());
  const buf = views(shared.buffers);
  const counter = new Int32Array(shared.counter);
  const list = rows(scene.map);
  parentPort!.on("message", (job: Job) => {
    for (;;) {
      const from = Atomics.add(counter, 0, 24);
      if (from >= list.length) break;
      for (let i = from; i < Math.min(list.length, from + 24); i++) {
        const [k, y] = list[i];
        seed = (k * 7919 + y * 104729 + job.rays * 31) | 0;
        if (job.stage === "direct") direct(scene, buf, k, y);
        else gather(scene, buf, k, y, job.rays);
      }
    }
    parentPort!.postMessage("done");
  });
  parentPort!.postMessage("ready");
}

// ---------- Programa ----------

/** Suaviza adentro de cada pieza, sin mezclar piezas vecinas. */
function blur(map: BuiltMap, data: Float32Array, radius: number): void {
  const tmp = new Float32Array(LIGHTMAP * 3);
  const pass = (start: number, step: number, n: number): void => {
    if (n < 3) return;
    for (let i = 0; i < n; i++) {
      let r = 0, g = 0, b = 0, w = 0;
      for (let d = -radius; d <= radius; d++) {
        const q = i + d;
        if (q < 0 || q >= n) continue;
        const k = Math.exp((-2 * d * d) / (radius * radius));
        const o = (start + q * step) * 3;
        r += data[o] * k;
        g += data[o + 1] * k;
        b += data[o + 2] * k;
        w += k;
      }
      tmp[i * 3] = r / w;
      tmp[i * 3 + 1] = g / w;
      tmp[i * 3 + 2] = b / w;
    }
    for (let i = 0; i < n; i++) {
      const o = (start + i * step) * 3;
      data[o] = tmp[i * 3];
      data[o + 1] = tmp[i * 3 + 1];
      data[o + 2] = tmp[i * 3 + 2];
    }
  };
  for (const p of map.patches) {
    for (let y = 0; y < p.ch; y++) pass((p.cy + y) * LIGHTMAP + p.cx, 1, p.cw);
    for (let x = 0; x < p.cw; x++) pass(p.cy * LIGHTMAP + p.cx + x, LIGHTMAP, p.ch);
  }
}

/** Una tela al sol se ve encendida tambien del otro lado. */
function glowThrough(map: BuiltMap, data: Float32Array): void {
  map.patches.forEach((p, k) => {
    if (!p.thin) return;
    const q = map.patches[k + 1];
    for (let y = 0; y < p.ch; y++) {
      for (let x = 0; x < p.cw; x++) {
        const a = ((p.cy + y) * LIGHTMAP + p.cx + x) * 3;
        const b = ((q.cy + y) * LIGHTMAP + q.cx + q.cw - 1 - x) * 3;
        for (let c = 0; c < 3; c++) {
          const va = data[a + c];
          const vb = data[b + c];
          data[a + c] = va + vb * THROUGH;
          data[b + c] = vb + va * THROUGH;
        }
      }
    }
  });
}

/**
 * Huella de todo lo que cambia la luz de un mapa. El nombre del archivo lleva `layoutHash`,
 * que el navegador puede recalcular pero solo mira el reparto: un mueble corrido de lugar no
 * lo cambia, y quedaria con la sombra donde estaba antes. Esta la calcula solo Node.
 */
function fingerprint(map: BuiltMap): string {
  const hash = createHash("sha1");
  const put = (...list: (number | string | boolean | undefined)[]): void =>
    // Medio milimetro: un ultimo decimal distinto entre maquinas no cuenta como cambio.
    void hash.update(`${list.map((v) => (typeof v === "number" ? Math.round(v * 2000) : v)).join(",")};`);
  for (const p of map.patches) {
    const m = MATERIALS[p.mat];
    put(p.mat, m.avg, m.glow, p.tint, p.roof, p.thin, p.cx, p.cy, p.cw, p.ch, ...p.pos, ...p.nor);
  }
  for (const l of map.lamps) put(l.x, l.y, l.z, l.ux, l.uz, ...l.color);
  for (const q of map.portals) put(...q.p, ...q.u, ...q.v);
  put(...map.sun.dir, ...map.sun.color, ...map.sky);
  return hash.digest("hex").slice(0, 16);
}

const notes = (): Record<string, string> => (existsSync(NOTES) ? (JSON.parse(readFileSync(NOTES, "utf8")) as Record<string, string>) : {});

async function bake(id: string): Promise<void> {
  const map = MAPS[id].build();
  const file = join(OUT, `${id}-${map.layoutHash}.webp`);
  const t0 = Date.now();
  const size = N * 3 * 4;
  const shared: Shared = {
    id,
    buffers: { sun: new SharedArrayBuffer(size), soft: new SharedArrayBuffer(size), bounce: new SharedArrayBuffer(size), total: new SharedArrayBuffer(size) },
    counter: new SharedArrayBuffer(4),
  };
  const buf = views(shared.buffers);
  const counter = new Int32Array(shared.counter);
  const workers = Array.from({ length: Math.max(1, availableParallelism() - 3) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: shared }));
  const wait = (): Promise<unknown> => Promise.all(workers.map((w) => new Promise((ok, fail) => {
    w.once("message", ok);
    w.once("error", fail);
  })));
  await wait();
  const run = async (job: Job): Promise<void> => {
    Atomics.store(counter, 0, 0);
    const done = wait();
    for (const w of workers) w.postMessage(job);
    await done;
  };
  const sum = (): void => {
    for (let i = 0; i < N * 3; i++) buf.total[i] = buf.sun[i] + buf.soft[i] + buf.bounce[i];
  };
  await run({ stage: "direct", rays: 0 });
  blur(map, buf.soft, 2);
  glowThrough(map, buf.sun);
  glowThrough(map, buf.soft);
  sum();
  for (const rays of BOUNCE_RAYS) {
    await run({ stage: "gather", rays });
    blur(map, buf.bounce, 3);
    sum();
  }
  glowThrough(map, buf.bounce);
  sum();
  for (const w of workers) void w.terminate();

  // Exposicion: la luz del medio de la casa queda siempre en el mismo valor.
  const lum: number[] = [];
  for (const p of map.patches) {
    if (p.roof || MATERIALS[p.mat].glow !== undefined) continue;
    for (let y = 0; y < p.ch; y += 2) {
      for (let x = 0; x < p.cw; x += 2) {
        const o = ((p.cy + y) * LIGHTMAP + p.cx + x) * 3;
        const l = buf.total[o] * 0.25 + buf.total[o + 1] * 0.6 + buf.total[o + 2] * 0.15;
        if (l > 0.004) lum.push(l);
      }
    }
  }
  lum.sort((a, b) => a - b);
  const pct = (q: number): number => lum[Math.floor(lum.length * q)];
  const mid = pct(0.5);
  const rgb = Buffer.alloc(N * 3);
  const curve = (l: number): number => tone(l / mid);
  for (let i = 0; i < N; i++) {
    const r = buf.total[i * 3], g = buf.total[i * 3 + 1], b = buf.total[i * 3 + 2];
    const l = Math.max(1e-5, r * 0.25 + g * 0.6 + b * 0.15);
    const k = curve(l) / l;
    // Un poco menos de color en la luz: los estampados mandan.
    const mix = 0.72;
    for (const [c, v] of [[0, r], [1, g], [2, b]] as const) {
      const lin = Math.min(1, Math.max(0, ((l + (v - l) * mix) * k) / LIGHT_RANGE));
      rgb[i * 3 + c] = Math.round(255 * (lin <= 0.0031308 ? lin * 12.92 : 1.055 * lin ** (1 / 2.4) - 0.055));
    }
  }
  spread(map, rgb);
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.startsWith(`${id}-`)) rmSync(join(OUT, f));
  const raw = join(tmpdir(), `camaleon-${id}-${process.pid}.rgb`);
  writeFileSync(raw, rgb);
  execFileSync("python3", ["-c", `from PIL import Image; import sys
Image.frombytes("RGB", (${LIGHTMAP}, ${LIGHTMAP}), open(sys.argv[1], "rb").read()).save(sys.argv[2], "WEBP", quality=93, method=6)`, raw, file]);
  rmSync(raw);
  const noted = { ...notes(), [id]: DRAFT ? "borrador" : fingerprint(map) };
  writeFileSync(NOTES, `${JSON.stringify(noted, Object.keys(MAPS), 2)}\n`);
  console.log(`${id}: ${map.patches.length} piezas, ${((Date.now() - t0) / 1000).toFixed(1)} s, luz p5/p50/p95/p99 = ${[0.05, 0.5, 0.95, 0.99].map((q) => pct(q).toFixed(3)).join(" / ")} -> ${file}`);
}

/**
 * De luz real (el sol es 50 veces la sombra) a lo que se ve: la mitad de la casa en 0.62,
 * los rincones nunca negros y las manchas de sol pasadas de 1.
 */
function tone(x: number): number {
  const lifted = x ** 0.62;
  return (LIGHT_RANGE * lifted) / (lifted + 1.42);
}

/** Rellena el borde de cada pieza con su propio color, para el filtrado y la compresion. */
function spread(map: BuiltMap, rgb: Buffer): void {
  for (const p of map.patches) {
    for (let y = -1; y <= p.ch; y++) {
      for (let x = -1; x <= p.cw; x++) {
        if (x >= 0 && y >= 0 && x < p.cw && y < p.ch) continue;
        const X = p.cx + x;
        const Y = p.cy + y;
        if (X < 0 || Y < 0 || X >= LIGHTMAP || Y >= LIGHTMAP) continue;
        const o = (Y * LIGHTMAP + X) * 3;
        const q = ((p.cy + Math.min(p.ch - 1, Math.max(0, y))) * LIGHTMAP + p.cx + Math.min(p.cw - 1, Math.max(0, x))) * 3;
        rgb.copyWithin(o, q, q + 3);
      }
    }
  }
}

if (isMainThread) {
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    const noted = notes();
    let ok = true;
    for (const id of Object.keys(MAPS)) {
      const map = MAPS[id].build();
      const what = !existsSync(join(OUT, `${id}-${map.layoutHash}.webp`))
        ? "FALTA   "
        : noted[id] === fingerprint(map)
          ? "ok      "
          : noted[id] === "borrador"
            ? "BORRADOR"
            : "VIEJA   ";
      console.log(`${what} ${id}`);
      ok &&= what.startsWith("ok");
    }
    process.exit(ok ? 0 : 1);
  }
  for (const id of args.length > 0 ? args : Object.keys(MAPS)) await bake(id);
}
