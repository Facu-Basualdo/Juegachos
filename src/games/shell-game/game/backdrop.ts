import { project, type View } from "./projection";
import { seeded } from "./tableArt";

const TAU = Math.PI * 2;

/** Foquito de la guirnalda: la escena los hace respirar encima del fondo horneado. */
export interface Bulb {
  x: number;
  y: number;
  r: number;
  phase: number;
}

function layer(v: View, factor: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(8, Math.ceil(v.width * factor));
  c.height = Math.max(8, Math.ceil(v.height * factor));
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / v.width, c.height / v.height);
  paint(ctx);
  return c;
}

/**
 * Desenfoque sin `ctx.filter` (Safari no lo tiene): se dibuja muy chico y se agranda
 * de a duplicaciones, que suavizan el escalonado que deja un solo salto.
 */
function blurred(target: CanvasRenderingContext2D, v: View, factor: number, paint: (ctx: CanvasRenderingContext2D) => void): void {
  let image = layer(v, factor, paint);
  for (let f = factor * 2; f < 1; f *= 2) {
    const smaller = image;
    image = layer(v, f, (c) => c.drawImage(smaller, 0, 0, v.width, v.height));
  }
  target.drawImage(image, 0, 0, v.width, v.height);
}

export function paintBackdrop(ctx: CanvasRenderingContext2D, v: View): void {
  const { width: w, height: h } = v;
  const ground = project(v, 0, 0, -v.halfDepth, { x: 0, y: 0, k: 0 }).y;
  const u = Math.min(w / 12, ground / 6);
  const rnd = seeded(19);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0b0d24");
  sky.addColorStop(0.35, "#231a3d");
  sky.addColorStop(0.6, "#3a2038");
  sky.addColorStop(1, "#140b14");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Puestos con toldo a rayas, muy fuera de foco.
  blurred(ctx, v, 0.07, (c) => {
    const stall = u * 3.6;
    for (let x = -stall * 0.35, i = 0; x < w; x += stall * 1.02, i++) {
      const top = ground - u * (3.5 + rnd() * 0.5);
      const inside = c.createLinearGradient(0, top, 0, ground);
      inside.addColorStop(0, "#ffb95e");
      inside.addColorStop(1, "#7c3a22");
      c.fillStyle = inside;
      c.fillRect(x, top, stall, ground - top + 20);
      const [a, b] = i % 2 ? ["#2e6c7a", "#e9d8b4"] : ["#a8322c", "#ecd9b2"];
      for (let s = 0; s < 6; s++) {
        c.fillStyle = s % 2 ? a : b;
        c.fillRect(x - u * 0.1 + (s * (stall + u * 0.2)) / 6, top - u * 0.9, (stall + u * 0.2) / 6 + 1, u * 1.15);
      }
      c.fillStyle = "rgba(30,14,20,0.5)";
      c.fillRect(x, top + u * 0.25, stall, u * 0.25);
    }
  });

  // Publico: cabezas y hombros a contraluz, medio desenfocados.
  for (const [blur, size, dy, color, n] of [[0.1, 0.62, 2.05, "#2a1a2e", 15], [0.16, 0.82, 1.55, "#170f1f", 10]] as const) {
    blurred(ctx, v, blur, (c) => {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5 + (rnd() - 0.5) * 0.7) / n) * w;
        const r = u * size * (0.85 + rnd() * 0.3) * 0.52;
        const y = ground - u * dy * (0.9 + rnd() * 0.25);
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, r, r * 1.18, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.ellipse(x, y + r * 3.4, r * 2.2, r * 2.5, 0, 0, TAU);
        c.fill();
        c.fillRect(x - r * 2.2, y + r * 3.4, r * 4.4, h);
        // Filo calido de los puestos en el pelo.
        c.strokeStyle = "rgba(255,170,90,0.5)";
        c.lineWidth = r * 0.16;
        c.beginPath();
        c.ellipse(x, y, r, r * 1.18, 0, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      }
    });
  }

  // Luces lejanas redondas.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i++) {
    const r = u * (0.12 + rnd() * 0.34);
    const x = rnd() * w;
    const y = ground * (0.08 + rnd() * 0.72);
    const hue = ["255,176,84", "255,120,70", "255,214,140", "110,170,210"][Math.floor(rnd() * 4)];
    const alpha = 0.07 + rnd() * 0.15;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${hue},${alpha * 0.75})`);
    g.addColorStop(0.82, `rgba(${hue},${alpha})`);
    g.addColorStop(1, `rgba(${hue},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = "source-over";
}

/** Pies de la silueta (borde de atras de la mesa) y su tamanio. */
function dealerFrame(v: View): { y: number; s: number } {
  const y = project(v, 0, 0, -v.halfDepth, { x: 0, y: 0, k: 0 }).y;
  return { y, s: Math.min(y * 0.245, v.width * (v.portrait ? 0.235 : 0.12)) };
}

