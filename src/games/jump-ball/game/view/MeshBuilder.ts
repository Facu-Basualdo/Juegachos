import * as THREE from "three";

export type V3 = [number, number, number];

/** Arma geometria facetada triangulo a triangulo, con color por cara. */
export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly aux: number[] = [];
  private readonly chk: number[] = [];
  private readonly colors = new Map<number, THREE.Color>();
  /** Se aplican a lo que se agregue de aca en mas. */
  glow = 0;
  sway = 0;
  chunk: V3 = [0, 0, 0];
  /** Traslado y escala de lo que se agregue de aca en mas. */
  origin: V3 = [0, 0, 0];
  scale: V3 = [1, 1, 1];

  at(x: number, y: number, z: number, s = 1, sy = s): this {
    this.origin = [x, y, z];
    this.scale = [s, sy, s];
    return this;
  }

  tri(a: V3, b: V3, c: V3, hex: number, shade = 1): void {
    const o = this.origin;
    const s = this.scale;
    const p = [a, b, c].map((v): V3 => [o[0] + v[0] * s[0], o[1] + v[1] * s[1], o[2] + v[2] * s[2]]);
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
    const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    let color = this.colors.get(hex);
    if (!color) this.colors.set(hex, (color = new THREE.Color(hex)));
    for (const q of p) {
      this.pos.push(...q);
      this.nor.push(nx, ny, nz);
      this.col.push(color.r * shade, color.g * shade, color.b * shade);
      this.aux.push(this.glow, this.sway);
      this.chk.push(...this.chunk);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, hex: number, shade = 1): void {
    this.tri(a, b, c, hex, shade);
    this.tri(a, c, d, hex, shade);
  }

  /** Une dos anillos de igual cantidad de puntos (`top` arriba de `bottom`). */
  band(top: V3[], bottom: V3[], hex: number, shade: (i: number) => number = () => 1): void {
    const n = top.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.tri(top[i], top[j], bottom[i], hex, shade(i));
      this.tri(top[j], bottom[j], bottom[i], hex, shade(i + 0.5));
    }
  }

  /** Cierra un anillo en un punto. `up` = la cara mira para arriba. */
  fan(ring: V3[], tip: V3, hex: number, up: boolean, shade: (i: number) => number = () => 1): void {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (up) this.tri(tip, ring[j], ring[i], hex, shade(i));
      else this.tri(tip, ring[i], ring[j], hex, shade(i));
    }
  }

  /** Cono o cilindro parado, con inclinacion opcional de la punta. */
  cone(x: number, y: number, z: number, r0: number, r1: number, h: number, sides: number, hex: number, lean: [number, number] = [0, 0], tipHex = hex): void {
    const a: V3[] = [];
    const b: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2;
      a.push([x + Math.cos(t) * r0, y, z + Math.sin(t) * r0]);
      b.push([x + lean[0] + Math.cos(t) * r1, y + h, z + lean[1] + Math.sin(t) * r1]);
    }
    this.band(b, a, hex, (i) => 0.92 + 0.08 * (Math.floor(i * 2) % 2));
    if (r1 > 0.001) this.fan(b, [x + lean[0], y + h, z + lean[1]], tipHex, true);
  }

  /** Esfera facetada, achatable. */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, hex: number, dark = hex): void {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.getAttribute("position");
    const v = (i: number): V3 => [x + p.getX(i) * rx, y + p.getY(i) * ry, z + p.getZ(i) * rz];
    for (let i = 0; i < p.count; i += 3) {
      const my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      this.tri(v(i), v(i + 1), v(i + 2), my < -0.1 ? dark : hex);
    }
    geo.dispose();
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aux", new THREE.Float32BufferAttribute(this.aux, 2));
    g.setAttribute("chunk", new THREE.Float32BufferAttribute(this.chk, 3));
    return g;
  }
}
