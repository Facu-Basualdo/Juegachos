import {
  ASSEMBLE_TIME, BALL_RADIUS, BALL_SPEED_INITIAL, BALL_SPEED_MAX, BALL_SPEED_PER_WAVE, CAPSULE_CHANCE,
  CAPSULE_DROUGHT, CAPSULE_H, CAPSULE_SPEED, CAPSULE_W, CANDLE_LAST_WAVE, CELL_H, CELL_W, CHAIN_MAX, CLEAR_TIME, COLS,
  FEW_LEFT, FUSE_TIME, GRID_TOP, LIVES, LOOP_BOUNCES, LOOP_BREAK_BOUNCES, MAGNET_HOLD, MAX_BALLS, MAX_CAPSULES,
  MIN_VERTICAL, PADDLE_HEIGHT, PADDLE_MAX_ANGLE, PADDLE_MIN_ANGLE, PADDLE_SHRINK_PER_WAVE, PADDLE_WIDE_FACTOR,
  PADDLE_WIDTH, PADDLE_WIDTH_MIN, PADDLE_Y, PLAYER_SPEED, POINTS_CAPSULE, POINTS_CRACK, POINTS_IRON, POINTS_PANE,
  POINTS_ROUNDEL, POINTS_THICK, POINTS_WAVE, POWER_TIME, POWER_WEIGHT, RALLY_SPEED_MAX, RALLY_SPEED_PER_HIT, ROWS,
  SERVE_AUTO, SLOW_FACTOR, STALL_ASSIST, STALL_CRACK, STEP, VIEW_HEIGHT, VIEW_WIDTH, type PowerId,
} from "../constants";
import { FormationDeck, IRON, PANE, ROUNDEL, THICK, type Block } from "./formations";
import { Rng } from "./rng";

export interface Ball {
  x: number;
  y: number;
  /** Posicion del paso anterior, para interpolar al dibujar. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Segundos que le quedan pegada a la barra; 0 = volando. */
  held: number;
  /** Donde esta apoyada, respecto del centro de la barra. */
  offset: number;
  /** Golpes a vidrio desde el ultimo toque de barra: es el multiplicador. */
  chain: number;
  /** Rebotes en pared o hierro sin tocar barra ni vidrio (antibucle). */
  idle: number;
}

export interface Capsule {
  x: number;
  y: number;
  py: number;
  power: PowerId;
}

interface Fuse {
  cell: number;
  t: number;
  ball: Ball | null;
}

/** Lo que el juego necesita saber para dibujar, sonar y contar. Coordenadas de cancha. */
export interface WorldEvents {
  onBreak(cell: number, block: Block, points: number, mult: number, hitX: number, hitY: number): void;
  onCrack(cell: number, block: Block, points: number, mult: number, hitX: number, hitY: number): void;
  onExplode(cell: number): void;
  onIron(x: number, y: number): void;
  onWall(x: number, y: number): void;
  onPaddle(x: number, force: number, caught: boolean): void;
  onCapsule(power: PowerId, x: number, y: number): void;
  onPower(power: PowerId, x: number): void;
  onBallLost(x: number, last: boolean): void;
  onWaveClear(wave: number, points: number): void;
  onWave(wave: number): void;
  onOver(): void;
}

export type Phase = "play" | "clear" | "assemble" | "over";

const POWERS = Object.keys(POWER_TIME) as PowerId[];
export const TIMED: PowerId[] = POWERS.filter((p) => POWER_TIME[p] > 0);

/** Centro de una celda de la grilla. */
export const cellX = (cell: number): number => (cell % COLS) * CELL_W + CELL_W / 2;
export const cellY = (cell: number): number => GRID_TOP + Math.floor(cell / COLS) * CELL_H + CELL_H / 2;

/**
 * La partida entera, sin DOM ni dibujo. Avanza de a pasos fijos de `STEP`: con la misma
 * semilla y los mismos movimientos da el mismo resultado a 30 o a 165 Hz.
 */
