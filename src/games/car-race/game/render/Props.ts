import { hashStr, rng } from "../constants";
import { rgb, type Theme } from "../themes";
import type { Track } from "../tracks";
import { glowSprite, signFont, sprite, type View } from "./canvas";
import type { Prop, Scenery } from "./scenery";

const ROOF_W = 200;
const ROOF_H = 160;

/**
 * Todo lo que tiene altura: edificios, tribunas, arboles, tanques, carteles,
 * luminarias y el portico de largada. Perspectiva de un solo punto de fuga en el
 * centro de la vista: lo que esta a altura `t` se dibuja a (1 + t) de ahi, asi los
 * techos se corren al avanzar y las fachadas aparecen del lado que mira al centro.
 */
export class Props {
  private readonly props: Prop[];
  private readonly theme: Theme;
  private readonly track: Track;
  private readonly visible: Prop[] = [];
  private readonly dist = new Map<Prop, number>();
  private readonly roofs = new Map<string, HTMLCanvasElement>();
  private readonly signs = new Map<string, HTMLCanvasElement>();
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly crowd: HTMLCanvasElement;
  private readonly leaves: HTMLCanvasElement[] = [];
  private readonly tankTop: HTMLCanvasElement;
  private readonly boats: HTMLCanvasElement[];
  private readonly chevron: HTMLCanvasElement;
  private readonly gantry: HTMLCanvasElement;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private t = 0;
  // Esquinas de la base en curso (sin asignar memoria por edificio).
  private readonly cx = new Float64Array(4);
  private readonly cy = new Float64Array(4);

  constructor(track: Track, scenery: Scenery) {
    this.track = track;
    this.props = scenery.props;
    const th = (this.theme = track.theme);
    for (const p of this.props) {
      const k = `${p.variant % 6}${p.color}`;
      if (p.kind === "building" && !this.roofs.has(k)) this.roofs.set(k, roofSprite(th, p.variant % 6, p.color));
      const sk = p.sign + p.color;
      if (p.sign && !this.signs.has(sk)) this.signs.set(sk, signSprite(p.sign, p.color, p.kind === "billboard"));
      if (!this.glows.has(p.color)) this.glows.set(p.color, glowSprite(rgb(p.color), 96));
    }
    this.glows.set("#ff3b30", glowSprite("255,59,48", 64));
    this.glows.set("#ffffff", glowSprite("255,255,255", 48));
    this.crowd = crowdSprite(th);
    if (th.foliage) for (let i = 0; i < 2; i++) this.leaves.push(leafSprite(th, i));
    this.tankTop = tankSprite(th);
    this.boats = [0, 1].map((i) => boatSprite(i));
    this.chevron = chevronSprite(th);
    this.gantry = gantrySprite(track.def.width + 76, th);
  }

  /** Elige lo visible y lo ordena de lejos a cerca. Llamar una vez por cuadro. */
  prepare(view: View, dt: number): void {
    this.t += dt;
    const c = Math.cos(view.angle);
    const s = Math.sin(view.angle);
    const hw = view.w / 2 / view.zoom;
    const hh = view.h / 2 / view.zoom;
    const list = this.visible;
    list.length = 0;
    for (const p of this.props) {
      const dx = p.x - view.x;
      const dy = p.y - view.y;
      const reach = p.reach + 46;
      if (Math.abs(dx * c + dy * s) > hw + reach || Math.abs(-dx * s + dy * c) > hh + reach) continue;
      // Lo bajo va primero y, a igual altura, lo lejano antes que lo cercano.
      this.dist.set(p, Math.hypot(dx, dy) - (p.kind === "lamp" ? 2000 : p.kind === "board" ? 1000 : 0));
      list.push(p);
    }
    list.sort((a, b) => this.dist.get(b)! - this.dist.get(a)!);
  }

