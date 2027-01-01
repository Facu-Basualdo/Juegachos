import { bandIndex } from "../bands";
import { BASE_WIDTH, BLOCK_HEIGHT } from "../constants";
import { noise, type PaperStock, type SpriteDef } from "./paper";
import { BLOCK_PAPERS, BLOCK_SPINES } from "./props";

/** Dibuja un bloque de papel: su recorte del estampado, el lomo y los bordes (rectos o rasgados). */

const H = BLOCK_HEIGHT;
/** Alto del lomo: dos hojas que asoman abajo. */
const SPINE = 6;
const TEETH = 7;
const HALF = BASE_WIDTH / 2;

/** La base es siempre el primer papel: papel madera. */
export function blockPaper(floor: number): SpriteDef {
  const set = BLOCK_PAPERS[bandIndex(floor)];
  return set[floor % set.length];
}

/**
 * Traza el bloque con la esquina superior izquierda en (0, 0). `u` es la x del mundo en la
 * que esta su borde izquierdo: de ahi sale que parte del estampado le toca, asi el bloque y
 * el pedazo cortado siguen siendo la misma hoja.
 */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  stock: PaperStock,
  floor: number,
  u: number,
  width: number,
  tornL: boolean,
  tornR: boolean,
  detail: boolean,
): void {
  const band = bandIndex(floor);
  const sprite = stock.get(blockPaper(floor));
  const k = sprite.img.width / sprite.w;
  const from = Math.min(BASE_WIDTH - 1, Math.max(0, u + HALF));
  const span = Math.min(width, BASE_WIDTH - from);

  // Lomo: dos hojas mas claras, una apenas corrida de la otra.
  ctx.fillStyle = "#8f7f8c";
  ctx.fillRect(0, H - SPINE, width, SPINE);
  ctx.fillStyle = BLOCK_SPINES[band];
  ctx.fillRect(0, H - SPINE, width, 2.4);
  ctx.fillRect(1, H - SPINE + 3.2, Math.max(0, width - 2), 2);

  // Cara
  const faceH = H - SPINE;
  ctx.drawImage(sprite.img, (from - sprite.x) * k, -sprite.y * k, Math.max(1, span * k), H * k, 0, 0, width, faceH);
  if (!detail) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(0, 0, width, 2);
    return;
  }
  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  ctx.fillRect(0, 0, width, 1.5);
  ctx.fillStyle = "rgba(25, 10, 45, 0.2)";
  ctx.fillRect(0, faceH - 1.3, width, 1.3);
  if (!tornL) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(0, 0, 1.3, faceH);
  }
  if (!tornR) {
    ctx.fillStyle = "rgba(25, 10, 45, 0.18)";
    ctx.fillRect(width - 1.3, 0, 1.3, H);
  }
  if (tornL) tear(ctx, 0, 1, floor * 2, width);
  if (tornR) tear(ctx, width, -1, floor * 2 + 1, width);
}

/** Borde rasgado: la fibra blanca del papel, con dientes hacia afuera y hacia adentro. */
function tear(ctx: CanvasRenderingContext2D, x: number, inward: 1 | -1, seed: number, width: number): void {
  const deep = Math.min(6.5, width * 0.4);
  ctx.beginPath();
  for (let i = 0; i <= TEETH; i++) {
    const out = noise(seed * 31 + i * 3 + 1) * 2.6;
    const y = (i / TEETH) * H;
    if (i === 0) ctx.moveTo(x - inward * out, y);
    else ctx.lineTo(x - inward * out, y);
  }
  for (let i = TEETH; i >= 0; i--) {
    const inn = deep * (0.35 + noise(seed * 31 + i * 3 + 2) * 0.65);
    ctx.lineTo(x + inward * inn, (i / TEETH) * H);
  }
  ctx.closePath();
  ctx.fillStyle = "#fffaf0";
  ctx.fill();
  ctx.strokeStyle = "rgba(25, 10, 45, 0.16)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
}
