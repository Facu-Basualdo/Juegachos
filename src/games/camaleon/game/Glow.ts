import type { Body } from "./Body";
import { ZONES } from "./Mannequin";

/** Lo rapido que se enciende y se apaga una parte (por segundo). */
const FADE = 18;
/** Lo que dura el pestañeo de la parte recien pintada, en segundos. */
const BLINK = 0.32;
/** La ola que invita a tocarse: cada cuanto sale, cuanto tarda de una parte a la otra y cuanto se queda. */
const WAVE_EVERY = 2.3;
const WAVE_STEP = 0.15;
const WAVE_STAY = 0.4;
/** Pasos desde la cabeza hasta cada parte (en el orden de `ZONES`). */
const WAVE_ORDER = [0, 1, 2, 1, 2, 3, 1, 2, 3, 3, 4, 5, 3, 4, 5];

/**
 * Lo que se enciende en el cuerpo propio mientras uno se pinta: la parte que se va a pintar
 * se prueba el color, y la recien pintada pestañea.
 *
 * Es la unica excepcion a "nada de resaltados sobre un escondido" (DESIGN.md): lo ve solo
 * el dueño, en su pantalla, y se apaga cuando no hay nada apuntado. El resto del tiempo el
 * cuerpo tiene que verse igual que como lo va a ver el que busca.
 */
export class Glow {
  private body: Body;
  private readonly on = new Float32Array(ZONES.length);
  private readonly blink = new Float32Array(ZONES.length);
  private wave = 0;

  constructor(body: Body) {
    this.body = body;
  }

  startTurn(body: Body): void {
    this.clear();
    this.body = body;
  }

  /** Recien pintada una parte (sin `zone`, todas). */
  flash(zone?: number): void {
    if (zone === undefined) this.blink.fill(1);
    else this.blink[zone] = 1;
  }

  /** `aimed`: la parte apuntada. `invite`: pasa la ola, para que se entienda que las partes se tocan. */
  update(dt: number, aimed: number | null, color: string | null, invite: boolean): void {
    this.body.setTry(color);
    this.wave = invite && aimed === null ? this.wave + dt : 0;
    ZONES.forEach((parts, z) => {
      const target = z === aimed ? 1 : this.wave > 0 ? waveAt(this.wave - WAVE_ORDER[z] * WAVE_STEP) : 0;
      this.on[z] += (target - this.on[z]) * Math.min(1, dt * FADE);
      if (target === 0 && this.on[z] < 0.01) this.on[z] = 0;
      this.blink[z] = Math.max(0, this.blink[z] - dt / BLINK);
      for (const p of parts) this.body.marks[p].set(this.on[z], this.blink[z] * 0.75);
    });
  }

  clear(): void {
    this.on.fill(0);
    this.blink.fill(0);
    this.wave = 0;
    for (const m of this.body.marks) m.set(0, 0);
  }
}

/** Altura de la ola en una parte, `t` segundos despues de que le toco. */
function waveAt(t: number): number {
  if (t < 0) return 0;
  const k = (t % WAVE_EVERY) / WAVE_STAY;
  return k < 1 ? Math.sin(k * Math.PI) : 0;
}
