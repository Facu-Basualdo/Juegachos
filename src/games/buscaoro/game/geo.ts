import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Azar fijo: los modelos salen siempre iguales. */
export function rnd(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) * 48271 + 11) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido de valor 3D, 0-1. */
export function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), u), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), u), v),
    l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), u), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), u), v),
    w,
  );
}

export function fbm(x: number, y: number, z: number, oct = 4): number {
  let a = 0.5;
  let s = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x, y, z);
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    a *= 0.5;
  }
  return s;
}

/** Piedra embutida: distancia a la semilla mas cercana de una grilla (Worley). */
export function pebble(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const px = ix + i + hash(ix + i, iy + j, seed);
      const py = iy + j + hash(ix + i, iy + j, seed + 7);
      const r = 0.6 + hash(ix + i, iy + j, seed + 3) * 0.7;
      d = Math.min(d, Math.hypot(px - x, py - y) / r);
    }
  }
  return Math.max(0, 1 - d * 1.9);
}

/** Pinta toda una geometria de un color (para juntar varias en una sola malla). */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, vary = 0): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  const p = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const k = vary ? 1 - vary / 2 + vary * noise3(p.getX(i) * 7, p.getY(i) * 7, p.getZ(i) * 7) : 1;
    a[i * 3] = c.r * k;
    a[i * 3 + 1] = c.g * k;
    a[i * 3 + 2] = c.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

export function at(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  return g.applyMatrix4(m);
}

/** Junta geometrias pintadas en una sola (una malla = un dibujo). */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.uv) n.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    if (!n.attributes.color) paint(n, 0xffffff);
    for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const out = mergeGeometries(flat, false);
  if (!out) throw new Error("no se pudieron juntar las geometrias");
  return out;
}

/** Bola abollada por ruido. `crush` achata las caras (piedra). */
export function lump(seed: number, detail: number, rough: number, freq: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = 1 - rough * fbm(v.x * freq + seed, v.y * freq + seed * 1.7, v.z * freq - seed, 3) * 1.6 + rough * 0.6;
    p.setXYZ(i, v.x * k * sx, v.y * k * sy, v.z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}

/** Suaviza las normales de una geometria sin indice (promedia por posicion). */
export function smooth(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const map = new Map<string, [number, number, number]>();
  const key = (i: number) => `${Math.round(p.getX(i) * 1000)},${Math.round(p.getY(i) * 1000)},${Math.round(p.getZ(i) * 1000)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    const a = map.get(k) ?? [0, 0, 0];
    a[0] += n.getX(i);
    a[1] += n.getY(i);
    a[2] += n.getZ(i);
    map.set(k, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = map.get(key(i))!;
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}

/** Mapa de normales repetible hecho de ruido: grano de tierra, pelo o metal martillado. */
export function grainNormals(size: number, cells: number, strength: number, stretch = 1): THREE.DataTexture {
  const h = new Float32Array(size * size);
  const wrap = (v: number, m: number) => ((v % m) + m) % m;
  const tile = (x: number, y: number, c: number, s: number): number => {
    const cy = Math.max(1, Math.round(c / stretch));
    const fx = (x / size) * c;
    const fy = (y / size) * cy;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const u = fx - ix;
    const v = fy - iy;
    const q = (a: number, b: number) => hash(wrap(a, c), wrap(b, cy), s);
    const us = u * u * (3 - 2 * u);
    const vs = v * v * (3 - 2 * v);
    return (q(ix, iy) * (1 - us) + q(ix + 1, iy) * us) * (1 - vs) + (q(ix, iy + 1) * (1 - us) + q(ix + 1, iy + 1) * us) * vs;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      h[y * size + x] = tile(x, y, cells, 1) * 0.55 + tile(x, y, cells * 2, 2) * 0.3 + tile(x, y, cells * 4, 3) * 0.15;
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h[y * size + wrap(x - 1, size)] - h[y * size + wrap(x + 1, size)]) * strength;
      const dy = (h[wrap(y - 1, size) * size + x] - h[wrap(y + 1, size) * size + x]) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = ((dx / l) * 0.5 + 0.5) * 255;
      data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Nubecita de humo: muchos manchones suaves, con bordes desparejos y un lado mas claro. */
export function smokeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const r = rnd(77);
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283;
    const d = Math.sqrt(r()) * 34;
    const px = 64 + Math.cos(a) * d;
    const py = 64 + Math.sin(a) * d;
    const s = 12 + r() * 15;
    const v = Math.round(150 + (1 - py / 128) * 90 + r() * 25);
    const g = x.createRadialGradient(px, py, 0, px, py, s);
    g.addColorStop(0, `rgba(${v},${v},${v},0.5)`);
    g.addColorStop(0.7, `rgba(${v},${v},${v},0.22)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    x.fillStyle = g;
    x.fillRect(px - s, py - s, s * 2, s * 2);
  }
  return new THREE.CanvasTexture(c);
}

/** Halo suave para los brillos (sprites aditivos). */
export function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.42)");
  g.addColorStop(0.6, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
