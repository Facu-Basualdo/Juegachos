import { SECTION, VIEW_WIDTH } from "./constants";
import { Facades } from "./Facades";
import { seeded, type Ctx } from "./paint";

const SPACING = 236;
const CLOTH = ["#9a937f", "#3c6480", "#7c3a38", "#8f7238", "#4e5f58"];

interface Line {
  y: number;
  kind: "ropa" | "banderines" | "focos" | "zapatillas" | "cinta" | "pajaros";
  sag: number;
  seed: number;
}

/**
 * Lo que cruza el pasillo de pared a pared: ropa tendida, banderines, guirnaldas, cables
 * con zapatillas colgadas... Va detras de los aros y apagado: cuenta la altura sin
 * confundirse con nada de lo que se juega.
 */
export class Crossings {
  private readonly lines = new Map<number, Line>();

  draw(ctx: Ctx, top: number, bottom: number, time: number): void {
    const first = Math.max(0, Math.floor((-130 - bottom) / SPACING));
    const last = Math.floor((-130 - top) / SPACING) + 1;
    for (let k = first; k <= last; k++) this.drawLine(ctx, this.line(k), time);
  }

  private line(k: number): Line {
    let l = this.lines.get(k);
    if (l) return l;
    const rnd = seeded(k * 13 + 3);
    const y = -130 - k * SPACING - rnd() * 40;
    const floor = Facades.floorAt(y);
    const kinds: Line["kind"][] =
      floor < SECTION.roof
        ? ["ropa", "banderines", "ropa"]
        : floor < SECTION.signs + 1
          ? ["focos"]
          : floor < SECTION.works
            ? ["zapatillas", "focos", "banderines"]
            : floor < SECTION.tower
              ? ["cinta", "zapatillas"]
              : ["pajaros"];
    l = { y, kind: kinds[k % kinds.length], sag: 20 + rnd() * 24, seed: k };
    this.lines.set(k, l);
    return l;
  }

  private drawLine(ctx: Ctx, l: Line, time: number): void {
    const sway = Math.sin(time * 0.8 + l.seed) * 2;
    const sag = l.sag + sway;
    const at = (t: number): number => l.y + 4 * sag * t * (1 - t) + (t - 0.5) * (l.seed % 2 ? 24 : -24);
    ctx.strokeStyle = l.kind === "pajaros" || l.kind === "zapatillas" ? "#14122c" : "rgba(150,150,180,0.5)";
    ctx.lineWidth = l.kind === "pajaros" ? 2.2 : 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) ctx.lineTo((VIEW_WIDTH * i) / 16, at(i / 16));
    ctx.stroke();

