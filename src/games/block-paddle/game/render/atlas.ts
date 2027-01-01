import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";
import { CAPSULE_H, CAPSULE_W, POWER_TIME, type PowerId } from "../constants";
import { POWER_COLOR, POWER_ICON } from "../icons";

/** Recorte del atlas en coordenadas de textura: u, v, ancho, alto. */
export type Uv = readonly [number, number, number, number];

const SIZE = 1024;
const C = 128;

export interface Atlas {
  texture: CanvasTexture;
  glow: Uv;
  core: Uv;
  flare: Uv;
  ring: Uv;
  shards: Uv[];
  capsule: Record<PowerId, Uv>;
  /** 0-9, y despues "×" y "+". */
  glyph: Uv[];
}

export const GLYPH_TIMES = 10;
export const GLYPH_PLUS = 11;
export const FONT = '"Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", "Noto Serif", Georgia, serif';

/** Todos los sprites chicos del juego en una sola textura, dibujada al arrancar. */
export function buildAtlas(): Atlas {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  // Margen de un texel para que el filtrado no traiga al vecino.
  const uv = (x: number, y: number, w: number, h: number): Uv => [(x + 1) / SIZE, (y + 1) / SIZE, (w - 2) / SIZE, (h - 2) / SIZE];
  const at = (cx: number, cy: number, draw: () => void): void => {
    ctx.save();
    ctx.translate(cx, cy);
    draw();
    ctx.restore();
  };
  const radial = (r: number, stops: [number, string][]): void => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  };

  at(C / 2, C / 2, () =>
    radial(62, [[0, "rgba(255,255,255,1)"], [0.18, "rgba(255,255,255,0.5)"], [0.45, "rgba(255,255,255,0.14)"], [1, "rgba(255,255,255,0)"]]),
  );
  at(C * 1.5, C / 2, () =>
    radial(60, [[0, "#fff"], [0.74, "#fff"], [0.84, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]),
  );
  at(C * 2.5, C / 2, () => {
    for (const [sx, sy] of [[1, 0.05], [0.05, 1]]) {
      ctx.save();
      ctx.scale(sx, sy);
      radial(62, [[0, "rgba(255,255,255,0.9)"], [0.4, "rgba(255,255,255,0.3)"], [1, "rgba(255,255,255,0)"]]);
      ctx.restore();
    }
  });
  at(C * 3.5, C / 2, () => {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 5;
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.stroke();
  });

  const shardShapes = [
    [[-50, 30], [8, -52], [50, 44]],
    [[-44, -36], [52, -14], [-10, 50]],
    [[-54, 4], [-6, -40], [54, -8], [10, 42]],
    [[-20, -54], [26, 6], [-6, 54]],
  ];
  const shards = shardShapes.map((pts, i) => {
    at(C * (4.5 + i), C / 2, () => {
      ctx.beginPath();
      pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      const g = ctx.createLinearGradient(-50, -50, 50, 50);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.5, "rgba(190,190,190,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0.8)");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 4;
      ctx.stroke();
    });
    return uv(C * (4 + i), 0, C, C);
  });

  // Capsulas: medallon ovalado de vidrio claro con el icono oscuro.
  const capsule = {} as Record<PowerId, Uv>;
  const cw = 184;
  const ch = Math.round((cw * (CAPSULE_H + 6)) / (CAPSULE_W + 6));
  const k = cw / (CAPSULE_W + 6);
  (Object.keys(POWER_TIME) as PowerId[]).forEach((p, i) => {
    const x = (i % 5) * 200;
    const y = 140 + Math.floor(i / 5) * 130;
    at(x + cw / 2, y + ch / 2, () => {
      const w = CAPSULE_W * k;
      const h = CAPSULE_H * k;
      const oval = (inset: number): void => {
        ctx.beginPath();
        ctx.roundRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, h / 2 - inset);
      };
      oval(0);
      ctx.fillStyle = "#15131a";
      ctx.fill();
      oval(4);
      ctx.strokeStyle = "#fff3d0";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      oval(10);
      const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, "#fffaf0");
      g.addColorStop(0.35, POWER_COLOR[p]);
      g.addColorStop(1, POWER_COLOR[p]);
      ctx.fillStyle = g;
      ctx.fill();
      // Cortes de plomo a los costados, para que se lea como vidrio.
      ctx.strokeStyle = "rgba(21,19,26,0.75)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * w * 0.27, -h / 2 + 10);
        ctx.quadraticCurveTo(s * w * 0.34, 0, s * w * 0.27, h / 2 - 10);
      }
      ctx.stroke();
      ctx.scale(2.75, 2.75);
      ctx.translate(-12, -12);
      ctx.fillStyle = "#1a1420";
      ctx.fill(new Path2D(POWER_ICON[p]), p === "magnet" ? "evenodd" : "nonzero");
    });
    capsule[p] = uv(x, y, cw, ch);
  });

  const glyph: Uv[] = [];
  ctx.font = `700 82px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  "0123456789×+".split("").forEach((ch2, i) => {
    const x = i * 80;
    const y = 420;
    ctx.strokeStyle = "rgba(12,9,18,0.9)";
    ctx.lineWidth = 12;
    ctx.strokeText(ch2, x + 40, y + 50);
    ctx.fillStyle = "#fff";
    ctx.fillText(ch2, x + 40, y + 50);
    glyph.push(uv(x, y, 80, 100));
  });

  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.premultiplyAlpha = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return {
    texture,
    glow: uv(0, 0, C, C),
    core: uv(C, 0, C, C),
    flare: uv(C * 2, 0, C, C),
    ring: uv(C * 3, 0, C, C),
    shards,
    capsule,
    glyph,
  };
}
