import type * as THREE from "three";
import type { CameraRig } from "./CameraRig";
import type { Cast } from "./Cast";
import type { Effects } from "./Effects";
import type { Eyedropper } from "./Eyedropper";
import type { Hud } from "./Hud";
import type { InputController } from "./InputController";
import type { Ear } from "./SoundEffects";

/** Lo que comparten las partes del juego (esconderse, buscar, presentar). */
export interface Kit {
  readonly scene: THREE.Scene;
  readonly rig: CameraRig;
  readonly input: InputController;
  readonly hud: Hud;
  readonly cast: Cast;
  readonly fx: Effects;
  readonly dropper: Eyedropper;
}

/** Como se escucha desde la camara algo que suena en ese lugar. `reach`: metros a los que baja a la mitad. */
export function earAt(rig: CameraRig, x: number, z: number, reach: number): Ear {
  const { position, rotation } = rig.camera;
  const dx = x - position.x;
  const dz = z - position.z;
  const d = Math.hypot(dx, dz);
  return {
    pan: d > 0.4 ? ((dx * Math.cos(rotation.y) - dz * Math.sin(rotation.y)) / d) * 0.85 : 0,
    gain: 1 / (1 + (d / reach) ** 2),
  };
}

/** Pedido de movimiento (relativo a una camara con ese giro) pasado al mundo. */
export function toWorld(move: { side: number; forward: number }, yaw: number, speed: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: (move.side * c - move.forward * s) * speed, z: (-move.side * s - move.forward * c) * speed };
}
