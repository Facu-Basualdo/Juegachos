import { CAR_LENGTH, CAR_WIDTH } from "../constants";
import { rgb } from "../themes";
import { glowSprite, signFont, sprite } from "./canvas";
import { shade } from "./Props";

const Q = 5;
const PAD_L = 62;
const PAD_W = 40;
const L = CAR_LENGTH;
const W = CAR_WIDTH;

export interface CarLook {
  x: number;
  y: number;
  angle: number;
  /** Volante, de -1 a 1. */
  steer: number;
  braking: boolean;
  /** 0 a 1: cuanto fuego sale del escape, y de que color. */
  flame: number;
  flameColor: string;
  /** Intensidad de faros (los rivales, algo menos). */
  lights: number;
}

/**
 * Los autos: una carroceria estampada por color, ruedas aparte (las de adelante
 * doblan), resplandor contra el agua, faros y luces de freno.
 */
export class Cars {
  private readonly bodies = new Map<string, HTMLCanvasElement>();
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly beams = beamSprite();
  private readonly tail = tailSprite();
  private readonly ghostBody = ghostSprite();
  private readonly labels = new Map<string, HTMLCanvasElement>();
  private t = 0;

  tick(dt: number): void {
    this.t += dt;
  }

  private glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) this.glows.set(color, (g = glowSprite(rgb(color), 128, 0.95)));
    return g;
  }

  /** Lo que el auto le hace al piso: faros, rojo de atras y su color en el agua. */
  drawLight(ctx: CanvasRenderingContext2D, c: CarLook, color: string): void {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.8 * c.lights;
    ctx.drawImage(this.beams, L * 0.34, -130, 330, 260);
    ctx.globalAlpha = (c.braking ? 0.95 : 0.4) * c.lights;
    ctx.drawImage(this.tail, -L * 0.5 - 96, -26, 104, 52);
    ctx.globalAlpha = 0.5;
    ctx.drawImage(this.glow(color), -L * 0.95, -W * 1.5, L * 1.9, W * 3);
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D, c: CarLook, color: string): void {
    let body = this.bodies.get(color);
    if (!body) this.bodies.set(color, (body = bodySprite(color)));
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    if (c.flame > 0.02) this.flame(ctx, c);
    // Sombra de contacto.
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.roundRect(-L / 2 - 1, -W / 2 - 1.5, L + 2, W + 3, 8);
    ctx.fill();
    ctx.fillStyle = "#07080b";
    for (const side of [-1, 1]) {
      ctx.fillRect(-L * 0.28 - 5.5, side * W * 0.45 - 2.9, 11, 5.8);
      ctx.save();
      ctx.translate(L * 0.29, side * W * 0.44);
      ctx.rotate(c.steer * 0.5);
      ctx.fillRect(-5.2, -2.7, 10.4, 5.4);
      ctx.restore();
    }
    ctx.drawImage(body, -PAD_L / 2, -PAD_W / 2, PAD_L, PAD_W);
    if (c.braking) {
      ctx.fillStyle = "#ff6a5c";
      ctx.fillRect(-L / 2 + 0.6, -W * 0.38, 2.2, W * 0.26);
      ctx.fillRect(-L / 2 + 0.6, W * 0.12, 2.2, W * 0.26);
    }
    ctx.restore();
  }

  private flame(ctx: CanvasRenderingContext2D, c: CarLook): void {
    const flick = 0.78 + 0.22 * Math.sin(this.t * 61);
    const len = (16 + 30 * c.flame) * flick;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.9 * Math.min(1, c.flame * 2);
    ctx.drawImage(this.glow(c.flameColor), -L / 2 - len * 1.5, -15, len * 1.9, 30);
    for (const side of [-1, 1]) {
      ctx.fillStyle = c.flameColor;
      ctx.beginPath();
      ctx.moveTo(-L / 2 + 2, side * 5 - 3.4);
      ctx.quadraticCurveTo(-L / 2 - len * 0.5, side * 5 - 3, -L / 2 - len, side * 5);
      ctx.quadraticCurveTo(-L / 2 - len * 0.5, side * 5 + 3, -L / 2 + 2, side * 5 + 3.4);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-L / 2 + 2, side * 5 - 1.5);
      ctx.lineTo(-L / 2 - len * 0.55, side * 5);
      ctx.lineTo(-L / 2 + 2, side * 5 + 1.5);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /** El fantasma: silueta punteada, sin luces ni sombra; se lee que no esta ahi. */
  drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, alpha: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha * 0.62;
    ctx.drawImage(this.ghostBody, -PAD_L / 2, -PAD_W / 2, PAD_L, PAD_W);
    ctx.restore();
  }

  /** Nombre sobre el auto, siempre derecho en pantalla. */
  drawLabel(ctx: CanvasRenderingContext2D, text: string, color: string, x: number, y: number, viewAngle: number, zoom: number): void {
    const k = text + color;
    let img = this.labels.get(k);
    if (!img) this.labels.set(k, (img = labelSprite(text, color)));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(viewAngle);
    ctx.scale(1 / zoom, 1 / zoom);
    ctx.drawImage(img, -img.width / 4, -34 * zoom - img.height / 4, img.width / 2, img.height / 2);
    ctx.restore();
  }
}

