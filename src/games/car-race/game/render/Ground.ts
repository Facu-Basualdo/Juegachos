import { hashStr, rng } from "../constants";
import { rgb } from "../themes";
import type { Track } from "../tracks";
import { glowSprite, sprite, type View } from "./canvas";
import type { GroundLight, Prop, Scenery } from "./scenery";

const TILE = 512;

interface Tile {
  canvas: HTMLCanvasElement;
  used: number;
}

/**
 * El piso: suelo, vereda, pared, asfalto mojado, pintura, charcos y toda la luz que
 * cae quieta. Es lo mas caro de dibujar y no cambia nunca, asi que se cocina en
 * baldosas de 512 px de mundo a medida que hacen falta (una por cuadro, adelantandose
 * a la camara) y despues cada cuadro es estampar 6 a 12 imagenes.
 */
export class Ground {
  private readonly track: Track;
  private readonly scenery: Scenery;
  private readonly res: number;
  private readonly maxTiles: number;
  private readonly tiles = new Map<number, Tile>();
  private readonly center = new Path2D();
  /** Cordones de las curvas, por el filo de adentro del asfalto. */
  private readonly kerbs = new Path2D();
  private readonly asphalt: CanvasPattern;
  private readonly soil: CanvasPattern;
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly streaks = new Map<string, HTMLCanvasElement>();
  private readonly puddles: { x: number; y: number; r: number; a: number; seed: number; color: string }[] = [];
  private clock = 0;

  constructor(track: Track, scenery: Scenery, res: number, maxTiles: number) {
    this.track = track;
    this.scenery = scenery;
    this.res = res;
    this.maxTiles = maxTiles;
    const th = track.theme;

    track.pts.forEach((p, i) => (i === 0 ? this.center.moveTo(p.x, p.y) : this.center.lineTo(p.x, p.y)));
    this.center.closePath();
    this.buildKerbs();
    this.buildPuddles();

    const tmp = document.createElement("canvas").getContext("2d")!;
    this.asphalt = tmp.createPattern(grain(220, 2600, 0.09, 0.2, 7), "repeat")!;
    this.soil = tmp.createPattern(soilTile(th.groundLine, th.feature), "repeat")!;
    for (const l of scenery.lights) this.ensureLight(l.color);
    for (const c of th.neons) this.ensureLight(c);
  }

  private ensureLight(color: string): void {
    if (this.glows.has(color)) return;
    this.glows.set(color, glowSprite(rgb(color), 128, 0.55));
    this.streaks.set(color, streakSprite(rgb(color), hashStr(color)));
  }

