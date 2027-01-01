import {
  DRAFT_BUILD_TIME,
  DRAFT_FADE_TIME,
  DRAFT_HALF_WIDTH,
  DRAFT_MAX_DIST,
  DRAFT_MIN_DIST,
  DRAFT_MIN_SPEED,
  DRAFT_SPREAD,
  MAX_SPEED,
  REMOTE_STALE_MS,
  colorFor,
  wrapAngle,
} from "./constants";
import type { Car } from "./Car";
import type { RacePayload } from "./RaceTransport";

/** Auto de otro jugador: lo que llega por la red y lo que se deduce de eso. */
export interface RemoteCar {
  player: string;
  color: string;
  x: number;
  y: number;
  angle: number;
  tx: number;
  ty: number;
  ta: number;
  lap: number;
  s: number;
  finished: boolean;
  lastAt: number;
  /** Velocidad deducida del movimiento (no viaja por la red). */
  vx: number;
  vy: number;
  speed: number;
  /** Deriva deducida: angulo del morro contra el de marcha, en px/s de costado. */
  slip: number;
  steer: number;
}

/**
 * Los rivales de la sala. El protocolo no cambio: llega posicion, angulo, vuelta y
 * progreso. La velocidad, el derrape, el humo y el turbo de cada uno se deducen de
 * como se mueve en esta pantalla, y el rebufo usa esas mismas posiciones.
 */
export class Remotes {
  readonly list: RemoteCar[] = [];
  /** Rebufo acumulado del auto propio, de 0 a 1. */
  draft = 0;
  /** Rival que lo esta dando (para dibujar la estela), o null. */
  draftFrom: RemoteCar | null = null;

  receive(p: RacePayload): void {
    const car = this.list.find((c) => c.player === p.p);
    if (!car) {
      this.list.push({
        player: p.p,
        color: colorFor(p.p),
        x: p.x,
        y: p.y,
        angle: p.a,
        tx: p.x,
        ty: p.y,
        ta: p.a,
        lap: p.l,
        s: p.s,
        finished: p.f,
        lastAt: Date.now(),
        vx: 0,
        vy: 0,
        speed: 0,
        slip: 0,
        steer: 0,
      });
      return;
    }
    car.tx = p.x;
    car.ty = p.y;
    car.ta = p.a;
    car.lap = p.l;
    car.s = p.s;
    car.finished = p.f;
    car.lastAt = Date.now();
  }

  /** Acerca cada auto a su ultimo snapshot y saca a los que dejaron de emitir. */
  update(dt: number): void {
    if (dt <= 0) return;
    const now = Date.now();
    const k = 1 - Math.exp(-dt * 10);
    const kv = 1 - Math.exp(-dt * 9);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const car = this.list[i];
      if (now - car.lastAt > REMOTE_STALE_MS) {
        this.list.splice(i, 1);
        continue;
      }
      const dx = (car.tx - car.x) * k;
      const dy = (car.ty - car.y) * k;
      // Angulo por el camino corto para que el giro no de la vuelta larga.
      const da = wrapAngle(car.ta - car.angle) * k;
      car.x += dx;
      car.y += dy;
      car.angle += da;
      // Un salto enorme es un F5 (volvio a la grilla), no velocidad.
      if (Math.hypot(dx, dy) / dt > MAX_SPEED * 2.2) continue;
      car.vx += (dx / dt - car.vx) * kv;
      car.vy += (dy / dt - car.vy) * kv;
      car.speed = Math.hypot(car.vx, car.vy);
      const lateral = -car.vx * Math.sin(car.angle) + car.vy * Math.cos(car.angle);
      car.slip = Math.abs(lateral);
      car.steer += (Math.max(-1, Math.min(1, da / dt / 3)) - car.steer) * kv;
    }
  }

  /**
   * Rebufo: ir pegado detras de alguien que corre para el mismo lado. Se llena y se
   * pierde de a poco, asi entrar y salir de la estela no da tirones.
   */
  updateDraft(me: Car, myS: number, dt: number): void {
    let from: RemoteCar | null = null;
    let best = DRAFT_MAX_DIST;
    if (me.speed > DRAFT_MIN_SPEED) {
      const v = Math.hypot(me.vx, me.vy) || 1;
      const ux = me.vx / v;
      const uy = me.vy / v;
      for (const c of this.list) {
        if (c.finished || c.speed < DRAFT_MIN_SPEED * 0.8) continue;
        const dx = c.x - me.x;
        const dy = c.y - me.y;
        const ahead = dx * ux + dy * uy;
        if (ahead < DRAFT_MIN_DIST || ahead > best) continue;
        if (Math.abs(-dx * uy + dy * ux) > DRAFT_HALF_WIDTH + ahead * DRAFT_SPREAD) continue;
        if ((c.vx * ux + c.vy * uy) / c.speed < 0.82) continue;
        // Del otro lado de una horquilla tambien se puede "ir detras": no vale.
        if (Math.abs(wrapAngle((c.s - myS) * Math.PI * 2)) > 0.5) continue;
        best = ahead;
        from = c;
      }
    }
    this.draftFrom = from;
    if (from) this.draft = Math.min(1, this.draft + dt / DRAFT_BUILD_TIME);
    else this.draft = Math.max(0, this.draft - dt / DRAFT_FADE_TIME);
  }

  /** Puesto propio comparando vueltas + fraccion. */
  rank(myTotal: number, laps: number): number {
    let rank = 1;
    for (const c of this.list) if ((c.finished ? laps : c.lap + c.s) > myTotal) rank++;
    return rank;
  }
}
