import { COBALT, GLAZE, INK, MID, WASH } from "./constants";

/**
 * El fondo: pared encalada, zócalo de azulejos, piso de barro y la sombra de una parra.
 * Todo se pinta una vez (y al cambiar el tamaño); lo único que se mueve es la capa de
 * sombra, con una animación CSS.
 */

const TAU = Math.PI * 2;

/** Azar repetible: el patio es el mismo en cada visita y en cada redibujo. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function wallTile(px: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = GLAZE;
  ctx.fillRect(0, 0, px, px);
  ctx.translate(px / 2, px / 2);
  for (let q = 0; q < 4; q++) {
    ctx.save();
    ctx.rotate((q * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-px / 2, -px / 2);
    ctx.lineTo(-px * 0.12, -px / 2);
    ctx.quadraticCurveTo(-px * 0.16, -px * 0.16, -px / 2, -px * 0.12);
    ctx.closePath();
    ctx.fillStyle = COBALT;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-px * 0.2, -px * 0.2, px * 0.17, px * 0.055, Math.PI / 4, 0, TAU);
    ctx.fillStyle = WASH;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -px * 0.05);
    ctx.lineTo(px * 0.07, -px * 0.24);
    ctx.lineTo(0, -px * 0.43);
    ctx.lineTo(-px * 0.07, -px * 0.24);
    ctx.closePath();
    ctx.fillStyle = MID;
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, px * 0.07, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  return c;
}

/** Hoja de parra (cinco lóbulos), solo silueta. */
function vineLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * TAU;
    const k = r * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(t * 2.5)), 0.7) * (0.72 + 0.28 * Math.cos(t)) + 0.05 * Math.cos(t * 25));
    ctx.lineTo(Math.cos(t) * k, Math.sin(t) * k);
  }
  ctx.fill();
  ctx.restore();
}

export class Patio {
  private readonly wall = document.createElement("canvas");
  private readonly shade = document.createElement("canvas");
  private timer = 0;

  constructor(parent: HTMLElement) {
    this.wall.className = "patio-wall";
    this.shade.className = "patio-shade";
    this.wall.setAttribute("aria-hidden", "true");
    this.shade.setAttribute("aria-hidden", "true");
    parent.append(this.wall, this.shade);
    this.draw();
    window.addEventListener("resize", this.onResize);
  }

