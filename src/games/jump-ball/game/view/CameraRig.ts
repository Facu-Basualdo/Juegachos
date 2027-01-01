import * as THREE from "three";

interface Shot {
  back: number;
  height: number;
  side: number;
  lookY: number;
  lookAhead: number;
  fov: number;
}

/** Atras y arriba de la bola, con el horizonte adentro del cuadro. */
const CHASE: Shot = { back: 8.8, height: 6.1, side: 0, lookY: 0.9, lookAhead: 11.5, fov: 57 };
/** En el celu parado hace falta alejarse para que entren los tres carriles. */
const CHASE_TALL: Shot = { back: 9.9, height: 7.6, side: 0, lookY: 1.6, lookAhead: 13, fov: 71 };
/** Pantalla de inicio: cerca y a la altura de la bola, que mira a camara. */
const MENU: Shot = { back: 6.2, height: 2.5, side: 2.6, lookY: 0.85, lookAhead: 3.5, fov: 50 };
const MENU_TALL: Shot = { back: 7.4, height: 3, side: 1.8, lookY: 0.9, lookAhead: 3, fov: 62 };

/** Camara: mezcla el plano del inicio con el de persecucion y sigue a la bola. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(57, 1, 0.1, 1200);
  /** 0 = plano de inicio, 1 = persecucion. */
  private chase = 0;
  private x = 0;
  private lift = 0;
  private shake = 0;
  private time = 0;
  private tall = 0;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly look = new THREE.Vector3();

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    // 0 en pantallas apaisadas, 1 en un celular parado.
    this.tall = THREE.MathUtils.clamp((1.35 - w / h) / 0.8, 0, 1);
    this.camera.updateProjectionMatrix();
  }

  bump(amount: number): void {
    if (!this.calm.matches) this.shake = Math.max(this.shake, amount);
  }

  reset(): void {
    this.x = 0;
    this.lift = 0;
    this.shake = 0;
  }

  /** `speed` 0..1 abre un poco el lente; `ballY` sube con los saltos de hongo. */
  update(dt: number, ballX: number, ballY: number, speed: number, chasing: boolean): void {
    this.time += dt;
    this.chase += ((chasing ? 1 : 0) - this.chase) * (1 - Math.exp(-dt * 3.2));
    this.x += (ballX * 0.5 - this.x) * (1 - Math.exp(-dt * 6));
    this.lift += (THREE.MathUtils.clamp(ballY - 2.6, -3, 3) * 0.4 - this.lift) * (1 - Math.exp(-dt * 5));
    this.shake *= Math.exp(-dt * 7);

    const c = this.chase;
    const mix = (k: keyof Shot): number => {
      const menu = MENU[k] + (MENU_TALL[k] - MENU[k]) * this.tall;
      const play = CHASE[k] + (CHASE_TALL[k] - CHASE[k]) * this.tall;
      return menu + (play - menu) * c;
    };
    const lift = Math.max(0, this.lift) * c;
    const orbit = (1 - c) * Math.sin(this.time * 0.25) * 0.5;
    const jx = Math.sin(this.time * 71) * this.shake;
    const jy = Math.cos(this.time * 83) * this.shake;
    this.camera.position.set(this.x + mix("side") + orbit + jx, mix("height") + lift + jy, mix("back"));
    const fov = mix("fov") + (this.calm.matches ? 0 : speed * 6 * c);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.look.set(this.x * 0.75, mix("lookY") + this.lift * c * 0.8, -mix("lookAhead"));
    this.camera.lookAt(this.look);
  }
}
