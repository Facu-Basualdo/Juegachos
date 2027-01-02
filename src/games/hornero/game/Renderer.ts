import { BAKE_TIME, COLS, ROWS, TRAP_TIME } from "./constants";
import { buildBlocks, C, drawBird, drawFoe, drawFood, drawPower, type Blocks } from "./Sprites";
import { at, FLOOR, MUD, STONE, WATER, type GameEvent, type Walker, type World } from "./World";

const TAU = Math.PI * 2;
const MAX_PARTS = 260;

interface Part {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  size: number;
  color: string;
}

interface Label {
  x: number;
  y: number;
  t: number;
  text: string;
  color: string;
  size: number;
}

export interface Ghost {
  name: string;
  x: number;
  y: number;
  dir: number;
  walk: number;
  moving: boolean;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Dibuja el patio en un canvas 2D. El piso y los bloques se pintan una sola vez por
 * tamaño; por cuadro solo se copian, y se trazan los personajes. Las filas se dibujan
 * de arriba a abajo, asi los bloques tapan los pies del que pasa por detras.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private readonly ground = document.createElement("canvas");
  private readonly dark = document.createElement("canvas");
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private blocks!: Blocks;
  private dpr = 1;
  /** Celda en px de canvas y esquina del tablero. */
  private s = 32;
  private bx = 0;
  private by = 0;
  private groundKey = "";
  private parts: Part[] = [];
  private labels: Label[] = [];
  private shake = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  /** Devuelve donde quedo el tablero en px de CSS, para acomodar el HUD. */
  resize(inset: Insets): { bottom: number; center: number } {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const aw = w - inset.left - inset.right;
    const ah = h - inset.top - inset.bottom;
    // 0.7 celdas de margen para el cerco.
    const css = Math.min(aw / (COLS + 0.7), ah / (ROWS + 0.9), 58);
    this.s = Math.max(10, Math.floor(css * this.dpr));
    this.bx = Math.round((inset.left + aw / 2) * this.dpr - (this.s * COLS) / 2);
    this.by = Math.round((inset.top + ah / 2) * this.dpr - (this.s * (ROWS - 0.2)) / 2);
    this.blocks = buildBlocks(this.s);
    this.dark.width = Math.ceil(this.canvas.width / 6);
    this.dark.height = Math.ceil(this.canvas.height / 6);
    this.groundKey = "";
    return {
      bottom: (this.by + this.s * (ROWS + 0.35)) / this.dpr,
      center: (this.bx + (this.s * COLS) / 2) / this.dpr,
    };
  }

  reset(): void {
    this.parts = [];
    this.labels = [];
    this.shake = 0;
  }

  // ---------- Efectos ----------

  handle(e: GameEvent, world: World): void {
    switch (e.t) {
      case "build":
        this.burst(e.x, e.y, 3, C.freshTop, 1.6);
        break;
      case "break":
        this.burst(e.x, e.y, 8, e.baked ? C.bakedTop : C.freshTop, 3);
        break;
      case "splat":
        this.burst(e.x, e.y, 7, "#fff3cf", 2.4);
        this.kick(0.12);
        break;
      case "eat":
        this.burst(e.x, e.y, 5, "#ffd76a", 2);
        if (e.pts > 0) this.label(e.x, e.y, `${e.pts}`, e.mult > 1 ? "#ffd04a" : "#fffaf0", 0.42 + e.mult * 0.05);
        break;
      case "trap":
        this.burst(e.x, e.y, 18, C.bakedTop, 3.6);
        this.label(e.x, e.y, `¡HORNEADO! ${e.pts}`, "#ffb35c", 0.6);
        this.kick(0.18);
        break;
      case "power":
        this.burst(e.x, e.y, 16, "#ffe07a", 3.4);
        this.label(e.x, e.y, e.kind === "mate" ? "¡MATE!" : "¡SIESTA!", "#ffe07a", 0.65);
        break;
      case "die":
        this.burst(e.x, e.y, 22, C.scarf[e.bird], 4);
        this.burst(e.x, e.y, 14, C.rufous, 4);
        this.kick(0.35);
        break;
      case "wave":
        for (const f of world.foods) this.burst(f.px, f.py, 2, "#fff3cf", 1.4);
        break;
      default:
        break;
    }
  }

  private kick(amount: number): void {
    if (!this.calm) this.shake = Math.max(this.shake, amount);
  }

