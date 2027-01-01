import { GROUND_Y, SIGN_FONT, VIEW_WIDTH } from "./constants";
import { bitmap, blit, bricks, clamp, glow, mesh, mix, mixRgb, rgb, seeded, stains, type Bitmap, type Ctx } from "./paint";
import type { View } from "./View";

/** Cielo por altura subida (px): arriba, medio, horizonte. */
const SKY = [
  { at: 0, top: rgb("#0c1230"), mid: rgb("#2a2350"), low: rgb("#8a4550") },
  { at: 1500, top: rgb("#090f2a"), mid: rgb("#1b2450"), low: rgb("#553c6a") },
  { at: 3400, top: rgb("#060b22"), mid: rgb("#0f2049"), low: rgb("#24497a") },
  { at: 6200, top: rgb("#0b1334"), mid: rgb("#2a3270"), low: rgb("#8a5480") },
  { at: 9000, top: rgb("#16275c"), mid: rgb("#5a4f88"), low: rgb("#e08a66") },
];

interface Roof {
  x: number;
  top: number; // y de la vista con la camara en el piso
  art: Bitmap;
  tone: string;
}

/** Todo lo que esta detras del juego: cielo, ciudad, y el paredon de la cancha. */
export class Backdrop {
  private readonly stars: Bitmap;
  private readonly moon: Bitmap;
  private readonly cloud: Bitmap;
  private readonly skyline: Bitmap;
  private readonly court: Bitmap;
  private readonly floor: Bitmap;
  private readonly beam: Bitmap;
  private readonly flare: Bitmap;
  private readonly roofs: Roof[] = [];
  private readonly view: View;
  private skyAt = -1;
  private sky: CanvasGradient | null = null;

