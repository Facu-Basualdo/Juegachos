import { FLOOR_HEIGHT as FH, GROUND_Y, SECTION, SIGN_FONT, VIEW_WIDTH, WALL_VISIBLE } from "./constants";
import { bitmap, blit, bricks, clamp, corrugated, mesh, seeded, stains, type Bitmap, type Ctx } from "./paint";
import type { View } from "./View";

interface Lamp {
  u: number;
  y: number;
  w: number;
  h: number;
  /** Racha a partir de la cual se prende. */
  at: number;
}

interface Chunk {
  art: Bitmap;
  lamps: Lamp[];
}

/**
 * Las dos medianeras: fachada hacia afuera y, en x = 0 y x = 480, el canto encalado
 * donde rebota la pelota. Se arman por pisos de 200 px que se pintan una sola vez y se
 * guardan mientras estan cerca; el barrio cambia con la altura.
 *
 * Adentro todo se mide en `u`: distancia desde el canto hacia afuera, asi el mismo
 * dibujo sirve para los dos lados.
 */
export class Facades {
  private readonly chunks = new Map<number, Chunk>();
  private readonly margin: number;
  private readonly px: number;

  constructor(view: View) {
    this.margin = Math.max(WALL_VISIBLE, -view.x0) + 1;
    this.px = view.px;
  }

  /** Piso que contiene esa altura del mundo. */
  static floorAt(y: number): number {
    return Math.floor((GROUND_Y - y) / FH);
  }

  draw(ctx: Ctx, top: number, bottom: number, streak: number, time: number): void {
    const first = Math.max(0, Facades.floorAt(bottom));
    const last = Math.max(0, Facades.floorAt(top));
    for (let f = first; f <= last; f++) {
      for (let side = 0; side < 2; side++) this.drawChunk(ctx, f, side, streak, time);
    }
    // Uno por cuadro: el piso que viene ya esta listo cuando la camara llega.
    for (let side = 0; side < 2; side++) {
      if (!this.chunks.has((last + 1) * 2 + side)) {
        this.chunk(last + 1, side);
        break;
      }
    }
    for (const key of this.chunks.keys()) if (key >> 1 < first - 1 || key >> 1 > last + 2) this.chunks.delete(key);
  }

  private drawChunk(ctx: Ctx, floor: number, side: number, streak: number, time: number): void {
    const { art, lamps } = this.chunk(floor, side);
    const y = GROUND_Y - (floor + 1) * FH;
    const x = side === 0 ? -this.margin : VIEW_WIDTH;
    blit(ctx, art, x, y);
    for (const l of lamps) {
      if (streak < l.at) continue;
      const lx = side === 0 ? -l.u - l.w : VIEW_WIDTH + l.u;
      const flick = 0.85 + 0.15 * Math.sin(time * 3 + l.u);
      ctx.fillStyle = `rgba(255,196,104,${0.62 * flick})`;
      ctx.fillRect(lx, y + l.y, l.w, l.h);
      // El vecino asomado, festejando.
      const hop = Math.abs(Math.sin(time * 7 + l.u * 1.7)) * 5;
      const cx = lx + l.w * 0.5;
      ctx.fillStyle = "rgba(40,18,30,0.9)";
      ctx.beginPath();
      ctx.arc(cx, y + l.y + l.h - 26 - hop, 7, 0, 7);
      ctx.fill();
      ctx.fillRect(cx - 10, y + l.y + l.h - 19 - hop, 20, 19 + hop);
      ctx.fillRect(cx - 14, y + l.y + l.h - 36 - hop * 1.5, 4, 24);
      ctx.fillRect(cx + 10, y + l.y + l.h - 36 - hop * 1.5, 4, 24);
    }
  }

