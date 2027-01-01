import {
  AIM_PREVIEW_TIME,
  BALL_RADIUS,
  GRAVITY,
  LAUNCH_POWER,
  MAX_LAUNCH_SPEED,
  MIN_DRAG,
  PHYSICS_STEP,
  VIEW_WIDTH,
  WALL_RESTITUTION,
} from "./constants";
import type { Ctx } from "./paint";

export interface Vec {
  x: number;
  y: number;
}

/** Gomera: sale para el lado contrario del arrastre, con tope. null = muy corto. */
export function launchVelocity(from: Vec, to: Vec, out: Vec): Vec | null {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const len = Math.hypot(dx, dy);
  if (len < MIN_DRAG) return null;
  const speed = Math.min(len * LAUNCH_POWER, MAX_LAUNCH_SPEED);
  out.x = (dx / len) * speed;
  out.y = (dy / len) * speed;
  return out;
}

const EVERY = 6; // un punto cada 1/20 s
const STEPS = Math.round(AIM_PREVIEW_TIME / PHYSICS_STEP);

/**
 * La guia: el mismo paso que la fisica, asi los puntos caen exactamente por donde va a
 * pasar la pelota (rebotes en la pared incluidos; los golpes en el aro no se anticipan).
 */
export function drawAimGuide(ctx: Ctx, x: number, y: number, v: Vec, time: number): void {
  const power = Math.hypot(v.x, v.y) / MAX_LAUNCH_SPEED;
  const startY = y;
  let px = x;
  let py = y;
  let vx = v.x;
  let vy = v.y;
  // Los puntos avanzan: se lee para donde va.
  const offset = Math.floor((time * 2.2 % 1) * EVERY);
  const full = power >= 0.999;
  for (let i = 1; i <= STEPS; i++) {
    vy += GRAVITY * PHYSICS_STEP;
    px += vx * PHYSICS_STEP;
    py += vy * PHYSICS_STEP;
    if (px < BALL_RADIUS || px > VIEW_WIDTH - BALL_RADIUS) {
      const left = px < BALL_RADIUS;
      px = left ? BALL_RADIUS : VIEW_WIDTH - BALL_RADIUS;
      vx = -vx * WALL_RESTITUTION;
      // Marca de rebote en la pared.
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left ? 2 : VIEW_WIDTH - 2, py - 15);
      ctx.lineTo(left ? 2 : VIEW_WIDTH - 2, py + 15);
      ctx.stroke();
    }
    if (py > startY + 260) return;
    if (i < 8 || i % EVERY !== offset) continue;
    const t = i / STEPS;
    const r = 5.4 - t * 3;
    ctx.fillStyle = `rgba(16,10,36,${0.6 * (1 - t * 0.5)})`;
    ctx.beginPath();
    ctx.arc(px, py, r + 1.8, 0, 7);
    ctx.fill();
    ctx.fillStyle = full ? `rgba(255,208,120,${1 - t * 0.35})` : `rgba(255,255,255,${1 - t * 0.35})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, 7);
    ctx.fill();
  }
  // Donde termina la guia: el contorno de la pelota.
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(px, py, BALL_RADIUS, 0, 7);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Donde esta el dedo respecto de donde empezo, con el anillo de fuerza. */
export function drawHandle(ctx: Ctx, from: Vec, to: Vec): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const power = Math.min(1, (len * LAUNCH_POWER) / MAX_LAUNCH_SPEED);
  const live = len >= MIN_DRAG;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(16,10,36,0.45)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.strokeStyle = live ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.arc(from.x, from.y, 4, 0, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(16,10,36,0.5)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 24, 0, 7);
  ctx.stroke();
  if (live) {
    ctx.strokeStyle = power >= 1 ? "#ffcf6e" : "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(to.x, to.y, 24, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
    ctx.stroke();
  }
}
