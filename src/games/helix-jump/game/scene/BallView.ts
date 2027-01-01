import * as THREE from "three";
import { BALL_DISTANCE, BALL_RADIUS, FIRE_COLORS, MAX_FALL_VELOCITY } from "../constants";
import { expEase } from "../ease";

/** Cuanto se aplasta al picar y como vuelve: un resorte en funcion del tiempo. */
const SQUASH = 0.42;
const SQUASH_DECAY = 8;
const SQUASH_FREQ = 19;

/** La pelota de goma: franja blanca, aplaste y estiron, y su sombra de contacto. */
export class BallView {
  readonly object = new THREE.Group();
  /** Sombra falsa justo abajo: dice donde va a caer. Vive en la escena, no en la pelota. */
  readonly shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  private readonly body = new THREE.Group();
  private readonly rubber = new THREE.MeshStandardMaterial({ roughness: 0.2 });
  private readonly band = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  private readonly baseColor = new THREE.Color();
  private readonly targetColor = new THREE.Color();
  private readonly fireColor = new THREE.Color(FIRE_COLORS[0]);
  private readonly fireBand = new THREE.Color(0xffe45c);
  private readonly white = new THREE.Color(0xffffff);
  private sinceBounce = 10;
  private heat = 0;
  private roll = 0;

  constructor() {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 36, 28), this.rubber);
    // Franja: una tajada de esfera apenas mas grande, alrededor del ecuador.
    const bandGeometry = new THREE.SphereGeometry(BALL_RADIUS * 1.012, 36, 6, 0, Math.PI * 2, Math.PI * 0.41, Math.PI * 0.18);
    const band = new THREE.Mesh(bandGeometry, this.band);
    band.rotation.z = 0.5;
    this.body.add(sphere, band);
    this.object.add(this.body);
    this.object.position.z = BALL_DISTANCE;

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: softDisc(), color: 0x3a2450, transparent: true, depthWrite: false, toneMapped: false }),
    );
    this.shadow.position.z = BALL_DISTANCE;
    this.shadow.renderOrder = 2;
  }

  reset(color: number): void {
    this.setColor(color, true);
    this.sinceBounce = 10;
    this.heat = 0;
    this.object.visible = true;
  }

  setColor(color: number, instant = false): void {
    this.targetColor.setHex(color);
    if (instant) this.baseColor.copy(this.targetColor);
  }

  bounce(): void {
    this.sinceBounce = 0;
  }

  explode(): void {
    this.object.visible = false;
    this.shadow.visible = false;
  }

  /** `landingY`: altura del primer piso macizo justo abajo (null si no hay). */
  update(dt: number, y: number, vy: number, onFire: boolean, landingY: number | null): void {
    this.sinceBounce += dt;
    const t = this.sinceBounce;
    const spring = -SQUASH * Math.exp(-SQUASH_DECAY * t) * Math.cos(SQUASH_FREQ * t);
    const stretch = (Math.min(Math.abs(vy), MAX_FALL_VELOCITY) / MAX_FALL_VELOCITY) * 0.26 * Math.min(1, t * 6);
    const sy = 1 + spring + stretch;
    const sx = 1 / Math.sqrt(sy);
    this.object.scale.set(sx, sy, sx);
    // Aplastada, la panza sigue apoyada en el piso.
    this.object.position.y = y - Math.max(0, 1 - sy) * BALL_RADIUS;

    this.roll += dt * (1.6 - vy * 0.35);
    this.body.rotation.x = this.roll;

    this.baseColor.lerp(this.targetColor, expEase(6, dt));
    this.heat += ((onFire ? 1 : 0) - this.heat) * expEase(14, dt);
    this.rubber.color.copy(this.baseColor).lerp(this.fireColor, this.heat);
    this.rubber.emissive.copy(this.fireColor).multiplyScalar(this.heat * 0.45);
    this.band.color.copy(this.white).lerp(this.fireBand, this.heat);

    this.shadow.visible = landingY !== null && this.object.visible;
    if (landingY !== null) {
      const height = Math.max(0, y - BALL_RADIUS - landingY);
      const near = 1 / (1 + height * 0.45);
      this.shadow.position.y = landingY + 0.014;
      this.shadow.scale.setScalar(BALL_RADIUS * (3.3 - 1.0 * near));
      this.shadow.material.opacity = 0.16 + 0.42 * near;
    }
  }
}

function softDisc(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.75)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