  private chunk(floor: number, side: number): Chunk {
    const key = floor * 2 + side;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const lamps: Lamp[] = [];
      const art = bitmap(this.margin, FH + 0.5, this.px, (c) => this.paint(c, floor, side, lamps));
      chunk = { art, lamps };
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  // ------------------------------------------------------------------ pintura

  private paint(c: Ctx, floor: number, side: number, lamps: Lamp[]): void {
    const rnd = seeded(floor * 31 + side * 977 + 5);
    const M = this.margin;
    const X = (u: number, w = 0): number => (side === 0 ? M - u - w : u);
    if (floor < SECTION.homes) this.street(c, side, X, rnd);
    else if (floor < SECTION.roof) this.homes(c, floor, side, X, rnd, lamps);
    else if (floor < SECTION.signs) this.roof(c, side, X, rnd);
    else if (floor < SECTION.works) this.signs(c, floor, side, X, rnd);
    else if (floor < SECTION.tower) this.works(c, floor, X, rnd);
    else this.tower(c, floor, X);

    // Sombra que cae hacia afuera: la luz vive en el pasillo.
    const g = c.createLinearGradient(X(0), 0, X(M), 0);
    g.addColorStop(0, "rgba(6,8,26,0.10)");
    g.addColorStop(0.35, "rgba(6,8,26,0.34)");
    g.addColorStop(1, "rgba(6,8,26,0.72)");
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = g;
    c.fillRect(0, 0, M, FH + 1);
    c.globalCompositeOperation = "source-over";
    this.edge(c, X, rnd);
  }

  /** El canto donde pica la pelota: igual en toda la subida. */
  private edge(c: Ctx, X: (u: number, w?: number) => number, rnd: () => number): void {
    c.fillStyle = "#b9a98d";
    c.fillRect(X(0, 12), 0, 12, FH + 1);
    c.fillStyle = "#f3e6c8";
    c.fillRect(X(0, 4), 0, 4, FH + 1);
    c.fillStyle = "rgba(20,14,40,0.75)";
    c.fillRect(X(12, 2.5), 0, 2.5, FH + 1);
    for (let i = 0; i < 9; i++) {
      // Cal saltada.
      c.fillStyle = `rgba(90,52,48,${0.35 + rnd() * 0.3})`;
      const w = 2 + rnd() * 5;
      c.fillRect(X(5 + rnd() * (7 - w), w), rnd() * FH, w, 3 + rnd() * 16);
    }
    for (let y = 0; y < FH; y += 50) {
      c.fillStyle = "rgba(40,26,50,0.35)";
      c.fillRect(X(4, 8), y, 8, 1.4);
    }
  }

  private window(c: Ctx, x: number, y: number, w: number, h: number, lit: boolean, rnd: () => number): void {
    c.fillStyle = "#1a1630";
    c.fillRect(x - 5, y - 5, w + 10, h + 12);
    c.fillStyle = "#8b7d78";
    c.fillRect(x - 7, y + h + 4, w + 14, 5);
    const g = c.createLinearGradient(0, y, 0, y + h);
    if (lit) {
      g.addColorStop(0, "#ffd58a");
      g.addColorStop(1, "#d8803a");
    } else {
      g.addColorStop(0, "#1d2850");
      g.addColorStop(1, "#131735");
    }
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    if (lit) {
      // Cortina a medio correr.
      c.fillStyle = "rgba(150,62,48,0.55)";
      const cw = w * (0.2 + rnd() * 0.3);
      c.fillRect(rnd() < 0.5 ? x : x + w - cw, y, cw, h);
    } else {
      c.fillStyle = "rgba(140,170,230,0.14)";
      c.beginPath();
      c.moveTo(x, y + h);
      c.lineTo(x + w * 0.6, y);
      c.lineTo(x + w * 0.85, y);
      c.lineTo(x + w * 0.25, y + h);
      c.fill();
    }
    // Persiana.
    const drop = h * (lit ? 0.12 + rnd() * 0.25 : rnd() * 0.9);
    c.fillStyle = "#6f6a72";
    c.fillRect(x, y, w, drop);
    c.fillStyle = "rgba(0,0,20,0.4)";
    for (let sy = 4; sy < drop; sy += 5) c.fillRect(x, y + sy, w, 1.2);
    c.strokeStyle = "#2a2440";
    c.lineWidth = 2.5;
    c.strokeRect(x, y, w, h);
    c.beginPath();
    c.moveTo(x + w / 2, y + drop);
    c.lineTo(x + w / 2, y + h);
    c.stroke();
  }

  private pipe(c: Ctx, x: number, color = "#4a4558"): void {
    c.fillStyle = color;
    c.fillRect(x, 0, 6, FH + 1);
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.fillRect(x + 1, 0, 1.6, FH + 1);
    c.fillStyle = "rgba(0,0,0,0.4)";
    for (let y = 30; y < FH; y += 85) c.fillRect(x - 2, y, 10, 4);
  }

  /** Planta baja: el kiosco de un lado, la persiana pintada del otro. */
  private street(c: Ctx, side: number, X: (u: number, w?: number) => number, rnd: () => number): void {
    const M = this.margin;
    bricks(c, 0, 0, M, FH + 1, side ? "#5f3a44" : "#6d4038", rnd);
    stains(c, 0, 0, M, FH, 14, rnd);
    c.fillStyle = "#39304a";
    c.fillRect(0, FH - 26, M, 27);
    if (side === 0) {
      const x = X(52, 210);
      c.fillStyle = "#171229";
      c.fillRect(x - 6, 44, 222, FH - 44);
      const g = c.createLinearGradient(0, 60, 0, FH);
      g.addColorStop(0, "#ffe09a");
      g.addColorStop(1, "#c9692f");
      c.fillStyle = g;
      c.fillRect(x + 6, 74, 198, 78);
      const wares = ["#c8402f", "#3f7fa8", "#e9d9b0", "#3f8a5c", "#8a4a90", "#e39a2e"];
      for (let row = 0; row < 3; row++) {
        for (let wx = 10; wx < 192; ) {
          const ww = 7 + rnd() * 12;
          const wh = 9 + rnd() * 10;
          c.fillStyle = wares[Math.floor(rnd() * wares.length)];
          c.fillRect(x + wx, 74 + 24 + row * 25 - wh, ww, wh);
          wx += ww + 2.5;
        }
        c.fillStyle = "#5b2f24";
        c.fillRect(x + 6, 98 + row * 25, 198, 2.5);
      }
      // Reja.
      c.fillStyle = "rgba(20,14,34,0.85)";
      for (let rx = 6; rx < 206; rx += 18) c.fillRect(x + rx, 74, 2, 78);
      c.fillStyle = "#2f5f86";
      c.fillRect(x, 152, 210, 48);
      c.fillStyle = "rgba(255,255,255,0.12)";
      c.fillRect(x, 152, 210, 4);
      // Toldo rayado y cartel.
      for (let i = 0; i < 11; i++) {
        c.fillStyle = i % 2 ? "#e8dcc0" : "#b8392c";
        c.beginPath();
        c.moveTo(x - 4 + i * 20, 54);
        c.lineTo(x + 16 + i * 20, 54);
        c.lineTo(x + 16 + i * 20, 74);
        c.quadraticCurveTo(x + 6 + i * 20, 82, x - 4 + i * 20, 74);
        c.fill();
      }
      this.plate(c, x + 20, 18, 170, 34, "#f6c948", "#3a1a22", "KIOSCO", 27);
    } else {
      const x = X(64, 200);
      c.fillStyle = "#171229";
      c.fillRect(x - 6, 40, 212, FH - 40);
      corrugatedShutter(c, x, 46, 200, FH - 46);
      // Pintada sobre la persiana.
      c.save();
      c.translate(x + 100, 128);
      c.rotate(-0.06);
      c.font = `58px ${SIGN_FONT}`;
      c.textAlign = "center";
      c.lineJoin = "round";
      c.lineWidth = 13;
      c.strokeStyle = "#1b1434";
      c.strokeText("AGUANTE", 0, 20);
      c.lineWidth = 6;
      c.strokeStyle = "#e9dcc0";
      c.strokeText("AGUANTE", 0, 20);
      const g = c.createLinearGradient(0, -30, 0, 24);
      g.addColorStop(0, "#5fb0cf");
      g.addColorStop(1, "#c2447a");
      c.fillStyle = g;
      c.fillText("AGUANTE", 0, 20);
      c.restore();
    }
    for (let i = 0; i < 3; i++) this.tag(c, X(300 + i * 60, 50), 90 + rnd() * 50, rnd);
  }

  private tag(c: Ctx, x: number, y: number, rnd: () => number): void {
    c.strokeStyle = ["rgba(95,176,207,0.6)", "rgba(226,92,110,0.6)", "rgba(240,210,120,0.55)"][Math.floor(rnd() * 3)];
    c.lineWidth = 3;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 1; i < 7; i++) c.quadraticCurveTo(x + i * 8 - 4, y + (rnd() - 0.5) * 50, x + i * 8, y + (rnd() - 0.5) * 24);
    c.stroke();
  }

