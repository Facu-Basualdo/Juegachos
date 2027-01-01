import { GOLD, KUNAI_LENGTH, KUNAI_WIDTH, LACQUER } from "./constants";
import { bitmap, seeded, type Bitmap, type Ctx } from "./ink";

const PAD = 6;
const BLADE = KUNAI_LENGTH * 0.45;
const GRIP = KUNAI_LENGTH * 0.4;
const H = 30;

/**
 * Los dos kunais, pintados una vez. Propio: acero, mango encintado en tinta y aro.
 * Ajeno: hoja ancha dorada, mango de laca roja y remate cuadrado (otra silueta, no solo
 * otro color). La punta queda en el origen y el cuerpo va hacia atras.
 */
export class KunaiArt {
  private readonly own: Bitmap;
  private readonly foe: Bitmap;
  private readonly slot: Bitmap;
  private readonly slotUsed: Bitmap;

  constructor(px: number) {
    const w = KUNAI_LENGTH + PAD * 2;
    this.own = bitmap(w, H, px, (c) => paint(c, false));
    this.foe = bitmap(w, H, px, (c) => paint(c, true));
    this.slot = bitmap(52, 16, px, (c) => silhouette(c, false));
    this.slotUsed = bitmap(52, 16, px, (c) => silhouette(c, true));
  }

  /** @param dir hacia donde apunta la punta (rad, y hacia abajo) @param sway cinta, -1..1 */
  draw(c: Ctx, tipX: number, tipY: number, dir: number, enemy: boolean, sway: number): void {
    c.save();
    c.translate(tipX, tipY);
    c.rotate(dir + Math.PI); // el cuerpo queda sobre +x
    this.ribbon(c, enemy, sway);
    const b = enemy ? this.foe : this.own;
    c.drawImage(b.canvas, -PAD, -H / 2, b.w, b.h);
    c.restore();
  }

  /** Cinta atada al remate. */
  private ribbon(c: Ctx, enemy: boolean, sway: number): void {
    const x = KUNAI_LENGTH - (enemy ? 8 : 4);
    const len = enemy ? 30 : 20;
    c.lineCap = "round";
    c.strokeStyle = enemy ? "#d23a34" : "#31455a";
    for (let i = 0; i < 2; i++) {
      const s = sway * 13 + (i ? 4 : -4);
      c.lineWidth = i ? 2.2 : 3.4;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + len * 0.5, s * 0.2 + (i ? 3 : -3), x + len - i * 6, s);
      c.stroke();
    }
  }

  /** Silueta acostada para el contador de restantes. */
  drawSlot(c: Ctx, x: number, y: number, used: boolean): void {
    const b = used ? this.slotUsed : this.slot;
    c.drawImage(b.canvas, x, y - 8, b.w, b.h);
  }
}

function bladePath(c: Ctx, w: number, len: number): void {
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.38, -w * 0.72, len * 0.66, -w * 0.62);
  c.lineTo(len, -w * 0.2);
  c.lineTo(len, w * 0.2);
  c.lineTo(len * 0.66, w * 0.62);
  c.quadraticCurveTo(len * 0.38, w * 0.72, 0, 0);
  c.closePath();
}

function paint(c: Ctx, enemy: boolean): void {
  const rnd = seeded(enemy ? 5 : 3);
  c.translate(PAD, H / 2);
  const w = KUNAI_WIDTH * (enemy ? 1.22 : 1);

  // Hoja: la cara de arriba a la luz, la de abajo en sombra, y el lomo entre las dos.
  bladePath(c, w, BLADE);
  c.fillStyle = enemy ? "#8a5a1e" : "#46535f";
  c.fill();
  c.save();
  c.clip();
  const lit = c.createLinearGradient(0, 0, BLADE, 0);
  lit.addColorStop(0, enemy ? "#fff0bd" : "#f4f8fa");
  lit.addColorStop(0.55, enemy ? GOLD : "#a9b8c2");
  lit.addColorStop(1, enemy ? "#a8742a" : "#76858f");
  c.fillStyle = lit;
  c.fillRect(0, -w, BLADE, w);
  c.strokeStyle = enemy ? "rgba(70,36,8,0.35)" : "rgba(20,32,44,0.3)";
  c.lineWidth = 0.7;
  for (let i = 0; i < 9; i++) {
    // Rayas de la piedra de afilar.
    const x = 8 + rnd() * (BLADE - 12);
    c.beginPath();
    c.moveTo(x, -w);
    c.lineTo(x - 5, 0);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = enemy ? "#4a2410" : "#141d26";
  c.lineWidth = 1.5;
  bladePath(c, w, BLADE);
  c.stroke();
  c.strokeStyle = enemy ? "rgba(255,246,210,0.9)" : "rgba(255,255,255,0.9)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(1.5, 0);
  c.lineTo(BLADE, 0);
  c.stroke();

  // Collar.
  c.fillStyle = enemy ? "#5a1418" : "#141d26";
  c.fillRect(BLADE - 1, -w * 0.34, 6, w * 0.68);

  // Mango encintado.
  const g0 = BLADE + 5;
  const gh = enemy ? 6.4 : 5.2;
  c.fillStyle = enemy ? LACQUER : "#22303d";
  c.fillRect(g0, -gh, GRIP, gh * 2);
  c.save();
  c.beginPath();
  c.rect(g0, -gh, GRIP, gh * 2);
  c.clip();
  for (let x = -6; x < GRIP + 8; x += 7) {
    c.strokeStyle = enemy ? "#6e1216" : "#0f1820";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(g0 + x, -gh);
    c.lineTo(g0 + x + 6, gh);
    c.stroke();
    c.strokeStyle = enemy ? "rgba(255,170,130,0.5)" : "rgba(160,186,204,0.5)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(g0 + x + 2.4, -gh);
    c.lineTo(g0 + x + 5.4, 0);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = enemy ? "#3d0b0e" : "#0d141b";
  c.lineWidth = 1.3;
  c.strokeRect(g0, -gh, GRIP, gh * 2);

  const end = g0 + GRIP;
  if (enemy) {
    // Remate cuadrado, de punta.
    c.save();
    c.translate(end + 7, 0);
    c.rotate(Math.PI / 4);
    c.fillStyle = GOLD;
    c.fillRect(-6, -6, 12, 12);
    c.strokeStyle = "#4a2410";
    c.lineWidth = 1.6;
    c.strokeRect(-6, -6, 12, 12);
    c.restore();
  } else {
    c.strokeStyle = "#141d26";
    c.lineWidth = 5.4;
    c.beginPath();
    c.arc(end + 6.5, 0, 6, 0, 7);
    c.stroke();
    c.strokeStyle = "#8697a3";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(end + 6.5, 0, 6, 0, 7);
    c.stroke();
  }
}

function silhouette(c: Ctx, used: boolean): void {
  c.translate(4, 8);
  const path = (): void => {
    bladePath(c, 8.5, 21);
    c.rect(21, -2, 15, 4);
  };
  path();
  if (used) {
    c.strokeStyle = "rgba(22,34,44,0.3)";
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    c.arc(39.5, 0, 3, 0, 7);
    c.stroke();
    return;
  }
  c.fillStyle = "#16222c";
  c.fill();
  c.strokeStyle = "#16222c";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(39.5, 0, 3, 0, 7);
  c.stroke();
}
