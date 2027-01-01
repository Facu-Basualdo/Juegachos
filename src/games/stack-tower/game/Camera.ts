import { BLOCK_HEIGHT, CAMERA_FOLLOW, CAMERA_ROW, FIELD_HEIGHT, FIELD_WIDTH, GROUND_MARGIN } from "./constants";

/** Zona libre de la pantalla (en fracciones 0..1) donde se encuadra la torre al final. */
export interface FrameArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const KICK_STIFF = 420;
const KICK_DAMP = 17;
/** El resorte se integra a paso fijo: mismo asentamiento a cualquier fps. */
const KICK_STEP = 1 / 240;

/**
 * Camara vertical con profundidad. Cada capa tiene `depth` (1 = la torre, menos = mas
 * lejos): `layerScale` y `screenX/Y` resuelven el paralaje tambien cuando la camara
 * retrocede para mostrar la torre entera.
 */
export class Camera {
  /** Tamano visible en unidades. */
  viewW = FIELD_WIDTH;
  viewH = FIELD_HEIGHT;
  /** Pixeles CSS por unidad. */
  unit = 1;
  /** Altura que queda a media pantalla. */
  y = 0;
  x = 0;
  zoom = 1;
  /** Centro horizontal de la pantalla, en unidades. */
  cx = 0;
  /** Desplazamiento por golpe y sacudida. */
  kick = 0;
  shakeX = 0;

  private kickV = 0;
  private shake = 0;
  private shakeT = 0;
  private acc = 0;

  resize(cssW: number, cssH: number): void {
    this.unit = Math.min(cssW / FIELD_WIDTH, cssH / FIELD_HEIGHT);
    this.viewW = cssW / this.unit;
    this.viewH = cssH / this.unit;
  }

  /** Altura de camara con la vereda abajo. */
  get restY(): number {
    return this.viewH / 2 - GROUND_MARGIN;
  }

  reset(): void {
    this.y = this.restY;
    this.x = 0;
    this.zoom = 1;
    this.cx = this.viewW / 2;
    this.kick = 0;
    this.kickV = 0;
    this.shake = 0;
  }

  /** Sigue la fila activa durante la partida. */
  follow(rowFloor: number, towerX: number, dt: number): void {
    const row = (rowFloor + 0.5) * BLOCK_HEIGHT;
    const target = Math.max(this.restY, row - (0.5 - CAMERA_ROW) * this.viewH);
    const k = 1 - Math.exp(-CAMERA_FOLLOW * dt);
    this.y += (target - this.y) * k;
    // Apenas acompana a la torre de costado: que el recorrido siga entrando en el celu.
    this.x += (towerX * 0.55 - this.x) * (1 - Math.exp(-3 * dt));
    this.zoom += (1 - this.zoom) * k;
    this.cx += (this.viewW / 2 - this.cx) * k;
    this.settle(dt);
  }

  /** Retrocede hasta que la torre entera entra en la zona libre. */
  reveal(floors: number, area: FrameArea, dt: number): void {
    const top = area.top * this.viewH;
    const bottom = area.bottom * this.viewH;
    const height = (floors + 1) * BLOCK_HEIGHT;
    const z = Math.min(1, Math.max(0.05, (bottom - top - 26) / (height + 150)));
    const ground = bottom - 54 * z - 8;
    const targetY = (ground - this.viewH / 2) / z;
    const k = 1 - Math.exp(-2.6 * dt);
    const before = this.zoom;
    this.zoom = Math.exp(Math.log(this.zoom) + (Math.log(z) - Math.log(this.zoom)) * k);
    // La altura se interpola en pantalla (altura x zoom) para que el viaje no pegue saltos.
    const pan = this.y * before + (targetY * z - this.y * before) * k;
    this.y = pan / this.zoom;
    this.x += (0 - this.x) * k;
    this.cx += (((area.left + area.right) / 2) * this.viewW - this.cx) * k;
    this.settle(dt);
  }

  /** Golpe de un bloque al apoyarse. */
  punch(force: number): void {
    this.kickV += force;
  }

  rattle(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  private settle(dt: number): void {
    this.acc = Math.min(0.1, this.acc + dt);
    while (this.acc >= KICK_STEP) {
      this.acc -= KICK_STEP;
      this.kickV += (-KICK_STIFF * this.kick - KICK_DAMP * this.kickV) * KICK_STEP;
      this.kick += this.kickV * KICK_STEP;
    }
    this.shake *= Math.exp(-7 * dt);
    this.shakeT += dt;
    this.shakeX = Math.sin(this.shakeT * 61) * this.shake;
  }

  /** Cuanto se achica una capa cuando la camara retrocede. */
  layerScale(depth: number): number {
    return 1 / (1 + depth * (1 / this.zoom - 1));
  }

  screenX(x: number, depth: number, s: number): number {
    return this.cx + (x - this.x * depth) * s + this.shakeX * depth;
  }

  screenY(alt: number, depth: number, s: number): number {
    return this.viewH / 2 + ((this.y - alt) * s + this.kick) * depth;
  }

  /** Piso de la torre que corresponde a esa altura de la pantalla. */
  floorAt(screenY: number): number {
    return (this.y + (this.viewH / 2 - screenY) / this.zoom) / BLOCK_HEIGHT;
  }
}