/** Contorno de la carroceria: cupe ancho de atras, con guardabarros marcados. */
function bodyPath(ctx: CanvasRenderingContext2D): void {
  const h = W / 2;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  for (const s of [-1, 1]) {
    // De la trompa a la cola por un lado, y se vuelve por el otro.
    if (s === -1) {
      ctx.bezierCurveTo(L * 0.5, -h * 0.55, L * 0.475, -h * 0.82, L * 0.41, -h * 0.86);
      ctx.bezierCurveTo(L * 0.34, -h * 1.0, L * 0.2, -h * 0.98, L * 0.15, -h * 0.86);
      ctx.lineTo(-L * 0.12, -h * 0.84);
      ctx.bezierCurveTo(-L * 0.2, -h * 1.06, -L * 0.38, -h * 1.04, -L * 0.43, -h * 0.9);
      ctx.quadraticCurveTo(-L * 0.5, -h * 0.8, -L * 0.5, -h * 0.55);
      ctx.lineTo(-L * 0.5, h * 0.55);
    } else {
      ctx.quadraticCurveTo(-L * 0.5, h * 0.8, -L * 0.43, h * 0.9);
      ctx.bezierCurveTo(-L * 0.38, h * 1.04, -L * 0.2, h * 1.06, -L * 0.12, h * 0.84);
      ctx.lineTo(L * 0.15, h * 0.86);
      ctx.bezierCurveTo(L * 0.2, h * 0.98, L * 0.34, h * 1.0, L * 0.41, h * 0.86);
      ctx.bezierCurveTo(L * 0.475, h * 0.82, L * 0.5, h * 0.55, L * 0.5, 0);
    }
  }
  ctx.closePath();
}

