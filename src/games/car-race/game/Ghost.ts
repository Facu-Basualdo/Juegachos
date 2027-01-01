import { GHOST_EVERY_STEPS, STEP_DT, ghostKey, wrapAngle } from "./constants";

/** Tiempo entre muestras, en ms. */
const SAMPLE_MS = GHOST_EVERY_STEPS * STEP_DT * 1000;
/** x e y en enteros de 16 bits y el angulo en 8: 5 bytes por muestra. */
const BYTES = 5;
/** Tope sano: diez minutos de carrera. */
const MAX_SAMPLES = 6000;

interface Stored {
  ms: number;
  splits: number[];
  /** Muestras empaquetadas en base64. Un minuto de carrera son ~4 KB. */
  path: string;
}

/** Graba la carrera en curso: una muestra cada 0,1 s y el tiempo en cada sector. */
export class GhostRecorder {
  private readonly samples: number[] = [];
  readonly splits: number[] = [];
  private steps = 0;

  reset(): void {
    this.samples.length = 0;
    this.splits.length = 0;
    this.steps = 0;
  }

  step(x: number, y: number, angle: number): void {
    if (this.steps++ % GHOST_EVERY_STEPS === 0 && this.samples.length < MAX_SAMPLES * 3) {
      this.samples.push(x, y, angle);
    }
  }

  save(trackId: string, ms: number): void {
    const n = this.samples.length / 3;
    const data = new DataView(new ArrayBuffer(n * BYTES));
    for (let i = 0; i < n; i++) {
      data.setInt16(i * BYTES, Math.round(this.samples[i * 3]));
      data.setInt16(i * BYTES + 2, Math.round(this.samples[i * 3 + 1]));
      data.setInt8(i * BYTES + 4, Math.round((wrapAngle(this.samples[i * 3 + 2]) / Math.PI) * 127));
    }
    let raw = "";
    for (let i = 0; i < data.byteLength; i++) raw += String.fromCharCode(data.getUint8(i));
    const stored: Stored = { ms, splits: this.splits.map((s) => Math.round(s)), path: btoa(raw) };
    try {
      localStorage.setItem(ghostKey(trackId), JSON.stringify(stored));
    } catch {
      // Sin lugar o bloqueado: se corre igual, sin fantasma.
    }
  }
}

/** La mejor carrera guardada de un circuito, lista para reproducir. */
export class Ghost {
  readonly ms: number;
  readonly splits: number[];
  private readonly data: DataView;
  private readonly count: number;
  private readonly pose = { x: 0, y: 0, angle: 0 };

  private constructor(ms: number, splits: number[], data: DataView) {
    this.ms = ms;
    this.splits = splits;
    this.data = data;
    this.count = Math.floor(data.byteLength / BYTES);
  }

  static load(trackId: string): Ghost | null {
    try {
      const s = JSON.parse(localStorage.getItem(ghostKey(trackId)) ?? "null") as Stored | null;
      if (!s || !Number.isFinite(s.ms) || !Array.isArray(s.splits) || typeof s.path !== "string") return null;
      const raw = atob(s.path);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      if (raw.length < BYTES * 2) return null;
      return new Ghost(s.ms, s.splits, new DataView(bytes.buffer));
    } catch {
      return null;
    }
  }

  /** Donde iba a los `ms` de carrera, o null si ya habia llegado. */
  at(ms: number): { x: number; y: number; angle: number } | null {
    const f = Math.max(0, ms) / SAMPLE_MS;
    const i = Math.floor(f);
    if (i + 1 >= this.count) return null;
    const t = f - i;
    const d = this.data;
    const a = i * BYTES;
    const b = a + BYTES;
    const ang = (d.getInt8(a + 4) / 127) * Math.PI;
    this.pose.x = d.getInt16(a) + (d.getInt16(b) - d.getInt16(a)) * t;
    this.pose.y = d.getInt16(a + 2) + (d.getInt16(b + 2) - d.getInt16(a + 2)) * t;
    this.pose.angle = ang + wrapAngle((d.getInt8(b + 4) / 127) * Math.PI - ang) * t;
    return this.pose;
  }
}
