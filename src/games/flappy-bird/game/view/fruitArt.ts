import { FRUIT_RADIUS } from "../constants";
import { between, makeRng } from "../sim/rng";
import { Brush } from "./brush";
import { hex, shade, type RGB } from "./color";
import type { PlaceId } from "./landscapes";

export const FRUIT_BOX = 30;

/** La fruta de cada lugar; todas redondas, con hoja y aro de puntitos. */
const FRUIT: Record<PlaceId, { skin: string; kind: "cereza" | "naranja" | "tuna" | "limon" }> = {
  campo: { skin: "#d8283c", kind: "cereza" },
  pueblo: { skin: "#f28a1e", kind: "naranja" },
  sierras: { skin: "#c22f6e", kind: "tuna" },
  costa: { skin: "#f4cf2e", kind: "limon" },
};

export const fruitColor = (place: PlaceId): RGB => hex(FRUIT[place].skin);

export function paintFruit(place: PlaceId, res: number): Brush {
  const b = new Brush(FRUIT_BOX * 2, -FRUIT_BOX, FRUIT_BOX, res, makeRng(97));
  const { ctx } = b;
  const r = FRUIT_RADIUS * 0.86;
  const { skin, kind } = FRUIT[place];
  const color = hex(skin);
  const ink = hex("#33222e");
  ctx.translate(FRUIT_BOX, 0);
  // Aro de puntitos crema: "esto se come".
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    b.oval(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10), 1.9, 1.9, [255, 246, 222]);
  }
  const ball = (x: number, y: number, rx: number, ry: number): void => {
    b.oval(x, y, rx + 2, ry + 2, ink);
    b.oval(x, y, rx, ry, color);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    b.dry(x - rx * 0.4, y + ry * 0.45, rx * 1.9, ry * 0.9, 0.5, shade(color, -0.36), 0.6);
    b.dry(x + rx * 0.1, y - ry * 0.2, rx * 1.3, ry * 0.6, -0.4, shade(color, 0.22), 0.6);
    ctx.restore();
    b.dab(x + rx * 0.36, y - ry * 0.42, rx * 0.34, rx * 0.24, 0.6, [255, 246, 226], 0.95);
  };
  const leaf = (x: number, y: number, a: number): void => {
    b.dab(x, y, 10, 7.5, a, ink);
    b.dab(x, y, 9, 4.6, a, hex("#5c9a3c"));
    b.dab(x + 1, y - 1, 6, 1.3, a, hex("#a9cf6a"));
  };
  if (kind === "cereza") {
    b.ink([-6, 2, 1, -12, 7, 1], 2.2, hex("#4a6a2c"), 0.3);
    ball(-6.5, 5, 7.6, 7.6);
    ball(7, 4, 7.6, 7.6);
    leaf(6, -11, -0.2);
  } else {
    if (kind === "limon") ball(0, 1, r * 1.1, r * 0.86);
    else ball(0, 1, r * (kind === "tuna" ? 0.86 : 1), r);
    if (kind === "tuna") for (let k = 0; k < 9; k++) b.oval(between(b.rng, -7, 7), between(b.rng, -6, 9), 1.1, 1.1, [255, 236, 200]);
    leaf(4, -r - 1, -0.5);
  }
  return b;
}