    switch (l.kind) {
      case "ropa":
        for (let i = 0; i < 7; i++) {
          const t = 0.14 + i * 0.118 + ((l.seed * 7 + i * 5) % 4) * 0.008;
          const x = t * VIEW_WIDTH;
          const y = at(t);
          const w = 26;
          const h = 30 + ((l.seed + i * 3) % 4) * 6;
          const k = Math.sin(time * 1.7 + i * 0.9 + l.seed) * 4;
          ctx.fillStyle = CLOTH[(l.seed * 2 + i * 3) % CLOTH.length];
          ctx.beginPath();
          if (i % 3 === 1) {
            // Remera.
            ctx.moveTo(x - 9, y);
            ctx.lineTo(x + 9, y);
            ctx.lineTo(x + 19 + k * 0.4, y + 11);
            ctx.lineTo(x + 12 + k * 0.4, y + 16);
            ctx.lineTo(x + 11 + k, y + h);
            ctx.lineTo(x - 11 + k, y + h);
            ctx.lineTo(x - 11 + k * 0.4, y + 16);
            ctx.lineTo(x - 18 + k * 0.4, y + 11);
          } else {
            ctx.moveTo(x - w / 2, y);
            ctx.lineTo(x + w / 2, y);
            ctx.quadraticCurveTo(x + w / 2 + k * 0.3, y + h * 0.5, x + w / 2 + k, y + h);
            ctx.lineTo(x - w / 2 + k, y + h + 1);
            ctx.quadraticCurveTo(x - w / 2 + k * 0.3, y + h * 0.5, x - w / 2, y);
          }
          ctx.fill();
          ctx.fillStyle = "rgba(8,8,30,0.22)";
          ctx.fillRect(x + 4 + k * 0.5, y + 3, 6, h - 6);
        }
        break;
      case "banderines":
        for (let i = 0; i < 17; i++) {
          const t = 0.04 + i * 0.057;
          const x = t * VIEW_WIDTH;
          const y = at(t);
          const k = Math.sin(time * 2.4 + i + l.seed) * 3;
          ctx.fillStyle = i % 2 ? "#3c6480" : "#9a937f";
          ctx.beginPath();
          ctx.moveTo(x - 8, y);
          ctx.lineTo(x + 8, y);
          ctx.lineTo(x + k, y + 20);
          ctx.fill();
        }
        break;
      case "focos":
        for (let i = 0; i < 12; i++) {
          const t = 0.06 + i * 0.08;
          const x = t * VIEW_WIDTH;
          const y = at(t) + 7;
          const on = 0.75 + 0.25 * Math.sin(time * 2 + i * 2.1);
          ctx.fillStyle = `rgba(255,180,90,${0.13 * on})`;
          ctx.beginPath();
          ctx.arc(x, y, 13, 0, 7);
          ctx.fill();
          ctx.fillStyle = `rgba(255,218,150,${0.75 * on})`;
          ctx.beginPath();
          ctx.arc(x, y, 3.2, 0, 7);
          ctx.fill();
        }
        break;
      case "zapatillas": {
        const t = 0.3 + ((l.seed * 37) % 40) / 100;
        const x = t * VIEW_WIDTH;
        const y = at(t);
        for (const s of [-1, 1]) {
          const a = Math.sin(time * 1.3 + l.seed + s * 0.4) * 0.14 + s * 0.12;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a);
          ctx.strokeStyle = "#8d8796";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 30 + s * 5);
          ctx.stroke();
          ctx.translate(0, 30 + s * 5);
          ctx.fillStyle = "#6e3340";
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(5, 0);
          ctx.lineTo(8, 12);
          ctx.quadraticCurveTo(20, 14, 20, 21);
          ctx.lineTo(-6, 21);
          ctx.fill();
          ctx.fillStyle = "#b5ad9d";
          ctx.fillRect(-6, 20, 26, 4);
          ctx.restore();
        }
        break;
      }
      case "cinta":
        for (let i = 0; i < 24; i++) {
          ctx.fillStyle = i % 2 ? "#6e5c2e" : "#201d38";
          const t0 = i / 24;
          const y0 = at(t0);
          const y1 = at(t0 + 1 / 24);
          ctx.beginPath();
          ctx.moveTo(t0 * VIEW_WIDTH, y0);
          ctx.lineTo((t0 + 1 / 24) * VIEW_WIDTH, y1);
          ctx.lineTo((t0 + 1 / 24) * VIEW_WIDTH - 5, y1 + 9);
          ctx.lineTo(t0 * VIEW_WIDTH - 5, y0 + 9);
          ctx.fill();
        }
        break;
      case "pajaros":
        for (let i = 0; i < 2 + (l.seed % 4); i++) {
          const t = 0.2 + i * 0.07 + ((l.seed * 29) % 50) / 100;
          if (t > 0.94) break;
          const x = t * VIEW_WIDTH;
          const y = at(t);
          const nod = Math.sin(time * 2 + i * 3) > 0.8 ? 2 : 0;
          ctx.fillStyle = "#14122c";
          ctx.beginPath();
          ctx.ellipse(x, y - 7, 5, 7.5, 0.3, 0, 7);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x + 2, y - 15 + nod, 4, 0, 7);
          ctx.fill();
          ctx.fillRect(x - 5, y - 4, 3, 12);
        }
        break;
    }
  }
}