  /** Reflejos en el agua de la calle: se deslizan al reves que lo que reflejan. */
  drawReflections(ctx: CanvasRenderingContext2D, view: View): void {
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.visible) {
      if (p.kind !== "lamp" && !p.sign) continue;
      const lamp = p.kind === "lamp";
      const head = lamp ? 34 : 0;
      const k = 1 - p.tall * (lamp ? 1.5 : 1);
      const x = view.x + (p.x + Math.cos(p.angle) * head - view.x) * k;
      const y = view.y + (p.y + Math.sin(p.angle) * head - view.y) * k;
      const long = lamp ? 74 : 96;
      ctx.save();
      ctx.translate(x, y);
      // El reflejo se alarga hacia el que mira.
      ctx.rotate(Math.atan2(y - view.y, x - view.x));
      ctx.globalAlpha = lamp ? 0.5 : 0.34;
      ctx.drawImage(this.glows.get(p.color)!, -long, -13, long * 2, 26);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    ctx.lineCap = "round";
    for (const p of this.visible) {
      switch (p.kind) {
        case "building":
          this.building(ctx, view, p);
          break;
        case "stand":
          this.stand(ctx, view, p);
          break;
        case "tree":
          this.tree(ctx, view, p);
          break;
        case "tank":
          this.tank(ctx, view, p);
          break;
        case "lamp":
          this.lamp(ctx, view, p);
          break;
        case "billboard":
          this.panel(ctx, view, p, this.signs.get(p.sign + p.color)!, 62, true);
          break;
        case "board":
          this.panel(ctx, view, p, this.chevron, 24, false);
          break;
        case "boat":
          this.boat(ctx, p);
          break;
      }
    }
  }

  // ---------- Piezas ----------

  private building(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
    const { cx, cy } = this;
    const k = 1 + p.tall;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    for (let i = 0; i < 4; i++) {
      const lx = (i === 0 || i === 3 ? -p.w : p.w) / 2;
      const ly = (i < 2 ? -p.h : p.h) / 2;
      cx[i] = p.x + cos * lx - sin * ly;
      cy[i] = p.y + sin * lx + cos * ly;
    }
    const th = this.theme;
    const floors = Math.max(1, Math.min(5, Math.round(p.tall * 16)));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // Normal hacia afuera de la cara i-j; solo se ven las que miran al centro.
      const nx = cy[j] - cy[i];
      const ny = cx[i] - cx[j];
      if ((v.x - cx[i]) * nx + (v.y - cy[i]) * ny <= 0) continue;
      const ax = v.x + (cx[i] - v.x) * k;
      const ay = v.y + (cy[i] - v.y) * k;
      const bx = v.x + (cx[j] - v.x) * k;
      const by = v.y + (cy[j] - v.y) * k;
      ctx.fillStyle = th.facade;
      ctx.beginPath();
      ctx.moveTo(cx[i], cy[i]);
      ctx.lineTo(cx[j], cy[j]);
      ctx.lineTo(bx, by);
      ctx.lineTo(ax, ay);
      ctx.closePath();
      ctx.fill();
      // Ventanas: un trazo cortado por piso, cada edificio con su ritmo.
      ctx.strokeStyle = th.windows;
      ctx.globalAlpha = 0.72;
      ctx.lineCap = "butt";
      ctx.lineWidth = 2.6 + p.tall * 7;
      ctx.setLineDash(DASHES[(p.variant + i) % DASHES.length]);
      ctx.lineDashOffset = p.variant * 17 + i * 9;
      ctx.beginPath();
      for (let f = 0; f < floors; f++) {
        const t = (f + 0.55) / (floors + 0.3);
        const m = 0.05;
        const sx = cx[i] + (ax - cx[i]) * t;
        const sy = cy[i] + (ay - cy[i]) * t;
        const ex = cx[j] + (bx - cx[j]) * t;
        const ey = cy[j] + (by - cy[j]) * t;
        ctx.moveTo(sx + (ex - sx) * m, sy + (ey - sy) * m);
        ctx.lineTo(ex - (ex - sx) * m, ey - (ey - sy) * m);
      }
      ctx.stroke();
      ctx.setLineDash(NO_DASH);
      // Planta baja iluminada por su propio cartel.
      if (p.sign) {
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx[i], cy[i]);
        ctx.lineTo(cx[j], cy[j]);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = "round";
    }
    ctx.save();
    ctx.translate(v.x + (p.x - v.x) * k, v.y + (p.y - v.y) * k);
    ctx.scale(k, k);
    ctx.rotate(p.angle);
    ctx.drawImage(this.roofs.get(`${p.variant % 6}${p.color}`)!, -p.w / 2 - 2, -p.h / 2 - 2, p.w + 4, p.h + 4);
    if (p.sign) {
      if (Math.cos(p.angle - v.angle) < 0) ctx.rotate(Math.PI);
      const img = this.signs.get(p.sign + p.color)!;
      const w = Math.min(p.w * 0.96, (img.width / 2) * 0.9);
      const h = (w * img.height) / img.width;
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
    if (p.tall > 0.26) this.beacon(ctx, v.x + (p.x - v.x) * k, v.y + (p.y - v.y) * k, p.variant);
  }

