/**
 * Input de Casi Imposible: flechas / WASD, o un joystick flotante que aparece donde se
 * apoya el dedo. El joystick es analogico (poco recorrido = despacio) porque en el celu
 * lo dificil es afinar, no llegar rapido.
 *
 * Los punteros se escuchan en el `container`, no en el canvas (ver el CLAUDE.md raiz).
 */
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

/** Zona muerta y recorrido completo del joystick (px). */
const DEAD = 5;
const FULL = 30;
/** Si el dedo se va mas lejos que esto, el centro lo sigue: invertir es inmediato. */
const LEASH = 44;

export interface StickView {
  ox: number;
  oy: number;
  x: number;
  y: number;
}

export class Input {
  /** Teclas de direccion apretadas, la ultima al final. */
  private keys: string[] = [];
  private id: number | null = null;
  private readonly s: StickView = { ox: 0, oy: 0, x: 0, y: 0 };
  /** El joystick solo existe mientras se juega. */
  enabled = false;

  constructor(target: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      if (!KEYS[e.code] || e.target instanceof HTMLInputElement) return;
      if (this.enabled) e.preventDefault();
      if (!this.keys.includes(e.code)) this.keys.push(e.code);
    });
    window.addEventListener("keyup", (e) => {
      this.keys = this.keys.filter((k) => k !== e.code);
    });
    window.addEventListener("blur", () => this.reset());
    target.addEventListener("pointerdown", (e) => {
      if (!this.enabled || e.pointerType === "mouse" || this.id !== null) return;
      if ((e.target as HTMLElement | null)?.closest("button, a, input, .mg-lb")) return;
      this.id = e.pointerId;
      this.s.ox = this.s.x = e.clientX;
      this.s.oy = this.s.y = e.clientY;
    });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.id) return;
      this.s.x = e.clientX;
      this.s.y = e.clientY;
      const dx = this.s.x - this.s.ox;
      const dy = this.s.y - this.s.oy;
      const d = Math.hypot(dx, dy);
      if (d > LEASH) {
        this.s.ox += dx * (1 - LEASH / d);
        this.s.oy += dy * (1 - LEASH / d);
      }
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === this.id) this.id = null;
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  reset(): void {
    this.keys = [];
    this.id = null;
  }

  get stick(): StickView | null {
    return this.id === null ? null : this.s;
  }

  /** Direccion pedida, cada eje en [-1, 1]. Entre dos teclas opuestas gana la ultima. */
  axis(): [number, number] {
    if (this.id !== null) {
      const dx = this.s.x - this.s.ox;
      const dy = this.s.y - this.s.oy;
      const m = Math.max(Math.abs(dx), Math.abs(dy));
      if (m < DEAD) return [0, 0];
      const k = Math.min(1, (m - DEAD) / (FULL - DEAD)) / m;
      return [dx * k, dy * k];
    }
    let x = 0;
    let y = 0;
    for (const k of this.keys) {
      if (KEYS[k][0]) x = KEYS[k][0];
      if (KEYS[k][1]) y = KEYS[k][1];
    }
    return [x, y];
  }
}
