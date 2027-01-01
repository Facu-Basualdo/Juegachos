import { VIEW_WIDTH } from "./constants";
import { leaf, type Ctx } from "./ink";
import type { Mood, Weather as Kind } from "./moods";
import type { View } from "./View";

const MAX = 110;
const COUNT: Record<Kind, number> = { bambu: 20, niebla: 12, lluvia: 110, arces: 34, nieve: 90, petalos: 30 };

interface Drop {
  x: number;
  y: number;
  z: number; // 0.4 lejos .. 1 cerca
  rot: number;
  vr: number;
  phase: number;
  kind: Kind;
}

/** Lo que cae: hojas, lluvia, nieve, petalos. Pozo fijo; al cambiar el clima se renueva solo. */
export class Weather {
  private readonly drops: Drop[] = [];
  private readonly view: View;

  constructor(view: View, kind: Kind) {
    this.view = view;
    for (let i = 0; i < MAX; i++) {
      this.drops.push({
        x: view.x0 + Math.random() * (view.x1 - view.x0),
        y: view.y0 + Math.random() * (view.y1 - view.y0),
        z: 0.4 + Math.random() * 0.6,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 4,
        phase: Math.random() * 6,
        kind,
      });
    }
  }

  update(dt: number, mood: Mood, gust: number, time: number): void {
    const v = this.view;
    const wind = (mood.wind * 46 + gust * 160) * dt;
    for (const d of this.drops) {
      const fall = d.kind === "lluvia" ? 980 : d.kind === "nieve" ? 52 : d.kind === "petalos" ? 62 : 78;
      d.y += fall * d.z * dt;
      d.x += d.kind === "lluvia" ? -210 * d.z * dt : -wind * d.z + Math.sin(time * 1.6 + d.phase) * 26 * dt;
      d.rot += (d.vr + Math.sin(time * 2 + d.phase) * 1.5) * dt;
      if (d.y > v.y1 + 20 || d.x < v.x0 - 40) {
        // Vuelve a entrar con lo que toque caer ahora.
        d.kind = mood.weather;
        d.y = v.y0 - 20 - Math.random() * 60;
        d.x = v.x0 + Math.random() * (v.x1 - v.x0 + 260);
      }
    }
  }

  draw(c: Ctx): void {
    for (let i = 0; i < MAX; i++) {
      const d = this.drops[i];
      if (i >= COUNT[d.kind]) continue;
      // En la zona de juego cae mas tenue: no se confunde con nada.
      const inside = d.x > 20 && d.x < VIEW_WIDTH - 20;
      switch (d.kind) {
        case "lluvia":
          c.strokeStyle = `rgba(226,238,238,${(inside ? 0.34 : 0.6) * d.z})`;
          c.lineWidth = 1.7 * d.z;
          c.beginPath();
          c.moveTo(d.x, d.y);
          c.lineTo(d.x + 8 * d.z, d.y - 38 * d.z);
          c.stroke();
          break;
        case "nieve":
          c.fillStyle = `rgba(252,253,250,${(inside ? 0.6 : 0.9) * d.z})`;
          c.beginPath();
          c.arc(d.x, d.y, 1.2 + d.z * 2.1, 0, 7);
          c.fill();
          break;
        case "petalos":
          c.fillStyle = `rgba(226,150,150,${inside ? 0.5 : 0.85})`;
          c.save();
          c.translate(d.x, d.y);
          c.rotate(d.rot);
          c.scale(1, Math.cos(d.rot * 1.3) * 0.8);
          leaf(c, -5, 0, 0, 10 * d.z + 2, 5 * d.z);
          c.restore();
          break;
        case "arces":
          this.maple(c, d, inside);
          break;
        default:
          c.fillStyle = inside ? "rgba(38,58,56,0.5)" : "rgba(28,46,46,0.85)";
          c.save();
          c.translate(d.x, d.y);
          c.rotate(d.rot);
          c.scale(1, 0.35 + Math.abs(Math.cos(d.rot * 1.3)) * 0.65);
          leaf(c, -11 * d.z, 0, 0, 24 * d.z, 4 * d.z);
          c.restore();
      }
    }
  }

  private maple(c: Ctx, d: Drop, inside: boolean): void {
    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.rot);
    c.scale(1, 0.3 + Math.abs(Math.cos(d.rot * 1.1)) * 0.7);
    c.globalAlpha = inside ? 0.5 : 0.95;
    c.fillStyle = d.phase > 3 ? "#b8402c" : "#cf6a2e";
    const r = 11 * d.z;
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = k % 2 ? r * 0.38 : r * (k === 5 || k === 0 ? 0.9 : 1);
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.fill();
    c.fillRect(-0.7, r * 0.3, 1.4, r * 0.9);
    c.restore();
    c.globalAlpha = 1;
  }
}
