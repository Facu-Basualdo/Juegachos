/** Pincel, papel y utilidades de dibujo. */

export type Ctx = CanvasRenderingContext2D;

export interface Bitmap {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export function bitmap(w: number, h: number, px: number, draw: (c: Ctx) => void): Bitmap {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * px));
  canvas.height = Math.max(1, Math.ceil(h * px));
  const c = canvas.getContext("2d")!;
  c.scale(px, px);
  draw(c);
  return { canvas, w: canvas.width / px, h: canvas.height / px };
}

export function blit(c: Ctx, b: Bitmap, x: number, y: number): void {
  c.drawImage(b.canvas, x, y, b.w, b.h);
}

export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

const channel = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
export function rgba(hex: string, a: number): string {
  return `rgba(${channel(hex, 0)},${channel(hex, 1)},${channel(hex, 2)},${a})`;
}
export function mixHex(a: string, b: string, t: number): string {
  let out = "#";
  for (let i = 0; i < 3; i++) out += Math.round(mix(channel(a, i), channel(b, i), t)).toString(16).padStart(2, "0");
  return out;
}

/** Ruido suave 1D periodico: temblor de la mano. `period` vueltas completas en t = 0..1. */
export function wobble(rnd: () => number, harmonics: number): (t: number) => number {
  const amp: number[] = [];
  const phase: number[] = [];
  for (let i = 0; i < harmonics; i++) {
    amp.push((0.4 + rnd() * 0.6) / (i + 1.3));
    phase.push(rnd() * Math.PI * 2);
  }
  return (t) => {
    let v = 0;
    for (let i = 0; i < harmonics; i++) v += amp[i] * Math.sin((i + 1) * t * Math.PI * 2 + phase[i]);
    return v;
  };
}

/** Hoja de bambu: una pincelada que entra fina, carga y sale fina. */
export function leaf(c: Ctx, x: number, y: number, angle: number, len: number, wide: number): void {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dx * len * 0.35 - dy * wide, y + dy * len * 0.35 + dx * wide, x + dx * len, y + dy * len);
  c.quadraticCurveTo(x + dx * len * 0.35 + dy * wide, y + dy * len * 0.35 - dx * wide, x, y);
  c.fill();
}

/** Pincelada horizontal con las cerdas abiertas en la salida. */
export function brushBand(c: Ctx, x: number, y: number, w: number, h: number, color: string, rnd: () => number): void {
  const edge = wobble(rnd, 4);
  const bristles = Math.round(h * 1.1);
  c.lineCap = "round";
  for (let i = 0; i < bristles; i++) {
    const v = i / (bristles - 1);
    const fade = 1 - Math.abs(v - 0.5) * 2;
    const start = x + (1 - fade) * 18 * rnd() + rnd() * 8;
    const end = x + w - rnd() * w * (0.05 + (1 - fade) * 0.3);
    c.strokeStyle = rgba(color, 0.55 + fade * 0.4);
    c.lineWidth = (h / bristles) * (1.3 + rnd() * 0.9);
    const yy = y + v * h;
    c.beginPath();
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      c.lineTo(mix(start, end, t), yy + edge(t * 0.6) * 3 - Math.sin(t * Math.PI) * h * 0.08);
    }
    c.stroke();
    if (rnd() < 0.5) {
      // Cerda seca: sigue un poco mas, apenas.
      c.strokeStyle = rgba(color, 0.35);
      c.lineWidth *= 0.5;
      c.beginPath();
      c.moveTo(end, yy + edge(0.6) * 3);
      c.lineTo(Math.min(x + w, end + rnd() * w * 0.16), yy + edge(0.66) * 3);
      c.stroke();
    }
  }
}