function bodySprite(color: string): HTMLCanvasElement {
  const h = W / 2;
  return sprite(PAD_L * Q, PAD_W * Q, (ctx) => {
    ctx.scale(Q, Q);
    ctx.translate(PAD_L / 2, PAD_W / 2);

    // Espejos.
    ctx.fillStyle = shade(color, 0.6);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(L * 0.12, s * (h + 0.6), 2.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    bodyPath(ctx);
    const paint = ctx.createLinearGradient(0, -h, 0, h);
    paint.addColorStop(0, shade(color, 1.25));
    paint.addColorStop(0.28, color);
    paint.addColorStop(0.72, shade(color, 0.72));
    paint.addColorStop(1, shade(color, 0.42));
    ctx.fillStyle = paint;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Luz de la calle que corre por el capot y el baul.
    const shine = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
    shine.addColorStop(0, "rgba(0,0,0,0.42)");
    shine.addColorStop(0.3, "rgba(0,0,0,0)");
    shine.addColorStop(0.72, "rgba(255,255,255,0.16)");
    shine.addColorStop(0.9, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = shine;
    ctx.fillRect(-L / 2, -h - 1, L, W + 2);
    // Franjas de carrera y nervios del capot.
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.fillRect(-L / 2, -2.4, L, 1.5);
    ctx.fillRect(-L / 2, 0.9, L, 1.5);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 0.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.2, s * h * 0.6);
      ctx.lineTo(L * 0.44, s * h * 0.42);
      ctx.stroke();
      // Tomas de aire.
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.beginPath();
      ctx.moveTo(L * 0.27, s * 3.6);
      ctx.lineTo(L * 0.36, s * 3.3);
      ctx.lineTo(L * 0.35, s * 5.6);
      ctx.lineTo(L * 0.25, s * 6.4);
      ctx.fill();
    }
    ctx.restore();

    // Cabina: vidrio oscuro con techo del color del auto.
    ctx.fillStyle = "#080c13";
    ctx.beginPath();
    ctx.moveTo(L * 0.17, -h * 0.5);
    ctx.quadraticCurveTo(L * 0.215, 0, L * 0.17, h * 0.5);
    ctx.lineTo(L * 0.05, h * 0.76);
    ctx.lineTo(-L * 0.17, h * 0.74);
    ctx.lineTo(-L * 0.3, h * 0.52);
    ctx.lineTo(-L * 0.3, -h * 0.52);
    ctx.lineTo(-L * 0.17, -h * 0.74);
    ctx.lineTo(L * 0.05, -h * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(color, 0.86);
    ctx.beginPath();
    ctx.roundRect(-L * 0.18, -h * 0.55, L * 0.2, h * 1.1, 2.2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.fillRect(-L * 0.18, -2.4, L * 0.2, 1.5);
    ctx.fillRect(-L * 0.18, 0.9, L * 0.2, 1.5);
    // Reflejo de un cartel en el parabrisas.
    ctx.fillStyle = "rgba(190,225,255,0.5)";
    ctx.beginPath();
    ctx.moveTo(L * 0.165, -h * 0.42);
    ctx.lineTo(L * 0.185, -h * 0.12);
    ctx.lineTo(L * 0.07, -h * 0.3);
    ctx.lineTo(L * 0.055, -h * 0.58);
    ctx.fill();
    // Aleron.
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(-L * 0.43, -h * 0.9, 4.6, h * 1.8);
    ctx.fillStyle = "#151a24";
    ctx.fillRect(-L * 0.49, -h * 0.98, 4.2, h * 1.96);
    ctx.fillStyle = color;
    ctx.fillRect(-L * 0.5, -h * 1.02, 5.2, 1.6);
    ctx.fillRect(-L * 0.5, h * 1.02 - 1.6, 5.2, 1.6);
    // Faros y luces traseras.
    ctx.fillStyle = "#fffbe6";
    ctx.shadowColor = "#fff6c8";
    ctx.shadowBlur = 10;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(L * 0.435, s * h * 0.62, 2.5, 1.7, -s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = "#ff2a2a";
    ctx.fillStyle = "#ff3b35";
    for (const s of [-1, 1]) ctx.fillRect(-L * 0.5 + 0.2, s * h * 0.5 - 2.6, 1.7, 5.2);
    ctx.shadowBlur = 0;
    // Filo claro del lado de la luz: lo despega del asfalto.
    bodyPath(ctx);
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
  });
}

function ghostSprite(): HTMLCanvasElement {
  return sprite(PAD_L * Q, PAD_W * Q, (ctx) => {
    ctx.scale(Q, Q);
    ctx.translate(PAD_L / 2, PAD_W / 2);
    bodyPath(ctx);
    ctx.fillStyle = "rgba(215,235,255,0.22)";
    ctx.fill();
    ctx.setLineDash([4, 2.6]);
    ctx.strokeStyle = "#e6f4ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(230,244,255,0.4)";
    ctx.beginPath();
    ctx.roundRect(-L * 0.28, -W * 0.3, L * 0.44, W * 0.6, 4);
    ctx.fill();
  });
}

/** Los dos conos de los faros, con el grano del agua. */
function beamSprite(): HTMLCanvasElement {
  const w = 330;
  const h = 260;
  return sprite(w, h, (ctx) => {
    // Muchas cunias finas encimadas: el borde del haz se deshace en vez de cortarse.
    const wedges = 16;
    for (const s of [-1, 1]) {
      const y = h / 2 + s * 8;
      const g = ctx.createRadialGradient(0, y, 4, 0, y, w);
      g.addColorStop(0, "rgba(255,246,214,0.085)");
      g.addColorStop(0.2, "rgba(255,244,214,0.046)");
      g.addColorStop(0.55, "rgba(222,232,255,0.017)");
      g.addColorStop(1, "rgba(200,220,255,0)");
      ctx.fillStyle = g;
      for (let i = 1; i <= wedges; i++) {
        const spread = 0.38 * (i / wedges) ** 1.25;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.arc(0, y, w, s * 0.05 - spread, s * 0.05 + spread);
        ctx.fill();
      }
      // El brillo largo que cada faro deja en el asfalto mojado.
      const shine = ctx.createLinearGradient(0, 0, w * 0.8, 0);
      shine.addColorStop(0, "rgba(255,250,232,0.34)");
      shine.addColorStop(0.4, "rgba(255,248,228,0.12)");
      shine.addColorStop(1, "rgba(255,248,228,0)");
      ctx.fillStyle = shine;
      for (const half of [2, 4, 7]) {
        ctx.beginPath();
        ctx.ellipse(w * 0.36, y + s * 5, w * 0.4, half, s * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

function tailSprite(): HTMLCanvasElement {
  return sprite(208, 104, (ctx) => {
    for (const s of [-1, 1]) {
      const y = 52 + s * 14;
      const g = ctx.createLinearGradient(208, 0, 0, 0);
      g.addColorStop(0, "rgba(255,50,40,0.75)");
      g.addColorStop(0.3, "rgba(255,40,40,0.25)");
      g.addColorStop(1, "rgba(255,30,40,0)");
      ctx.fillStyle = g;
      for (let x = 0; x < 208; x += 5) {
        const t = 1 - x / 208;
        const wide = 9 + t * 22 * (0.6 + 0.4 * Math.sin(x * 2.3));
        ctx.fillRect(x, y - wide / 2, 3.4, wide);
      }
    }
  });
}

function labelSprite(text: string, color: string): HTMLCanvasElement {
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = signFont(14);
  const w = probe.measureText(text).width + 16;
  return sprite(w * 2, 42, (ctx) => {
    ctx.scale(2, 2);
    ctx.fillStyle = "rgba(5,8,14,0.78)";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, 21, 3);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(0, 18.5, w, 2.5);
    ctx.font = signFont(14);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f4f7fb";
    ctx.fillText(text, w / 2, 10);
  });
}
