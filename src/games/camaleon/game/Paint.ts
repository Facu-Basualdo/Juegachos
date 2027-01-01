import * as THREE from "three";
import { PRIMER, UNDO_STEPS } from "./constants";
import { ATLAS, PART_COUNT, mannequin } from "./Mannequin";

/**
 * La pintura de un cuerpo: un buffer RGBA de ATLAS x ATLAS en la CPU que se sube como
 * textura. Se pinta en 3D (una bolita contra los texels de cada pieza, no contra el
 * dibujo del atlas), asi el trazo pasa de una pieza a otra sin costuras.
 *
 * El borde es neto a proposito: es como se ven los estampados de la casa (planos) y
 * hace que la pintura entera comprima a unos pocos KB.
 */
export class Paint {
  readonly texture: THREE.DataTexture;
  private readonly data: Uint8Array;
  private readonly undoStack: Uint8Array[] = [];
  /** Sube con cada cambio (para saber si hay algo nuevo que mandar). */
  version = 0;

  constructor() {
    this.data = new Uint8Array(ATLAS * ATLAS * 4).fill(255);
    // El alfa no es transparencia: lleva las ranuras del maniqui, que no se tapan.
    const { texels } = mannequin();
    for (let k = 0; k < texels.count; k++) this.data[texels.index[k] * 4 + 3] = texels.seam[k];
    this.texture = new THREE.DataTexture(this.data, ATLAS, ATLAS, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = 4;
    this.fill(PRIMER);
    this.seal();
  }

  /** Todo el cuerpo de un color. */
  fill(hex: string): void {
    const [r, g, b] = parseHex(hex);
    const d = this.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
    this.touch();
  }

  /** Unas piezas enteras, por todos lados. */
  fillParts(parts: readonly number[], hex: string): void {
    const { start, index } = mannequin().texels;
    const [r, g, b] = parseHex(hex);
    for (const part of parts) {
      for (let k = start[part]; k < start[part + 1]; k++) {
        const i = index[k] * 4;
        this.data[i] = r;
        this.data[i + 1] = g;
        this.data[i + 2] = b;
      }
    }
    this.seal();
  }

  /** ¿Esas piezas ya son enteras de ese color? */
  wears(parts: readonly number[], hex: string): boolean {
    const { start, index } = mannequin().texels;
    const [r, g, b] = parseHex(hex);
    const d = this.data;
    for (const part of parts) {
      for (let k = start[part]; k < start[part + 1]; k++) {
        const i = index[k] * 4;
        if (d[i] !== r || d[i + 1] !== g || d[i + 2] !== b) return false;
      }
    }
    return true;
  }

  /**
   * Una pincelada redonda. `mats` son las matrices de cada pieza en el marco del cuerpo;
   * `center` y `eye`, el punto tocado y la camara en ese mismo marco. Solo pinta lo que
   * mira a la camara (con un poco de margen, para que el borde no quede con un hilo
   * blanco): un brazo no se pinta de atras por tocarlo de adelante.
   */
  dab(mats: THREE.Matrix4[], center: THREE.Vector3, eye: THREE.Vector3, radius: number, rgb: [number, number, number]): boolean {
    const { texels, ray } = mannequin();
    const { start, index, pos, nor } = texels;
    const r2 = radius * radius;
    let hit = false;
    for (let p = 0; p < PART_COUNT; p++) {
      _inv.copy(mats[p]).invert();
      _c.copy(center).applyMatrix4(_inv);
      const s = ray[p];
      const dx = _c.x - s.cx;
      const dy = _c.y - s.cy;
      const dz = _c.z - s.cz;
      const reach = s.r + radius;
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      _e.copy(eye).applyMatrix4(_inv);
      for (let k = start[p]; k < start[p + 1]; k++) {
        const x = pos[k * 3];
        const y = pos[k * 3 + 1];
        const z = pos[k * 3 + 2];
        const ax = x - _c.x;
        const ay = y - _c.y;
        const az = z - _c.z;
        if (ax * ax + ay * ay + az * az > r2) continue;
        const ex = _e.x - x;
        const ey = _e.y - y;
        const ez = _e.z - z;
        const facing = nor[k * 3] * ex + nor[k * 3 + 1] * ey + nor[k * 3 + 2] * ez;
        if (facing < -0.3 * Math.sqrt(ex * ex + ey * ey + ez * ez)) continue;
        const i = index[k] * 4;
        this.data[i] = rgb[0];
        this.data[i + 1] = rgb[1];
        this.data[i + 2] = rgb[2];
        hit = true;
      }
    }
    return hit;
  }

  /** Cierra las costuras (borde de cada isla) y marca la textura para subir. */
  seal(): void {
    const { gutterDst, gutterSrc } = mannequin().texels;
    const px = new Uint32Array(this.data.buffer);
    for (let i = 0; i < gutterDst.length; i++) px[gutterDst[i]] = px[gutterSrc[i]];
    this.touch();
  }

  private touch(): void {
    this.version++;
    this.texture.needsUpdate = true;
  }

  // ---------- Deshacer ----------

  /** Guarda el estado antes de un trazo. */
  snapshot(): void {
    this.undoStack.push(this.data.slice());
    if (this.undoStack.length > UNDO_STEPS) this.undoStack.shift();
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.data.set(prev);
    this.touch();
    return true;
  }

  reset(): void {
    this.undoStack.length = 0;
    this.fill(PRIMER);
  }

  // ---------- Red ----------

  /**
   * Codec propio, sincrono y sin depender del navegador. Los texels van en orden de
   * isla y cada tramo es "N veces este color" o "N iguales a la fila de arriba"
   * (los trazos son manchas planas: casi todo es una de las dos cosas).
   *
   * [version 1][cantidad de colores u16][r g b]*  y despues los tramos:
   * varint(N * 2 + tipo) y, si el tipo es color, el indice en la paleta (varint).
   */
  encode(): Uint8Array {
    const { texels } = mannequin();
    const { count, start, index, width } = texels;
    const px = new Uint32Array(this.data.buffer);
    /** Color sin el alfa (que es fijo y no viaja). */
    const at = (k: number): number => px[index[k]] & 0xffffff;
    const palette = new Map<number, number>();
    const colors: number[] = [];
    const body: number[] = [];
    const varint = (v: number): void => {
      while (v >= 128) {
        body.push((v & 127) | 128);
        v >>>= 7;
      }
      body.push(v);
    };
    let part = 0;
    let k = 0;
    while (k < count) {
      while (k >= start[part + 1]) part++;
      const end = start[part + 1];
      const w = width[part];
      const color = at(k);
      let same = 1;
      while (k + same < end && at(k + same) === color) same++;
      let above = 0;
      if (k - w >= start[part]) {
        while (k + above < end && at(k + above) === at(k + above - w)) above++;
      }
      if (above >= same) {
        varint(above * 2 + 1);
        k += above;
      } else {
        let id = palette.get(color);
        if (id === undefined) {
          id = colors.length;
          palette.set(color, id);
          colors.push(color);
        }
        varint(same * 2);
        varint(id);
        k += same;
      }
    }
    const n = Math.min(65535, colors.length);
    const out = new Uint8Array(3 + n * 3 + body.length);
    out[0] = 1;
    out[1] = n & 255;
    out[2] = n >> 8;
    for (let i = 0; i < n; i++) {
      // El buffer es little endian: R en el byte bajo.
      out[3 + i * 3] = colors[i] & 255;
      out[4 + i * 3] = (colors[i] >> 8) & 255;
      out[5 + i * 3] = (colors[i] >> 16) & 255;
    }
    out.set(body, 3 + n * 3);
    return out;
  }

  /** Aplica una pintura recibida. Devuelve false si el dato no se entiende. */
  decode(buf: Uint8Array): boolean {
    if (buf.length < 4 || buf[0] !== 1) return false;
    const n = buf[1] | (buf[2] << 8);
    let at = 3 + n * 3;
    if (at > buf.length) return false;
    const { texels } = mannequin();
    const { count, start, index, width } = texels;
    const px = new Uint32Array(this.data.buffer);
    const varint = (): number => {
      let v = 0;
      let shift = 0;
      while (at < buf.length) {
        const b = buf[at++];
        v |= (b & 127) << shift;
        if (b < 128) return v;
        shift += 7;
        if (shift > 28) return -1;
      }
      return -1;
    };
    let part = 0;
    let k = 0;
    while (k < count) {
      while (k >= start[part + 1]) part++;
      const head = varint();
      if (head < 2) return false;
      const run = head >> 1;
      if (k + run > start[part + 1]) return false;
      if (head & 1) {
        const w = width[part];
        if (k - w < start[part]) return false;
        for (let i = 0; i < run; i++, k++) px[index[k]] = ((px[index[k]] & 0xff000000) | (px[index[k - w]] & 0xffffff)) >>> 0;
      } else {
        const id = varint();
        if (id < 0 || id >= n) return false;
        const c = (buf[5 + id * 3] << 16) | (buf[4 + id * 3] << 8) | buf[3 + id * 3];
        for (let i = 0; i < run; i++, k++) px[index[k]] = ((px[index[k]] & 0xff000000) | c) >>> 0;
      }
    }
    this.seal();
    return true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

const _inv = new THREE.Matrix4();
const _c = new THREE.Vector3();
const _e = new THREE.Vector3();

export function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