  private onResize = (): void => {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.draw(), 140);
  };

  private draw(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.wall.width = Math.round(w * dpr);
    this.wall.height = Math.round(h * dpr);
    const ctx = this.wall.getContext("2d")!;
    ctx.scale(dpr, dpr);
    this.drawWall(ctx, w, h, dpr);
    this.drawShade(w, h);
  }

  private drawWall(ctx: CanvasRenderingContext2D, w: number, h: number, dpr: number): void {
    const rand = rng(77);
    const floorH = Math.round(Math.max(26, h * 0.075));
    const size = Math.max(44, Math.min(76, h * 0.088));
    const rows = h > 620 ? 2 : 1;
    const dadoTop = h - floorH - size * rows - size * 0.36;

    const lime = ctx.createLinearGradient(0, 0, w * 0.9, h);
    lime.addColorStop(0, "#fffaec");
    lime.addColorStop(0.5, "#f6ecd6");
    lime.addColorStop(1, "#e6d6b8");
    ctx.fillStyle = lime;
    ctx.fillRect(0, 0, w, h);

    // Manchas de cal y brochazos.
    for (let i = 0; i < 46; i++) {
      const x = rand() * w;
      const y = rand() * dadoTop;
      const r = 60 + rand() * 220;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const c = rand() > 0.5 ? "255,255,250" : "206,186,148";
      g.addColorStop(0, `rgba(${c},${0.05 + rand() * 0.09})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.lineCap = "round";
    for (let i = 0; i < w / 5; i++) {
      const x = rand() * w;
      const y = rand() * dadoTop;
      const l = 14 + rand() * 60;
      const a = -0.5 + rand();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (l / 2) * Math.cos(a), y + (l / 2) * Math.sin(a) + 4, x + l * Math.cos(a), y + l * Math.sin(a));
      ctx.lineWidth = 0.6 + rand() * 1.8;
      ctx.strokeStyle = rand() > 0.45 ? "rgba(255,255,255,0.20)" : "rgba(150,126,84,0.055)";
      ctx.stroke();
    }

    // Zócalo: azulejos con su junta y cenefa de remate.
    const tile = wallTile(Math.round(size * dpr));
    const cols = Math.ceil(w / size) + 1;
    const x0 = (w - cols * size) / 2;
    ctx.fillStyle = "#cfc4ad";
    ctx.fillRect(0, dadoTop, w, h - dadoTop);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * size;
        const y = dadoTop + size * 0.36 + r * size;
        ctx.drawImage(tile, x + 0.8, y + 0.8, size - 1.6, size - 1.6);
        ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,250,235" : "70,80,120"},${rand() * 0.12})`;
        ctx.fillRect(x + 0.8, y + 0.8, size - 1.6, size - 1.6);
      }
    }
    for (let c = 0; c < cols * 2; c++) {
      const x = x0 + (c * size) / 2;
      ctx.fillStyle = COBALT;
      ctx.fillRect(x + 0.6, dadoTop, size / 2 - 1.2, size * 0.33);
      ctx.beginPath();
      ctx.arc(x + size / 4, dadoTop + size * 0.33, size * 0.17, Math.PI, TAU);
      ctx.fillStyle = GLAZE;
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(x + 2, dadoTop + 2, size / 2 - 4, 2.5);
    }
    const under = ctx.createLinearGradient(0, dadoTop + size * 0.33, 0, dadoTop + size * 0.33 + 16);
    under.addColorStop(0, "rgba(30,30,70,0.35)");
    under.addColorStop(1, "rgba(30,30,70,0)");
    ctx.fillStyle = under;
    ctx.fillRect(0, dadoTop + size * 0.33, w, 16);
    // Veladura de sol: el zócalo es fondo, no puede gritar más que el tablero.
    const veil = ctx.createLinearGradient(0, dadoTop, w, h);
    veil.addColorStop(0, "rgba(255,246,224,0.58)");
    veil.addColorStop(1, "rgba(214,198,172,0.52)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, dadoTop, w, h - dadoTop);

    // Piso de barro cocido, con las juntas en fuga.
    const fy = h - floorH;
    const clay = ctx.createLinearGradient(0, fy, 0, h);
    clay.addColorStop(0, "#9c5a3a");
    clay.addColorStop(1, "#c98055");
    ctx.fillStyle = clay;
    ctx.fillRect(0, fy, w, floorH);
    const slab = 120;
    for (let i = -14; i < 15 + w / slab; i++) {
      const top = w / 2 + (i - w / slab / 2) * slab * 0.72;
      const bottom = w / 2 + (i - w / slab / 2) * slab;
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(top, fy);
        ctx.lineTo(top + slab * 0.72, fy);
        ctx.lineTo(bottom + slab, h);
        ctx.lineTo(bottom, h);
        ctx.fillStyle = `rgba(255,214,170,${0.05 + rand() * 0.1})`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(top, fy);
      ctx.lineTo(bottom, h);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(70,32,18,0.38)";
      ctx.stroke();
    }
    const foot = ctx.createLinearGradient(0, fy - 10, 0, fy + 18);
    foot.addColorStop(0, "rgba(40,20,20,0)");
    foot.addColorStop(0.36, "rgba(40,20,20,0.42)");
    foot.addColorStop(1, "rgba(40,20,20,0)");
    ctx.fillStyle = foot;
    ctx.fillRect(0, fy - 10, w, 28);

    // Sol de la mañana, de arriba a la izquierda.
    const sun = ctx.createRadialGradient(w * 0.12, -h * 0.15, 0, w * 0.12, -h * 0.15, Math.max(w, h) * 1.1);
    sun.addColorStop(0, "rgba(255,244,206,0.75)");
    sun.addColorStop(0.45, "rgba(255,244,206,0.12)");
    sun.addColorStop(1, "rgba(92,84,120,0.20)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
  }

  /**
   * Sombra de la parra. Se pinta la silueta opaca (las hojas que se pisan no suman
   * oscuridad: es una sola sombra) y se pasa por `shadowBlur`, que desenfoca en todos los
   * navegadores; `ctx.filter` no existe en los Safari viejos.
   */
  private drawShade(w: number, h: number): void {
    const k = 0.5;
    const W = Math.ceil(w * 1.2 * k);
    const H = Math.ceil(h * 1.2 * k);
    const shape = document.createElement("canvas");
    shape.width = this.shade.width = W;
    shape.height = this.shade.height = H;
    const ctx = shape.getContext("2d")!;
    const rand = rng(1301);
    const u = Math.min(Math.max(W * 0.55, H * 0.55), 430);
    ctx.fillStyle = ctx.strokeStyle = "#000";
    ctx.lineCap = "round";
    const branch = (x: number, y: number, a: number, len: number, leaves: number): void => {
      const parts = 18;
      let px = x;
      let py = y;
      for (let i = 0; i < parts; i++) {
        a += (rand() - 0.5) * 0.4;
        const nx = px + Math.cos(a) * (len / parts);
        const ny = py + Math.sin(a) * (len / parts);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.lineWidth = u * 0.014 * (1 - i / parts) + 1;
        ctx.stroke();
        px = nx;
        py = ny;
        for (let j = 0; j < leaves; j++) {
          if (rand() > 0.72) continue;
          const r = u * (0.035 + rand() * 0.028) * (1 - (i / parts) * 0.35);
          const side = a + (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 0.6);
          const d = r * (0.9 + rand() * 0.9);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(side) * d, py + Math.sin(side) * d);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          vineLeaf(ctx, px + Math.cos(side) * d, py + Math.sin(side) * d, r, side);
        }
      }
    };
    branch(W * 0.02, -H * 0.02, 0.22, u * 1.0, 2);
    branch(W * 0.04, H * 0.0, 1.05, u * 0.9, 2);
    branch(W * 1.02, H * 0.0, 2.75, u * 0.9, 2);
    branch(W * 0.98, -H * 0.02, 1.75, u * 1.15, 2);

    const out = this.shade.getContext("2d")!;
    const far = W * 2;
    out.shadowColor = "rgb(88,92,146)";
    out.shadowBlur = 5;
    out.shadowOffsetX = far;
    out.drawImage(shape, -far, 0);
  }
}