  private plate(c: Ctx, x: number, y: number, w: number, h: number, bg: string, ink: string, text: string, size: number): void {
    c.fillStyle = "#171229";
    c.fillRect(x - 3, y - 3, w + 6, h + 6);
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    c.font = `${size}px ${SIGN_FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x + w / 2, y + h / 2 + size * 0.06, w - 12);
    c.textBaseline = "alphabetic";
  }

  /** Departamentos: ventanas, aire acondicionado, balcones con ropa. */
  private homes(c: Ctx, floor: number, side: number, X: (u: number, w?: number) => number, rnd: () => number, lamps: Lamp[]): void {
    const M = this.margin;
    if ((side === 0) === floor > 2) {
      c.fillStyle = side ? "#5c5670" : "#70564f";
      c.fillRect(0, 0, M, FH + 1);
      // Revoque caido: se ve el ladrillo.
      for (let i = 0; i < 2; i++) {
        c.save();
        c.beginPath();
        const bx = rnd() * M;
        const by = rnd() * FH;
        for (let a = 0; a < 9; a++) {
          const r = 16 + rnd() * 26;
          c.lineTo(bx + Math.cos(a * 0.7) * r * 1.5, by + Math.sin(a * 0.7) * r);
        }
        c.clip();
        bricks(c, 0, 0, M, FH, "#6d4038", rnd);
        c.restore();
      }
    } else bricks(c, 0, 0, M, FH + 1, side ? "#643c46" : "#6d4038", rnd);
    stains(c, 0, 0, M, FH, 10, rnd);
    c.fillStyle = "rgba(20,14,40,0.5)";
    c.fillRect(0, FH - 9, M, 9);
    c.fillStyle = "rgba(255,225,190,0.14)";
    c.fillRect(0, FH - 10, M, 2);
    this.pipe(c, X(22, 6));

    for (let i = 0; 46 + i * 118 < M; i++) {
      const u = 46 + i * 118;
      const w = 68;
      const x = X(u, w);
      const lit = rnd() < 0.34;
      this.window(c, x, 42, w, 88, lit, rnd);
      lamps.push({ u, y: 42, w, h: 88, at: 2 + Math.floor(rnd() * 4) + Math.floor(i / 2) });
      const extra = rnd();
      if (extra < 0.3) {
        // Aire acondicionado con su chorrito.
        c.fillStyle = "#a7a2a0";
        c.fillRect(x + 12, 148, 44, 26);
        c.fillStyle = "#3c3850";
        c.beginPath();
        c.arc(x + 28, 161, 9.5, 0, 7);
        c.fill();
        c.strokeStyle = "#8a8590";
        c.lineWidth = 1;
        for (let a = 0; a < 6; a++) {
          c.beginPath();
          c.moveTo(x + 28, 161);
          c.lineTo(x + 28 + Math.cos(a) * 9, 161 + Math.sin(a) * 9);
          c.stroke();
        }
        c.fillStyle = "rgba(10,10,30,0.25)";
        c.fillRect(x + 46, 174, 4, 26);
      } else if (extra < 0.72) {
        // Balcon con macetas o ropa.
        c.fillStyle = "#231c38";
        c.fillRect(x - 12, 146, w + 24, 5);
        c.fillStyle = "#4a4460";
        for (let bx = 0; bx <= w + 20; bx += 8) c.fillRect(x - 11 + bx, 108, 2, 40);
        c.fillRect(x - 12, 106, w + 24, 3.5);
        if (extra < 0.5) {
          for (let p = 0; p < 3; p++) {
            c.fillStyle = "#8a4230";
            c.fillRect(x + p * 24, 134, 13, 12);
            c.fillStyle = "#2f5f48";
            for (let l = 0; l < 6; l++) {
              c.beginPath();
              c.ellipse(x + 6 + p * 24 + (rnd() - 0.5) * 16, 128 - rnd() * 12, 3, 7, rnd() * 3, 0, 7);
              c.fill();
            }
          }
        } else {
          const cloth = ["#c9bfa8", "#4f86a8", "#a8453c", "#c79a3e"];
          for (let p = 0; p < 4; p++) {
            c.fillStyle = cloth[Math.floor(rnd() * 4)];
            c.fillRect(x - 6 + p * 19, 109, 15, 20 + rnd() * 14);
          }
        }
      }
    }
  }

  /** La azotea: se termina el edificio y arranca la estructura que sigue para arriba. */
  private roof(c: Ctx, side: number, X: (u: number, w?: number) => number, rnd: () => number): void {
    const M = this.margin;
    const top = 104;
    bricks(c, 0, top, M, FH - top + 1, side ? "#643c46" : "#6d4038", rnd);
    stains(c, 0, top, M, FH - top, 10, rnd);
    c.fillStyle = "#9a8a80";
    c.fillRect(0, top - 9, M, 11);
    c.fillStyle = "rgba(255,240,210,0.35)";
    c.fillRect(0, top - 9, M, 2.5);
    this.scaffold(c, X, rnd, top);
    // Parrilla de un lado, antenas del otro.
    if (side === 0) {
      c.fillStyle = "#4a3540";
      c.fillRect(X(250, 84), 38, 84, 58);
      c.fillStyle = "#100c1c";
      c.fillRect(X(262, 60), 52, 60, 30);
      c.fillStyle = "#ff7a2e";
      c.fillRect(X(264, 56), 78, 56, 3);
      c.fillStyle = "#4a3540";
      c.fillRect(X(276, 32), 0, 32, 40);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ["#c9bfa8", "#4f86a8", "#a8453c", "#c79a3e"][i];
        c.fillRect(X(124 + i * 27, 20), 44, 20, 32 + (i % 2) * 8);
      }
      c.fillStyle = "#cfc4ae";
      c.fillRect(X(110, 130), 42, 130, 1.5);
    } else {
      this.tank(c, X(130, 92), 0, 92, top - 9);
      c.strokeStyle = "#2b2444";
      c.lineWidth = 2.5;
      c.beginPath();
      const ax = X(282);
      c.moveTo(ax, top - 9);
      c.lineTo(ax, 2);
      for (let i = 0; i < 4; i++) {
        c.moveTo(ax - 24 + i * 4, 8 + i * 12);
        c.lineTo(ax + 24 - i * 4, 8 + i * 12);
      }
      c.stroke();
    }
  }

  /** Tanque de agua de fibrocemento sobre patas. */
  private tank(c: Ctx, x: number, y: number, w: number, h: number): void {
    const body = h * 0.66;
    c.fillStyle = "#2b2444";
    for (const lx of [x + 6, x + w / 2 - 2, x + w - 10]) c.fillRect(lx, y + body, 5, h - body);
    c.fillRect(x, y + body, w, 5);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#5f6a86");
    g.addColorStop(0.3, "#aab0bd");
    g.addColorStop(1, "#3a3f5e");
    c.fillStyle = g;
    c.fillRect(x, y + 9, w, body - 9);
    c.beginPath();
    c.ellipse(x + w / 2, y + 10, w / 2, 9, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = "rgba(10,10,30,0.25)";
    for (let i = 1; i < 4; i++) c.fillRect(x, y + 9 + (i * (body - 9)) / 4, w, 1.6);
  }

  /** Andamio con chapas: lo que sostiene la pared por encima de las azoteas. */
  private scaffold(c: Ctx, X: (u: number, w?: number) => number, rnd: () => number, h: number): void {
    const w = Math.min(this.margin, 78);
    corrugated(c, X(0, w), 0, w, h, rnd() < 0.5 ? "#4d5a6e" : "#5b4a52", rnd);
    c.fillStyle = "#2a2440";
    for (let y = 18; y < h; y += 82) c.fillRect(X(0, w + 8), y, w + 8, 5);
    c.fillStyle = "#8d8894";
    c.fillRect(X(w - 4, 5), 0, 5, h);
    c.fillStyle = "rgba(255,255,255,0.25)";
    c.fillRect(X(w - 4, 1.6), 0, 1.6, h);
  }

  /** Carteles de publicidad en altura, con sus lamparas. */
  private signs(c: Ctx, floor: number, side: number, X: (u: number, w?: number) => number, rnd: () => number): void {
    this.scaffold(c, X, rnd, FH + 1);
    const M = this.margin;
    if (M < 150) return;
    const w = Math.min(250, M - 100);
    const x = X(92, w);
    c.strokeStyle = "#3a3454";
    c.lineWidth = 4;
    c.beginPath();
    for (const px of [x + 22, x + w - 22]) {
      c.moveTo(px, 0);
      c.lineTo(px, FH + 1);
    }
    c.moveTo(x + 22, FH);
    c.lineTo(x + w - 22, 0);
    c.moveTo(x + 22, 0);
    c.lineTo(x + w - 22, FH);
    c.stroke();
    if ((floor + side) % 2) return;
    const ads: readonly (readonly [string, string, string, string])[] = [
      ["PIZZA EL TANO", "al molde, hasta las 3", "#b8392c", "#f6e6c0"],
      ["CLUB LA ESQUINA", "escuelita de básquet", "#2f6288", "#f6e6c0"],
      ["GOMERÍA 24 HS", "golpeá la persiana", "#d9a032", "#33182a"],
      ["HELADOS POLO", "dos gustos, un peso", "#d8cdb4", "#a03a52"],
      ["CUMBIA EN VIVO", "sábados, atrás de la vía", "#5b3470", "#ffd27a"],
      ["SE ARREGLAN REDES", "y corazones", "#2f6a58", "#f6e6c0"],
    ];
    const [big, small, bg, ink] = ads[((floor >> 1) + side * 3) % ads.length];
    c.fillStyle = "#17122b";
    c.fillRect(x - 5, 37, w + 10, 116);
    c.fillStyle = bg;
    c.fillRect(x, 42, w, 106);
    const light = c.createLinearGradient(0, 42, 0, 148);
    light.addColorStop(0, "rgba(255,230,170,0.42)");
    light.addColorStop(0.7, "rgba(255,230,170,0)");
    c.fillStyle = light;
    c.fillRect(x, 42, w, 106);
    c.fillStyle = ink;
    c.textAlign = "center";
    c.font = `42px ${SIGN_FONT}`;
    c.fillText(big, x + w / 2, 102, w - 22);
    c.font = `18px ${SIGN_FONT}`;
    c.fillText(small, x + w / 2, 130, w - 22);
    stains(c, x, 42, w, 106, 8, rnd);
    c.fillStyle = "#ffe6ad";
    for (let i = 0; i < 4; i++) {
      const lx = x + (w * (i + 0.5)) / 4;
      c.fillRect(lx - 7, 33, 14, 4);
      c.fillRect(lx - 0.7, 24, 1.4, 10);
    }
  }

  /** La obra: losas, columnas, media sombra y un foquito colgado. */
  private works(c: Ctx, floor: number, X: (u: number, w?: number) => number, rnd: () => number): void {
    const M = this.margin;
    const reach = Math.min(M, 300 - ((floor * 53) % 90));
    c.fillStyle = "rgba(14,14,36,0.82)";
    c.fillRect(X(0, reach - 12), 0, reach - 12, FH);
    const concrete = "#77737f";
    for (let i = 0; i < 3; i++) {
      const u = i * 124;
      if (u > reach) break;
      c.fillStyle = concrete;
      c.fillRect(X(u, 24), 0, 24, FH);
      c.fillStyle = "rgba(0,0,20,0.35)";
      c.fillRect(X(u + 16, 8), 0, 8, FH);
    }
    c.fillStyle = "#8b8690";
    c.fillRect(X(0, reach), FH - 15, reach, 16);
    c.fillStyle = "rgba(0,0,20,0.4)";
    c.fillRect(X(0, reach), FH - 4, reach, 5);
    c.strokeStyle = "#8a4b34";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(X(reach - 2), FH - 13 + i * 2);
      c.lineTo(X(reach + 14 + rnd() * 16), FH - 14 + i * 2);
    }
    c.stroke();
    if (reach > 120) {
      const k = rnd();
      if (k < 0.4) bricks(c, X(24, 100), 100 + rnd() * 30, 100, 96, "#6d4038", rnd);
      else if (k < 0.75) {
        c.fillStyle = "rgba(216,110,48,0.35)";
        c.fillRect(X(24, 100), 118, 100, 67);
        mesh(c, X(24, 100), 118, 100, 67, 8, "rgba(255,150,80,0.6)");
      }
      const bx = X(74);
      const g = c.createRadialGradient(bx, 52, 0, bx, 52, 80);
      g.addColorStop(0, "rgba(255,206,120,0.75)");
      g.addColorStop(0.2, "rgba(255,180,90,0.28)");
      g.addColorStop(1, "rgba(255,170,80,0)");
      c.fillStyle = g;
      c.fillRect(X(24, 100), 0, 100, 140);
      c.fillStyle = "#fff0c8";
      c.beginPath();
      c.arc(bx, 52, 4, 0, 7);
      c.fill();
      c.fillRect(bx - 0.6, 0, 1.2, 50);
    }
    c.fillStyle = "#c9a04a";
    c.fillRect(X(reach - 8, 6), 78, 6, 108);
    c.fillRect(X(reach - 90, 90), 92, 90, 5);
  }

  /** La torre de la antena: reticulado de hierro, para siempre. */
  private tower(c: Ctx, floor: number, X: (u: number, w?: number) => number): void {
    const w = Math.min(this.margin, 64);
    c.lineCap = "round";
    for (const [lw, color] of [
      [6, "#2a2746"],
      [2.4, "#8288a8"],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = lw;
      c.beginPath();
      for (let y = 0; y < FH; y += 50) {
        c.moveTo(X(10), y);
        c.lineTo(X(w - 6), y + 50);
        c.moveTo(X(w - 6), y);
        c.lineTo(X(10), y + 50);
        c.moveTo(X(10), y);
        c.lineTo(X(w - 6), y);
      }
      c.stroke();
    }
    c.fillStyle = floor % 2 ? "#a23c34" : "#c9c0b4";
    c.fillRect(X(w - 9, 7), 0, 7, FH + 1);
    if (floor % 3 === 0 && this.margin > 120) {
      // Parabolica.
      const dx = X(w + 34);
      c.fillStyle = "#b9bccb";
      c.beginPath();
      c.ellipse(dx, 96, 20, 36, X(1) > X(0) ? -0.25 : 0.25, 0, 7);
      c.fill();
      c.fillStyle = "#5c6180";
      c.beginPath();
      c.ellipse(dx, 96, 13, 28, X(1) > X(0) ? -0.25 : 0.25, 0, 7);
      c.fill();
      c.fillStyle = "#3a3656";
      c.fillRect(Math.min(dx, X(w)), 93, Math.abs(dx - X(w)) * 0.5, 6);
    }
  }
}

function corrugatedShutter(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.fillStyle = "#6d7488";
  c.fillRect(x, y, w, h);
  for (let sy = 0; sy < h; sy += 8) {
    c.fillStyle = "rgba(0,0,24,0.35)";
    c.fillRect(x, y + sy, w, 2.4);
    c.fillStyle = "rgba(255,255,255,0.10)";
    c.fillRect(x, y + sy + 2.4, w, 1.4);
  }
  c.fillStyle = "#2a2440";
  c.fillRect(x, y + clamp(h - 8, 0, h), w, 8);
}
