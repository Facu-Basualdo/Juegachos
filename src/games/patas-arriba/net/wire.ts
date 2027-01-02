import { STEPS_PER_SEC } from "../sim/constants.ts";

/**
 * Lo que viaja entre jugadores de una sala. NO son posiciones: son los numeros de
 * paso en que cada uno invirtio la gravedad. Con la semilla (que es la misma para
 * toda la sala) alcanza para repetir la partida exacta en cualquier pantalla.
 */
export interface FlipMessage {
  /** Nickname del emisor. */
  p: string;
  /** Partida del emisor: cambia si recarga la pagina. */
  r: number;
  /** Paso actual del emisor. Incluye TODAS las inversiones hasta aca. */
  n: number;
  /** Cuantas inversiones lleva en total. */
  c: number;
  /** Las ultimas: la primera como paso absoluto y el resto como diferencias. */
  f: number[];
  /** Paso en que perdio, o 0 si sigue corriendo. */
  d: number;
}

/** Minimo entre envios: 8 jugadores x 8.3/s = 67/s, debajo del tope de ~100/s. */
export const FLUSH_MS = 120;
/** Despues de una inversion se manda una copia al rato, por si la primera se perdio. */
export const ECHO_MS = 200;
/** Aviso de vida si no hubo inversiones. */
export const KEEPALIVE_MS = 1000;
/** Inversiones que se repiten en cada mensaje, para tolerar perdidas. */
const REPEAT = 12;
/** Cada tantos avisos de vida va la lista entera: cura cualquier agujero. */
const FULL_EVERY = 4;

/** La partida propia vista desde la red: que mandar y cuando. */
export class Outbox {
  private readonly name: string;
  private readonly run: number;
  private flips = new Int32Array(256);
  private count = 0;
  private pending = false;
  private echo = false;
  private lastAt = -1e9;
  private keepalives = 0;
  private deadStep = 0;

  constructor(name: string, run: number) {
    this.name = name;
    this.run = run;
  }

  flip(step: number): void {
    if (this.count === this.flips.length) {
      const next = new Int32Array(this.count * 2);
      next.set(this.flips);
      this.flips = next;
    }
    this.flips[this.count++] = step;
    this.pending = true;
  }

  die(step: number): void {
    this.deadStep = step;
    this.pending = true;
  }

  /** El mensaje que toca mandar ahora, o null. Llamar seguido (timer o cuadro). */
  poll(now: number, step: number): FlipMessage | null {
    const since = now - this.lastAt;
    if (since < FLUSH_MS) return null;
    if (!this.pending && since < (this.echo ? ECHO_MS : KEEPALIVE_MS)) return null;
    // El de la muerte y los que siguen llevan la partida completa: el recorrido del
    // rival termina identico aunque se haya perdido todo lo anterior.
    const full = this.deadStep > 0 || (!this.pending && !this.echo && this.keepalives % FULL_EVERY === 0);
    const from = full ? 0 : Math.max(0, this.count - REPEAT);
    const f: number[] = [];
    for (let i = from; i < this.count; i++) f.push(i === from ? this.flips[i] : this.flips[i] - this.flips[i - 1]);
    return { p: this.name, r: this.run, n: this.deadStep || step, c: this.count, f, d: this.deadStep };
  }

  /** El canal acepto el mensaje. Si no, se vuelve a armar en el proximo `poll`. */
  sent(now: number): void {
    if (!this.pending && !this.echo) this.keepalives++;
    this.echo = this.pending;
    this.pending = false;
    this.lastAt = now;
  }
}

/**
 * Relaciona el reloj local con los pasos de un rival. Cada mensaje dice "estoy en
 * el paso n"; el que menos tardo en llegar da la mejor cuenta, asi que se toma el
 * maximo, y se lo deja aflojar muy despacio por si los relojes se corren.
 */
export class StepClock {
  private offset = 0;
  private at = 0;
  known = false;

  sample(now: number, n: number): void {
    const o = n - (now * STEPS_PER_SEC) / 1000;
    if (!this.known) {
      this.offset = o;
      this.known = true;
    } else this.offset = Math.max(o, this.offset - (now - this.at) * 0.0005);
    this.at = now;
  }

  stepAt(now: number): number {
    return (now * STEPS_PER_SEC) / 1000 + this.offset;
  }
}
