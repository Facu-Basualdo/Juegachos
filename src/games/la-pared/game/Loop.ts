/**
 * Bucle a paso fijo separado del dibujo: se juega igual a 30, 60 o 120 Hz. `draw`
 * recibe la fraccion de paso que sobro (para interpolar), el dt para animar y el dt
 * real sin recortar (para medir la fluidez).
 *
 * Con la pestaña oculta el navegador frena requestAnimationFrame: en una sala
 * (`background()` true) el tiempo sigue corriendo con un intervalo, para que nadie
 * pause su partida cambiando de pestaña ni deje a los demas esperando. Solo, se pausa.
 */
export class Loop {
  private last = performance.now();
  private acc = 0;
  private readonly stepDt: number;
  private readonly step: (dt: number) => void;
  private readonly draw: (alpha: number, dt: number, raw: number) => void;
  private readonly background: () => boolean;

  constructor(
    stepDt: number,
    step: (dt: number) => void,
    draw: (alpha: number, dt: number, raw: number) => void,
    background: () => boolean,
  ) {
    this.stepDt = stepDt;
    this.step = step;
    this.draw = draw;
    this.background = background;
    requestAnimationFrame(this.frame);
    window.setInterval(() => {
      if (document.hidden && this.background()) this.advance(performance.now());
    }, 500);
  }

  private frame = (now: number): void => {
    const raw = this.advance(now);
    this.draw(this.acc / this.stepDt, Math.min(raw, 0.1), raw);
    requestAnimationFrame(this.frame);
  };

  private advance(now: number): number {
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    this.acc += Math.min(raw, this.background() ? 90 : 0.3);
    while (this.acc >= this.stepDt) {
      this.acc -= this.stepDt;
      this.step(this.stepDt);
    }
    return raw;
  }
}

export interface QualitySettings {
  /** Pixeles de lienzo por pixel de CSS. */
  dpr: number;
  /** Muestras de suavizado de bordes. */
  msaa: number;
  bloom: boolean;
  shadows: boolean;
}

/** El suavizado cambia una sola vez (es lo unico que traba un instante al pasar). */
const LEVELS: { max: number; scale: number; msaa: number; bloom: boolean; shadows: boolean }[] = [
  { max: 1.75, scale: 1, msaa: 4, bloom: true, shadows: true },
  { max: 1.4, scale: 0.95, msaa: 4, bloom: true, shadows: true },
  { max: 1.15, scale: 0.9, msaa: 4, bloom: false, shadows: true },
  { max: 1, scale: 0.8, msaa: 0, bloom: false, shadows: false },
  { max: 1, scale: 0.65, msaa: 0, bloom: false, shadows: false },
  { max: 1, scale: 0.45, msaa: 0, bloom: false, shadows: false },
];

/** Por debajo de estos cuadros por segundo se prueba bajar la calidad. */
const WANT = 1 / 54;

/**
 * Calidad automatica. Si el equipo no llega baja un escalon y **mira si sirvio**: si no
 * mejoro, el limite es la pantalla (50 Hz, ahorro de bateria a 30) y vuelve al escalon
 * de antes. Si mas tarde sobra tiempo, prueba subir. Nunca toca la jugabilidad.
 */
export class Quality {
  level = 0;
  private sum = 0;
  private n = 0;
  /** Promedio y escalon de antes del ultimo cambio, mientras se mira si sirvio. */
  private trial: { from: number; avg: number } | null = null;
  /** Con este ritmo o peor no se vuelve a probar: ya se vio que no depende del dibujo. */
  private accepted = 0;
  /** Segundos que faltan para volver a dudar de `accepted` (pudo ser una traba ajena). */
  private hold = 0;
  private patience = 15;
  /** Hasta donde se puede volver a subir. */
  private best = 0;
  private calm = 0;
  private skip = 0.6;

  get settings(): QualitySettings {
    const l = LEVELS[this.level];
    return { dpr: Math.min(window.devicePixelRatio || 1, l.max) * l.scale, msaa: l.msaa, bloom: l.bloom, shadows: l.shadows };
  }

  /** `raw`: segundos reales del cuadro. Devuelve true si cambio el escalon. */
  sample(raw: number): boolean {
    // Mas de un segundo y medio es una pestaña que estuvo quieta, no un equipo lento.
    if (raw <= 0 || raw > 1.5) return false;
    // Los primeros instantes y los que siguen a un cambio no cuentan.
    if (this.skip > 0) {
      this.skip -= raw;
      return false;
    }
    this.sum += raw;
    this.n++;
    if (this.sum < 0.8 || this.n < 4) return false;
    const avg = this.sum / this.n;
    this.sum = 0;
    this.n = 0;

    if (this.trial) {
      const { from, avg: before } = this.trial;
      this.trial = null;
      if (from < this.level && avg > WANT && avg > before * 0.88) {
        // Bajar no sirvio: manda la pantalla.
        this.accepted = Math.max(this.accepted, before * 1.12);
        this.hold = this.patience;
        this.patience *= 4;
        return this.go(from);
      }
      if (from > this.level && avg > Math.max(WANT, before * 1.15)) {
        // Subir costo cuadros: no se insiste.
        this.best = from;
        return this.go(from);
      }
    }
    this.hold -= 0.8;
    if (this.hold <= 0) this.accepted = 0;
    if (avg > WANT && avg > this.accepted && this.level < LEVELS.length - 1) {
      this.calm = 0;
      this.trial = { from: this.level, avg };
      const jump = avg > 1 / 14 ? 3 : avg > 1 / 30 ? 2 : 1;
      return this.go(Math.min(LEVELS.length - 1, this.level + jump));
    }
    // Diez segundos tranquilos: se prueba un escalon mejor.
    if (this.level > this.best && ++this.calm >= 12) {
      this.calm = 0;
      this.trial = { from: this.level, avg };
      return this.go(this.level - 1);
    }
    return false;
  }

  private go(level: number): boolean {
    this.level = level;
    this.skip = 0.35;
    return true;
  }
}