/** Cables de la guirnalda, detras del trilero. Devuelve los foquitos para animarlos. */
export function paintGarland(ctx: CanvasRenderingContext2D, v: View): Bulb[] {
  const { width: w, height: h } = v;
  const bulbs: Bulb[] = [];
  const d = dealerFrame(v);
  // Los que quedan detras del trilero no se encienden encima de el.
  const hidden = (x: number, y: number): boolean => {
    const dx = Math.abs(x - v.cx) / d.s;
    const up = (d.y - y) / d.s;
    return (up < 3.75 && dx < 1.05) || (up < 2.5 && dx < 1.95);
  };
  const size = Math.max(4.5, Math.min(w, h) * 0.009);
  const strands = [
    { x0: -w * 0.04, y0: h * 0.03, x1: w * 0.54, y1: h * 0.02, sag: h * 0.11 },
    { x0: w * 0.44, y0: h * 0.01, x1: w * 1.05, y1: h * 0.06, sag: h * 0.1 },
    { x0: -w * 0.05, y0: h * 0.17, x1: w * 1.05, y1: h * 0.13, sag: h * 0.1 },
  ];
  strands.forEach((s, si) => {
    const at = (t: number): [number, number] => [
      s.x0 + (s.x1 - s.x0) * t,
      s.y0 + (s.y1 - s.y0) * t + Math.sin(t * Math.PI) * s.sag,
    ];
    ctx.strokeStyle = "rgba(12,8,18,0.9)";
    ctx.lineWidth = Math.max(1.4, size * 0.3);
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) ctx.lineTo(...at(i / 40));
    ctx.stroke();
    const n = Math.max(5, Math.round((s.x1 - s.x0) / (size * 13)));
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n);
      const r = size * (si === 2 ? 0.8 : 1);
      ctx.fillStyle = "#1a1018";
      ctx.fillRect(x - r * 0.45, y, r * 0.9, r * 0.9);
      if (!hidden(x, y)) bulbs.push({ x, y: y + r * 1.7, r, phase: i * 1.7 + si * 2.1 });
    }
  });
  return bulbs;
}

