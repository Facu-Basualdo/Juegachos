import { KUNAI_EMBED, LOG_RADIUS } from "./constants";
import { bitmap, mixHex, rgba, seeded, wobble, type Bitmap, type Ctx } from "./ink";
import { MOODS, type Wood } from "./moods";

const SIZE = (LOG_RADIUS + 10) * 2;
const TAU = Math.PI * 2;
const CUT = 11;

/** El tronco de cada madera, visto de frente: corteza, anillos, grietas y laca vieja. */
export class LogArt {
  private readonly faces: Bitmap[];
  private readonly shade: Bitmap;
  private readonly cut = new Float32Array(CUT);

  constructor(px: number) {
    this.faces = MOODS.map((m, i) => bitmap(SIZE, SIZE, px, (c) => paintFace(c, m.wood, i)));
    this.shade = bitmap(SIZE, SIZE, px, (c) => {
      // Luz de luna: no gira con la madera.
      const r = SIZE / 2;
      c.beginPath();
      c.arc(r, r, LOG_RADIUS + 1, 0, TAU);
      c.clip();
      const g = c.createLinearGradient(r * 0.6, 0, r * 1.3, SIZE);
      g.addColorStop(0, "rgba(255,248,226,0.30)");
      g.addColorStop(0.45, "rgba(255,248,226,0)");
      g.addColorStop(1, "rgba(14,20,32,0.5)");
      c.fillStyle = g;
      c.fillRect(0, 0, SIZE, SIZE);
      const rim = c.createRadialGradient(r, r, LOG_RADIUS * 0.72, r, r, LOG_RADIUS);
      rim.addColorStop(0, "rgba(14,20,32,0)");
      rim.addColorStop(1, "rgba(14,20,32,0.3)");
      c.fillStyle = rim;
      c.fillRect(0, 0, SIZE, SIZE);
    });
    const rnd = seeded(41);
    for (let i = 0; i < CUT; i++) this.cut[i] = (rnd() - 0.5) * 15;
  }

  /** Centrado en el origen. */
  draw(c: Ctx, mood: number, rotation: number): void {
    const b = this.faces[mood];
    c.save();
    c.rotate(rotation);
    c.drawImage(b.canvas, -SIZE / 2, -SIZE / 2, b.w, b.h);
    c.restore();
    c.drawImage(this.shade.canvas, -SIZE / 2, -SIZE / 2, this.shade.w, this.shade.h);
  }

  /**
   * Medio tronco partido por el diametro `cutAngle` (en el marco de la madera).
   * side: +1 / -1, el lado que se queda.
   */
  drawHalf(c: Ctx, mood: number, rotation: number, cutAngle: number, side: 1 | -1): void {
    const b = this.faces[mood];
    const r = SIZE / 2;
    c.save();
    c.rotate(rotation + cutAngle);
    c.beginPath();
    for (let i = 0; i < CUT; i++) c.lineTo(-r + (SIZE * i) / (CUT - 1), this.cut[i]);
    c.lineTo(r, side * r);
    c.lineTo(-r, side * r);
    c.closePath();
    c.save();
    c.clip();
    c.rotate(-cutAngle);
    c.drawImage(b.canvas, -r, -r, b.w, b.h);
    c.restore();
    // Madera viva en el corte.
    c.beginPath();
    for (let i = 1; i < CUT - 1; i++) c.lineTo(-r + (SIZE * i) / (CUT - 1), this.cut[i]);
    c.strokeStyle = "#f4dcae";
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.stroke();
    c.restore();
  }

  /** Tajo que abre cada kunai en la corteza, en el marco ya rotado hacia el. */
  drawWound(c: Ctx): void {
    c.fillStyle = "#120d0c";
    c.beginPath();
    c.moveTo(LOG_RADIUS - KUNAI_EMBED - 1, 0);
    c.lineTo(LOG_RADIUS - 1, -3.6);
    c.lineTo(LOG_RADIUS - 1, 3.6);
    c.fill();
  }
}

