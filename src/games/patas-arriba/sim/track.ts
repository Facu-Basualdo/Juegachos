import { PX_PER_M, SUB, V0, V_MAX, V_RAMP } from "./constants.ts";

/**
 * La posicion horizontal es funcion SOLO del numero de paso: el gato nunca frena
 * ni se adelanta, asi que en el paso `n` todos los jugadores estan en la misma x.
 * De ahi salen tres cosas: los tramos se disenan en tiempo (pasos) y no en px, la
 * plataforma movil esta en el mismo lugar para todos cuando llegan, y para la red
 * alcanza con mandar numeros de paso.
 */
let table = new Int32Array(4096);
let filled = 0;

function speedAt(n: number): number {
  return Math.min(V_MAX, V0 + Math.floor((n * V_RAMP) / 1024));
}

function grow(n: number): void {
  if (n >= table.length) {
    let size = table.length;
    while (size <= n) size *= 2;
    const next = new Int32Array(size);
    next.set(table);
    table = next;
  }
  while (filled < n) {
    table[filled + 1] = table[filled] + speedAt(filled);
    filled++;
  }
}

/** x del gato (subpixeles) en el paso `n`. Antes de la largada viene trotando. */
export function xAt(n: number): number {
  if (n <= 0) return n * V0;
  if (n > filled) grow(n);
  return table[n];
}

/** x en px enteros del paso `n`: donde se apoyan los bordes de los tramos. */
export function pxAt(n: number): number {
  return Math.floor(xAt(n) / SUB);
}

/** Puntaje: metros recorridos al paso `n`. */
export function metersAt(n: number): number {
  return Math.max(0, Math.floor(xAt(n) / (SUB * PX_PER_M)));
}

/** Velocidad (0..1 entre la de largada y el tope). Solo para el dibujo. */
export function speedRatio(n: number): number {
  return (speedAt(Math.max(0, n)) - V0) / (V_MAX - V0);
}
