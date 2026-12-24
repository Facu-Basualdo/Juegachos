import * as THREE from "three";
import type { Body } from "./Body";
import type { CameraRig } from "./CameraRig";
import { BRUSHES, PAINT_SEND_MS, RECENT_COLORS } from "./constants";
import { ZONES, ZONE_OF } from "./Mannequin";
import { parseHex } from "./Paint";
import { SoundEffects } from "./SoundEffects";
import type { World } from "./World";

/** Entre una estampada del pincel y la siguiente, en fracciones de su radio. */
const SPACING = 0.32;
const MAX_STAMPS = 60;
const SOUND_MS = 85;
const RANGE = 12;

/** Partes: se pinta entera la que se toca. Pincel: se dibuja a mano. */
export type Tool = "parts" | "brush";

/** La mano que pinta: color, herramienta, trazos, partes enteras, deshacer y envio. */
export class Painter {
  /** Color elegido, o null si todavia no copio ninguno. */
  color: string | null = null;
  tool: Tool = "parts";
  brush = 1;
  readonly recent: string[] = [];

  private body: Body;
  private readonly rig: CameraRig;
  private last: { x: number; y: number } | null = null;
  private stroking = false;
  private dirty = false;
  private soundAt = 0;
  private sentVersion = -1;
  private sentAt = 0;

  constructor(body: Body, rig: CameraRig) {
    this.body = body;
    this.rig = rig;
  }

  startTurn(body: Body): void {
    this.body = body;
    this.color = null;
    this.tool = "parts";
    this.recent.length = 0;
    this.last = null;
    this.stroking = this.dirty = false;
    this.sentVersion = body.paint.version;
    this.sentAt = 0;
  }

  setColor(hex: string): void {
    this.color = hex;
    const at = this.recent.indexOf(hex);
    // Uno que ya estaba no se corre de lugar: el pulgar se acuerda donde lo dejo.
    if (at >= 0) return;
    this.recent.unshift(hex);
    if (this.recent.length > RECENT_COLORS) this.recent.pop();
  }

  // ---------- Partes ----------

  /**
   * La parte del cuerpo que se ve en ese punto, o null si ahi esta la casa. `slack`: pixeles
   * de perdon alrededor, porque un brazo es mas fino que el dedo que lo toca.
   */
  zoneAt(x: number, y: number, world: World, slack = 0): number | null {
    let part = this.partAt(x, y, world);
    for (let i = 0; part === null && slack > 0 && i < 16; i++) {
      const r = i < 8 ? slack / 2 : slack;
      const a = (i / 8) * Math.PI * 2;
      part = this.partAt(x + Math.cos(a) * r, y + Math.sin(a) * r, world);
    }
    return part === null ? null : ZONE_OF[part];
  }

  private partAt(x: number, y: number, world: World): number | null {
    this.rig.ray(x, y, _o, _d);
    const hit = this.body.raycast(_o, _d, RANGE);
    // Puede haber algo adelante.
    return hit && !world.raycast(_o, _d, hit.dist) ? hit.part : null;
  }

  /** Pinta entera una parte. Devuelve false si no hay color todavia. */
  fillZone(zone: number): boolean {
    if (!this.color) return false;
    const { paint } = this.body;
    SoundEffects.playSplash(false);
    // Repetir el mismo color no gasta un paso de "deshacer".
    if (paint.wears(ZONES[zone], this.color)) return true;
    paint.snapshot();
    paint.fillParts(ZONES[zone], this.color);
    return true;
  }

  // ---------- Pincel ----------

  /** Radio del pincel en pixeles si ese punto cae sobre el cuerpo. */
  cursor(x: number, y: number): number | null {
    this.rig.ray(x, y, _o, _d);
    const hit = this.body.raycast(_o, _d, RANGE);
    return hit ? this.pixels(hit.dist + this.rig.camera.near) : null;
  }

  private pixels(dist: number): number {
    return BRUSHES[this.brush] * this.body.scale * this.rig.pixelsPerMeter(dist);
  }

  /** Devuelve false si no hay color todavia. */
  start(x: number, y: number): boolean {
    if (!this.color) return false;
    this.body.paint.snapshot();
    this.stroking = true;
    this.last = { x, y };
    this.stamp(x, y);
    return true;
  }

  move(x: number, y: number): void {
    if (!this.stroking || !this.last) return;
    const dx = x - this.last.x;
    const dy = y - this.last.y;
    const d = Math.hypot(dx, dy);
    this.rig.ray(x, y, _o, _d);
    const near = this.body.raycast(_o, _d, RANGE)?.dist ?? 1.5 * this.body.scale;
    const step = Math.max(1.5, this.pixels(near) * SPACING);
    const n = Math.min(MAX_STAMPS, Math.floor(d / step));
    if (n === 0) return;
    for (let i = 1; i <= n; i++) this.stamp(this.last.x + (dx * i) / n, this.last.y + (dy * i) / n);
    this.last = { x, y };
  }

  end(undo: boolean): void {
    if (!this.stroking) return;
    this.stroking = false;
    this.last = null;
    this.flush();
    if (undo) this.body.paint.undo();
  }

  private stamp(x: number, y: number): void {
    this.rig.ray(x, y, _o, _d);
    const hit = this.body.raycast(_o, _d, RANGE);
    if (!hit) return;
    const center = this.body.toLocal(hit.point);
    const eye = this.body.toLocal(_o);
    if (!this.body.paint.dab(this.body.mats, center, eye, BRUSHES[this.brush], parseHex(this.color!))) return;
    this.dirty = true;
    const now = performance.now();
    if (now - this.soundAt > SOUND_MS) {
      this.soundAt = now;
      SoundEffects.playBrush(this.brush);
    }
  }

  // ---------- Todo y deshacer ----------

  /** Todo el cuerpo del color elegido. */
  bath(): boolean {
    if (!this.color) return false;
    this.body.paint.snapshot();
    this.body.paint.fill(this.color);
    SoundEffects.playSplash(true);
    return true;
  }

  undo(): boolean {
    if (this.stroking || !this.body.paint.undo()) return false;
    SoundEffects.playUndo();
    return true;
  }

  // ---------- Subir y mandar ----------

  /** Una subida a la placa por cuadro, por muchas pinceladas que haya. */
  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.body.paint.seal();
  }

  /**
   * Manda la pintura si cambio. En vivo va espaciada (y no en medio de un trazo, que
   * comprimir le cuesta unos milisegundos a un celu); `force` es la entrega final.
   */
  sync(now: number, send: (data: Uint8Array) => boolean, force = false): boolean {
    const { paint } = this.body;
    if (paint.version === this.sentVersion) return true;
    const wait = now - this.sentAt;
    if (!force && (wait < PAINT_SEND_MS || (this.stroking && wait < PAINT_SEND_MS * 3))) return true;
    this.flush();
    if (!send(paint.encode())) return false;
    this.sentAt = now;
    this.sentVersion = paint.version;
    return true;
  }
}

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