export class World {
  readonly blocks: (Block | null)[] = new Array(COLS * ROWS).fill(null);
  readonly balls: Ball[] = [];
  readonly capsules: Capsule[] = [];
  /** Segundos restantes de cada mejora con duracion. */
  readonly powers: Record<PowerId, number> = { wide: 0, multi: 0, magnet: 0, pierce: 0, slow: 0, candle: 0 };

  phase: Phase = "assemble";
  phaseTime = 0;
  time = 0;
  score = 0;
  wave = 0;
  lives = LIVES;
  /** Vidrios que faltan (las rejas no cuentan). */
  remaining = 0;
  bestChain = 0;
  paddleX = VIEW_WIDTH / 2;
  paddleW = PADDLE_WIDTH;
  /** -1, 0 o 1: teclado. */
  moveDir = 0;
  /** Cambia cada vez que se toca la grilla, para redibujar solo cuando hace falta. */
  revision = 0;

  private readonly rng: Rng;
  private readonly deck: FormationDeck;
  private readonly fuses: Fuse[] = [];
  private readonly ev: WorldEvents;
  private rally = 0;
  private slow = 1;
  private drought = 0;
  private sinceHit = 0;
  private lastPower: PowerId | null = null;

  constructor(seed: number, events: WorldEvents) {
    this.ev = events;
    this.rng = new Rng(seed);
    this.deck = new FormationDeck(this.rng);
    this.nextWave();
  }

  // ---- Controles ----

  /** Mouse o dedo: la barra va directo. */
  setPaddle(x: number): void {
    this.paddleX = clamp(x, this.paddleW / 2, VIEW_WIDTH - this.paddleW / 2);
  }

  /** Suelta la pelota apoyada en la barra. */
  release(): void {
    if (this.phase === "play") for (const b of this.balls) if (b.held > 0) this.launch(b);
    // Apurado mientras se arma el vitral: sale apenas termina.
    if (this.phase === "assemble") for (const b of this.balls) b.held = STEP;
  }

  get holding(): boolean {
    return this.balls.some((b) => b.held > 0);
  }

  /** Mayor cadena viva, la que muestra el HUD. */
  get chain(): number {
    let best = 0;
    for (const b of this.balls) if (b.chain > best) best = b.chain;
    return best;
  }

  get speed(): number {
    const base = BALL_SPEED_INITIAL + BALL_SPEED_PER_WAVE * (this.wave - 1);
    return Math.min(BALL_SPEED_MAX, base + this.rally) * this.slow;
  }

  // ---- Paso ----

