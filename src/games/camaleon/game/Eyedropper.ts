import type * as THREE from "three";
import { toHex } from "./Paint";

/** Celdas por lado de la lupa (cada una es un pixel de pantalla). */
export const LOUPE_CELLS = 11;
/** Zona que se mira al copiar con un toque, en pixeles de pantalla. */
const TAP_CELLS = 5;
/** Dos pixeles que difieren menos que esto son "el mismo color" del dibujo. */
const SAME = 26;

/**
 * El gotero: lee la pantalla. Como el escenario no cambia con el angulo ni lleva brillos,
 * el color que se ve es el que hay que pintar. Hay que leer en la misma tarea en que se
 * dibuja (despues el navegador se queda con el buffer), por eso cada lectura redibuja.
 */
export class Eyedropper {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly draw: () => void;
  private buffer = new Uint8Array(4);

  constructor(renderer: THREE.WebGLRenderer, draw: () => void) {
    this.renderer = renderer;
    this.draw = draw;
  }

  /** `cells` x `cells` colores alrededor de un punto, de arriba a abajo: r, g, b por celda. */
  grid(x: number, y: number, cells: number): Uint8Array {
    this.draw();
    const gl = this.renderer.getContext();
    const ratio = this.renderer.getPixelRatio();
    const step = Math.max(1, Math.round(ratio));
    const n = cells * step;
    const left = Math.round(x * ratio) - (n >> 1);
    const bottom = gl.drawingBufferHeight - Math.round(y * ratio) - (n >> 1);
    if (this.buffer.length < n * n * 4) this.buffer = new Uint8Array(n * n * 4);
    // Fuera de la pantalla devuelve ceros.
    this.buffer.fill(0);
    gl.readPixels(left, bottom, n, n, gl.RGBA, gl.UNSIGNED_BYTE, this.buffer);
    const out = new Uint8Array(cells * cells * 3);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        // Las filas llegan de abajo hacia arriba.
        const row = (cells - 1 - j) * step + (step >> 1);
        const k = (row * n + i * step + (step >> 1)) * 4;
        out.set(this.buffer.subarray(k, k + 3), (j * cells + i) * 3);
      }
    }
    return out;
  }

  /**
   * El color que se quiso tocar: el que mas se repite alrededor del punto, no el del pixel
   * exacto. En el borde entre dos colores ese pixel es una mezcla que no existe en el
   * dibujo.
   */
  pick(x: number, y: number): string {
    const cells = this.grid(x, y, TAP_CELLS);
    const count = TAP_CELLS * TAP_CELLS;
    const mid = (TAP_CELLS - 1) / 2;
    let best = 0;
    let score = -Infinity;
    for (let a = 0; a < count; a++) {
      let same = 0;
      for (let b = 0; b < count; b++) if (distance(cells, a, b) < SAME) same++;
      const off = Math.hypot((a % TAP_CELLS) - mid, Math.floor(a / TAP_CELLS) - mid);
      const s = same - off * 1.5;
      if (s > score) {
        score = s;
        best = a;
      }
    }
    return toHex(cells[best * 3], cells[best * 3 + 1], cells[best * 3 + 2]);
  }
}

/** Color de una celda de la grilla. */
export function cellHex(cells: Uint8Array, i: number): string {
  return toHex(cells[i * 3], cells[i * 3 + 1], cells[i * 3 + 2]);
}

function distance(c: Uint8Array, a: number, b: number): number {
  return Math.abs(c[a * 3] - c[b * 3]) + Math.abs(c[a * 3 + 1] - c[b * 3 + 1]) + Math.abs(c[a * 3 + 2] - c[b * 3 + 2]);
}
