import * as THREE from "three";
import { TUNNEL_RADIUS } from "../constants";
import type { Run } from "../course/Run";
import { clamp, damp } from "../mathUtils";

/** Cuanto de la pantalla (media altura / medio ancho) ocupa el aro donde vive la esfera. */
const FILL_HEIGHT = 0.74;
const FILL_WIDTH = 0.95;

/** La camara: sobre el eje, apenas corrida hacia la esfera, y un campo visual que se abre con la velocidad. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(80, 1, 0.1, 400);
  z = 10;
  private baseTan = 0.8;
  private wide = 0;
  private shake = 0;
  private roll = 0;
  private x = 0;
  private y = 0;
  private readonly calm: boolean;

  constructor(calm: boolean) {
    this.calm = calm;
  }

  /** Encuadra el aro entero tambien en vertical, alejando la camara y abriendo el campo. */
  resize(width: number, height: number): void {
    const aspect = width / height;
    this.z = aspect < 1 ? 12.5 : 10;
    this.baseTan = TUNNEL_RADIUS / (this.z * Math.min(FILL_HEIGHT, FILL_WIDTH * aspect));
    this.camera.aspect = aspect;
    this.apply();
  }

  /** Unidad del cielo en fraccion de la media altura: el sol guarda proporcion con los discos. */
  get skyUnit(): number {
    return 0.84 / this.baseTan;
  }

  get tan(): number {
    return this.baseTan * (1 + this.wide);
  }

  hit(): void {
    if (!this.calm) this.shake = 1;
  }

  update(run: Run, steer: number, dt: number): void {
    const push = this.calm ? 0 : clamp((run.speed - 16) / 30, 0, 1) * 0.07 + (run.jump >= 0 ? 0.035 : 0);
    this.wide = damp(this.wide, push, 6, dt);
    this.roll = damp(this.roll, this.calm ? 0 : -steer * 0.045, 7, dt);
    const reach = run.radial / TUNNEL_RADIUS;
    this.x = damp(this.x, Math.sin(run.angle) * reach * 0.45, 7, dt);
    this.y = damp(this.y, -Math.cos(run.angle) * reach * 0.45, 7, dt);
    this.shake = damp(this.shake, 0, 7, dt);
    this.apply();
  }

  private apply(): void {
    const k = this.shake * 0.55;
    this.camera.position.set(this.x + (Math.random() - 0.5) * k, this.y + (Math.random() - 0.5) * k, this.z);
    this.camera.rotation.z = this.roll;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.tan));
    this.camera.updateProjectionMatrix();
  }
}