function paintFace(c: Ctx, wood: Wood, seed: number): void {
  const rnd = seeded(seed * 7 + 11);
  const r = SIZE / 2;
  c.translate(r, r);

  // Silueta de la corteza, despareja.
  const edge = wobble(rnd, 9);
  const N = 120;
  const outline = (base: number, k: number): void => {
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = (i % N) / N;
      const rr = base + edge(t) * k;
      c.lineTo(Math.cos(t * TAU) * rr, Math.sin(t * TAU) * rr);
    }
    c.closePath();
  };
  outline(LOG_RADIUS - 1, 1.9);
  c.fillStyle = wood.bark;
  c.fill();
  c.save();
  c.clip();
  // Placas de corteza.
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * TAU + rnd() * 0.05;
    c.strokeStyle = rnd() < 0.5 ? rgba(wood.barkLight, 0.7) : "rgba(8,8,12,0.55)";
    c.lineWidth = 1.5 + rnd() * 3;
    c.beginPath();
    c.arc(0, 0, LOG_RADIUS - 2 - rnd() * 9, a, a + 0.03 + rnd() * 0.09);
    c.stroke();
  }
  if (wood.dashes) {
    c.fillStyle = "#221c1a";
    for (let i = 0; i < 26; i++) {
      c.save();
      c.rotate(rnd() * TAU);
      c.fillRect(LOG_RADIUS - 12 + rnd() * 3, -1 - rnd() * 4, 12, 2 + rnd() * 5);
      c.restore();
    }
  }
  c.restore();

  // Cara cortada.
  outline(LOG_RADIUS - 13, 2.2);
  const g = c.createRadialGradient(6, -4, 4, 0, 0, LOG_RADIUS - 12);
  g.addColorStop(0, wood.heart);
  g.addColorStop(0.34, mixHex(wood.heart, wood.face, 0.55));
  g.addColorStop(0.62, wood.face);
  g.addColorStop(0.92, mixHex(wood.face, "#fff2d4", 0.25));
  g.addColorStop(1, wood.ring);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(14,10,10,0.75)";
  c.lineWidth = 2;
  c.stroke();
  c.save();
  c.clip();

  // Anillos: cada anio tiembla distinto, pero parecido al anterior.
  const drift = wobble(rnd, 5);
  let rr = 5;
  while (rr < LOG_RADIUS - 15) {
    const own = wobble(rnd, 7);
    const k = rr / LOG_RADIUS;
    const alpha = 0.25 + rnd() * 0.5;
    const width = 0.7 + rnd() * 1.9;
    for (let i = 0; i < 60; i++) {
      const t0 = i / 60;
      const t1 = (i + 1.06) / 60;
      const p = (t: number): number => rr + drift(t) * 6 * k + own(t) * 1.1;
      c.strokeStyle = rgba(wood.ring, alpha * (0.55 + 0.45 * own(t0 + 0.3)));
      c.lineWidth = width * (0.8 + 0.5 * own(t0));
      if (c.lineWidth < 0.3) c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(6 * (1 - k) + Math.cos(t0 * TAU) * p(t0), -4 * (1 - k) + Math.sin(t0 * TAU) * p(t0));
      c.lineTo(6 * (1 - k) + Math.cos(t1 * TAU) * p(t1), -4 * (1 - k) + Math.sin(t1 * TAU) * p(t1));
      c.stroke();
    }
    rr += 4.2 + rnd() * 5.4;
  }
  // Circulo de practica pintado con laca, gastado.
  const worn = wobble(rnd, 12);
  for (let i = 0; i < 150; i++) {
    const t = i / 150;
    if (t > 0.94) break;
    const a = t * TAU + 0.6;
    c.strokeStyle = rgba("#9c2422", 0.3 + 0.28 * worn(t * 3) + 0.2);
    c.lineWidth = 7.5 - t * 4;
    c.beginPath();
    c.arc(0, 0, 66 + worn(t) * 1.6, a, a + 0.06);
    c.stroke();
  }
  // Grietas hacia el centro.
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU;
    const from = LOG_RADIUS - 12;
    const to = 24 + rnd() * 44;
    c.strokeStyle = "rgba(24,14,10,0.8)";
    c.lineWidth = 2.4;
    for (let k = 0; k < 7; k++) {
      const r0 = from + ((to - from) * k) / 7;
      const r1 = from + ((to - from) * (k + 1)) / 7;
      const a0 = a + Math.sin(k * 2.1 + i) * 0.03;
      const a1 = a + Math.sin((k + 1) * 2.1 + i) * 0.03;
      c.lineWidth = 2.8 - k * 0.38;
      c.beginPath();
      c.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
      c.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      c.stroke();
    }
  }
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(30,16,8,${rnd() * 0.22})`;
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * (LOG_RADIUS - 14);
    c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.2, 1.2);
  }
  c.restore();
}
