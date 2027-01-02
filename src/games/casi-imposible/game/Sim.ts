import { COIN_R, PLAYER_HALF, SPEED, STEP } from "./constants";
import { type Level, type Pt, type Zone, ballAt, spawnOf, touches } from "./Level";

export interface SimEvents {
  died: boolean;
  /** Indices de monedas agarradas en este paso. */
  coins: number[];
  /** Zona nueva donde quedo guardado el avance (null si no cambio). */
  saved: Zone | null;
  cleared: boolean;
}

/**
 * Las reglas de un nivel, sin dibujo ni DOM: mover, chocar con las paredes, juntar
 * monedas, guardar en las zonas verdes, morir y ganar. Lo usan la partida y el
 * verificador de niveles, asi lo que el verificador resuelve es lo que se juega.
 */
export class Sim {
  x = 0;
  y = 0;
  /** Tiempo del nivel (s). NO se reinicia al morir: las bolitas siguen su ritmo. */
  t = 0;
  readonly level: Level;
  readonly taken: boolean[];
  /** Monedas que ya no se pierden al morir (se guardaron en una zona verde). */
  private readonly banked: boolean[];
  zone: Zone;
  readonly ballPos: Pt[];

  constructor(level: Level) {
    this.level = level;
    this.taken = level.coins.map(() => false);
    this.banked = level.coins.map(() => false);
    this.zone = level.start;
    this.ballPos = level.balls.map(() => ({ x: 0, y: 0 }));
    this.moveBalls();
    this.respawn();
  }

  get coinsLeft(): number {
    return this.taken.reduce((n, t) => n + (t ? 0 : 1), 0);
  }

  respawn(): void {
    const p = spawnOf(this.zone);
    this.x = p.x;
    this.y = p.y;
    for (let i = 0; i < this.taken.length; i++) this.taken[i] = this.banked[i];
  }

  /** Avanza solo el reloj y las bolitas (mientras el jugador esta muerto o festejando). */
  idle(): void {
    this.t += STEP;
    this.moveBalls();
  }

  /** Un paso con la direccion pedida; cada eje en [-1, 1]. */
  step(ix: number, iy: number): SimEvents {
    this.t += STEP;
    this.moveBalls();
    this.moveX(ix * SPEED * STEP);
    this.moveY(iy * SPEED * STEP);
    const ev: SimEvents = { died: false, coins: [], saved: null, cleared: false };

    const zone = this.level.zoneAt(this.x, this.y);
    // Las zonas verdes son refugio, como en el original: ahi adentro no se muere.
    if (!zone) {
      for (const b of this.ballPos) {
        if (touches(this.x, this.y, b.x, b.y)) {
          ev.died = true;
          return ev;
        }
      }
    }
    this.level.coins.forEach((c, i) => {
      if (this.taken[i]) return;
      const dx = Math.max(Math.abs(c.x - this.x) - PLAYER_HALF, 0);
      const dy = Math.max(Math.abs(c.y - this.y) - PLAYER_HALF, 0);
      if (dx * dx + dy * dy < COIN_R * COIN_R) {
        this.taken[i] = true;
        ev.coins.push(i);
      }
    });
    if (zone) {
      const fresh = this.taken.some((t, i) => t && !this.banked[i]);
      if (zone.kind === "G") {
        if (this.coinsLeft === 0) {
          ev.cleared = true;
          return ev;
        }
      } else if (zone !== this.zone || fresh) {
        this.zone = zone;
        this.taken.forEach((t, i) => (this.banked[i] = t));
        ev.saved = zone;
      }
    }
    return ev;
  }

  /** La misma partida con el mapa girado (el celu paso de vertical a horizontal). */
  flippedInto(level: Level): Sim {
    const s = new Sim(level);
    s.t = this.t;
    s.x = this.y;
    s.y = this.x;
    this.level.coins.forEach((c, i) => {
      const j = level.coins.findIndex((d) => d.x === c.y && d.y === c.x);
      s.taken[j] = this.taken[i];
      s.banked[j] = this.banked[i];
    });
    const [cx, cy] = this.zone.cells[0];
    s.zone = level.zoneAt(cy + 0.5, cx + 0.5) ?? level.start;
    s.moveBalls();
    return s;
  }

  private moveBalls(): void {
    this.level.balls.forEach((b, i) => ballAt(b, this.t, this.ballPos[i]));
  }

  private moveX(d: number): void {
    if (d === 0) return;
    const nx = this.x + d;
    const edge = nx + Math.sign(d) * PLAYER_HALF;
    const col = Math.floor(edge - Math.sign(d) * 1e-6);
    const top = Math.floor(this.y - PLAYER_HALF + 1e-6);
    const bot = Math.floor(this.y + PLAYER_HALF - 1e-6);
    if (this.level.isFloor(col, top) && this.level.isFloor(col, bot)) this.x = nx;
    else this.x = d > 0 ? col - PLAYER_HALF : col + 1 + PLAYER_HALF;
  }

  private moveY(d: number): void {
    if (d === 0) return;
    const ny = this.y + d;
    const edge = ny + Math.sign(d) * PLAYER_HALF;
    const row = Math.floor(edge - Math.sign(d) * 1e-6);
    const left = Math.floor(this.x - PLAYER_HALF + 1e-6);
    const right = Math.floor(this.x + PLAYER_HALF - 1e-6);
    if (this.level.isFloor(left, row) && this.level.isFloor(right, row)) this.y = ny;
    else this.y = d > 0 ? row - PLAYER_HALF : row + 1 + PLAYER_HALF;
  }
}