/** Marco de madera encerada con ingletes y cantoneras de bronce. */
export function paintFrame(canvas: HTMLCanvasElement, px: number, edge: number): void {
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const rand = rng(4242);
  const lights = ["#b98046", "#96602f", "#7c4c24", "#a8713b"];
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(px / 2, px / 2);
    ctx.rotate((side * Math.PI) / 2);
    ctx.translate(-px / 2, -px / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(px, 0);
    ctx.lineTo(px - edge, edge);
    ctx.lineTo(edge, edge);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = lights[side];
    ctx.fillRect(0, 0, px, edge);
    for (let i = 0; i < 26; i++) {
      const y = rand() * edge;
      const amp = rand() * edge * 0.08;
      const ph = rand() * TAU;
      ctx.beginPath();
      for (let x = 0; x <= px; x += px / 24) ctx.lineTo(x, y + Math.sin(ph + (x / px) * 7) * amp);
      ctx.lineWidth = 0.5 + rand() * edge * 0.07;
      ctx.strokeStyle = rand() > 0.4 ? "rgba(58,28,8,0.24)" : "rgba(255,206,140,0.16)";
      ctx.stroke();
    }
    // Perfil: lomo redondeado con la cera brillando arriba.
    const prof = ctx.createLinearGradient(0, 0, 0, edge);
    const lit = side === 0 || side === 3;
    prof.addColorStop(0, `rgba(255,232,188,${lit ? 0.55 : 0.12})`);
    prof.addColorStop(0.22, "rgba(255,232,188,0.10)");
    prof.addColorStop(0.7, "rgba(40,16,2,0.10)");
    prof.addColorStop(1, `rgba(30,12,2,${lit ? 0.5 : 0.62})`);
    ctx.fillStyle = prof;
    ctx.fillRect(0, 0, px, edge);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(edge, edge);
    ctx.lineWidth = Math.max(1, edge * 0.06);
    ctx.strokeStyle = "rgba(34,14,4,0.55)";
    ctx.stroke();
    ctx.restore();
  }
  // Clavos de bronce.
  for (const [x, y] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
    const cx = x > 0 ? edge * x : px + edge * x;
    const cy = y > 0 ? edge * y : px + edge * y;
    const r = edge * 0.19;
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 0, cx, cy, r);
    g.addColorStop(0, "#fff0bd");
    g.addColorStop(0.45, "#d0a044");
    g.addColorStop(1, "#6d4712");
    ctx.beginPath();
    ctx.arc(cx + r * 0.18, cy + r * 0.25, r * 1.12, 0, TAU);
    ctx.fillStyle = "rgba(30,12,2,0.45)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

/** Mezcla peinada con llana: lo que se ve en el hueco y en las juntas. */
export function paintMortar(canvas: HTMLCanvasElement, px: number, n: number): void {
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const rand = rng(909);
  ctx.fillStyle = "#a59a86";
  ctx.fillRect(0, 0, px, px);
  const step = px / n / 9;
  for (let y = -px; y < px * 1.2; y += step) {
    for (const [off, color, width] of [[0, "rgba(58,48,36,0.42)", 0.42], [step * 0.42, "rgba(236,226,204,0.42)", 0.3]] as const) {
      ctx.beginPath();
      for (let x = 0; x <= px; x += px / 40) ctx.lineTo(x, y + off + x * 0.22 + Math.sin(x / (px * 0.07) + y * 0.02) * step * 0.22);
      ctx.lineWidth = step * width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,250,236,0.18)" : "rgba(40,32,22,0.16)";
    const r = (rand() * px) / 320 + 0.4;
    ctx.fillRect(rand() * px, rand() * px, r, r);
  }
}