  private buildKerbs(): void {
    const t = this.track;
    const half = t.def.width / 2 - 5;
    const ds = 12;
    const n = Math.round(t.total / ds);
    for (const side of [1, -1]) {
      let open = false;
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        const turn = Math.abs(t.turnBetween(s - 40 / t.total, 80)) / 80;
        const p = t.pointAt(s);
        const x = p.x - Math.sin(p.angle) * half * side;
        const y = p.y + Math.cos(p.angle) * half * side;
        // En la cara interna de una horquilla el desplazado se pliega sobre si mismo.
        const ok = turn > 1 / 340 && t.distanceTo(x, y) > half - 2;
        if (ok && open) this.kerbs.lineTo(x, y);
        else if (ok) this.kerbs.moveTo(x, y);
        open = ok;
      }
    }
  }

  private buildPuddles(): void {
    const t = this.track;
    const rand = rng(hashStr(`charcos:${t.def.id}`));
    const n = Math.round(t.total / 105);
    for (let i = 0; i < n; i++) {
      const p = t.pointAt(rand());
      const lane = (rand() * 2 - 1) * (t.def.width / 2 + 10);
      this.puddles.push({
        x: p.x - Math.sin(p.angle) * lane,
        y: p.y + Math.cos(p.angle) * lane,
        r: 14 + rand() * 34,
        a: p.angle,
        seed: Math.floor(rand() * 1e6),
        color: rgb(t.theme.neons[Math.floor(rand() * 3)]),
      });
    }
  }

  /** Estampa las baldosas visibles y adelanta una de las que vienen. */
  draw(ctx: CanvasRenderingContext2D, view: View, aheadX: number, aheadY: number): void {
    this.clock++;
    const r = view.radius;
    this.each(view.x - r, view.y - r, view.x + r, view.y + r, (tx, ty) => {
      if (!visible(tx, ty, view)) return false;
      const tile = this.get(tx, ty);
      // El medio pixel de mas tapa la costura entre baldosas cuando la vista gira.
      ctx.drawImage(tile.canvas, tx * TILE, ty * TILE, TILE + 0.6, TILE + 0.6);
      return false;
    });
    // Prepara lo que viene, de a una por cuadro para no frenar.
    this.each(view.x + aheadX - r, view.y + aheadY - r, view.x + aheadX + r, view.y + aheadY + r, (tx, ty) => {
      if (this.tiles.has(key(tx, ty))) return false;
      this.get(tx, ty);
      return true;
    });
  }

  private each(x0: number, y0: number, x1: number, y1: number, fn: (tx: number, ty: number) => boolean): void {
    for (let ty = Math.floor(y0 / TILE); ty <= Math.floor(y1 / TILE); ty++) {
      for (let tx = Math.floor(x0 / TILE); tx <= Math.floor(x1 / TILE); tx++) if (fn(tx, ty)) return;
    }
  }

  private get(tx: number, ty: number): Tile {
    const k = key(tx, ty);
    let tile = this.tiles.get(k);
    if (!tile) {
      let canvas: HTMLCanvasElement | null = null;
      if (this.tiles.size >= this.maxTiles) {
        // Recicla la que hace mas que no se ve, sin pedir memoria nueva.
        let oldest = -1;
        let age = this.clock;
        for (const [id, t] of this.tiles) {
          if (t.used < age) {
            age = t.used;
            oldest = id;
          }
        }
        if (oldest !== -1) {
          canvas = this.tiles.get(oldest)!.canvas;
          this.tiles.delete(oldest);
        }
      }
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.ceil(TILE * this.res);
      }
      this.bake(canvas, tx * TILE, ty * TILE);
      tile = { canvas, used: 0 };
      this.tiles.set(k, tile);
    }
    tile.used = this.clock;
    return tile;
  }

  dispose(): void {
    for (const t of this.tiles.values()) t.canvas.width = t.canvas.height = 0;
    this.tiles.clear();
  }

  // ---------- Cocina de una baldosa ----------

  private bake(canvas: HTMLCanvasElement, x0: number, y0: number): void {
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const th = this.track.theme;
    const w = this.track.def.width;
    const near = (x: number, y: number, r: number): boolean =>
      x + r > x0 && x - r < x0 + TILE && y + r > y0 && y - r < y0 + TILE;
    const rect = (style: string | CanvasPattern): void => {
      ctx.fillStyle = style;
      ctx.fillRect(x0, y0, TILE + 1, TILE + 1);
    };
    const stroke = (style: string | CanvasPattern, width: number): void => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke(this.center);
    };

    ctx.setTransform(this.res, 0, 0, this.res, -x0 * this.res, -y0 * this.res);
    ctx.lineJoin = ctx.lineCap = "round";
    rect(th.ground);
    rect(this.soil);
    if (y0 + TILE > this.scenery.waterY) this.bakeWater(ctx, x0, y0);

    // Sombra de contacto de lo construido.
    for (const p of this.scenery.props) if (near(p.x, p.y, p.reach + 24)) this.bakeShadow(ctx, p);

    // Vereda y, en la aceria, el canal de colada que corre a la par.
    if (th.feature === "slag") {
      stroke("rgba(255,90,30,0.16)", w + 96);
      stroke("#ff7a2e", w + 74);
      stroke("#ffd27a", w + 70);
      stroke("#7a2412", w + 67);
    }
    stroke("rgba(0,0,0,0.45)", w + 66);
    stroke(th.apron, w + 60);
    stroke(this.asphalt, w + 60);

    // Luz en el suelo alrededor de la pista.
    ctx.globalCompositeOperation = "lighter";
    for (const l of this.scenery.lights) if (near(l.x, l.y, l.size)) this.bakeGlow(ctx, l, 0.75);
    ctx.globalCompositeOperation = "source-over";

    // Pared: hormigon con sombra, y el tubo de neon al filo del asfalto.
    stroke(`rgba(${rgb(th.accent)},0.10)`, w + 46);
    stroke(`rgba(${rgb(th.accent)},0.16)`, w + 30);
    stroke("#05070b", w + 22);
    stroke("#8b929c", w + 18);
    stroke("#4a505a", w + 13);
    stroke(th.accent, w + 7);
    stroke("#ffffff", w + 2.6);
    stroke(th.accent, w + 0.8);

    // Asfalto: grano, huella gastada por el medio y brillo de agua hacia los bordes.
    stroke(th.asphalt, w - 1);
    stroke(`rgba(${rgb(th.accent)},0.10)`, w - 1);
    stroke(th.asphalt, w - 14);
    stroke(`rgba(${th.sheen},0.05)`, w - 14);
    stroke("rgba(0,0,0,0.10)", w * 0.62);
    stroke("rgba(0,0,0,0.12)", w * 0.34);
    stroke(this.asphalt, w - 1);

    ctx.setLineDash([15, 15]);
    ctx.lineCap = "butt";
    ctx.lineWidth = 9;
    ctx.strokeStyle = th.kerb[0];
    ctx.stroke(this.kerbs);
    ctx.lineDashOffset = 15;
    ctx.strokeStyle = th.kerb[1];
    ctx.stroke(this.kerbs);
    ctx.lineDashOffset = 0;
    // Pintura gastada.
    ctx.setLineDash([30, 34]);
    stroke("rgba(235,240,250,0.16)", 3.5);
    ctx.setLineDash([]);
    ctx.lineCap = "round";
    this.bakeArrows(ctx, near);
    this.bakeStart(ctx, near);

    for (const p of this.puddles) if (near(p.x, p.y, p.r * 2)) this.bakePuddle(ctx, p);

    // Reflejos: cada luz se estira y se corta en rayas hacia adentro de la calle.
    ctx.globalCompositeOperation = "lighter";
    for (const l of this.scenery.lights) {
      if (l.reach === 0 || !near(l.x, l.y, l.reach + 120)) continue;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.toRoad);
      ctx.globalAlpha = 0.85;
      ctx.drawImage(this.streaks.get(l.color)!, -10, -l.size * 0.42, l.reach + 70, l.size * 0.84);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  private bakeGlow(ctx: CanvasRenderingContext2D, l: GroundLight, alpha: number): void {
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.glows.get(l.color)!, l.x - l.size, l.y - l.size, l.size * 2, l.size * 2);
    ctx.globalAlpha = 1;
  }

  private bakeShadow(ctx: CanvasRenderingContext2D, p: Prop): void {
    if (p.kind === "lamp" || p.kind === "board") return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (p.kind === "boat") {
      // Reflejo de las luces del yate en el agua.
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5;
      ctx.drawImage(this.glows.get(p.color)!, -p.w * 0.8, -p.h * 1.4, p.w * 1.6, p.h * 2.8);
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      for (const grow of [20, 9]) {
        ctx.beginPath();
        if (p.kind === "tree" || p.kind === "tank") ctx.arc(0, 0, p.w / 2 + grow * 0.6, 0, Math.PI * 2);
        else ctx.roundRect(-p.w / 2 - grow, -p.h / 2 - grow, p.w + grow * 2, p.h + grow * 2, grow);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private bakeWater(ctx: CanvasRenderingContext2D, x0: number, y0: number): void {
    const th = this.track.theme;
    const top = this.scenery.waterY;
    ctx.fillStyle = "#071a2b";
    ctx.fillRect(x0, top, TILE + 1, Math.max(0, y0 + TILE + 1 - top));
    const rand = rng(hashStr(`${x0}:${y0}`));
    for (let i = 0; i < 90; i++) {
      const y = y0 + rand() * TILE;
      if (y < top + 8) continue;
      ctx.fillStyle = rand() < 0.16 ? `rgba(${rgb(th.neons[i % 3])},0.22)` : "rgba(120,190,230,0.10)";
      ctx.fillRect(x0 + rand() * TILE, y, 14 + rand() * 50, 1.6);
    }
    // Muelle.
    ctx.fillStyle = "#2b3a4c";
    ctx.fillRect(x0, top - 16, TILE + 1, 16);
    ctx.fillStyle = "#00000080";
    ctx.fillRect(x0, top, TILE + 1, 7);
    ctx.fillStyle = th.neons[1];
    for (let x = Math.ceil(x0 / 48) * 48; x < x0 + TILE + 4; x += 48) ctx.fillRect(x - 2, top - 9, 4, 4);
  }

  private bakeArrows(ctx: CanvasRenderingContext2D, near: (x: number, y: number, r: number) => boolean): void {
    const t = this.track;
    const count = Math.max(6, Math.round(t.total / 210));
    const size = Math.min(t.def.width * 0.26, 24);
    ctx.fillStyle = "rgba(235,240,250,0.24)";
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) / count;
      if (s < 0.03 || s > 0.97) continue;
      const p = t.pointAt(s);
      if (!near(p.x, p.y, size * 2)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.beginPath();
      ctx.moveTo(size * 0.9, 0);
      ctx.lineTo(-size * 0.1, -size * 0.8);
      ctx.lineTo(-size * 0.62, -size * 0.8);
      ctx.lineTo(size * 0.38, 0);
      ctx.lineTo(-size * 0.62, size * 0.8);
      ctx.lineTo(-size * 0.1, size * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private bakeStart(ctx: CanvasRenderingContext2D, near: (x: number, y: number, r: number) => boolean): void {
    const t = this.track;
    const start = t.pointAt(0);
    const w = t.def.width - 4;
    if (!near(start.x, start.y, w + 160)) return;
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle);
    const rows = Math.round(w / 12);
    const cell = w / rows;
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = (c + r) % 2 === 0 ? "#eef1f5" : "#12151c";
        ctx.fillRect(c * 12 - 18, r * cell - w / 2, 12, cell);
      }
    }
    // Cajones de la grilla (los mismos cinco carriles de `placeAtGrid`).
    ctx.strokeStyle = "rgba(235,240,250,0.4)";
    ctx.lineWidth = 2.5;
    for (let slot = -2; slot <= 2; slot++) {
      const y = slot * (t.def.width / 6.5);
      ctx.beginPath();
      ctx.moveTo(-56, y - 13);
      ctx.lineTo(-42, y - 13);
      ctx.lineTo(-42, y + 13);
      ctx.lineTo(-56, y + 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  private bakePuddle(ctx: CanvasRenderingContext2D, p: { x: number; y: number; r: number; a: number; seed: number; color: string }): void {
    const rand = rng(p.seed);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    // Borde organico: curvas que pasan por los puntos medios, sin picos.
    const n = 11;
    const pts: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = p.r * (0.66 + rand() * 0.5);
      pts.push(Math.cos(a) * r * 1.9, Math.sin(a) * r * 0.58);
    }
    const mid = (i: number, axis: number): number => (pts[(i % n) * 2 + axis] + pts[((i + 1) % n) * 2 + axis]) / 2;
    ctx.beginPath();
    ctx.moveTo(mid(n - 1, 0), mid(n - 1, 1));
    for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], mid(i, 0), mid(i, 1));
    ctx.closePath();
    // Agua quieta: refleja el cielo oscuro, con el neon de enfrente cayendo en franjas.
    ctx.fillStyle = "rgba(3,6,11,0.42)";
    ctx.fill();
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const sky = ctx.createLinearGradient(0, -p.r * 0.7, 0, p.r * 0.7);
    sky.addColorStop(0, `rgba(${this.track.theme.sheen},0.16)`);
    sky.addColorStop(0.5, `rgba(${this.track.theme.sheen},0.02)`);
    sky.addColorStop(1, `rgba(${p.color},0.10)`);
    ctx.fillStyle = sky;
    ctx.fillRect(-p.r * 2.3, -p.r, p.r * 4.6, p.r * 2);
    for (let i = 0; i < 2; i++) {
      const w = p.r * (0.35 + rand() * 0.45);
      const x = (rand() * 2 - 1) * p.r;
      const band = ctx.createLinearGradient(x - w, 0, x + w, 0);
      band.addColorStop(0, `rgba(${p.color},0)`);
      band.addColorStop(0.5, `rgba(${p.color},0.2)`);
      band.addColorStop(1, `rgba(${p.color},0)`);
      ctx.fillStyle = band;
      ctx.fillRect(x - w, -p.r, w * 2, p.r * 2);
    }
    ctx.restore();
  }
}

const key = (tx: number, ty: number): number => (ty + 4096) * 8192 + tx + 4096;

/** Descarta las baldosas que la caja alineada incluye pero la vista girada no toca. */
function visible(tx: number, ty: number, v: View): boolean {
  const dx = (tx + 0.5) * TILE - v.x;
  const dy = (ty + 0.5) * TILE - v.y;
  const c = Math.cos(v.angle);
  const s = Math.sin(v.angle);
  const ext = (TILE / 2) * (Math.abs(c) + Math.abs(s));
  return (
    Math.abs(dx * c + dy * s) < v.w / 2 / v.zoom + ext && Math.abs(-dx * s + dy * c) < v.h / 2 / v.zoom + ext
  );
}

/** Grano de asfalto: motas claras y oscuras, repetible sin costuras visibles. */
function grain(size: number, dots: number, light: number, dark: number, seed: number): HTMLCanvasElement {
  const rand = rng(seed);
  return sprite(size, size, (ctx) => {
    for (let i = 0; i < dots; i++) {
      const bright = rand() < 0.5;
      ctx.fillStyle = bright ? `rgba(255,255,255,${rand() * light})` : `rgba(0,0,0,${rand() * dark})`;
      const r = 0.7 + rand() * 1.5;
      ctx.fillRect(rand() * size, rand() * size, r, r);
    }
  });
}

/** Dibujo del suelo del barrio: losas, pasto cortado o parches de nieve. */
function soilTile(line: string, feature: string): HTMLCanvasElement {
  const size = 256;
  const rand = rng(hashStr(`suelo:${feature}`));
  return sprite(size, size, (ctx) => {
    if (feature === "stands") {
      ctx.fillStyle = "rgba(90,200,120,0.05)";
      for (let i = 0; i < 4; i++) ctx.fillRect(i * 64, 0, 32, size);
      for (let i = 0; i < 700; i++) {
        ctx.fillStyle = `rgba(${rand() < 0.5 ? "130,230,150" : "0,0,0"},${rand() * 0.12})`;
        ctx.fillRect(rand() * size, rand() * size, 1.4, 3 + rand() * 4);
      }
      return;
    }
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if (rand() < 0.35) {
          ctx.fillStyle = `rgba(255,255,255,${rand() * 0.018})`;
          ctx.fillRect(i * 64, j * 64, 64, 64);
        }
        ctx.strokeRect(i * 64 + 0.5, j * 64 + 0.5, 64, 64);
      }
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${rand() * 0.06})` : `rgba(0,0,0,${rand() * 0.25})`;
      ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
    if (feature === "snow") {
      for (let i = 0; i < 16; i++) {
        const x = 34 + rand() * (size - 68);
        const y = 34 + rand() * (size - 68);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 32);
        g.addColorStop(0, `rgba(225,242,252,${0.10 + rand() * 0.16})`);
        g.addColorStop(1, "rgba(225,242,252,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - 32, y - 32, 64, 64);
      }
    }
  });
}

/** Reflejo de una luz en el pavimento: se abre, se apaga y se corta en rayas. */
function streakSprite(color: string, seed: number): HTMLCanvasElement {
  const w = 200;
  const h = 96;
  const rand = rng(seed);
  return sprite(w, h, (ctx) => {
    for (let x = 4; x < w; x += 2.5 + rand() * 4) {
      const t = x / w;
      const fade = Math.pow(1 - t, 1.3) * Math.min(1, x / 24);
      const wide = (16 + t * 62) * (0.35 + rand() * 0.65);
      const a = fade * (0.05 + rand() * 0.26);
      const y = h / 2 + (rand() - 0.5) * 12 - wide / 2;
      const g = ctx.createLinearGradient(0, y, 0, y + wide);
      g.addColorStop(0, `rgba(${color},0)`);
      g.addColorStop(0.5, `rgba(${color},${a})`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 1.6 + rand() * 3, wide);
    }
  });
}
