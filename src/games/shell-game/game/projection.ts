/**
 * Camara de la escena: una perspectiva fija que mira la mesa desde arriba. La fila
 * de vasos esta en z = 0; +z viene hacia el jugador. Todo lo que se dibuja sobre la
 * mesa (y la zona tactil de los vasos) sale de aca.
 */
export interface View {
  width: number;
  height: number;
  dpr: number;
  portrait: boolean;
  cx: number;
  /** Y de pantalla del centro de la fila. */
  rowY: number;
  /** Pixeles por unidad en la fila. */
  scale: number;
  sin: number;
  cos: number;
  /** Media mesa, en unidades. */
  halfWidth: number;
  halfDepth: number;
}

export interface Point {
  x: number;
  y: number;
  /** Pixeles por unidad en ese punto. */
  k: number;
}

const CAMERA_DISTANCE = 16;

export function computeView(width: number, height: number): View {
  const portrait = width / height < 1.1;
  const pitch = ((portrait ? 38 : 31) * Math.PI) / 180;
  const halfWidth = portrait ? 7.4 : 8.2;
  const halfDepth = portrait ? 4.9 : 4.5;
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  // En horizontal la mesa entera entra a lo ancho; en vertical el pano sigue de largo
  // por los costados y lo que se encuadra es la fila.
  const front = CAMERA_DISTANCE / (CAMERA_DISTANCE - halfDepth * cos);
  const scale = portrait
    ? Math.min(width / 12.4, height * 0.05)
    : Math.min((width * 0.94) / (2 * halfWidth * front), height * 0.074);
  return {
    width, height, portrait, sin, cos, halfWidth, halfDepth, scale,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    cx: width / 2,
    rowY: height * (portrait ? 0.69 : 0.645),
  };
}

/** Proyecta (x, y, z) a la pantalla. Escribe en `out` para no crear objetos por cuadro. */
export function project(v: View, x: number, y: number, z: number, out: Point): Point {
  const forward = CAMERA_DISTANCE - z * v.cos - y * v.sin;
  const up = y * v.cos - z * v.sin;
  const k = (v.scale * CAMERA_DISTANCE) / forward;
  out.x = v.cx + x * k;
  out.y = v.rowY - up * k;
  out.k = k;
  return out;
}
