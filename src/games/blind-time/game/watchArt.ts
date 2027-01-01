import { DIAL_SECONDS } from "./constants";

type Ctx = CanvasRenderingContext2D;

/** Todos los dibujos trabajan con el centro del reloj en (0, 0) y la caja de radio 1. */
const TAU = Math.PI * 2;
const SERIF = `"Bodoni 72", "Bodoni MT", Didot, "Times New Roman", serif`;
export const INK = "#2a211b";
export const VERMILION = "#b8321f";

/** Angulo de la esfera para un tiempo, en radianes desde las doce. */
export const dialAngle = (sec: number): number => (sec / DIAL_SECONDS) * TAU;

function disc(ctx: Ctx, r: number, fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
}

function ring(ctx: Ctx, r: number, width: number, stroke: string | CanvasGradient): void {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
}

/** Plata torneada: reflejos que giran con la superficie, el mas fuerte arriba a la izquierda. */
function silver(ctx: Ctx, flip = false): CanvasGradient {
  const g = ctx.createConicGradient(flip ? Math.PI * 0.25 : -Math.PI * 0.75, 0, 0);
  for (const [t, c] of [
    [0, "#fbfaf4"], [0.07, "#d6d5ce"], [0.18, "#8f8e88"], [0.27, "#bcbbb4"], [0.36, "#77756f"],
    [0.5, "#57554f"], [0.6, "#a5a39b"], [0.68, "#77756f"], [0.82, "#c3c1b9"], [0.93, "#e9e7df"], [1, "#fbfaf4"],
  ] as const) g.addColorStop(t, c);
  return g;
}

/** Caja, bisel y esfera de esmalte con su graduacion. */
export function drawCase(ctx: Ctx): void {
  disc(ctx, 1, silver(ctx));
  // Canto estriado, como el de una moneda.
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * TAU;
    ctx.strokeStyle = i % 2 ? "rgba(30,28,26,0.42)" : "rgba(255,255,255,0.3)";
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.966, Math.sin(a) * 0.966);
    ctx.lineTo(Math.cos(a) * 0.998, Math.sin(a) * 0.998);
    ctx.stroke();
  }
  ring(ctx, 0.962, 0.008, "rgba(40,38,35,0.7)");
  disc(ctx, 0.955, silver(ctx));
  ring(ctx, 0.9, 0.05, silver(ctx, true));
  ring(ctx, 0.872, 0.014, "rgba(20,17,14,0.75)");

  // Esmalte: hueso, apenas abombado.
  const enamel = ctx.createRadialGradient(-0.3, -0.38, 0.05, 0, 0, 0.9);
  enamel.addColorStop(0, "#fffdf6");
  enamel.addColorStop(0.6, "#f6f0e0");
  enamel.addColorStop(1, "#e2d8be");
  disc(ctx, 0.866, enamel);
  const well = ctx.createRadialGradient(0.03, 0.04, 0.74, 0, 0, 0.87);
  well.addColorStop(0, "rgba(60,42,24,0)");
  well.addColorStop(1, "rgba(60,42,24,0.42)");
  disc(ctx, 0.866, well);

  graduation(ctx);
}

function graduation(ctx: Ctx): void {
  ring(ctx, 0.83, 0.005, INK);
  ring(ctx, 0.765, 0.004, INK);
  const steps = DIAL_SECONDS * 10;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU, major = i % 10 === 0, half = i % 5 === 0;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = INK;
    const w = major ? 0.02 : half ? 0.009 : 0.0045, from = major ? 0.735 : half ? 0.755 : 0.775;
    ctx.fillRect(-w / 2, -0.83, w, 0.83 - from);
    ctx.restore();
  }
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let s = 1; s <= DIAL_SECONDS; s++) {
    const a = dialAngle(s), main = s % 5 === 0;
    text(ctx, String(s), Math.sin(a) * 0.63, -Math.cos(a) * 0.63, main ? 0.19 : 0.125, "700");
  }
  text(ctx, "CRONO CIEGO", 0, -0.3, 0.062, "700", 0.012);
  text(ctx, "segundos", 0, -0.22, 0.056, "italic 400");

  // Ventanita de los digitos: un hueco en el esmalte.
  ctx.fillStyle = "#b9ab8c";
  ctx.beginPath();
  ctx.roundRect(-0.272, 0.222, 0.544, 0.186, 0.03);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 0.23, 0, 0.4);
  g.addColorStop(0, "#bdb39a");
  g.addColorStop(0.24, "#fbf8ee");
  g.addColorStop(0.8, "#fbf8ee");
  g.addColorStop(1, "#d8ceb4");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-0.26, 0.232, 0.52, 0.166, 0.022);
  ctx.fill();
  ctx.strokeStyle = "rgba(42,33,27,0.65)";
  ctx.lineWidth = 0.007;
  ctx.stroke();
}

