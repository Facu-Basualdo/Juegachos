import { Ghost } from "../net/Ghost";
import type { FlipMessage } from "../net/wire";
import { moverAt, type CatView } from "../render/Renderer";
import { CAT_H, SUB } from "../sim/constants";
import { KIND_MOVER, type Course } from "../sim/Course";
import { hashStr } from "../sim/rng";

/** Sin noticias de un rival en este tiempo, se lo saca de la pantalla. */
const STALE_MS = 6000;
/**
 * Todos corren a la misma velocidad, asi que quedarian uno encima del otro: se los
 * dibuja en fila, el primero a LAG_FIRST pasos detras mio y cada uno LAG_EACH mas.
 */
const LAG_FIRST = 9;
const LAG_EACH = 6;

interface Rival {
  ghost: Ghost;
  view: CatView;
  lag: number;
  /** Correccion vertical (px) cuando va parado en un andamio que se dibuja en MI paso. */
  lift: number;
}

/** Los demas gatos de la sala: recibe sus mensajes y arma lo que se dibuja. */
export class Rivals {
  /** Vistas activas, en orden de asiento. `count` dice cuantas valen. */
  readonly views: CatView[] = [];
  count = 0;
  private readonly course: Course;
  private readonly list: Rival[] = [];
  private seats: string[] = [];
  private readonly me: string;

  constructor(course: Course, me: string) {
    this.course = course;
    this.me = me;
  }

  setSeats(players: string[]): void {
    this.seats = players;
  }

  get others(): string[] {
    return this.seats.filter((p) => p !== this.me);
  }

  /** Color por asiento: el mismo en todas las pantallas. */
  colorOf(name: string): number {
    const i = this.seats.indexOf(name);
    return i >= 0 ? i : hashStr(name) % 8;
  }

  receive(m: FlipMessage, now: number): void {
    if (m.p === this.me) return;
    let r = this.list.find((q) => q.ghost.name === m.p);
    if (!r) {
      const ghost = new Ghost(m.p, this.course);
      r = {
        ghost,
        lag: LAG_FIRST,
        lift: 0,
        view: { runner: ghost.head, n: 0, cy: 0, deadFor: -1, name: m.p, color: this.colorOf(m.p) },
      };
      this.list.push(r);
      this.list.sort((a, b) => a.view.color - b.view.color);
    }
    r.ghost.receive(m, now);
  }

  /**
   * `mine` es mi paso si sigo corriendo, o -1 si estoy mirando. `worldN` es el paso
   * con el que se dibujan los andamios.
   */
  update(now: number, dt: number, mine: number, worldN: number): void {
    this.count = 0;
    let slot = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (now - this.list[i].ghost.lastAt > STALE_MS) this.list.splice(i, 1);
    }
    for (const r of this.list) {
      const { ghost: g, view: v } = r;
      const dead = g.isDead;
      const want = LAG_FIRST + LAG_EACH * slot;
      r.lag += (want - r.lag) * Math.min(1, dt * 2);
      g.update(now, dt * 120, mine, r.lag);
      const h = g.head;
      const t = Math.max(0, Math.min(1, g.shown - (h.n - 1)));
      const c1 = h.y / SUB - (h.dir * CAT_H) / 2;
      const c0 = g.prevY / SUB - (g.prevDir * CAT_H) / 2;
      let lift = 0;
      if (h.on >= 0 && this.course.kind[h.on] === KIND_MOVER) {
        lift = moverAt(this.course, h.on, worldN) - moverAt(this.course, h.on, g.shown);
      }
      r.lift += (lift - r.lift) * Math.min(1, dt * 14);
      v.n = g.shown;
      v.cy = c0 + (c1 - c0) * t + r.lift;
      if (!dead) {
        v.deadFor = -1;
        slot++;
      } else v.deadFor = v.deadFor < 0 ? 0 : v.deadFor + dt;
      this.views[this.count++] = v;
    }
  }

  /** El que va mas adelante de los que siguen vivos, para mirarlo. */
  leader(): CatView | null {
    let best: CatView | null = null;
    for (let i = 0; i < this.count; i++) {
      const v = this.views[i];
      if (v.deadFor < 0 && (!best || v.n > best.n)) best = v;
    }
    return best;
  }
}

