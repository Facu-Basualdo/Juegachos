import { wrap } from "../sim/torus";
import type { BeamRenderer } from "./BeamRenderer";
import { MATTER, SHIP } from "./palette";

/**
 * Lo que esta lejos: estrellas en tres capas y un planeta de alambre. Se corre con la
 * velocidad de la nave (la nebulosa la pone el shader con el mismo corrimiento).
 */
const LAYERS = [
  { count: 70, speed: 0.03, power: 0.16 },
  { count: 42, speed: 0.07, power: 0.3 },
  { count: 20, speed: 0.13, power: 0.55 },
];

interface Star {
  x: number;
  y: number;
  layer: number;
  phase: number;
}

export class Backdrop {
  driftX = 0;
  driftY = 0;
  private readonly stars: Star[] = [];
  private time = 0;
  // Donde queda el planeta (fraccion del campo) y hacia donde va: cada oleada es otro lugar.
  private px = 0.76;
  private py = 0.3;
  private goalX = 0.76;
  private goalY = 0.3;

  constructor() {
    LAYERS.forEach((l, layer) => {
      for (let i = 0; i < l.count; i++) this.stars.push({ x: Math.random(), y: Math.random(), layer, phase: Math.random() * 6.28 });
    });
  }

  /** Cada oleada se juega en otro rincon: el planeta se corre despacio. */
  travel(wave: number): void {
    const spots = [0.76, 0.3, 0.2, 0.7, 0.86, 0.78, 0.3, 0.24, 0.62, 0.86, 0.08, 0.42];
    const i = ((wave - 1) % 6) * 2;
    this.goalX = spots[i];
    this.goalY = spots[i + 1];
  }

  update(dt: number, vx: number, vy: number): void {
    this.time += dt;
    const k = 1 - Math.exp(-0.7 * dt);
    this.px += (this.goalX - this.px) * k;
    this.py += (this.goalY - this.py) * k;
    // Aunque la nave este quieta, el cielo no se congela.
    this.driftX += (vx + 7) * dt;
    this.driftY += (vy + 3) * dt;
  }

  draw(beam: BeamRenderer, w: number, h: number, px: number): void {
    for (const s of this.stars) {
      const l = LAYERS[s.layer];
      const x = wrap(s.x * w - this.driftX * l.speed, w);
      const y = wrap(s.y * h - this.driftY * l.speed, h);
      const twinkle = 0.8 + 0.2 * Math.sin(this.time * (0.7 + s.layer * 0.5) + s.phase);
      beam.dot(x, y, SHIP, l.power * twinkle, px * (0.75 + s.layer * 0.25));
    }
    beam.setKnots(false);
    this.planet(beam, w, h);
    beam.setKnots(true);
  }

  private planet(beam: BeamRenderer, w: number, h: number): void {
    const side = Math.min(w, h);
    const r = side * 0.3;
    // Va y viene: se corre poco y nunca sale de cuadro del todo.
    const x = w * this.px - Math.sin(this.driftX * 0.00022) * side * 0.35;
    const y = h * this.py - Math.sin(this.driftY * 0.00026) * side * 0.25;
    const tilt = -0.38;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const put = (ax: number, ay: number, bx: number, by: number, p: number): void =>
      beam.stroke(x + ax * ct - ay * st, y + ax * st + ay * ct, x + bx * ct - by * st, y + bx * st + by * ct, MATTER, p);
    // Paralelos: arcos de elipse, mas claros del lado de la luz.
    for (let k = -4; k <= 4; k++) {
      const lat = (k / 5) * (Math.PI / 2);
      const cy = Math.sin(lat) * r;
      const rx = Math.cos(lat) * r;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI;
        const b = ((i + 1) / 14) * Math.PI;
        const light = 0.012 + 0.07 * Math.max(0, Math.cos((a + b) / 2 - 2.5));
        put(Math.cos(a) * rx, cy + Math.sin(a) * rx * 0.22, Math.cos(b) * rx, cy + Math.sin(b) * rx * 0.22, light);
      }
    }
    // Limbo
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const b = ((i + 1) / 48) * Math.PI * 2;
      put(Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r, 0.02 + 0.13 * Math.max(0, Math.cos(a - 2.7)));
    }
    // Anillos: la mitad de atras queda tapada por el planeta.
    for (const [size, p] of [[1.5, 0.075], [1.62, 0.05], [1.86, 0.06]] as const) {
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const b = ((i + 1) / 64) * Math.PI * 2;
        const ax = Math.cos(a) * r * size;
        const ay = Math.sin(a) * r * size * 0.2;
        if (ay < 0 && Math.hypot(ax, ay) < r) continue;
        put(ax, ay, Math.cos(b) * r * size, Math.sin(b) * r * size * 0.2, p * (0.55 + 0.45 * Math.cos(a - 2.7)));
      }
    }
  }
}