/** El texto se dibuja en una escala mayor: con fuentes de menos de 1 px el canvas redondea mal. */
function text(ctx: Ctx, str: string, x: number, y: number, size: number, style: string, tracking = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.font = `${style} 100px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(str);
  const dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  if (tracking && "letterSpacing" in ctx) ctx.letterSpacing = `${(tracking / size) * 100}px`;
  ctx.fillText(str, 0, dy);
  ctx.restore();
}

/** Corona y argolla. Van aparte porque la corona baja al apretarla. */
export function drawCrown(ctx: Ctx): void {
  const metal = ctx.createLinearGradient(-0.16, 0, 0.16, 0);
  for (const [t, c] of [[0, "#6a6862"], [0.25, "#fbfaf4"], [0.5, "#aaa89f"], [0.8, "#6b6963"], [1, "#3f3d39"]] as const) metal.addColorStop(t, c);
  ctx.lineCap = "round";
  ctx.strokeStyle = metal;
  ctx.lineWidth = 0.038;
  ctx.beginPath();
  ctx.ellipse(0, -1.22, 0.17, 0.2, 0, Math.PI * 0.86, Math.PI * 2.14);
  ctx.stroke();
  ctx.fillStyle = metal;
  ctx.fillRect(-0.055, -1.1, 0.11, 0.16);
  ctx.beginPath();
  ctx.roundRect(-0.115, -1.235, 0.23, 0.145, 0.03);
  ctx.fill();
  for (let i = 0; i < 13; i++) {
    const x = -0.102 + i * 0.017;
    ctx.fillStyle = "rgba(24,22,20,0.5)";
    ctx.fillRect(x, -1.225, 0.0055, 0.125);
  }
}

/** Aguja de acero pavonado, apuntando a las doce. `flat` la dibuja en negro para su sombra. */
export function drawHand(ctx: Ctx, flat: boolean): void {
  const steel = ctx.createLinearGradient(-0.03, 0, 0.03, 0);
  steel.addColorStop(0, "#5f86d8");
  steel.addColorStop(0.5, "#27458c");
  steel.addColorStop(1, "#111f45");
  ctx.fillStyle = flat ? "#1a120c" : steel;
  ctx.beginPath();
  ctx.moveTo(-0.006, -0.815);
  ctx.lineTo(0.006, -0.815);
  ctx.lineTo(0.021, -0.06);
  ctx.lineTo(0.017, 0.16);
  ctx.lineTo(-0.017, 0.16);
  ctx.lineTo(-0.021, -0.06);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0.19, 0.045, 0, TAU);
  ctx.arc(0, 0.19, 0.022, 0, TAU, true);
  ctx.fill();
  disc(ctx, 0.055, flat ? "#1a120c" : steel);
  if (flat) return;
  const cap = ctx.createRadialGradient(-0.012, -0.014, 0, 0, 0, 0.034);
  cap.addColorStop(0, "#fffef8");
  cap.addColorStop(1, "#7c7a73");
  disc(ctx, 0.032, cap);
}

/** La marca del objetivo y, al frenar, el sector rayado del error. */
export function drawMarks(ctx: Ctx, target: number, stopped: number | null): void {
  if (stopped !== null) {
    const a = dialAngle(Math.min(target, stopped)) - Math.PI / 2, b = dialAngle(Math.max(target, stopped)) - Math.PI / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 0.765, a, b);
    ctx.closePath();
    ctx.fillStyle = "rgba(184,50,31,0.2)";
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "rgba(184,50,31,0.42)";
    ctx.lineWidth = 0.007;
    for (let d = -2; d < 2; d += 0.035) {
      ctx.beginPath();
      ctx.moveTo(d - 1, -1);
      ctx.lineTo(d + 1, 1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = VERMILION;
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.arc(0, 0, 0.765, a, b);
    ctx.stroke();
  }
  ctx.save();
  ctx.rotate(dialAngle(target));
  ctx.fillStyle = VERMILION;
  ctx.beginPath();
  ctx.moveTo(0, -0.735);
  ctx.lineTo(0.052, -0.868);
  ctx.lineTo(-0.052, -0.868);
  ctx.closePath();
  ctx.fill();
  if (stopped !== null) ctx.fillRect(-0.005, -0.74, 0.01, 0.68);
  ctx.restore();
}

/** Reflejo de la lampara en el vidrio. */
export function drawGlass(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 0.866, 0, TAU);
  ctx.clip();
  const g = ctx.createLinearGradient(-0.7, -0.75, -0.1, 0.05);
  g.addColorStop(0, "rgba(255,255,255,0.5)");
  g.addColorStop(0.5, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 0.84, Math.PI * 0.93, Math.PI * 1.62);
  ctx.quadraticCurveTo(-0.3, -0.42, -0.82, 0.17);
  ctx.fill();
  ctx.restore();
  ring(ctx, 0.845, 0.01, "rgba(255,255,255,0.22)");
}

/** Cara de afuera de la tapa: guilloche y el ojo cerrado. */
export function drawLid(ctx: Ctx): void {
  disc(ctx, 0.985, silver(ctx));
  ring(ctx, 0.93, 0.012, "rgba(40,37,33,0.55)");
  ring(ctx, 0.917, 0.01, "rgba(255,255,255,0.6)");
  const dome = ctx.createRadialGradient(-0.34, -0.42, 0.04, 0, 0, 1);
  dome.addColorStop(0, "#f7f5ee");
  dome.addColorStop(0.45, "#bdbbb3");
  dome.addColorStop(1, "#6f6d67");
  disc(ctx, 0.905, dome);

  // Guilloche: circulos corridos del centro, cada uno con su surco y su filo.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 0.88, 0, TAU);
  ctx.arc(0, 0, 0.37, 0, TAU, true);
  ctx.clip();
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.cos(a) * 0.44, y = Math.sin(a) * 0.44;
    for (const [off, color] of [[0, "rgba(38,35,31,0.5)"], [-0.006, "rgba(255,255,255,0.5)"]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.0055;
      ctx.beginPath();
      ctx.arc(x + off, y + off, 0.445, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
  ring(ctx, 0.885, 0.014, "rgba(38,35,31,0.5)");

  // Medallon liso con el ojo grabado.
  const med = ctx.createRadialGradient(-0.12, -0.16, 0.02, 0, 0, 0.4);
  med.addColorStop(0, "#fbf9f2");
  med.addColorStop(1, "#9d9b93");
  disc(ctx, 0.375, med);
  ring(ctx, 0.375, 0.014, "rgba(38,35,31,0.65)");
  ring(ctx, 0.345, 0.005, "rgba(38,35,31,0.55)");
  for (const [off, color] of [[0.008, "rgba(255,255,255,0.85)"], [0, "#35312b"]] as const) {
    ctx.save();
    ctx.translate(off, off - 0.05);
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineWidth = 0.024;
    ctx.beginPath();
    ctx.arc(0, -0.2, 0.3, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
    ctx.lineWidth = 0.015;
    for (let i = -3; i <= 3; i++) {
      const a = Math.PI / 2 - i * 0.27;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 0.3, -0.2 + Math.sin(a) * 0.3);
      ctx.lineTo(Math.cos(a) * 0.3 + i * 0.012, -0.2 + Math.sin(a) * 0.3 + 0.085 - Math.abs(i) * 0.008);
      ctx.stroke();
    }
    ctx.lineWidth = 0.011;
    ctx.beginPath();
    ctx.arc(0, 0.06, 0.27, Math.PI * 1.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();
  }
}

/** Cara de adentro: plata pulida, sin grabado. */
export function drawLidInside(ctx: Ctx): void {
  disc(ctx, 0.985, silver(ctx, true));
  const bowl = ctx.createRadialGradient(0.3, 0.3, 0.05, 0, 0, 0.95);
  bowl.addColorStop(0, "#f2f0e8");
  bowl.addColorStop(0.6, "#b1afa7");
  bowl.addColorStop(1, "#716f68");
  disc(ctx, 0.9, bowl);
  ring(ctx, 0.9, 0.016, "rgba(38,35,31,0.6)");
  ring(ctx, 0.62, 0.005, "rgba(38,35,31,0.3)");
}
