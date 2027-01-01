import {
  CanvasTexture, CustomBlending, DataTexture, GLSL3, InstancedBufferAttribute, LinearFilter, Mesh, NearestFilter, NoBlending,
  OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, RawShaderMaterial, Scene, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
  HalfFloatType, type IUniform,
} from "three";
import {
  BALL_RADIUS, CAPSULE_H, CAPSULE_W, COLS, PADDLE_HEIGHT, PADDLE_MAX_ANGLE, PADDLE_Y, ROWS, VIEW_WIDTH,
} from "../constants";
import { IRON, ROUNDEL, THICK, type Block } from "../sim/formations";
import { cellX, cellY, type Ball, type World } from "../sim/World";
import { buildAtlas, type Atlas } from "./atlas";
import { Effects, type Rgb } from "./Effects";
import { computeLayout, type Layout } from "./layout";
import { quadGeometry } from "./quad";
import {
  BLOCK_FRAG, BLOCK_VERT, FULL_VERT, LIGHT_FRAG, PADDLE_FRAG, PADDLE_VERT, SPRITE_FRAG, SPRITE_VERT, WALL_FRAG,
} from "./shaders";
import { SpriteBatch } from "./SpriteBatch";
import { themeFor, type Theme } from "./themes";
import { paintWall } from "./wall";

const WARM: Rgb = [1, 0.9, 0.68];
const COLD: Rgb = [0.62, 0.84, 1];
const FIRE: Rgb = [1, 0.5, 0.16];
/** Separacion entre puntos de la estela, en unidades de cancha. */
const TRAIL_STEP = 7;
const LIGHT_SCALE = 1 / 2.2;