  step(): void {
    if (this.phase === "over") return;
    this.time += STEP;
    this.phaseTime += STEP;
    this.movePaddle();
    this.stepCapsules();

    if (this.phase === "clear") {
      this.stepHeld();
      if (this.phaseTime >= CLEAR_TIME) this.nextWave();
      return;
    }
    if (this.phase === "assemble") {
      this.stepHeld();
      if (this.phaseTime >= ASSEMBLE_TIME) this.phase = "play";
      return;
    }

    this.stepPowers();
    this.stepFuses();
    this.stepStall();
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      this.stepBall(b);
      if (b.y - BALL_RADIUS > VIEW_HEIGHT + 20) {
        this.balls.splice(i, 1);
        if (this.loseBall(b)) return;
      }
    }
    if (this.remaining <= 0 && this.fuses.length === 0) this.clearWave();
  }

  /** Durante la cuenta regresiva: se puede acomodar la barra, pero nada mas corre. */
  warmUp(): void {
    if (this.phase === "assemble") this.step();
    else {
      this.movePaddle();
      this.stepHeld();
    }
  }

  private movePaddle(): void {
    const base = Math.max(PADDLE_WIDTH_MIN, PADDLE_WIDTH - PADDLE_SHRINK_PER_WAVE * (this.wave - 1));
    const target = base * (this.powers.wide > 0 ? PADDLE_WIDE_FACTOR : 1);
    this.paddleW += (target - this.paddleW) * (1 - Math.exp(-14 * STEP));
    this.setPaddle(this.paddleX + this.moveDir * PLAYER_SPEED * STEP);
  }

  private stepHeld(): void {
    for (const b of this.balls) this.rest(b);
  }

  private stepPowers(): void {
    // Con la pelota apoyada no corre el reloj: soltarla tarde no regala la mejora.
    const waiting = this.balls.every((b) => b.held > 0);
    if (!waiting) for (const p of TIMED) this.powers[p] = Math.max(0, this.powers[p] - STEP);
    const target = this.powers.slow > 0 ? SLOW_FACTOR : 1;
    this.slow += (target - this.slow) * (1 - Math.exp(-4 * STEP));
  }

  private stepFuses(): void {
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i];
      f.t -= STEP;
      if (f.t > 0) continue;
      this.fuses.splice(i, 1);
      this.explode(f.cell, f.ball);
    }
  }

  /** Si hace rato que no se rompe nada, una pieza cede sola: ningun vitral se traba. */
  private stepStall(): void {
    this.sinceHit += STEP;
    if (this.sinceHit < STALL_CRACK * this.stallScale) return;
    this.sinceHit = STALL_ASSIST * this.stallScale;
    let pick = -1;
    for (let i = this.blocks.length - 1; i >= 0 && pick < 0; i--) {
      const b = this.blocks[i];
      if (b && b.kind !== IRON) pick = i;
    }
    if (pick >= 0) this.damage(pick, 9, null, cellX(pick), cellY(pick));
  }

  private get stallScale(): number {
    return this.remaining <= FEW_LEFT ? 0.5 : 1;
  }

  private stepCapsules(): void {
    for (let i = this.capsules.length - 1; i >= 0; i--) {
      const c = this.capsules[i];
      c.py = c.y;
      c.y += CAPSULE_SPEED * STEP;
      const caught =
        Math.abs(c.y - (PADDLE_Y + PADDLE_HEIGHT / 2)) < (CAPSULE_H + PADDLE_HEIGHT) / 2 &&
        Math.abs(c.x - this.paddleX) < (CAPSULE_W + this.paddleW) / 2;
      if (caught) {
        this.capsules.splice(i, 1);
        this.score += POINTS_CAPSULE;
        this.applyPower(c.power);
        this.ev.onPower(c.power, c.x);
      } else if (c.y - CAPSULE_H > VIEW_HEIGHT) this.capsules.splice(i, 1);
    }
  }

  // ---- Pelota ----

  private rest(b: Ball): void {
    b.px = b.x;
    b.py = b.y;
    b.offset = clamp(b.offset, -this.paddleW / 2, this.paddleW / 2);
    b.x = clamp(this.paddleX + b.offset, BALL_RADIUS, VIEW_WIDTH - BALL_RADIUS);
    b.y = PADDLE_Y - BALL_RADIUS - 0.5;
  }

  private stepBall(b: Ball): void {
    if (b.held > 0) {
      this.rest(b);
      b.held -= STEP;
      if (b.held <= 0) this.launch(b);
      return;
    }
    b.px = b.x;
    b.py = b.y;
    // La velocidad se renormaliza siempre: la rapidez la manda la oleada, no el ultimo rebote.
    const k = this.speed / (Math.hypot(b.vx, b.vy) || 1);
    b.vx *= k;
    b.vy *= k;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;

    this.hitWalls(b);
    this.hitBlocks(b);
    this.hitPaddle(b);
  }

  private hitWalls(b: Ball): void {
    let hit = false;
    if (b.x < BALL_RADIUS) {
      b.x = BALL_RADIUS;
      hit = b.vx < 0;
      b.vx = Math.abs(b.vx);
    } else if (b.x > VIEW_WIDTH - BALL_RADIUS) {
      b.x = VIEW_WIDTH - BALL_RADIUS;
      hit = b.vx > 0;
      b.vx = -Math.abs(b.vx);
    }
    if (b.y < BALL_RADIUS) {
      b.y = BALL_RADIUS;
      hit = hit || b.vy < 0;
      b.vy = Math.abs(b.vy);
    }
    if (!hit) return;
    this.ev.onWall(b.x, b.y);
    this.idleBounce(b);
  }

  /** Rebote que no cuenta: cuida el angulo y corta los bucles. */
  private idleBounce(b: Ball): void {
    b.idle++;
    if (b.idle >= LOOP_BOUNCES && (b.idle - LOOP_BOUNCES) % 4 === 0) {
      rotate(b, this.rng.range(0.18, 0.42) * this.rng.sign());
    }
    this.keepVertical(b);
  }

  private keepVertical(b: Ball): void {
    const v = Math.hypot(b.vx, b.vy);
    const min = MIN_VERTICAL * v;
    if (Math.abs(b.vy) >= min) return;
    b.vy = b.vy < 0 ? -min : min;
    b.vx = Math.sign(b.vx || 1) * Math.sqrt(v * v - min * min);
  }

  /**
   * Choca con la pieza mas penetrada entre las que toca. Elegir la mas profunda es lo que
   * evita el rebote falso en la junta de dos piezas vecinas: la que esta de frente siempre
   * gana a la esquina de la de al lado.
   */
  private hitBlocks(b: Ball): void {
    const c0 = Math.max(0, Math.floor((b.x - BALL_RADIUS) / CELL_W));
    const c1 = Math.min(COLS - 1, Math.floor((b.x + BALL_RADIUS) / CELL_W));
    const r0 = Math.max(0, Math.floor((b.y - BALL_RADIUS - GRID_TOP) / CELL_H));
    const r1 = Math.min(ROWS - 1, Math.floor((b.y + BALL_RADIUS - GRID_TOP) / CELL_H));
    const pierce = this.powers.pierce > 0;
    // La caja es la celda entera: sin rendija entre vecinas no hay esquina falsa en la junta.
    const hw = CELL_W / 2;
    const hh = CELL_H / 2;

    let best = -1;
    let depth = 0;
    let nx = 0;
    let ny = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell = r * COLS + c;
        const block = this.blocks[cell];
        if (!block) continue;
        const dx = b.x - cellX(cell);
        const dy = b.y - cellY(cell);
        const qx = dx - clamp(dx, -hw, hw);
        const qy = dy - clamp(dy, -hh, hh);
        const d = Math.hypot(qx, qy);
        if (d >= BALL_RADIUS) continue;
        if (pierce && block.kind !== IRON) {
          this.damage(cell, 9, b, b.x, b.y);
          continue;
        }
        let pen: number;
        let ax: number;
        let ay: number;
        if (d > 0.0001) {
          pen = BALL_RADIUS - d;
          ax = qx / d;
          ay = qy / d;
        } else {
          // Centro adentro de la pieza: sale por el lado mas cercano.
          const ox = hw - Math.abs(dx);
          const oy = hh - Math.abs(dy);
          pen = BALL_RADIUS + Math.min(ox, oy);
          ax = ox < oy ? Math.sign(dx) || 1 : 0;
          ay = ox < oy ? 0 : Math.sign(dy) || 1;
        }
        if (pen > depth) {
          depth = pen;
          best = cell;
          nx = ax;
          ny = ay;
        }
      }
    }
    if (best < 0) return;

    b.x += nx * depth;
    b.y += ny * depth;
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return;
    b.vx -= 2 * vn * nx;
    b.vy -= 2 * vn * ny;
    const hx = b.x - nx * BALL_RADIUS;
    const hy = b.y - ny * BALL_RADIUS;
    if (this.blocks[best]!.kind === IRON) {
      this.idleBounce(b);
      if (b.idle >= LOOP_BREAK_BOUNCES) this.damage(best, 9, b, hx, hy);
      else this.ev.onIron(hx, hy);
    } else {
      this.keepVertical(b);
      this.damage(best, 1, b, hx, hy);
    }
  }

  private hitPaddle(b: Ball): void {
    if (b.vy <= 0) return;
    if (b.y + BALL_RADIUS < PADDLE_Y || b.y > PADDLE_Y + PADDLE_HEIGHT) return;
    const half = this.paddleW / 2;
    if (Math.abs(b.x - this.paddleX) > half + BALL_RADIUS * 0.8) return;

    const rel = clamp((b.x - this.paddleX) / half, -1, 1);
    b.y = PADDLE_Y - BALL_RADIUS;
    b.chain = 0;
    b.idle = 0;
    this.rally = Math.min(RALLY_SPEED_MAX, this.rally + RALLY_SPEED_PER_HIT);
    const caught = this.powers.magnet > 0;
    this.ev.onPaddle(b.x, Math.abs(rel), caught);
    if (caught) {
      b.held = MAGNET_HOLD;
      b.offset = b.x - this.paddleX;
      return;
    }
    this.aim(b, rel, b.vx);
  }

  private launch(b: Ball): void {
    b.held = 0;
    this.aim(b, clamp(b.offset / (this.paddleW / 2), -1, 1), b.offset || this.rng.sign());
  }

  /** Sale de la barra segun donde pego: al centro casi derecho, a la punta bien abierto. */
  private aim(b: Ball, rel: number, drift: number): void {
    let angle = rel * PADDLE_MAX_ANGLE;
    if (this.sinceHit > STALL_ASSIST * this.stallScale) angle = this.assist(b, angle);
    if (Math.abs(angle) < PADDLE_MIN_ANGLE) angle = (Math.sign(angle) || Math.sign(drift) || 1) * PADDLE_MIN_ANGLE;
    b.vx = Math.sin(angle) * this.speed;
    b.vy = -Math.cos(angle) * this.speed;
  }

  /** Hace rato que no se rompe nada: corrige el tiro hacia el vidrio mas parecido al que se apunto. */
  private assist(b: Ball, angle: number): number {
    let best = angle;
    let diff = 0.7;
    for (let i = 0; i < this.blocks.length; i++) {
      const block = this.blocks[i];
      if (!block || block.kind === IRON) continue;
      const a = Math.atan2(cellX(i) - b.x, b.y - cellY(i));
      if (Math.abs(a - angle) < diff) {
        diff = Math.abs(a - angle);
        best = a;
      }
    }
    return best;
  }

  /** Devuelve true si termino la partida. */
  private loseBall(b: Ball): boolean {
    const last = this.balls.length === 0;
    this.ev.onBallLost(b.x, last);
    if (!last) return false;
    this.lives--;
    if (this.lives <= 0) {
      this.phase = "over";
      this.ev.onOver();
      return true;
    }
    for (const p of TIMED) this.powers[p] = 0;
    this.capsules.length = 0;
    this.rally = 0;
    this.serve();
    return false;
  }

  private serve(): void {
    this.balls.length = 0;
    const b: Ball = {
      x: this.paddleX, y: PADDLE_Y - BALL_RADIUS, px: 0, py: 0, vx: 0, vy: -1,
      held: SERVE_AUTO, offset: this.rng.range(8, 20) * this.rng.sign(), chain: 0, idle: 0,
    };
    this.rest(b);
    this.rest(b);
    this.balls.push(b);
  }

  // ---- Vidrio ----

  private damage(cell: number, amount: number, ball: Ball | null, x: number, y: number): void {
    const block = this.blocks[cell];
    if (!block) return;
    this.sinceHit = 0;
    let mult = 1;
    if (ball) {
      ball.idle = 0;
      ball.chain++;
      mult = Math.min(CHAIN_MAX, ball.chain);
      if (ball.chain > this.bestChain) this.bestChain = ball.chain;
    }
    block.hp -= amount;
    this.revision++;
    if (block.hp > 0) {
      const points = POINTS_CRACK * mult;
      this.score += points;
      this.ev.onCrack(cell, block, points, mult, x, y);
      return;
    }
    const base =
      block.kind === THICK ? POINTS_THICK : block.kind === ROUNDEL ? POINTS_ROUNDEL : block.kind === IRON ? POINTS_IRON : POINTS_PANE;
    const points = base * mult;
    this.score += points;
    this.blocks[cell] = null;
    if (block.kind !== IRON) this.remaining--;
    if (block.kind === ROUNDEL) this.fuses.push({ cell, t: FUSE_TIME, ball });
    this.ev.onBreak(cell, block, points, mult, x, y);
    this.maybeDrop(cell);
  }

  private explode(cell: number, ball: Ball | null): void {
    this.ev.onExplode(cell);
    const c = cell % COLS;
    const r = Math.floor(cell / COLS);
    const live = ball && this.balls.includes(ball) ? ball : null;
    for (let rr = Math.max(0, r - 1); rr <= Math.min(ROWS - 1, r + 1); rr++) {
      for (let cc = Math.max(0, c - 1); cc <= Math.min(COLS - 1, c + 1); cc++) {
        const i = rr * COLS + cc;
        if (this.blocks[i]) this.damage(i, 9, live, cellX(i), cellY(i));
      }
    }
  }

  private maybeDrop(cell: number): void {
    this.drought++;
    if (this.remaining <= 0 || this.capsules.length >= MAX_CAPSULES) return;
    if (this.drought < CAPSULE_DROUGHT && this.rng.next() >= CAPSULE_CHANCE) return;
    // Dos roturas juntas no tiran dos capsulas encimadas.
    if (this.capsules.some((o) => Math.abs(o.x - cellX(cell)) < CAPSULE_W + 8 && Math.abs(o.y - cellY(cell)) < CAPSULE_H + 12)) return;
    this.drought = 0;
    const power = this.pickPower();
    this.capsules.push({ x: cellX(cell), y: cellY(cell), py: cellY(cell), power });
    this.ev.onCapsule(power, cellX(cell), cellY(cell));
  }

  private pickPower(): PowerId {
    let total = 0;
    const weight = (p: PowerId): number =>
      p === this.lastPower || (p === "candle" && (this.lives >= LIVES || this.wave > CANDLE_LAST_WAVE)) || (p === "multi" && this.balls.length >= MAX_BALLS)
        ? 0
        : POWER_WEIGHT[p];
    for (const p of POWERS) total += weight(p);
    let roll = this.rng.next() * total;
    let pick: PowerId = "wide";
    for (const p of POWERS) {
      const w = weight(p);
      if (w <= 0) continue;
      pick = p;
      roll -= w;
      if (roll < 0) break;
    }
    this.lastPower = pick;
    return pick;
  }

  private applyPower(power: PowerId): void {
    if (POWER_TIME[power] > 0) this.powers[power] = POWER_TIME[power];
    if (power === "candle") this.lives = Math.min(LIVES, this.lives + 1);
    if (power === "multi") this.split();
  }

  /** Cada pelota se abre en tres, hasta el tope. */
  private split(): void {
    const n = this.balls.length;
    for (const turn of [0.32, -0.32]) {
      for (let i = 0; i < n && this.balls.length < MAX_BALLS; i++) {
        const src = this.balls[i];
        const b: Ball = { ...src, chain: 0, idle: 0, held: 0 };
        if (src.held > 0) this.launch(b);
        rotate(b, turn);
        this.keepVertical(b);
        this.balls.push(b);
      }
    }
  }

  // ---- Oleadas ----

  private clearWave(): void {
    const points = POINTS_WAVE + 50 * (this.wave - 1);
    this.score += points;
    this.phase = "clear";
    this.phaseTime = 0;
    this.ev.onWaveClear(this.wave, points);
    this.balls.length = 0;
    this.fuses.length = 0;
    this.blocks.fill(null);
    this.revision++;
  }

  private nextWave(): void {
    this.wave++;
    this.deck.deal(this.wave, this.blocks);
    this.remaining = 0;
    for (const b of this.blocks) if (b && b.kind !== IRON) this.remaining++;
    this.revision++;
    this.rally = 0;
    this.sinceHit = 0;
    this.phase = "assemble";
    this.phaseTime = 0;
    this.serve();
    this.ev.onWave(this.wave);
  }
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function rotate(b: Ball, angle: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const { vx, vy } = b;
  b.vx = vx * c - vy * s;
  b.vy = vx * s + vy * c;
}

export { IRON, PANE, ROUNDEL, THICK };
