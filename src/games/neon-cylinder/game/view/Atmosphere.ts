import * as THREE from "three";
import type { ZoneMark } from "../course/types";
import { clamp } from "../mathUtils";
import { zoneAt } from "./zones";

const PALETTE_KEYS = ["skyLow", "skyHigh", "glow", "wallA", "wallB", "line", "lip", "ink"] as const;
type PaletteKey = (typeof PALETTE_KEYS)[number];

const uniformName = (key: PaletteKey): string => `u${key[0].toUpperCase()}${key.slice(1)}`;

/**
 * Los uniforms que comparten todos los materiales del tunel (por referencia: se escriben
 * una vez por cuadro): la zona actual, la que viene y donde esta la frontera.
 */
export class Atmosphere {
  readonly uniforms: Record<string, THREE.IUniform> = {
    uCenter: { value: new THREE.Vector2() },
    uUnit: { value: 1 },
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uCameraZ: { value: 10 },
    uBoundary: { value: 1e9 },
    uSkyMix: { value: 0 },
    uMode: { value: [0, 0] },
    uSides: { value: [0, 0] },
  };
  private readonly loaded = [-1, -1];

  constructor() {
    for (const key of PALETTE_KEYS) this.uniforms[uniformName(key)] = { value: [new THREE.Color(), new THREE.Color()] };
  }

  /** `unit`: pixeles que mide una unidad del cielo (ver `CameraRig`). */
  setViewport(width: number, height: number, unit: number, cameraZ: number): void {
    (this.uniforms.uCenter.value as THREE.Vector2).set(width / 2, height / 2);
    this.uniforms.uUnit.value = unit;
    this.uniforms.uCameraZ.value = cameraZ;
  }

  update(time: number, travel: number, zones: readonly ZoneMark[]): void {
    const next = zones[1];
    this.load(0, zones[0].zone);
    this.load(1, next ? next.zone : zones[0].zone);
    this.uniforms.uTime.value = time;
    this.uniforms.uTravel.value = travel;
    this.uniforms.uBoundary.value = next ? next.s : 1e9;
    // El cielo cambia mientras el frente recorre los ultimos 80 de tunel.
    const ahead = next ? next.s - travel : Infinity;
    const k = clamp(1 - ahead / 80, 0, 1);
    this.uniforms.uSkyMix.value = k * k * (3 - 2 * k);
  }

  private load(slot: 0 | 1, zone: number): void {
    if (this.loaded[slot] === zone) return;
    this.loaded[slot] = zone;
    const data = zoneAt(zone);
    for (const key of PALETTE_KEYS) (this.uniforms[uniformName(key)].value as THREE.Color[])[slot].set(data[key]);
    (this.uniforms.uMode.value as number[])[slot] = data.mode;
    (this.uniforms.uSides.value as number[])[slot] = data.sides;
  }
}