/**
 * Dibuja la partida. Cuatro pasadas: luz (chica), muro, piezas + barra, sprites. Las
 * piezas solo se vuelven a subir a la placa cuando cambia la grilla.
 */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  layout: Layout = computeLayout(1, 1);
  private readonly gl: WebGLRenderer;
  private readonly camera = new OrthographicCamera();
  private readonly scene = new Scene();
  private readonly lightScene = new Scene();
  private readonly lightTarget = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly wallCanvas = document.createElement("canvas");
  private wallTexture = new CanvasTexture(this.wallCanvas);
  private readonly atlas: Atlas = buildAtlas();
  readonly fx = new Effects(this.atlas);
  private readonly sprites: SpriteBatch;
  private readonly blocks: Mesh;
  private readonly iCell = new InstancedBufferAttribute(new Float32Array(COLS * ROWS * 3), 3);
  private readonly iTint = new InstancedBufferAttribute(new Float32Array(COLS * ROWS * 3), 3);
  private readonly iData = new InstancedBufferAttribute(new Float32Array(COLS * ROWS * 4), 4);
  private readonly hitAt = new Float32Array(COLS * ROWS).fill(-9);
  private readonly gridData = new Uint8Array(COLS * ROWS * 4);
  private readonly grid = new DataTexture(this.gridData, COLS, ROWS);
  private readonly gridSoft = new DataTexture(this.gridData, COLS, ROWS);
  private readonly lights = [new Vector4(), new Vector4(), new Vector4(), new Vector4()];
  private readonly flashes = [new Vector4(), new Vector4()];
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly trails = new WeakMap<Ball, { x: number; y: number }>();
  private readonly u: Record<string, IUniform>;
  private theme: Theme = themeFor(1);
  private revision = -1;
  private world: World | null = null;
  private time = 0;
  private shake = 0;
  private flood = 0;
  private pulse = 0;
  private dim = 1;
  private nextFlash = 0;

  constructor(container: HTMLElement) {
    this.gl = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
    this.gl.autoClear = false;
    this.canvas = this.gl.domElement;
    this.canvas.className = "game-canvas";
    container.append(this.canvas);

    this.grid.magFilter = this.grid.minFilter = NearestFilter;
    this.gridSoft.magFilter = this.gridSoft.minFilter = LinearFilter;
    this.setupWallTexture();

    this.u = {
      uView: { value: new Vector4() }, uRect: { value: new Vector4() }, uPxSize: { value: 1 }, uTime: { value: 0 },
      uLights: { value: this.lights }, uFlash: { value: this.flashes }, uGrid: { value: this.grid }, uGridSoft: { value: this.gridSoft },
      uSun: { value: 0.3 }, uFlood: { value: 0 }, uWall: { value: this.wallTexture }, uLight: { value: this.lightTarget.texture },
      uPx: { value: new Vector2() }, uStone: { value: new Vector3(1, 1, 1) }, uDim: { value: 1 }, uAssemble: { value: 1 },
      uPaddle: { value: new Vector4(VIEW_WIDTH / 2, PADDLE_Y, 100, PADDLE_HEIGHT) }, uPulse: { value: 0 }, uMagnet: { value: 0 }, uBlink: { value: 0 },
      uAtlas: { value: this.atlas.texture },
    };
    const mat = (vertexShader: string, fragmentShader: string, blend: boolean): RawShaderMaterial =>
      new RawShaderMaterial({
        glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: this.u, depthTest: false, depthWrite: false, transparent: blend,
        ...(blend ? { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } : { blending: NoBlending }),
      });
    const quad = (m: RawShaderMaterial, order: number): Mesh => {
      const mesh = new Mesh(quadGeometry(), m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      return mesh;
    };

    this.lightScene.add(quad(mat(FULL_VERT, LIGHT_FRAG, false), 0));
    const wall = quad(mat(FULL_VERT, WALL_FRAG, true), 0);
    this.blocks = quad(mat(BLOCK_VERT, BLOCK_FRAG, true), 1);
    // El espejado vertical de la vista da vuelta las caras: se dibujan las dos.
    const paddle = quad(mat(PADDLE_VERT, PADDLE_FRAG, true), 2);
    this.sprites = new SpriteBatch(mat(SPRITE_VERT, SPRITE_FRAG, true), 720);
    this.sprites.mesh.renderOrder = 3;
    for (const m of [this.blocks, paddle, this.sprites.mesh]) (m.material as RawShaderMaterial).side = 2;
    const g = this.blocks.geometry;
    g.setAttribute("iCell", this.iCell);
    g.setAttribute("iTint", this.iTint);
    g.setAttribute("iData", this.iData);
    this.scene.add(wall, this.blocks, paddle, this.sprites.mesh);
  }

  private setupWallTexture(): void {
    this.wallTexture.minFilter = LinearFilter;
    this.wallTexture.generateMipmaps = false;
  }

  resize(w: number, h: number): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h);
    this.layout = computeLayout(w, h);
    paintWall(this.wallCanvas, this.layout, Math.min(1.5, dpr));
    // Textura nueva: three no deja cambiarle el tamano a una ya subida.
    this.wallTexture.dispose();
    this.wallTexture = new CanvasTexture(this.wallCanvas);
    this.setupWallTexture();
    this.u.uWall.value = this.wallTexture;
    const lw = Math.ceil(w * LIGHT_SCALE);
    const lh = Math.ceil(h * LIGHT_SCALE);
    this.lightTarget.setSize(lw, lh);
    this.u.uPx.value.set(0.8 / lw, 0.8 / lh);
    const { s, ox, oy } = this.layout;
    this.u.uRect.value.set(-ox / s, -oy / s, w / s, h / s);
    this.u.uPxSize.value = 0.75 / (s * dpr);
  }

  setWorld(world: World): void {
    this.world = world;
    this.revision = -1;
    this.hitAt.fill(-9);
    this.fx.clear();
    this.flood = 0;
    this.shake = 0;
    for (const f of this.flashes) f.z = 0;
  }

  // ---- Avisos de la partida ----

  private tint(block: Block): Rgb {
    return block.kind === ROUNDEL ? FIRE : block.kind === IRON ? [0.35, 0.35, 0.4] : this.theme.glass[block.tone];
  }

  broke(cell: number, block: Block, hitX: number, hitY: number): void {
    this.fx.shatter(cellX(cell), cellY(cell), hitX, hitY, this.tint(block), block.kind === THICK ? 15 : 10);
  }

  cracked(cell: number, block: Block, x: number, y: number): void {
    this.hitAt[cell] = this.time;
    this.fx.spark(x, y, this.tint(block), 5);
  }

  exploded(cell: number): void {
    const x = cellX(cell);
    const y = cellY(cell);
    this.fx.blast(x, y);
    this.flashes[this.nextFlash].set(x, y, this.calm.matches ? 0.5 : 2.2, 260);
    this.nextFlash = (this.nextFlash + 1) % this.flashes.length;
    if (!this.calm.matches) this.shake = Math.min(1, this.shake + 0.7);
  }

  waveCleared(): void {
    this.flood = this.calm.matches ? 0.25 : 1;
  }

  paddleHit(x: number): void {
    this.pulse = 1;
    this.fx.ring(x, PADDLE_Y, 14, 130, 0.25, WARM, 0.5);
  }

  // ---- Cuadro ----

  /** `alpha` = fraccion del paso fijo ya transcurrida, para interpolar la pelota. */
  render(dt: number, alpha: number): void {
    const w = this.world;
    if (!w) return;
    this.time += dt;
    const { u } = this;
    this.theme = themeFor(w.wave);
    u.uTime.value = this.time;

    const ease = (k: number): number => 1 - Math.exp(-k * dt);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.pulse -= this.pulse * ease(9);
    this.flood -= this.flood * ease(3.2);
    this.dim += ((w.phase === "over" ? 0.5 : 1) - this.dim) * ease(2.5);
    for (const f of this.flashes) f.z -= f.z * ease(7);
    const stone = u.uStone.value as Vector3;
    const k = ease(2.5);
    stone.x += (this.theme.stone[0] - stone.x) * k;
    stone.y += (this.theme.stone[1] - stone.y) * k;
    stone.z += (this.theme.stone[2] - stone.z) * k;
    u.uDim.value = this.dim;
    u.uFlood.value = this.flood * 0.5;
    u.uPulse.value = this.pulse;
    u.uMagnet.value = w.powers.magnet > 0 ? 1 : 0;
    u.uBlink.value = ending(w.powers.wide, this.time) || ending(w.powers.magnet, this.time) ? 1 : 0;
    u.uAssemble.value = w.phase === "assemble" ? w.phaseTime / 0.9 : 1;
    (u.uPaddle.value as Vector4).set(w.paddleX, PADDLE_Y + PADDLE_HEIGHT / 2, w.paddleW, PADDLE_HEIGHT);
    this.updateView();
    if (this.revision !== w.revision) this.uploadBlocks(w);
    this.updateLights(w, alpha);

    this.fx.update(dt);
    this.sprites.begin();
    this.fx.draw(this.sprites);
    this.drawCapsules(w, alpha);
    this.drawBalls(w, alpha);
    this.fx.drawLabels(this.sprites);
    this.sprites.end();

    this.gl.setRenderTarget(this.lightTarget);
    this.gl.render(this.lightScene, this.camera);
    this.gl.setRenderTarget(null);
    this.gl.render(this.scene, this.camera);
  }

  private updateView(): void {
    const { s, ox, oy, w, h } = this.layout;
    const a = this.shake * this.shake * 7;
    const sx = Math.sin(this.time * 71) * a;
    const sy = Math.cos(this.time * 57) * a;
    (this.u.uView.value as Vector4).set((2 * s) / w, (2 * s) / h, ((ox + sx) * 2) / w - 1, 1 - ((oy + sy) * 2) / h);
  }

  private uploadBlocks(w: World): void {
    this.revision = w.revision;
    let n = 0;
    const cell = this.iCell.array as Float32Array;
    const tint = this.iTint.array as Float32Array;
    const data = this.iData.array as Float32Array;
    for (let i = 0; i < w.blocks.length; i++) {
      const b = w.blocks[i];
      const g = i * 4;
      if (!b) {
        this.gridData[g] = this.gridData[g + 1] = this.gridData[g + 2] = this.gridData[g + 3] = 0;
        this.hitAt[i] = -9;
        continue;
      }
      const c = b.kind === ROUNDEL ? this.theme.glass[2] : this.theme.glass[b.tone];
      cell[n * 3] = cellX(i);
      cell[n * 3 + 1] = cellY(i);
      cell[n * 3 + 2] = b.kind;
      tint[n * 3] = c[0];
      tint[n * 3 + 1] = c[1];
      tint[n * 3 + 2] = c[2];
      data[n * 4] = b.seed * 0.5 + ((i * 0.137) % 0.5);
      data[n * 4 + 1] = b.maxHp - b.hp;
      data[n * 4 + 2] = this.hitAt[i];
      data[n * 4 + 3] = b.maxHp;
      n++;
      const t = b.kind === ROUNDEL ? FIRE : b.kind === IRON ? [0, 0, 0] : c;
      this.gridData[g] = t[0] * 255;
      this.gridData[g + 1] = t[1] * 255;
      this.gridData[g + 2] = t[2] * 255;
      this.gridData[g + 3] = 255;
    }
    (this.blocks.geometry as ReturnType<typeof quadGeometry>).instanceCount = n;
    this.blocks.visible = n > 0;
    this.iCell.needsUpdate = this.iTint.needsUpdate = this.iData.needsUpdate = true;
    this.grid.needsUpdate = this.gridSoft.needsUpdate = true;
  }

  private updateLights(w: World, alpha: number): void {
    const n = Math.min(this.lights.length, w.balls.length);
    const warm = w.powers.pierce > 0 ? 1 : w.powers.slow > 0 ? 0 : 0.42;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      if (i >= n) {
        l.set(0, 0, 0, 0);
        continue;
      }
      const b = w.balls[i];
      l.set(b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, n > 2 ? 0.62 : n > 1 ? 0.8 : 1, warm);
    }
  }

  private drawCapsules(w: World, alpha: number): void {
    for (const c of w.capsules) {
      const y = c.py + (c.y - c.py) * alpha;
      const sway = Math.sin(this.time * 5 + c.x) * 0.1;
      this.sprites.add(this.atlas.glow, c.x, y, 110, 84, 0, 1, 0.88, 0.6, 0.35, 1);
      this.sprites.add(this.atlas.capsule[c.power], c.x, y, CAPSULE_W + 6, CAPSULE_H + 6, sway, 1, 1, 1, 1, 0);
    }
  }

  private drawBalls(w: World, alpha: number): void {
    const pierce = w.powers.pierce > 0;
    const c = pierce ? FIRE : w.powers.slow > 0 ? COLD : WARM;
    for (const b of w.balls) {
      const x = b.px + (b.x - b.px) * alpha;
      const y = b.py + (b.y - b.py) * alpha;
      this.leaveTrail(b, x, y, c, pierce);
      if (b.held > 0) this.drawAim(w, b, x, y);
      const beat = 1 + Math.sin(this.time * 9) * 0.05;
      this.sprites.add(this.atlas.glow, x, y, 92 * beat, 92 * beat, 0, c[0], c[1], c[2], 0.75, 1);
      this.sprites.add(this.atlas.flare, x, y, 84, 84, 0.3, c[0], c[1], c[2], 0.5, 1);
      if (pierce) {
        // Punta de lanza: se distingue por forma, no solo por color.
        const a = Math.atan2(b.vy, b.vx);
        this.sprites.add(this.atlas.core, x, y, BALL_RADIUS * 4.6, BALL_RADIUS * 1.5, a, 1, 0.75, 0.3, 1, 0.4);
      }
      const d = BALL_RADIUS * 2.5;
      this.sprites.add(this.atlas.core, x, y, d, d, 0, 1, 0.98, 0.92, 1, 0);
      if (w.powers.slow > 0) this.sprites.add(this.atlas.ring, x, y, 30, 30, 0, 0.6, 0.85, 1, 0.9, 1);
    }
  }

  private leaveTrail(b: Ball, x: number, y: number, c: Rgb, pierce: boolean): void {
    let t = this.trails.get(b);
    if (!t) {
      t = { x, y };
      this.trails.set(b, t);
    }
    const d = Math.hypot(x - t.x, y - t.y);
    if (b.held > 0 || d > 160) {
      t.x = x;
      t.y = y;
      return;
    }
    const n = Math.floor(d / TRAIL_STEP);
    if (n === 0) return;
    const ux = ((x - t.x) / d) * TRAIL_STEP;
    const uy = ((y - t.y) / d) * TRAIL_STEP;
    for (let i = 0; i < n; i++) {
      t.x += ux;
      t.y += uy;
      this.fx.trail(t.x, t.y, pierce ? 34 : 22, c, pierce ? 0.5 : 0.32, pierce ? 0.22 : 0.15);
    }
  }

  /** Con la pelota apoyada, una hilera de puntos dice para donde va a salir. */
  private drawAim(w: World, b: Ball, x: number, y: number): void {
    const a = Math.max(-1, Math.min(1, b.offset / (w.paddleW / 2))) * PADDLE_MAX_ANGLE;
    for (let i = 1; i <= 9; i++) {
      const d = i * 20 + ((this.time * 40) % 20);
      this.sprites.add(this.atlas.core, x + Math.sin(a) * d, y - Math.cos(a) * d, 5, 5, 0, 1, 0.92, 0.72, 0.8 * (1 - i / 10), 0.5);
    }
  }
}

/** Parpadeo de aviso en los ultimos segundos de una mejora. */
function ending(left: number, time: number): boolean {
  return left > 0 && left < 3 && Math.sin(time * 16) > 0;
}

