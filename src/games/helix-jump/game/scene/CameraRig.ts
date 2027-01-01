import * as THREE from "three";
import {
  BALL_DISTANCE,
  BALL_RADIUS,
  CAM_BALL_SCREEN,
  CAM_FOLLOW,
  CAM_FOV,
  CAM_MIN_DISTANCE,
  CAM_MIN_WIDTH,
  CAM_PITCH,
  RING_OUTER,
} from "../constants";
import { expEase } from "../ease";

const TAN = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2));
const SHAKE_DECAY = 7;

/**
 * Camara que solo baja. Sigue un ancla que es el punto mas bajo que toco la panza de
 * la pelota: mientras pica en el mismo piso el ancla no se mueve, y la imagen tampoco.
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.5, 90);
  /** Altura del ancla ya suavizada. */
  y = 0;
  distance = CAM_MIN_DISTANCE;
  private anchor = 0;
  private drop = 0;
  private width = 1;
  private height = 1;
  /** Corrimiento horizontal (fraccion del ancho) para dejarle lugar al menu. */
  private shift = 0;
  private shiftTarget = 0;
  private shakeForce = 0;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const aspect = width / height;
    this.distance = Math.max(CAM_MIN_DISTANCE, CAM_MIN_WIDTH / 2 / (TAN * aspect) + RING_OUTER);
    // Cuanto hay que mirar por debajo de la pelota para que quede en el tercio de arriba.
    const k = (1 - 2 * CAM_BALL_SCREEN) * TAN;
    this.drop = (k * this.distance) / (Math.cos(CAM_PITCH) + k * Math.sin(CAM_PITCH));
    this.camera.aspect = aspect;
    this.applyShift();
  }

  /** Pixeles por unidad de mundo en el frente de la torre: para que el dedo la "agarre". */
  pixelsPerUnit(): number {
    return this.height / (2 * TAN * (this.distance - RING_OUTER));
  }

  setMenuShift(fraction: number, instant = false): void {
    this.shiftTarget = fraction;
    if (instant) this.shift = fraction;
    this.applyShift();
  }

  reset(ballY: number): void {
    this.anchor = ballY;
    this.y = ballY;
    this.shakeForce = 0;
  }

  shake(force: number): void {
    if (!this.calm.matches) this.shakeForce = Math.max(this.shakeForce, force);
  }

  update(dt: number, ballY: number): void {
    this.anchor = Math.min(this.anchor, ballY - BALL_RADIUS);
    this.y += (this.anchor - this.y) * expEase(CAM_FOLLOW, dt);

    if (Math.abs(this.shift - this.shiftTarget) > 1e-4) {
      this.shift += (this.shiftTarget - this.shift) * expEase(5, dt);
      this.applyShift();
    }

    const lookY = this.y + BALL_RADIUS - this.drop;
    this.camera.position.set(
      0,
      lookY + this.distance * Math.sin(CAM_PITCH),
      BALL_DISTANCE + this.distance * Math.cos(CAM_PITCH),
    );
    this.camera.rotation.set(-CAM_PITCH, 0, 0);

    if (this.shakeForce > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeForce;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeForce;
      this.shakeForce *= Math.exp(-SHAKE_DECAY * dt);
    }
  }

  private applyShift(): void {
    const { width, height } = this;
    if (Math.abs(this.shift) < 1e-3) this.camera.clearViewOffset();
    else this.camera.setViewOffset(width, height, -this.shift * width, 0, width, height);
    this.camera.updateProjectionMatrix();
  }
}
