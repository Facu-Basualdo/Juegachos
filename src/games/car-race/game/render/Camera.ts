import { MAX_SPEED, wrapAngle } from "../constants";
import type { View } from "./canvas";

/** "north": el norte siempre arriba. "chase": la pista gira y el auto mira arriba. */
export type CameraMode = "north" | "chase";

/** Lo que la camara necesita saber de un auto. */
export interface Target {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
}

/**
 * Camara sobre el auto, mas cerca que antes. Lo que se suaviza es cuanto se adelanta,
 * no la posicion del auto: asi el auto nunca tiembla contra el fondo y los turbos no
 * dan tirones. En `north` se adelanta hacia donde va; en `chase` el auto queda fijo
 * abajo del centro y sobra pantalla para ver venir la curva (es la del celular parado).
 */
export class Camera {
  readonly view: View = { x: 0, y: 0, angle: 0, zoom: 1, w: 1, h: 1, radius: 1 };
  mode: CameraMode = "north";
  private leadX = 0;
  private leadY = 0;
  private fast = 0;
  private shake = 0;
  private clock = 0;
  private ready = false;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  /** Zoom de reposo para esta pantalla. */
  static baseZoom(w: number, h: number): number {
    return w < h ? Math.max(0.85, w / 385) : Math.max(0.8, Math.sqrt((w * h) / (890 * 556)));
  }

  snap(): void {
    this.ready = false;
  }

  /** Sacudon por golpe (0 a 1). */
  hit(strength: number): void {
    if (!this.calm.matches) this.shake = Math.min(1, Math.max(this.shake, strength));
  }

  resize(w: number, h: number): void {
    this.view.w = w;
    this.view.h = h;
  }

  follow(t: Target, dt: number): void {
    const v = this.view;
    const ease = (k: number): number => (this.ready ? 1 - Math.exp(-k * dt) : 1);
    const speed = Math.hypot(t.vx, t.vy);
    this.fast += (Math.min(1.5, speed / MAX_SPEED) - this.fast) * ease(3);
    v.zoom = Camera.baseZoom(v.w, v.h) * (1.04 - 0.13 * this.fast);

    if (this.mode === "chase") {
      const dir = speed > 70 ? Math.atan2(t.vy, t.vx) : t.angle;
      v.angle = wrapAngle(v.angle + wrapAngle(dir + Math.PI / 2 - v.angle) * ease(5));
      const ahead = (v.h * 0.2) / v.zoom;
      this.leadX = Math.sin(v.angle) * ahead;
      this.leadY = -Math.cos(v.angle) * ahead;
    } else {
      v.angle = 0;
      const maxX = (v.w * 0.25) / v.zoom;
      const maxY = (v.h * 0.27) / v.zoom;
      const lx = Math.max(-maxX, Math.min(maxX, t.vx * 0.42));
      const ly = Math.max(-maxY, Math.min(maxY, t.vy * 0.42));
      const k = ease(3.2);
      this.leadX += (lx - this.leadX) * k;
      this.leadY += (ly - this.leadY) * k;
    }
    v.x = t.x + this.leadX;
    v.y = t.y + this.leadY;

    if (this.shake > 0.01) {
      this.clock += dt;
      const a = (this.shake * this.shake * 11) / v.zoom;
      v.x += Math.sin(this.clock * 71) * a;
      v.y += Math.sin(this.clock * 89 + 2) * a;
      this.shake *= Math.exp(-7 * dt);
    }
    v.radius = Math.hypot(v.w, v.h) / 2 / v.zoom;
    this.ready = true;
  }

  apply(ctx: CanvasRenderingContext2D): void {
    const v = this.view;
    ctx.translate(v.w / 2, v.h / 2);
    ctx.scale(v.zoom, v.zoom);
    ctx.rotate(-v.angle);
    ctx.translate(-v.x, -v.y);
  }
}