/** El trilero: silueta con sombrero, sin cara, los punios apoyados en el borde de la mesa. */
export function paintDealer(ctx: CanvasRenderingContext2D, v: View): void {
  const { y: tableY, s } = dealerFrame(v);
  const x = v.cx;
  blurred(ctx, v, v.portrait ? 0.44 : 0.3, (c) => {
    c.translate(x, tableY);
    c.scale(s, s);
    c.lineJoin = c.lineCap = "round";

    // Mangas arremangadas que bajan al borde de la mesa.
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      const sleeve = c.createLinearGradient(1.1, -2.1, 1.6, -0.3);
      sleeve.addColorStop(0, "#a8937a");
      sleeve.addColorStop(0.5, "#63524c");
      sleeve.addColorStop(1, "#3a2e35");
      c.strokeStyle = sleeve;
      c.lineWidth = 0.5;
      c.beginPath();
      c.moveTo(1.12, -1.86);
      c.quadraticCurveTo(1.72, -1.3, 1.56, -0.66);
      c.stroke();
      c.strokeStyle = "#94654a";
      c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(1.56, -0.62);
      c.lineTo(1.5, -0.14);
      c.stroke();
      // Punio: lomo y cuatro nudillos con la luz encima.
      c.fillStyle = "#a06f52";
      c.beginPath();
      c.ellipse(1.46, -0.05, 0.27, 0.17, 0, 0, TAU);
      c.fill();
      for (let i = 0; i < 4; i++) {
        c.fillStyle = "#cb9571";
        c.beginPath();
        c.ellipse(1.27 + i * 0.125, 0.04, 0.072, 0.1, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    // Torso con chaleco.
    const coat = c.createLinearGradient(0, -2.3, 0, 0);
    coat.addColorStop(0, "#3b2a3a");
    coat.addColorStop(1, "#120b15");
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(-0.4, -2.3);
    c.bezierCurveTo(-1.0, -2.2, -1.32, -2.05, -1.36, -1.6);
    c.lineTo(-1.2, 0.2);
    c.lineTo(1.2, 0.2);
    c.lineTo(1.36, -1.6);
    c.bezierCurveTo(1.32, -2.05, 1.0, -2.2, 0.4, -2.3);
    c.closePath();
    c.fill();

    // Camisa y pannuelo.
    c.fillStyle = "#8c7a68";
    c.beginPath();
    c.moveTo(-0.34, -2.28);
    c.lineTo(0, -1.0);
    c.lineTo(0.34, -2.28);
    c.closePath();
    c.fill();
    c.fillStyle = "#7c1f22";
    c.beginPath();
    c.moveTo(-0.42, -2.36);
    c.quadraticCurveTo(0, -2.02, 0.42, -2.36);
    c.lineTo(0.36, -2.16);
    c.lineTo(0.08, -1.98);
    c.lineTo(0.2, -1.55);
    c.lineTo(0, -1.72);
    c.lineTo(-0.2, -1.55);
    c.lineTo(-0.08, -1.98);
    c.lineTo(-0.36, -2.16);
    c.closePath();
    c.fill();

    // Cabeza: el ala la deja en sombra y apenas se adivina el bigote.
    const face = c.createLinearGradient(0, -2.9, 0, -2.24);
    face.addColorStop(0, "#1d1217");
    face.addColorStop(0.55, "#3c2726");
    face.addColorStop(1, "#7d5442");
    c.fillStyle = face;
    c.beginPath();
    c.ellipse(0, -2.7, 0.35, 0.46, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#1b1115";
    c.beginPath();
    c.ellipse(-0.1, -2.53, 0.13, 0.045, -0.25, 0, TAU);
    c.ellipse(0.1, -2.53, 0.13, 0.045, 0.25, 0, TAU);
    c.fill();

    // Sombrero.
    c.fillStyle = "#1a1119";
    c.beginPath();
    c.ellipse(0, -2.92, 0.84, 0.19, 0, 0, TAU);
    c.fill();
    const hat = c.createLinearGradient(-0.4, -3.5, 0.3, -2.9);
    hat.addColorStop(0, "#54424a");
    hat.addColorStop(1, "#20151f");
    c.fillStyle = hat;
    c.beginPath();
    c.moveTo(-0.46, -2.96);
    c.bezierCurveTo(-0.48, -3.5, -0.3, -3.58, 0, -3.48);
    c.bezierCurveTo(0.3, -3.58, 0.48, -3.5, 0.46, -2.96);
    c.quadraticCurveTo(0, -2.84, -0.46, -2.96);
    c.fill();
    c.strokeStyle = "#7c1f22";
    c.lineWidth = 0.11;
    c.beginPath();
    c.moveTo(-0.45, -3.02);
    c.quadraticCurveTo(0, -2.9, 0.45, -3.02);
    c.stroke();

    // Filo de luz calida en ala, hombros y mangas.
    c.strokeStyle = "rgba(255,190,110,0.75)";
    c.lineWidth = 0.035;
    c.beginPath();
    c.ellipse(0, -2.94, 0.83, 0.18, 0, Math.PI * 1.03, Math.PI * 1.97);
    c.stroke();
    c.strokeStyle = "rgba(255,190,110,0.45)";
    c.beginPath();
    c.moveTo(-1.3, -1.9);
    c.bezierCurveTo(-1.15, -2.2, -0.8, -2.24, -0.44, -2.3);
    c.moveTo(1.3, -1.9);
    c.bezierCurveTo(1.15, -2.2, 0.8, -2.24, 0.44, -2.3);
    c.stroke();
  });
}

/** Lamparita colgante. El ancla (0, 0) es el clavo del techo, arriba de la pantalla. */
export function paintLamp(ctx: CanvasRenderingContext2D, drop: number, size: number): void {
  ctx.strokeStyle = "#0d0910";
  ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, drop);
  ctx.stroke();
  ctx.translate(0, drop);
  const glow = ctx.createRadialGradient(0, size * 0.62, 0, 0, size * 0.62, size * 2.6);
  glow.addColorStop(0, "rgba(255,206,120,0.6)");
  glow.addColorStop(0.25, "rgba(255,180,90,0.2)");
  glow.addColorStop(1, "rgba(255,160,70,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 3, -size * 2.4, size * 6, size * 6);
  ctx.fillStyle = "#171014";
  ctx.fillRect(-size * 0.12, -size * 0.18, size * 0.24, size * 0.26);
  const shade = ctx.createLinearGradient(-size, 0, size, 0);
  shade.addColorStop(0, "#0d2a26");
  shade.addColorStop(0.35, "#2f7263");
  shade.addColorStop(0.55, "#1d5045");
  shade.addColorStop(1, "#081c1a");
  // Interior encendido.
  ctx.fillStyle = "#ffe2a0";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.56, size * 0.96, size * 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fffbe6";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.64, size * 0.24, size * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-size * 0.16, 0);
  ctx.bezierCurveTo(-size * 0.5, size * 0.1, -size * 0.9, size * 0.28, -size, size * 0.56);
  ctx.ellipse(0, size * 0.56, size, size * 0.12, 0, Math.PI, 0);
  ctx.bezierCurveTo(size * 0.9, size * 0.28, size * 0.5, size * 0.1, size * 0.16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,0.5)";
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();
}