  /** Luz roja de altura. */
  private beacon(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number): void {
    const on = this.calm ? 0.6 : Math.max(0, Math.sin(this.t * 2.2 + phase * 1.7));
    if (on < 0.05) return;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = on;
    ctx.drawImage(this.glows.get("#ff3b30")!, x - 18, y - 18, 36, 36);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /**
   * Panel o grada inclinada: el borde de adelante apoyado en el piso (a altura `low`)
   * y el de atras levantado a `tall` y corrido `deep` px hacia `out`. Con `upright` la
   * imagen se acomoda para quedar del derecho en pantalla, mirada desde donde sea; sin
   * eso, su eje X va en el sentido de `angle`.
   */
  private slope(
    ctx: CanvasRenderingContext2D,
    v: View,
    img: HTMLCanvasElement,
    x: number,
    y: number,
    angle: number,
    width: number,
    deep: number,
    out: number,
    low: number,
    tall: number,
    upright: boolean,
  ): void {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const backX = x - uy * out * deep;
    const backY = y + ux * out * deep;
    // Borde de adelante y de atras, ya en perspectiva: centro y medio ancho.
    const fx = v.x + (x - v.x) * (1 + low);
    const fy = v.y + (y - v.y) * (1 + low);
    const gx = v.x + (backX - v.x) * (1 + tall);
    const gy = v.y + (backY - v.y) * (1 + tall);
    const c = Math.cos(v.angle);
    const s = Math.sin(v.angle);
    const backOnTop = !upright || -(gx - fx) * s + (gy - fy) * c < 0;
    const dir = !upright || ux * c + uy * s >= 0 ? 1 : -1;
    const tx = backOnTop && upright ? gx : fx;
    const ty = backOnTop && upright ? gy : fy;
    const bx = backOnTop && upright ? fx : gx;
    const by = backOnTop && upright ? fy : gy;
    const half = (width / 2) * dir * (1 + (low + tall) / 2);
    ctx.save();
    ctx.transform(
      (ux * half * 2) / img.width,
      (uy * half * 2) / img.width,
      (bx - tx) / img.height,
      (by - ty) / img.height,
      tx - ux * half,
      ty - uy * half,
    );
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  private panel(ctx: CanvasRenderingContext2D, v: View, p: Prop, img: HTMLCanvasElement, deep: number, big: boolean): void {
    // Hacia que lado queda "afuera": lejos de la centerline mas cercana.
    const out = p.kind === "board" ? -p.variant : this.outside(p);
    this.slope(ctx, v, img, p.x, p.y, p.angle, p.w, deep, out, big ? 0.03 : 0.006, p.tall, big);
  }

  private readonly sides = new Map<Prop, number>();
  private outside(p: Prop): number {
    let s = this.sides.get(p);
    if (s === undefined) {
      const d = 30;
      const nx = -Math.sin(p.angle) * d;
      const ny = Math.cos(p.angle) * d;
      s = this.track.distanceTo(p.x + nx, p.y + ny) > this.track.distanceTo(p.x - nx, p.y - ny) ? 1 : -1;
      this.sides.set(p, s);
    }
    return s;
  }

  private stand(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
    // La grada nace en el borde que mira a la pista y sube hacia afuera.
    const fx = p.x + Math.sin(p.angle) * (p.h / 2);
    const fy = p.y - Math.cos(p.angle) * (p.h / 2);
    this.slope(ctx, v, this.crowd, fx, fy, p.angle, p.w, p.h, 1, 0.005, p.tall, false);
    // Flashes del publico.
    if (!this.calm) {
      const seed = Math.floor(this.t * 7) + p.variant * 31;
      const r = ((seed * 7919) % 997) / 997;
      const r2 = ((seed * 104729) % 991) / 991;
      if (r < 0.7) {
        const lx = (r / 0.7 - 0.5) * p.w * 0.9;
        const ly = (r2 - 0.5) * p.h * 0.6;
        const x = p.x + Math.cos(p.angle) * lx - Math.sin(p.angle) * ly;
        const y = p.y + Math.sin(p.angle) * lx + Math.cos(p.angle) * ly;
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(this.glows.get("#ffffff")!, x - 13, y - 13, 26, 26);
        ctx.globalCompositeOperation = "source-over";
      }
    }
    // Techo sobre las filas de atras.
    const k = 1 + p.tall * 1.9;
    ctx.save();
    ctx.translate(v.x + (p.x - v.x) * k, v.y + (p.y - v.y) * k);
    ctx.scale(k, k);
    ctx.rotate(p.angle);
    ctx.fillStyle = this.theme.roof;
    ctx.globalAlpha = 0.94;
    ctx.fillRect(-p.w / 2, p.h * 0.14, p.w, p.h * 0.46);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, p.h * 0.14, p.w, 2.6);
    ctx.fillStyle = "#00000055";
    for (let i = 1; i < 6; i++) ctx.fillRect(-p.w / 2 + (i * p.w) / 6, p.h * 0.17, 2, p.h * 0.42);
    ctx.restore();
  }

  private tree(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
    const kind = this.theme.foliage;
    const layers = kind === "pine" ? 4 : kind === "palm" ? 1 : 2;
    if (kind === "palm") {
      ctx.strokeStyle = "#3a2a1c";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(v.x + (p.x - v.x) * (1 + p.tall), v.y + (p.y - v.y) * (1 + p.tall));
      ctx.stroke();
    }
    const img = this.leaves[p.variant % this.leaves.length];
    for (let i = 0; i < layers; i++) {
      const t = layers === 1 ? 1 : (i + 0.5) / (layers - 0.5);
      const k = 1 + p.tall * t;
      const size = p.w * (kind === "pine" ? 1 - i * 0.23 : 1 - i * 0.34);
      ctx.save();
      ctx.translate(v.x + (p.x - v.x) * k, v.y + (p.y - v.y) * k);
      ctx.rotate(p.angle + i * 0.7);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  private tank(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
    const k = 1 + p.tall;
    const x = v.x + (p.x - v.x) * k;
    const y = v.y + (p.y - v.y) * k;
    ctx.strokeStyle = this.theme.facade;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    // Anillos: a distintas alturas, para que se lea el cilindro.
    const rings = p.variant === 1 ? 4 : 2;
    for (let i = 1; i <= rings; i++) {
      const q = 1 + (p.tall * i) / (rings + 0.6);
      ctx.strokeStyle = p.variant === 1 && i % 2 === 0 ? "#b7402c" : "#4b3535";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(v.x + (p.x - v.x) * q, v.y + (p.y - v.y) * q, (p.w / 2) * (1 + p.tall * 0.3), 0, Math.PI * 2);
      ctx.stroke();
    }
    const r = (p.w / 2) * (1 + p.tall * 0.4);
    ctx.drawImage(this.tankTop, x - r, y - r, r * 2, r * 2);
    if (p.variant === 1) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.calm ? 0.7 : 0.55 + 0.25 * Math.sin(this.t * 3 + p.x);
      ctx.drawImage(this.glows.get(p.color)!, x - r * 1.5, y - r * 1.5, r * 3, r * 3);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      this.beacon(ctx, x + r * 0.7, y, p.w);
    }
  }

  private lamp(ctx: CanvasRenderingContext2D, v: View, p: Prop): void {
    const k = 1 + p.tall;
    const topX = v.x + (p.x - v.x) * k;
    const topY = v.y + (p.y - v.y) * k;
    const hx = topX + Math.cos(p.angle) * 34;
    const hy = topY + Math.sin(p.angle) * 34;
    ctx.strokeStyle = "#5c6573";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(topX, topY);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = "#fffdf4";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(p.angle) * 10, hy - Math.sin(p.angle) * 10);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.75;
    ctx.drawImage(this.glows.get(p.color)!, hx - 46, hy - 46, 92, 92);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  private boat(ctx: CanvasRenderingContext2D, p: Prop): void {
    const sway = this.calm ? 0 : Math.sin(this.t * 0.9 + p.x) * 0.025;
    ctx.save();
    ctx.translate(p.x, p.y + sway * 60);
    ctx.rotate(p.angle + sway);
    ctx.drawImage(this.boats[p.variant % 2], -p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }

  /** Portico de la largada, por encima de los autos. */
  drawGantry(ctx: CanvasRenderingContext2D, v: View): void {
    const s = this.track.pointAt(0);
    if (Math.hypot(s.x - v.x, s.y - v.y) > v.radius + 160) return;
    const k = 1.1;
    const w = this.track.def.width + 76;
    const ny = Math.cos(s.angle);
    const nx = -Math.sin(s.angle);
    ctx.strokeStyle = "#39414e";
    ctx.lineWidth = 8;
    for (const side of [-1, 1]) {
      const x = s.x + nx * side * (w / 2 - 6);
      const y = s.y + ny * side * (w / 2 - 6);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(v.x + (x - v.x) * k, v.y + (y - v.y) * k);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(v.x + (s.x - v.x) * k, v.y + (s.y - v.y) * k);
    ctx.scale(k, k);
    ctx.rotate(s.angle + Math.PI / 2);
    if (Math.cos(s.angle + Math.PI / 2 - v.angle) < 0) ctx.rotate(Math.PI);
    ctx.drawImage(this.gantry, -w / 2, -17, w, 34);
    ctx.restore();
  }
}

const NO_DASH: number[] = [];
const DASHES = [
  [6, 5, 6, 5, 6, 17],
  [9, 7, 9, 21],
  [5, 4, 5, 4, 5, 4, 5, 12],
  [14, 6, 8, 18],
  [4, 8, 4, 8, 12, 8],
];

// ---------- Estampas ----------

function roofSprite(th: Theme, variant: number, neon: string): HTMLCanvasElement {
  const q = 1.4;
  const rand = rng(hashStr(`${th.id}${variant}`));
  return sprite(ROOF_W * q, ROOF_H * q, (ctx) => {
    ctx.scale(q, q);
    const g = ctx.createLinearGradient(0, 0, ROOF_W, ROOF_H);
    g.addColorStop(0, th.roof);
    g.addColorStop(0.5, shade(th.roof, 1.22));
    g.addColorStop(1, shade(th.roof, 0.72));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ROOF_W, ROOF_H);
    // Murete y tubo de neon en el borde.
    ctx.strokeStyle = shade(th.roof, 1.7);
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, ROOF_W - 7, ROOF_H - 7);
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 3;
    ctx.strokeRect(9, 9, ROOF_W - 18, ROOF_H - 18);
    if (variant % 2 === 0) {
      ctx.strokeStyle = neon;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 7;
      ctx.strokeRect(3, 3, ROOF_W - 6, ROOF_H - 6);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(2, 2, ROOF_W - 4, ROOF_H - 4);
    }
    // Equipos: cajas con sombra, ventiladores, claraboyas encendidas.
    const box = (x: number, y: number, w: number, h: number, c: string): void => {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x + 4, y + 4, w, h);
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.10)";
      ctx.fillRect(x, y, w, 2);
    };
    const metal = shade(th.roof, 1.45);
    for (let i = 0; i < 3 + (variant % 3); i++) {
      const w = 16 + rand() * 22;
      const h = 14 + rand() * 16;
      const x = 18 + rand() * (ROOF_W - 36 - w);
      const y = rand() < 0.5 ? 16 + rand() * 22 : ROOF_H - 18 - h - rand() * 18;
      box(x, y, w, h, metal);
      if (rand() < 0.6) {
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (variant === 1 || variant === 4) {
      ctx.fillStyle = th.windows;
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 4; i++) ctx.fillRect(ROOF_W * 0.3 + i * 20, ROOF_H * 0.42, 15, 26);
      ctx.globalAlpha = 1;
    }
    if (variant === 3 && th.tall > 0.25) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ROOF_W / 2, ROOF_H / 2, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = signFont(34);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillText("H", ROOF_W / 2, ROOF_H / 2 + 2);
    }
    if (th.feature === "snow") {
      for (let i = 0; i < 26; i++) {
        const x = rand() * ROOF_W;
        const y = rand() * ROOF_H;
        const r = 14 + rand() * 26;
        const s = ctx.createRadialGradient(x, y, 0, x, y, r);
        s.addColorStop(0, "rgba(236,248,255,0.5)");
        s.addColorStop(1, "rgba(236,248,255,0)");
        ctx.fillStyle = s;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Es de noche: la nieve recibe poca luz.
      ctx.fillStyle = "rgba(14,34,52,0.62)";
      ctx.fillRect(0, 0, ROOF_W, ROOF_H);
    }
  });
}

/** Cartel de neon: letras de tubo con su bruma; en los grandes, con marco. */
function signSprite(text: string, color: string, framed: boolean): HTMLCanvasElement {
  const q = 2;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = signFont(40);
  const w = Math.max(framed ? 138 : 60, probe.measureText(text).width + 44);
  const h = 62;
  return sprite(w * q, h * q, (ctx) => {
    ctx.scale(q, q);
    if (framed) {
      ctx.fillStyle = "#07090f";
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(${rgb(color)},0.30)`);
      g.addColorStop(1, `rgba(${rgb(color)},0.05)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
    ctx.font = signFont(40);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.shadowBlur = 10;
    ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeText(text, w / 2, h / 2 + 2);
  });
}

/** Tribuna vista en pendiente: filas de gente, la primera contra la pista. */
function crowdSprite(th: Theme): HTMLCanvasElement {
  const w = 460;
  const h = 150;
  const rand = rng(hashStr(`hinchada:${th.id}`));
  const shirts = [...th.neons, "#e8ecf2", "#aab3c0", "#5f6a7a"];
  return sprite(w, h, (ctx) => {
    ctx.fillStyle = shade(th.roof, 0.8);
    ctx.fillRect(0, 0, w, h);
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const y = 12 + (r * (h - 16)) / rows;
      ctx.fillStyle = r % 2 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.2)";
      ctx.fillRect(0, y - 7, w, 14);
      for (let x = 6; x < w - 4; x += 7.5) {
        if (rand() < 0.16 || Math.abs((x % 154) - 77) > 72) continue;
        ctx.globalAlpha = 0.45 + rand() * 0.4;
        ctx.fillStyle = shirts[Math.floor(rand() * shirts.length)];
        ctx.fillRect(x - 2.6, y - 1, 5.2, 6);
        ctx.fillStyle = "#c9a98c";
        ctx.fillRect(x - 1.7, y - 4, 3.4, 3.4);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = th.neons[0];
    ctx.fillRect(0, 0, w, 4);
  });
}

function leafSprite(th: Theme, i: number): HTMLCanvasElement {
  const s = 120;
  const c = s / 2;
  const rand = rng(hashStr(`hoja:${th.foliage}${i}`));
  return sprite(s, s, (ctx) => {
    ctx.translate(c, c);
    if (th.foliage === "palm") {
      for (let k = 0; k < 9; k++) {
        ctx.save();
        ctx.rotate((k / 9) * Math.PI * 2 + rand() * 0.2);
        const g = ctx.createLinearGradient(0, 0, c, 0);
        g.addColorStop(0, "#2f5a3c");
        g.addColorStop(1, "#14301f");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(c * 0.5, -c * 0.26, c * 0.96, 0);
        ctx.quadraticCurveTo(c * 0.5, c * 0.14, 0, 0);
        ctx.fill();
        ctx.strokeStyle = "rgba(160,220,170,0.25)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(c * 0.9, 0);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    const pine = th.foliage === "pine";
    const g = ctx.createRadialGradient(-c * 0.25, -c * 0.25, 0, 0, 0, c);
    g.addColorStop(0, pine ? "#4d7f86" : "#2f6b43");
    g.addColorStop(0.6, pine ? "#24505a" : "#1a4429");
    g.addColorStop(1, pine ? "#12323c" : "#0d2817");
    ctx.fillStyle = g;
    ctx.beginPath();
    const n = pine ? 22 : 11;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = c * (pine ? (k % 2 === 0 ? 0.98 : 0.72) : 0.8 + rand() * 0.18);
      if (k === 0) ctx.moveTo(c * 0.9, 0);
      else if (pine) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.quadraticCurveTo(Math.cos(a - 0.28) * c, Math.sin(a - 0.28) * c, Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    for (let k = 0; k < (pine ? 12 : 26); k++) {
      const a = rand() * 6.28;
      const r = rand() * c * 0.72;
      ctx.fillStyle = pine ? (k % 3 === 0 ? th.windows : "rgba(235,248,255,0.5)") : `rgba(140,230,150,${rand() * 0.16})`;
      const z = pine ? 3 : 6 + rand() * 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, z, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function tankSprite(th: Theme): HTMLCanvasElement {
  const s = 160;
  const c = s / 2;
  return sprite(s, s, (ctx) => {
    ctx.translate(c, c);
    const g = ctx.createLinearGradient(-c, -c, c, c);
    g.addColorStop(0, shade(th.roof, 1.8));
    g.addColorStop(1, shade(th.roof, 0.7));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, c - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 3;
    for (const r of [0.86, 0.3]) {
      ctx.beginPath();
      ctx.arc(0, 0, c * r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(c * 0.3, 0);
      ctx.lineTo(c * 0.86, 0);
      ctx.stroke();
    }
  });
}

function boatSprite(i: number): HTMLCanvasElement {
  return sprite(240, 84, (ctx) => {
    ctx.fillStyle = i === 0 ? "#dfe6ee" : "#27384c";
    ctx.beginPath();
    ctx.moveTo(6, 12);
    ctx.lineTo(150, 6);
    ctx.quadraticCurveTo(210, 14, 236, 42);
    ctx.quadraticCurveTo(210, 70, 150, 78);
    ctx.lineTo(6, 72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8a6a4a";
    ctx.fillRect(12, 20, 44, 44);
    ctx.fillStyle = i === 0 ? "#9fb0c2" : "#dfe6ee";
    ctx.beginPath();
    ctx.roundRect(62, 18, 92, 48, 12);
    ctx.fill();
    ctx.fillStyle = "#0c1826";
    ctx.beginPath();
    ctx.roundRect(126, 22, 22, 40, 8);
    ctx.fill();
    ctx.fillStyle = "#ffdf9a";
    for (let x = 70; x < 122; x += 13) ctx.fillRect(x, 21, 7, 4), ctx.fillRect(x, 59, 7, 4);
  });
}

/** Panel de curva: flechas negras sobre claro, legibles sin depender del color. */
function chevronSprite(th: Theme): HTMLCanvasElement {
  return sprite(160, 88, (ctx) => {
    ctx.fillStyle = "#f4f7fa";
    ctx.fillRect(0, 0, 160, 88);
    ctx.strokeStyle = th.kerb[1];
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 152, 80);
    ctx.fillStyle = "#10131a";
    for (const x of [28, 84]) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 24, 16);
      ctx.lineTo(x + 50, 44);
      ctx.lineTo(x + 24, 72);
      ctx.lineTo(x, 72);
      ctx.lineTo(x + 26, 44);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function gantrySprite(w: number, th: Theme): HTMLCanvasElement {
  return sprite(w * 2, 68, (ctx) => {
    ctx.scale(2, 2);
    ctx.fillStyle = "#0b0e15";
    ctx.fillRect(0, 0, w, 34);
    ctx.strokeStyle = "#4a5364";
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 2);
      ctx.lineTo(x + 7, 32);
      ctx.lineTo(x + 14, 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#0b0e15";
    ctx.fillRect(w / 2 - 72, 0, 144, 34);
    ctx.fillStyle = th.accent;
    ctx.fillRect(0, 0, w, 2);
    ctx.fillRect(0, 32, w, 2);
    ctx.font = signFont(23);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = th.accent;
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("NEON DRIFT", w / 2, 18);
  });
}

/** Aclara (> 1) u oscurece (< 1) un "#rrggbb". */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number): number => Math.min(255, Math.round(((n >> s) & 255) * f));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