  constructor(view: View) {
    this.view = view;
    const w = view.x1 - view.x0;
    const h = view.y1 - view.y0;
    const px = view.px;
    const lowPx = Math.min(px, 1.2); // lo lejano va en bruma: no necesita nitidez
    const rnd = seeded(7);

    this.stars = bitmap(w, h, px, (c) => {
      for (let i = 0; i < (w * h) / 5200; i++) {
        const r = rnd();
        c.fillStyle = `rgba(${215 + r * 40},225,255,${0.15 + rnd() * 0.75})`;
        const s = 0.7 + r * r * 1.6;
        c.fillRect(rnd() * w, rnd() * h, s, s);
      }
    });
    this.moon = bitmap(260, 260, px, (c) => {
      const halo = c.createRadialGradient(130, 130, 40, 130, 130, 130);
      halo.addColorStop(0, "rgba(190,210,255,0.35)");
      halo.addColorStop(1, "rgba(190,210,255,0)");
      c.fillStyle = halo;
      c.fillRect(0, 0, 260, 260);
      const g = c.createRadialGradient(118, 116, 6, 130, 130, 46);
      g.addColorStop(0, "#fbf3dc");
      g.addColorStop(1, "#c5c6d6");
      c.fillStyle = g;
      c.beginPath();
      c.arc(130, 130, 44, 0, 7);
      c.fill();
      c.clip();
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(120,125,165,${0.1 + rnd() * 0.16})`;
        c.beginPath();
        c.arc(96 + rnd() * 70, 96 + rnd() * 70, 4 + rnd() * 12, 0, 7);
        c.fill();
      }
    });
    this.cloud = bitmap(420, 110, lowPx, (c) => {
      // Nube recortada: bultos sobre una base plana, con el borde de arriba mas claro.
      for (const [dy, color] of [
        [0, "rgba(168,180,228,0.34)"],
        [5, "rgba(74,82,140,0.55)"],
      ] as const) {
        c.save();
        c.beginPath();
        c.rect(0, 0, 420, 84);
        c.clip();
        c.fillStyle = color;
        c.beginPath();
        for (const [x, r] of [
          [60, 16],
          [104, 28],
          [158, 42],
          [214, 32],
          [266, 46],
          [318, 28],
          [362, 15],
        ]) {
          c.moveTo(x + r, 84 + dy);
          c.arc(x, 84 + dy, r, 0, 7);
        }
        c.fill();
        c.restore();
      }
    });
    this.skyline = bitmap(w, 300, lowPx, (c) => this.paintSkyline(c, w, rnd));
    this.court = bitmap(VIEW_WIDTH + 20, 940, px, (c) => this.paintCourt(c));
    this.floor = bitmap(w, 420, px, (c) => this.paintFloor(c, w));
    this.beam = bitmap(520, 620, lowPx, (c) => {
      const g = c.createRadialGradient(260, 0, 10, 260, 0, 620);
      g.addColorStop(0, "rgba(255,214,150,0.30)");
      g.addColorStop(0.5, "rgba(255,200,130,0.10)");
      g.addColorStop(1, "rgba(255,200,130,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(226, 0);
      c.lineTo(294, 0);
      c.lineTo(520, 620);
      c.lineTo(0, 620);
      c.fill();
    });
    this.flare = glow("#ffd89a", 70, lowPx, 0.08);

    // Techos del barrio: los del medio bajitos (dejan ver cielo), los altos a los costados.
    for (let i = 0; i < 15; i++) {
      const gap = i % 3 === 0;
      const rw = 120 + rnd() * 80;
      const x = gap ? rnd() * (VIEW_WIDTH - rw) : i % 2 ? -30 - rw - rnd() * 260 : VIEW_WIDTH + 30 + rnd() * 260;
      if (x > view.x1 || x + rw < view.x0) continue;
      const top = gap ? 250 - i * 22 : 200 - i * 74;
      const haze = clamp(i / 15, 0, 1);
      const tone = mixRgb(rgb("#171836"), rgb("#2a2c58"), haze);
      this.roofs.push({ x, top, tone, art: bitmap(rw, 360, lowPx * 1.15, (c) => this.paintRoof(c, rw, tone, rnd)) });
    }
    this.roofs.reverse(); // los mas altos estan mas atras
  }

  draw(ctx: Ctx, climb: number, time: number, hype: number): void {
    const v = this.view;
    const w = v.x1 - v.x0;
    const h = v.y1 - v.y0;

    ctx.fillStyle = this.skyFill(ctx, climb);
    ctx.fillRect(v.x0, v.y0, w, h);

    ctx.globalAlpha = clamp(0.35 + climb / 2600, 0, 1) * clamp(1.5 - climb / 9000, 0.25, 1);
    const sy = (climb * 0.05) % h;
    blit(ctx, this.stars, v.x0, v.y0 + sy);
    blit(ctx, this.stars, v.x0, v.y0 + sy - h);
    ctx.globalAlpha = 1;

    // La luna baja un poco y se queda arriba: atras de los aros taparia la red.
    blit(ctx, this.moon, 250, v.y0 - 40 + h * 0.2 * (1 - Math.exp(-climb / 2600)));
    for (let i = 0; i < 5; i++) {
      const cw = w + 420;
      const cx = v.x0 - 420 + ((i * 379 + time * (5 + i * 2)) % cw);
      const cy = v.y0 - 110 + ((i * 263 + 90 + climb * (0.1 + i * 0.03)) % (h + 220));
      ctx.globalAlpha = 0.35 + clamp(climb / 3000, 0, 0.6);
      blit(ctx, this.cloud, cx, cy);
    }
    ctx.globalAlpha = 1;
    this.drawPlane(ctx, climb, time);

    // La ciudad se hunde pero nunca desaparece del todo: queda el resplandor abajo.
    blit(ctx, this.skyline, v.x0, Math.min(330 + climb * 0.09, v.y1 - 96));

    for (const r of this.roofs) {
      const y = r.top + climb * 0.4;
      if (y > v.y1) continue;
      blit(ctx, r.art, r.x, y);
      if (y + 360 < v.y1) {
        ctx.fillStyle = r.tone;
        ctx.fillRect(r.x, y + 359, r.art.w, v.y1 - y - 358);
      }
    }

    // Paredon de la cancha, un poco mas lejos que los aros.
    const cy = 560 - 660 + climb * 0.86;
    if (cy < v.y1) {
      blit(ctx, this.court, -10, cy);
      ctx.globalCompositeOperation = "lighter";
      const power = 0.8 + hype * 0.2 + Math.sin(time * 31) * 0.01;
      for (const [mx, lean] of [
        [64, 90],
        [416, -90],
      ] as const) {
        ctx.globalAlpha = power;
        blit(ctx, this.beam, mx - 260 + lean, cy + 128);
        blit(ctx, this.flare, mx - 100, cy + 50);
        blit(ctx, this.flare, mx - 40, cy + 50);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    // Aire: separa el fondo de lo que se juega.
    ctx.fillStyle = "rgba(10,14,40,0.22)";
    ctx.fillRect(0, v.y0, VIEW_WIDTH, h);
  }

  /** Piso de la cancha, en perspectiva. Va a la par del mundo. */
  drawFloor(ctx: Ctx, cameraY: number): void {
    const y = GROUND_Y - 26 - cameraY;
    if (y < this.view.y1) blit(ctx, this.floor, this.view.x0, y);
  }

  private skyFill(ctx: Ctx, climb: number): CanvasGradient {
    const key = Math.round(climb / 12);
    if (this.sky && key === this.skyAt) return this.sky;
    this.skyAt = key;
    let i = 0;
    while (i < SKY.length - 2 && climb > SKY[i + 1].at) i++;
    const a = SKY[i];
    const b = SKY[i + 1];
    const t = clamp((climb - a.at) / (b.at - a.at), 0, 1);
    const g = ctx.createLinearGradient(0, this.view.y0, 0, this.view.y1);
    g.addColorStop(0, mixRgb(a.top, b.top, t));
    g.addColorStop(0.55, mixRgb(a.mid, b.mid, t));
    g.addColorStop(1, mixRgb(a.low, b.low, t));
    this.sky = g;
    return g;
  }

  private drawPlane(ctx: Ctx, climb: number, time: number): void {
    if (climb < 900) return;
    const w = this.view.x1 - this.view.x0;
    const t = (time % 26) / 26;
    const x = this.view.x0 + w * (1.15 - t * 1.3);
    const y = this.view.y0 + 130 + t * 50;
    ctx.fillStyle = "rgba(190,200,235,0.7)";
    ctx.fillRect(x, y, 12, 1.6);
    if (time % 1.1 < 0.16) {
      ctx.fillStyle = "#ff5a4a";
      ctx.fillRect(x + 4, y - 1.5, 4, 4);
    }
  }

  private paintSkyline(c: Ctx, w: number, rnd: () => number): void {
    for (let layer = 0; layer < 2; layer++) {
      const tone = layer ? "#1c1c40" : "#33305e";
      const base = layer ? 90 : 20;
      for (let x = -20; x < w; ) {
        const bw = 26 + rnd() * 56;
        const top = base + rnd() * 90;
        c.fillStyle = tone;
        c.fillRect(x, top, bw, 300 - top);
        if (rnd() < 0.35) c.fillRect(x + bw * 0.3, top - 12, bw * 0.3, 13);
        if (rnd() < 0.25) c.fillRect(x + bw * 0.5, top - 32, 1.6, 33);
        for (let wy = top + 8; wy < 290; wy += 9) {
          for (let wx = x + 5; wx < x + bw - 5; wx += 7) {
            if (rnd() > 0.16) continue;
            c.fillStyle = rnd() < 0.8 ? `rgba(255,190,110,${0.25 + rnd() * 0.45})` : "rgba(150,200,255,0.4)";
            c.fillRect(wx, wy, 2.6, 3.4);
          }
        }
        x += bw + rnd() * 5;
      }
      const g = c.createLinearGradient(0, 90, 0, 300);
      g.addColorStop(0, "rgba(138,70,84,0)");
      g.addColorStop(1, layer ? "rgba(110,62,92,0.55)" : "rgba(138,70,84,0.6)");
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = g;
      c.fillRect(0, 0, w, 300);
      c.globalCompositeOperation = "source-over";
    }
  }

  private paintRoof(c: Ctx, w: number, tone: string, rnd: () => number): void {
    const top = 96;
    c.fillStyle = tone;
    c.fillRect(0, top, w, 265);
    c.fillRect(-2, top - 5, w + 4, 8);
    c.fillStyle = "rgba(190,205,255,0.16)";
    c.fillRect(0, top - 5, w, 1.8);
    c.fillStyle = tone;
    // Cuarto de maquinas, tanque y antena.
    const kx = w * (0.1 + rnd() * 0.3);
    c.fillRect(kx, top - 34, 40, 34);
    if (rnd() < 0.75) {
      const tx = w * 0.62;
      c.fillRect(tx, top - 62, 38, 34);
      c.beginPath();
      c.ellipse(tx + 19, top - 62, 19, 6, 0, 0, 7);
      c.fill();
      for (const lx of [3, 17, 32]) c.fillRect(tx + lx, top - 30, 3, 30);
      c.fillStyle = "rgba(190,205,255,0.16)";
      c.fillRect(tx + 5, top - 60, 6, 31);
      c.fillStyle = tone;
    }
    c.fillRect(kx + 18, top - 88, 2, 56);
    c.fillRect(kx + 8, top - 80, 22, 1.6);
    c.fillRect(kx + 11, top - 72, 16, 1.6);
    // Soga con ropa, apenas siluetas.
    c.strokeStyle = tone;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(kx + 40, top - 26);
    c.quadraticCurveTo(w * 0.55, top - 16, w * 0.66, top - 26);
    c.stroke();
    for (let i = 0; i < 3; i++) c.fillRect(kx + 46 + i * 11, top - 22, 8, 12);
    for (let y = top + 16; y < 350; y += 26) {
      for (let x = 12; x < w - 14; x += 22) {
        const lit = rnd() < 0.2;
        c.fillStyle = lit ? `rgba(255,188,104,${0.3 + rnd() * 0.3})` : "rgba(8,8,26,0.35)";
        c.fillRect(x, y, 10, 14);
      }
    }
  }

  /**
   * Paredon pintado con tejido arriba y las dos torres de reflectores.
   * Alto 940: torres desde 60, tejido 350-520, paredon 520-810; lo de abajo lo tapa el piso.
   */
  private paintCourt(c: Ctx): void {
    const rnd = seeded(21);
    const W = VIEW_WIDTH + 20;
    const top = 520;
    // Torres.
    for (const mx of [74, 426]) {
      c.strokeStyle = "#1a1834";
      c.lineWidth = 3;
      c.beginPath();
      for (const s of [-7, 7]) {
        c.moveTo(mx + s, 130);
        c.lineTo(mx + s * 1.5, top + 20);
      }
      for (let y = 150; y < top; y += 26) {
        c.moveTo(mx - 8, y);
        c.lineTo(mx + 8, y + 26);
        c.lineTo(mx - 8, y + 26);
      }
      c.stroke();
      c.fillStyle = "#14122a";
      c.fillRect(mx - 48, 96, 96, 46);
      for (let i = 0; i < 8; i++) {
        const lx = mx - 36 + (i % 4) * 24;
        const ly = 108 + Math.floor(i / 4) * 22;
        c.fillStyle = "#fff3cf";
        c.beginPath();
        c.arc(lx, ly, 8, 0, 7);
        c.fill();
        c.fillStyle = "rgba(255,190,100,0.6)";
        c.beginPath();
        c.arc(lx, ly, 8, 0.4, 2.6);
        c.fill();
      }
    }
    // Tejido.
    mesh(c, 0, 350, W, top - 350, 15, "rgba(165,178,215,0.34)");
    c.fillStyle = "#5c6384";
    for (let x = 4; x <= W; x += 94) c.fillRect(x, 342, 5, top - 342);
    c.fillRect(0, 346, W, 4.5);
    c.fillRect(0, 430, W, 3);

    // Paredon.
    bricks(c, 0, top, W, 420, "#5d4150", rnd);
    c.save();
    c.beginPath();
    c.rect(0, top, W, 420);
    c.clip();
    c.globalAlpha = 0.86;
    c.fillStyle = "#3d6c8e";
    c.fillRect(0, top, W, 300);
    c.fillStyle = "#cdbf9f";
    c.fillRect(0, top + 176, W, 26);
    c.fillStyle = "#26406a";
    c.fillRect(0, top + 202, W, 220);
    c.globalAlpha = 1;
    // Mural: la pelota con rayos del club.
    c.save();
    c.translate(W / 2, top + 176);
    for (let i = 0; i < 13; i++) {
      c.fillStyle = i % 2 ? "rgba(214,196,150,0.16)" : "rgba(20,40,80,0.22)";
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 420, Math.PI + (i * Math.PI) / 13, Math.PI + ((i + 1) * Math.PI) / 13);
      c.fill();
    }
    c.fillStyle = "#a35c38";
    c.beginPath();
    c.arc(0, 0, 74, Math.PI, 0);
    c.fill();
    c.strokeStyle = "#2c2038";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 74, Math.PI, 0);
    c.moveTo(0, -74);
    c.lineTo(0, 0);
    c.moveTo(-50, 0);
    c.quadraticCurveTo(-24, -34, -52, -52);
    c.moveTo(50, 0);
    c.quadraticCurveTo(24, -34, 52, -52);
    c.stroke();
    c.restore();
    c.textAlign = "center";
    c.font = `64px ${SIGN_FONT}`;
    c.lineJoin = "round";
    c.lineWidth = 9;
    c.strokeStyle = "#1e2c50";
    c.strokeText("LA ESQUINA", W / 2, top + 84, 420);
    c.fillStyle = "#d6c8a6";
    c.fillText("LA ESQUINA", W / 2, top + 84, 420);
    c.font = `19px ${SIGN_FONT}`;
    c.fillStyle = "#26406a";
    c.fillText("BÁSQUET DE BARRIO  -  PROHIBIDO ESTACIONAR PELOTAS", W / 2, top + 196, 430);
    // Pintura vieja: saltaduras, manchas y luz de los reflectores.
    for (let i = 0; i < 46; i++) {
      c.fillStyle = `rgba(70,46,62,${0.25 + rnd() * 0.45})`;
      c.fillRect(Math.floor(rnd() * 27) * 19, top + Math.floor(rnd() * 48) * 8, 17 - rnd() * 8, 6.6);
    }
    stains(c, 0, top, W, 300, 24, rnd);
    for (const mx of [150, 350]) {
      const g = c.createRadialGradient(mx, top + 20, 10, mx, top + 20, 260);
      g.addColorStop(0, "rgba(255,205,140,0.30)");
      g.addColorStop(1, "rgba(255,205,140,0)");
      c.fillStyle = g;
      c.fillRect(0, top, W, 420);
    }
    const dark = c.createLinearGradient(0, top, 0, top + 300);
    dark.addColorStop(0, "rgba(10,12,36,0.10)");
    dark.addColorStop(1, "rgba(10,12,36,0.62)");
    c.fillStyle = dark;
    c.fillRect(0, top, W, 420);
    c.restore();
    c.fillStyle = "#8d8692";
    c.fillRect(0, top - 5, W, 8);
    c.fillStyle = "rgba(255,236,200,0.5)";
    c.fillRect(0, top - 5, W, 2);
  }

  private paintFloor(c: Ctx, w: number): void {
    const rnd = seeded(33);
    const g = c.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, "#3d3a58");
    g.addColorStop(0.2, "#4a4462");
    g.addColorStop(1, "#1c1a38");
    c.fillStyle = g;
    c.fillRect(0, 0, w, 420);
    c.fillStyle = "rgba(10,8,30,0.5)";
    c.fillRect(0, 0, w, 3);
    const mid = w / 2;
    const at = (x: number, y: number): [number, number] => [mid + x * (1 + y / 130), y];
    const quad = (x0: number, y0: number, x1: number, y1: number, color: string): void => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(...at(x0, y0));
      c.lineTo(...at(x1, y0));
      c.lineTo(...at(x1, y1));
      c.lineTo(...at(x0, y1));
      c.fill();
    };
    quad(-110, 3, 110, 420, "rgba(150,66,60,0.55)");
    quad(-113, 3, -107, 420, "rgba(236,224,196,0.7)");
    quad(107, 3, 113, 420, "rgba(236,224,196,0.7)");
    quad(-230, 14, 230, 17, "rgba(236,224,196,0.6)");
    c.strokeStyle = "rgba(236,224,196,0.55)";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(mid, 128, 205, 42, 0, 0, 7);
    c.stroke();
    for (let i = 0; i < w * 1.1; i++) {
      c.fillStyle = `rgba(${rnd() < 0.5 ? "255,240,220" : "0,0,20"},${rnd() * 0.12})`;
      c.fillRect(rnd() * w, rnd() * 420, 1.5 + rnd() * 3, 1.2);
    }
    c.strokeStyle = "rgba(10,8,30,0.4)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      let x = rnd() * w;
      let y = rnd() * 40;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (rnd() - 0.5) * 50;
        y += rnd() * 14;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    for (let side = -1; side <= 1; side += 2) {
      const s = c.createLinearGradient(mid + side * 240, 0, mid + side * mix(240, w / 2, 1), 0);
      s.addColorStop(0, "rgba(8,8,28,0)");
      s.addColorStop(1, "rgba(8,8,28,0.75)");
      c.fillStyle = s;
      c.fillRect(side < 0 ? 0 : mid, 0, mid, 420);
    }
  }
}