  private burst(x: number, y: number, n: number, color: string, force: number): void {
    for (let i = 0; i < n && this.parts.length < MAX_PARTS; i++) {
      const a = Math.random() * TAU;
      const v = force * (0.3 + Math.random() * 0.7);
      this.parts.push({
        x: x + (Math.random() - 0.5) * 0.5,
        y: y + (Math.random() - 0.5) * 0.4,
        z: 0.2,
        vx: Math.cos(a) * v * 0.6,
        vy: Math.sin(a) * v * 0.4,
        vz: 1.5 + Math.random() * force,
        t: 0,
        life: 0.35 + Math.random() * 0.35,
        size: 0.05 + Math.random() * 0.08,
        color,
      });
    }
  }

  private label(x: number, y: number, text: string, color: string, size: number): void {
    this.labels.push({ x, y, t: 0, text, color, size });
    if (this.labels.length > 14) this.labels.shift();
  }

  // ---------- Cuadro ----------

  draw(world: World, alpha: number, dt: number, time: number, ghosts: Ghost[], iris: number): void {
    const c = this.ctx;
    const key = `${world.def.name}:${world.level}:${this.s}:${this.canvas.width}x${this.canvas.height}`;
    if (key !== this.groundKey) {
      this.groundKey = key;
      this.paintGround(world);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.ground, 0, 0);
    this.shake = Math.max(0, this.shake - dt);
    const k = this.shake * this.s * 0.35;
    c.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    this.drawWater(world, time);
    this.drawRows(world, alpha, time, ghosts);
    this.drawFlyers(world, alpha, time);
    this.drawNames(world, alpha, time);
    this.drawParts(dt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.drawSky(world, alpha);
    this.drawLabels(dt);
    if (iris < 1) this.drawIris(world, alpha, iris);
  }

  /** Lleva el origen a los pies de alguien parado en (x, y), en unidades de celda. */
  private place(x: number, y: number, foot = 0.26): void {
    this.ctx.translate(this.bx + (x + 0.5) * this.s, this.by + (y + 0.5 + foot) * this.s);
    this.ctx.scale(this.s, this.s);
  }

  private drawWater(world: World, time: number): void {
    const c = this.ctx;
    const s = this.s;
    c.strokeStyle = "rgba(255,255,255,.5)";
    c.lineWidth = s * 0.05;
    c.lineCap = "round";
    c.beginPath();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (world.cells[at(x, y)] !== WATER || (x * 3 + y * 5) % 4 > 1) continue;
        const o = Math.sin(time * 1.3 + x * 1.7 + y) * 0.13;
        const px = this.bx + (x + 0.5 + o) * s;
        const py = this.by + (y + 0.5) * s;
        c.moveTo(px - s * 0.16, py);
        c.quadraticCurveTo(px, py - s * 0.08, px + s * 0.16, py);
      }
    }
    c.stroke();
    c.lineCap = "butt";
  }

  private drawRows(world: World, alpha: number, time: number, ghosts: Ghost[]): void {
    const c = this.ctx;
    const { s, bx, by } = this;
    const lift = this.blocks.lift;
    const rows: { y: number; z: number; draw: () => void }[] = [];
    const add = (w: Walker, z: number, draw: (x: number, y: number) => void) => {
      const x = w.ox + (w.px - w.ox) * alpha;
      const y = w.oy + (w.py - w.oy) * alpha;
      rows.push({ y: Math.round(y), z: y + z, draw: () => draw(x, y) });
    };

    for (const f of world.foods) {
      add(f, -0.2, (x, y) => {
        const pop = Math.min(1, Math.max(0, (world.time - f.born) * 5));
        if (pop <= 0) return;
        const buried = !f.moving && world.cells[at(f.x, f.y)] === MUD;
        c.save();
        this.place(x, y, buried ? -0.02 : 0.2);
        c.scale(pop, pop);
        // Enterrada en el barro: asoma por arriba, apagada.
        if (buried) {
          c.globalAlpha = 0.62;
          c.scale(0.8, 0.8);
        }
        drawFood(c, f, time);
        c.restore();
      });
    }
    const pw = world.power;
    if (pw && (pw.t > 3 || pw.t % 0.3 > 0.12)) {
      rows.push({
        y: pw.y,
        z: pw.y - 0.1,
        draw: () => {
          c.save();
          this.place(pw.x, pw.y, world.cells[at(pw.x, pw.y)] === MUD ? 0 : 0.24);
          drawPower(c, pw.kind, time);
          c.restore();
        },
      });
    }
    for (const g of ghosts) {
      rows.push({
        y: Math.round(g.y),
        z: g.y - 0.05,
        draw: () => {
          c.save();
          c.globalAlpha = 0.42;
          this.place(g.x, g.y);
          drawBird(c, { ...world.birds[0], id: 1, dir: g.dir, walk: g.walk, peckT: 0 }, g.moving, time);
          c.restore();
          c.font = `800 ${Math.round(s * 0.3)}px "Baloo 2", sans-serif`;
          c.textAlign = "center";
          c.fillStyle = "rgba(58,33,21,.7)";
          c.fillText(g.name, bx + (g.x + 0.5) * s, by + (g.y - 0.2) * s);
        },
      });
    }
    for (const f of world.foes) {
      if (f.mode === "gone" || f.kind === "tordo" || f.kind === "lechuza") continue;
      add(f, 0.05, (x, y) => {
        c.save();
        this.place(x, y);
        this.spawnFx(f.mode === "spawn", f.modeT);
        const asleep = world.asleep(f);
        drawFoe(c, f, asleep, time);
        if (asleep) this.zzz(time + f.homeX);
        else if (f.mode === "wind" || (f.kind === "overo" && f.mode === "spawn" && f.modeT < 1.2)) this.bang();
        if (f.trapT > 0) this.meter(f.trapT / TRAP_TIME, "#ff8a3c");
        c.restore();
      });
    }
    for (const b of world.birds) {
      if (b.deadT > 0) continue;
      if (b.safeT > 0 && world.phase === "play" && b.safeT % 0.2 > 0.13) continue;
      add(b, 0.1, (x, y) => {
        c.save();
        this.place(x, y);
        if (b.mateT > 0) {
          c.fillStyle = `rgba(150, 214, 80, ${0.25 + Math.sin(time * 12) * 0.1})`;
          c.beginPath();
          c.ellipse(0, 0, 0.45, 0.22, 0, 0, TAU);
          c.fill();
        }
        drawBird(c, b, b.moving, time);
        c.restore();
      });
    }
    rows.sort((a, b) => a.z - b.z);

    for (let y = 0, k = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = at(x, y);
        const cell = world.cells[i];
        if (cell !== MUD && cell !== STONE) continue;
        const v = (x * 7 + y * 13) % 4;
        const px = bx + x * s;
        const py = by + y * s - lift;
        if (cell === STONE) {
          c.drawImage(this.blocks.stone[v], px, py);
          continue;
        }
        const age = world.age[i];
        if (age < 0.16) {
          // El bloque brota del piso con un rebote cortito.
          const t = age / 0.16;
          const h = 0.35 + 0.65 * t + Math.sin(t * Math.PI) * 0.22;
          c.drawImage(this.blocks.fresh[v], px, py + (s + lift) * (1 - h), s, (s + lift) * h);
          continue;
        }
        if (age < BAKE_TIME) {
          c.drawImage(this.blocks.fresh[v], px, py);
          c.globalAlpha = (age / BAKE_TIME) ** 2 * 0.85;
          c.drawImage(this.blocks.baked[v], px, py);
          c.globalAlpha = 1;
        } else c.drawImage(this.blocks.baked[v], px, py);
      }
      while (k < rows.length && rows[k].y <= y) rows[k++].draw();
      if (y === ROWS - 1) while (k < rows.length) rows[k++].draw();
    }
    // Rajaduras del bloque que esta rompiendo una comadreja.
    c.strokeStyle = C.ink;
    c.lineWidth = s * 0.06;
    for (const f of world.foes) {
      if (f.mode !== "dig") continue;
      const p = 1 - f.modeT / f.digTotal;
      const x = bx + (f.digX + 0.5) * s;
      const y = by + (f.digY + 0.5) * s - lift;
      c.beginPath();
      for (let a = 0; a < 4; a++) {
        const r = s * 0.42 * p;
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a * 1.6 + 0.4) * r * 0.5, y + Math.sin(a * 1.6 + 0.8) * r * 0.5);
        c.lineTo(x + Math.cos(a * 1.6 + 0.6) * r, y + Math.sin(a * 1.6 + 0.6) * r * 0.8);
      }
      c.stroke();
    }
  }

  /** Encima de todo, con el propio al final: amontonados, uno siempre se encuentra. */
  private drawNames(world: World, alpha: number, time: number): void {
    if (world.names.length === 0) return;
    const order = world.birds.filter((b) => b.deadT <= 0).sort((a, b) => Number(a.id === world.me) - Number(b.id === world.me));
    for (const b of order) this.nameTag(world, b.id, b.ox + (b.px - b.ox) * alpha, b.oy + (b.py - b.oy) * alpha, time);
  }

  /** Mapa compartido: nombre de cada uno, y una flecha roja sobre la presa de Don Overo. */
  private nameTag(world: World, id: number, x: number, y: number, time: number): void {
    const c = this.ctx;
    const s = this.s;
    const px = this.bx + (x + 0.5) * s;
    const py = this.by + (y - 0.32) * s;
    c.font = `800 ${Math.round(s * 0.3)}px "Baloo 2", sans-serif`;
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = s * 0.1;
    c.strokeStyle = C.ink;
    const name = id === world.me ? "VOS" : world.names[id];
    c.strokeText(name, px, py);
    c.fillStyle = id === world.me ? "#ffd04a" : "#fffaf0";
    c.fillText(name, px, py);
    if (id !== world.target) return;
    const top = py - s * (0.42 + Math.abs(Math.sin(time * 6)) * 0.12);
    c.beginPath();
    c.moveTo(px - s * 0.19, top - s * 0.24);
    c.lineTo(px + s * 0.19, top - s * 0.24);
    c.lineTo(px, top);
    c.closePath();
    c.lineWidth = s * 0.08;
    c.stroke();
    c.fillStyle = "#e8313f";
    c.fill();
  }

  private spawnFx(spawning: boolean, t: number): void {
    if (!spawning) return;
    this.ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 20);
  }

  private zzz(t: number): void {
    const c = this.ctx;
    const k = (t * 0.7) % 1;
    c.globalAlpha = 1 - k;
    c.font = "900 0.34px 'Baloo 2', sans-serif";
    c.fillStyle = "#3a2115";
    c.fillText("z", 0.2 + k * 0.15, -0.6 - k * 0.4);
    c.globalAlpha = 1;
  }

  private bang(): void {
    const c = this.ctx;
    c.fillStyle = "#d8344a";
    c.fillRect(-0.05, -1.12, 0.1, 0.24);
    c.fillRect(-0.05, -0.84, 0.1, 0.09);
  }

  private meter(p: number, color: string): void {
    const c = this.ctx;
    c.lineWidth = 0.1;
    c.strokeStyle = "rgba(58,33,21,.45)";
    c.beginPath();
    c.arc(0, -0.25, 0.5, 0, TAU);
    c.stroke();
    c.strokeStyle = color;
    c.beginPath();
    c.arc(0, -0.25, 0.5, -Math.PI / 2, -Math.PI / 2 + TAU * p);
    c.stroke();
  }

  private drawFlyers(world: World, alpha: number, time: number): void {
    const c = this.ctx;
    for (const f of world.foes) {
      if (f.kind !== "tordo" && f.kind !== "lechuza") continue;
      const x = f.ox + (f.px - f.ox) * alpha;
      const y = f.oy + (f.py - f.oy) * alpha;
      c.save();
      this.place(x, y);
      this.spawnFx(f.mode === "spawn", f.modeT);
      drawFoe(c, f, world.asleep(f), time);
      if (world.asleep(f)) this.zzz(time + f.homeX);
      c.restore();
    }
  }

  private drawParts(dt: number): void {
    const c = this.ctx;
    const s = this.s;
    let n = 0;
    for (const p of this.parts) {
      p.t += dt;
      if (p.t >= p.life) continue;
      p.vz -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      const r = p.size * s * (1 - (p.t / p.life) ** 3);
      c.fillStyle = p.color;
      c.fillRect(this.bx + (p.x + 0.5) * s - r, this.by + (p.y + 0.6 - p.z) * s - r, r * 2, r * 2);
      this.parts[n++] = p;
    }
    this.parts.length = n;
  }

  private drawLabels(dt: number): void {
    const c = this.ctx;
    const s = this.s;
    c.textAlign = "center";
    c.lineJoin = "round";
    this.labels = this.labels.filter((l) => (l.t += dt) < 0.9);
    for (const l of this.labels) {
      const pop = Math.min(1, l.t * 9);
      c.globalAlpha = Math.min(1, (0.9 - l.t) * 4);
      c.font = `800 ${Math.round(l.size * s * pop)}px "Baloo 2", sans-serif`;
      const half = c.measureText(l.text).width / 2 + 4;
      const x = Math.min(this.canvas.width - half, Math.max(half, this.bx + (l.x + 0.5) * s));
      const y = this.by + (l.y - 0.1 - l.t * 0.7) * s;
      c.lineWidth = s * 0.13;
      c.strokeStyle = C.ink;
      c.strokeText(l.text, x, y);
      c.fillStyle = l.color;
      c.fillText(l.text, x, y);
    }
    c.globalAlpha = 1;
  }

  /** Atardecer en los ultimos segundos y noche con un farol en cada hornero. */
  private drawSky(world: World, alpha: number): void {
    const c = this.ctx;
    const dusk = world.night ? 1 : Math.max(0, 1 - world.timeLeft / 20);
    if (dusk <= 0 || world.phase === "clear") return;
    if (!world.night) {
      c.fillStyle = `rgba(226, 92, 32, ${dusk * 0.26})`;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    const d = this.dark.getContext("2d")!;
    const k = this.dark.width / this.canvas.width;
    d.globalCompositeOperation = "source-over";
    d.clearRect(0, 0, this.dark.width, this.dark.height);
    d.fillStyle = "rgba(24, 22, 62, .72)";
    d.fillRect(0, 0, this.dark.width, this.dark.height);
    d.globalCompositeOperation = "destination-out";
    const light = (w: Walker, r: number) => {
      const x = (this.bx + (w.ox + (w.px - w.ox) * alpha + 0.5) * this.s) * k;
      const y = (this.by + (w.oy + (w.py - w.oy) * alpha + 0.4) * this.s) * k;
      const g = d.createRadialGradient(x, y, 0, x, y, r * this.s * k);
      g.addColorStop(0, "rgba(0,0,0,.95)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      d.fillStyle = g;
      d.fillRect(0, 0, this.dark.width, this.dark.height);
    };
    for (const b of world.birds) if (b.deadT <= 0) light(b, world.names.length && b.id !== world.me ? 2.2 : 4.2);
    for (const f of world.foes) if (f.kind === "lechuza") light(f, 2);
    c.drawImage(this.dark, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** La boca del horno: el patio se cierra y se abre en un arco alrededor del hornero. */
  private drawIris(world: World, alpha: number, k: number): void {
    const c = this.ctx;
    const b = world.birds[world.me] ?? world.birds[0];
    const x = this.bx + (b.ox + (b.px - b.ox) * alpha + 0.5) * this.s;
    const y = this.by + (b.oy + (b.py - b.oy) * alpha + 0.4) * this.s;
    const r = Math.max(0, k) * Math.hypot(this.canvas.width, this.canvas.height);
    c.beginPath();
    c.rect(0, 0, this.canvas.width, this.canvas.height);
    c.moveTo(x + r, y + r * 0.75);
    c.lineTo(x + r, y);
    c.arc(x, y, r, 0, Math.PI, true);
    c.lineTo(x - r, y + r * 0.75);
    c.closePath();
    c.fillStyle = "#6d2f17";
    c.fill("evenodd");
    c.strokeStyle = C.bakedTop;
    c.lineWidth = this.s * 0.35;
    c.stroke();
  }

  // ---------- Piso ----------

  private paintGround(world: World): void {
    const g = this.ground;
    g.width = this.canvas.width;
    g.height = this.canvas.height;
    const c = g.getContext("2d")!;
    const { s, bx, by } = this;
    let seed = world.level * 97 + 5;
    const rnd = () => {
      seed = (seed * 16807 + 11) % 2147483647;
      return seed / 2147483647;
    };
    c.fillStyle = C.grass;
    c.fillRect(0, 0, g.width, g.height);
    c.lineCap = "round";
    const tufts = Math.min(900, Math.round((g.width * g.height) / (s * s * 0.9)));
    for (let i = 0; i < tufts; i++) {
      const x = rnd() * g.width;
      const y = rnd() * g.height;
      c.strokeStyle = rnd() < 0.5 ? C.grass2 : "#97b95e";
      c.lineWidth = s * 0.06;
      c.beginPath();
      for (const o of [-0.1, 0, 0.1]) {
        c.moveTo(x + o * s * 0.6, y);
        c.lineTo(x + o * s * 1.6, y - s * (0.2 - Math.abs(o) * 0.6));
      }
      c.stroke();
      if (rnd() < 0.05) {
        c.fillStyle = rnd() < 0.5 ? "#fff3cf" : "#f3a3c4";
        for (let p = 0; p < 5; p++) {
          c.beginPath();
          c.arc(x + Math.cos((p * TAU) / 5) * s * 0.09, y + Math.sin((p * TAU) / 5) * s * 0.09, s * 0.06, 0, TAU);
          c.fill();
        }
      }
    }
    // Patio de tierra apisonada
    const m = s * 0.2;
    c.fillStyle = "rgba(58,33,21,.25)";
    c.beginPath();
    c.roundRect(bx - m, by - m + s * 0.12, COLS * s + m * 2, ROWS * s + m * 2, s * 0.4);
    c.fill();
    c.fillStyle = C.dirt;
    c.strokeStyle = C.ink;
    c.lineWidth = s * 0.07;
    c.beginPath();
    c.roundRect(bx - m, by - m, COLS * s + m * 2, ROWS * s + m * 2, s * 0.4);
    c.fill();
    c.stroke();
    c.save();
    c.clip();
    c.fillStyle = C.dirt2;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) c.fillRect(bx + x * s, by + y * s, s, s);
    for (let i = 0; i < 130; i++) {
      c.fillStyle = rnd() < 0.5 ? "rgba(166,112,58,.28)" : "rgba(255,246,220,.5)";
      c.beginPath();
      c.arc(bx + rnd() * COLS * s, by + rnd() * ROWS * s, s * (0.02 + rnd() * 0.04), 0, TAU);
      c.fill();
    }
    c.restore();
    // Charcos: cada celda se une con sus vecinas y las esquinas de afuera van redondas.
    const wet = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS && world.cells[at(x, y)] === WATER;
    for (const pass of [0, 1]) {
      const o = pass === 0 ? 0 : s * 0.09;
      c.fillStyle = pass === 0 ? "#b98a52" : C.water;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (!wet(x, y)) continue;
          const [n, e, so, w] = [wet(x, y - 1), wet(x + 1, y), wet(x, y + 1), wet(x - 1, y)];
          const r = s * 0.4;
          const l = w ? 0 : o;
          const t = n ? 0 : o;
          c.beginPath();
          c.roundRect(bx + x * s + l, by + y * s + t, s - l - (e ? 0 : o) + (e ? 0.5 : 0), s - t - (so ? 0 : o) + (so ? 0.5 : 0), [
            n || w ? 0 : r,
            n || e ? 0 : r,
            so || e ? 0 : r,
            so || w ? 0 : r,
          ]);
          c.fill();
        }
      }
    }
    // Sombras de las piedras y nidos
    c.fillStyle = "rgba(70,36,14,.16)";
    for (let i = 0; i < COLS * ROWS; i++) {
      if (world.cells[i] !== STONE) continue;
      c.beginPath();
      c.ellipse(bx + ((i % COLS) + 0.55) * s, by + (Math.floor(i / COLS) + 0.85) * s, s * 0.55, s * 0.25, 0, 0, TAU);
      c.fill();
    }
    for (const b of world.birds) {
      if (world.cells[at(b.homeX, b.homeY)] !== FLOOR) continue;
      const x = bx + (b.homeX + 0.5) * s;
      const y = by + (b.homeY + 0.62) * s;
      c.fillStyle = "#b98a52";
      c.beginPath();
      c.ellipse(x, y, s * 0.42, s * 0.27, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#8f6233";
      c.beginPath();
      c.ellipse(x, y, s * 0.27, s * 0.15, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "#e3b566";
      c.lineWidth = s * 0.05;
      for (let k = 0; k < 9; k++) {
        c.beginPath();
        c.ellipse(x, y, s * (0.3 + rnd() * 0.12), s * (0.18 + rnd() * 0.08), rnd() * 0.5 - 0.25, k * 0.7, k * 0.7 + 1.6);
        c.stroke();
      }
    }
  }
}
