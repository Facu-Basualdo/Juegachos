import { BANDS } from "./bands";
import { BLOCK_HEIGHT, PAUSE_HOLD } from "./constants";
import { Camera, type FrameArea } from "./Camera";
import { Effects } from "./Effects";
import { legTime } from "./motion";
import { Tower, type Block, type DropOutcome, type MovingBlock } from "./Tower";
import { drawBlock } from "./art/BlockArt";
import { ALL_SPRITES } from "./art/layout";
import { PaperStock, type SpriteDef } from "./art/paper";
import { BLOCK_PAPERS, clip, goldStar, paperPlane, partyBalloon, pennant, plinth } from "./art/props";
import { Scenery } from "./art/Scenery";

const H = BLOCK_HEIGHT;
/** Cuanto flota el bloque que cruza sobre la torre, y cuanto tarda en caer al soltarlo. */
const HOVER = 15;
const FALL_TIME = 0.075;
const GROW_TIME = 0.34;
const MAX_PIXEL_RATIO = 2;
const FONT = '"Trebuchet MS", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const TAG_FONT = `700 16px ${FONT}`;
/** Espera entre el error y el retroceso de la camara. */
const REVEAL_AFTER = 0.55;

/** Dibuja la partida completa sobre el canvas y maneja todo lo que es solo visual. */
export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly camera = new Camera();
  private readonly stock = new PaperStock();
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly scenery = new Scenery(this.stock, this.calm);
  private readonly effects = new Effects(this.calm);
  private pxPerUnit = 1;
  private deadFor = -1;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    container.append(this.canvas);
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;
    this.resize();
    this.camera.reset();
    this.stock.prepare([...BLOCK_PAPERS[0], plinth, ...ALL_SPRITES, ...BLOCK_PAPERS.flat(), goldStar, clip, partyBalloon, paperPlane, pennant]);
  }

  resize(): void {
    const dpr = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const resting = this.camera.y <= this.camera.restY + 1;
    this.camera.resize(w, h);
    if (resting) this.camera.reset();
    this.pxPerUnit = this.camera.unit * dpr;
    this.stock.setScale(this.pxPerUnit);
  }

  /** Torre nueva: la camara vuelve a la vereda. */
  reset(): void {
    this.camera.reset();
    this.effects.clear();
    this.deadFor = -1;
  }

  /** Reaccion visual a cada bloque soltado. */
  onDrop(r: DropOutcome, streak: number): void {
    const hit = this.calm ? 0.25 : 1;
    if (r.cut) this.effects.cutOff(r.cut, r.kind === "miss");
    if (r.kind === "miss") {
      this.deadFor = 0;
      if (!this.calm) this.camera.rattle(5);
      return;
    }
    const b = r.block!;
    this.camera.punch((r.kind === "perfect" ? 120 : 150) * hit);
    this.effects.dust(b.x, b.width, b.floor);
    if (r.kind === "perfect") {
      this.effects.confetti(b.x, b.width, b.floor, streak);
      const text = r.grown > 0.5 ? `¡Perfecto x${streak}! Crece` : streak > 1 ? `¡Perfecto x${streak}!` : "¡Perfecto!";
      this.effects.tag(text, b.x + b.width / 2, b.floor - 1.6, true);
    }
  }

  update(tower: Tower, dt: number, area: FrameArea | null): void {
    this.stock.work();
    this.scenery.update(dt);
    this.effects.update(dt);
    const top = tower.top;
    if (this.deadFor >= 0) {
      this.deadFor += dt;
      if (area && this.deadFor > REVEAL_AFTER) {
        this.camera.reveal(top.floor, area, dt);
        return;
      }
    }
    this.camera.follow(top.floor + 1, top.x + top.width / 2, dt);
  }

  draw(tower: Tower, recordFloor: number): void {
    const { ctx, camera: cam } = this;
    ctx.setTransform(this.pxPerUnit, 0, 0, this.pxPerUnit, 0, 0);
    ctx.globalAlpha = 1;
    this.scenery.drawBack(ctx, cam);
    if (this.deadFor > REVEAL_AFTER) this.drawMilestones(tower);
    else if (recordFloor > 2) this.drawRecord(recordFloor);
    this.drawTower(tower);
    if (tower.moving) this.drawMoving(tower, tower.moving);
    this.effects.drawPieces(ctx, cam, this.stock);
    this.effects.drawBits(ctx, cam);
    this.scenery.drawFront(ctx, cam);
    this.effects.drawTags(ctx, cam, TAG_FONT);
  }

  private drawTower(tower: Tower): void {
    const { ctx, camera: cam } = this;
    const z = cam.zoom;
    const detail = z > 0.5;
    const first = Math.max(0, Math.floor(cam.floorAt(cam.viewH)) - 1);
    // Sombra de la torre sobre el decorado: una sola hoja por detras.
    ctx.fillStyle = "rgba(24, 14, 44, 0.17)";
    for (let i = first; i < tower.blocks.length; i++) {
      const b = tower.blocks[i];
      if (tower.clock - b.at < FALL_TIME) continue;
      ctx.fillRect(cam.screenX(b.x + 7, 1, z), cam.screenY((b.floor + 1) * H - 6, 1, z), b.width * z, H * z + 0.6);
    }
    for (let i = first; i < tower.blocks.length; i++) this.drawPlaced(tower, tower.blocks[i], i > 0 ? tower.blocks[i - 1] : null, detail);

    if (this.deadFor > REVEAL_AFTER) {
      const top = tower.top;
      const s = Math.max(z, 0.55);
      this.sprite(pennant, cam.screenX(top.x + top.width / 2, 1, z), cam.screenY((top.floor + 1) * H, 1, z), s * Math.min(1, (this.deadFor - REVEAL_AFTER) * 2), 0, false);
    }
  }

  private drawPlaced(tower: Tower, b: Block, below: Block | null, detail: boolean): void {
    const { ctx, camera: cam } = this;
    const z = cam.zoom;
    const age = tower.clock - b.at;
    let lift = 0;
    let squash = 1;
    if (age < FALL_TIME) {
      const k = age / FALL_TIME;
      lift = HOVER * (1 - k * k);
    } else if (age < 0.6) {
      const t = age - FALL_TIME;
      squash = 1 - 0.2 * Math.exp(-13 * t) * Math.cos(t * 30);
    }
    let x = b.x;
    let w = b.width;
    if (b.grownL + b.grownR > 0 && age < GROW_TIME) {
      const k = 1 - Math.pow(1 - age / GROW_TIME, 3);
      x += b.grownL * (1 - k);
      w -= (b.grownL + b.grownR) * (1 - k);
    }
    ctx.save();
    ctx.translate(cam.screenX(x, 1, z), cam.screenY(b.floor * H + lift, 1, z));
    ctx.scale(z, z * squash);
    ctx.translate(0, -H);
    drawBlock(ctx, this.stock, b.floor, x, w, b.tornL, b.tornR, detail);
    ctx.restore();

    // Sombra de este bloque sobre la cara del de abajo.
    if (below && lift === 0) {
      const l = Math.max(x, below.x);
      const r = Math.min(x + w, below.x + below.width);
      const y = cam.screenY(b.floor * H, 1, z);
      ctx.fillStyle = "rgba(24, 14, 44, 0.2)";
      ctx.fillRect(cam.screenX(l, 1, z), y, (r - l) * z, 3 * z);
      ctx.fillStyle = "rgba(24, 14, 44, 0.1)";
      ctx.fillRect(cam.screenX(l, 1, z), y + 3 * z, (r - l) * z, 4 * z);
    }
    if (b.perfect && w > 22) {
      const k = Math.min(1, Math.max(0, (age - FALL_TIME) / 0.22));
      const pop = k < 1 ? k * (1 + Math.sin(k * Math.PI) * 0.9) : 1;
      this.sprite(goldStar, cam.screenX(x + w / 2, 1, z), cam.screenY(b.floor * H + H * 0.57, 1, z), z * pop, 0, false);
    }
  }

  private drawMoving(tower: Tower, m: MovingBlock): void {
    const { ctx, camera: cam } = this;
    const z = cam.zoom;
    const x = tower.movingX();
    const top = tower.top;
    // Sombra proyectada sobre el bloque de arriba: muestra donde va a caer.
    const l = Math.max(x, top.x);
    const r = Math.min(x + m.width, top.x + top.width);
    if (r > l) {
      const y = cam.screenY(m.floor * H, 1, z);
      ctx.fillStyle = "rgba(24, 14, 44, 0.26)";
      ctx.fillRect(cam.screenX(l, 1, z), y, (r - l) * z, 5 * z);
    }
    const dir = tower.movingDirection();
    // Con broches, tiembla justo antes de arrancar: avisa que se viene el cruce.
    let shiver = 0;
    if (m.motion.kind === "pause" && dir === 0) {
      const local = (m.t - 0.2) % legTime(m.motion);
      if (local > PAUSE_HOLD * 0.45) shiver = Math.sin(m.t * 70) * 1.3;
    }
    const sx = cam.screenX(x + shiver, 1, z);
    const sy = cam.screenY((m.floor + 1) * H + HOVER, 1, z);
    ctx.fillStyle = "rgba(24, 14, 44, 0.13)";
    ctx.fillRect(sx + 10 * z, sy + 15 * z, m.width * z, H * z);
    ctx.fillStyle = "rgba(24, 14, 44, 0.16)";
    ctx.fillRect(sx + 5 * z, sy + 8 * z, m.width * z, H * z);
    const mid = sx + (m.width / 2) * z;
    if (m.motion.kind === "swing") this.sprite(partyBalloon, mid, sy + 2 * z, z, -dir * 0.12, false);
    if (m.motion.kind === "dart") this.sprite(paperPlane, mid, sy - 14 * z, z, 0, dir < 0);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(z, z);
    drawBlock(ctx, this.stock, m.floor, m.homeX, m.width, false, false, true);
    ctx.restore();
    if (m.motion.kind === "pause") {
      const gap = Math.max(0, Math.min(40, m.width / 2 - 14));
      this.sprite(clip, mid - gap * z, sy, z, -0.06, false);
      this.sprite(clip, mid + gap * z, sy, z, 0.06, false);
    }
  }

  /** Hilo con etiqueta a la altura del mejor piso propio. */
  private drawRecord(floor: number): void {
    const { ctx, camera: cam } = this;
    const y = cam.screenY((floor + 1) * H, 1, cam.zoom);
    if (y < -30 || y > cam.viewH + 30) return;
    ctx.fillStyle = "rgba(58, 43, 69, 0.55)";
    for (let x = 0; x < cam.viewW; x += 15) ctx.fillRect(x, y - 0.8, 8, 1.6);
    this.label("Tu récord", cam.cx + 168, y, 13, "center");
  }

  /** En la lamina final: por donde paso la torre. */
  private drawMilestones(tower: Tower): void {
    const { ctx, camera: cam } = this;
    const fade = Math.min(1, Math.max(0, (this.deadFor - REVEAL_AFTER - 0.9) * 1.6));
    if (fade <= 0) return;
    ctx.globalAlpha = fade;
    let lastY = Infinity;
    for (const band of BANDS) {
      if (band.from > tower.floors) break;
      const y = cam.screenY(band.from * H, 1, cam.zoom);
      if (lastY - y < 21) continue;
      lastY = y;
      const block = tower.blocks[band.from];
      const edge = cam.screenX(block.x, 1, cam.zoom) - 5;
      const from = Math.min(edge - 16, cam.cx - 60 * cam.zoom - 44);
      ctx.fillStyle = "#fff6e2";
      ctx.fillRect(from, y - 0.8, edge - from, 1.6);
      this.label(band.name, from, y, 12, "right");
    }
    ctx.globalAlpha = 1;
  }

  private label(text: string, x: number, y: number, size: number, align: "center" | "right"): void {
    const { ctx } = this;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const w = ctx.measureText(text).width + size * 1.3;
    const cx = align === "center" ? x : x - w / 2;
    ctx.fillStyle = "rgba(24, 14, 44, 0.22)";
    ctx.fillRect(cx - w / 2 + 2, y - size * 0.8 + 3, w, size * 1.6);
    ctx.fillStyle = "#fff6e2";
    ctx.fillRect(cx - w / 2, y - size * 0.8, w, size * 1.6);
    ctx.fillStyle = "#3a2b45";
    ctx.fillText(text, cx, y + 0.5);
  }

  private sprite(def: SpriteDef, x: number, y: number, s: number, rot: number, flip: boolean): void {
    if (s <= 0) return;
    const { ctx } = this;
    const sprite = this.stock.get(def);
    ctx.save();
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate(rot);
    ctx.scale(flip ? -s : s, s);
    ctx.drawImage(sprite.img, sprite.x, sprite.y, sprite.w, sprite.h);
    ctx.restore();
  }
}
