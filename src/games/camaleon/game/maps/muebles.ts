import type { BoxOpts, MapBuilder, Tint } from "../MapBuilder";
import { cell } from "../textures-cells";

/**
 * Muebles y cosas de la casa. Cada funcion dibuja en su propio marco (origen en el piso,
 * el frente mira a +z) y se apoya con `x, z, yaw`. Lo que tiene nombre se registra con
 * `prop`, para el aviso de "piedra libre".
 */

export const WOOD = "#a3683c";
export const WOOD_DARK = "#6e4228";
export const WOOD_LIGHT = "#cf9a5f";
export const GREEN = "#3f7a55";
export const CREAM = "#f3e6c8";
export const WHITE = "#f1ece0";
export const METAL = "#a9a59b";
export const IRON = "#4a4440";
export const Q = Math.PI / 2;

type V3 = [number, number, number];
const NO_BOTTOM: BoxOpts["faces"] = { ny: null };

export interface MesaOpts {
  w?: number;
  d?: number;
  h?: number;
  tint?: Tint;
  cloth?: string;
  clothTint?: Tint;
  label?: string;
}

export function mesa(b: MapBuilder, x: number, z: number, yaw: number, o: MesaOpts = {}): void {
  const w = o.w ?? 1.4;
  const d = o.d ?? 0.85;
  const h = o.h ?? 0.78;
  const tint = o.tint ?? WOOD;
  b.at(x, 0, z, yaw, () =>
    b.prop(o.label ?? "la mesa", () => {
      b.box(0, h - 0.045, 0, w, 0.045, d, "madera", { tint });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) b.box(sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), 0.065, h - 0.045, 0.065, "madera", { tint, faces: { py: null, ny: null } });
      }
      if (o.cloth) {
        const drop = 0.26;
        b.box(0, h - drop, 0, w + 0.05, drop + 0.008, d + 0.05, o.cloth, { tint: o.clothTint, faces: NO_BOTTOM, solid: false });
      }
    }),
  );
}

export function silla(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = WOOD_DARK, seat = "mimbre"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la silla", () => {
      b.box(0, 0.42, 0, 0.42, 0.045, 0.42, "madera", { tint, faces: { py: { mat: seat, tint: "#ffffff" } }, solid: false });
      for (const sx of [-1, 1]) {
        b.bar([sx * 0.18, 0, 0.18], [sx * 0.17, 0.42, 0.17], 0.018, "madera", { tint, sides: 5 });
        b.bar([sx * 0.19, 0, -0.2], [sx * 0.18, 0.95, -0.23], 0.019, "madera", { tint, sides: 5 });
      }
      for (const y of [0.62, 0.8]) b.box(0, y, -0.215, 0.36, 0.09, 0.02, "madera", { tint, solid: false });
      b.solid(0, 0.22, 0, 0.42, 0.245, 0.42);
      b.solid(0, 0.46, -0.215, 0.42, 0.5, 0.05);
    }),
  );
}

export function cama(b: MapBuilder, x: number, z: number, yaw: number, w: number, l: number, quilt = "colcha", tint: Tint = WOOD_DARK): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la cama", () => {
      b.box(0, 0.0, -l / 2, w + 0.1, 1.05, 0.06, "madera", { tint });
      b.box(0, 0.0, l / 2, w + 0.1, 0.72, 0.06, "madera", { tint });
      b.box(0, 0.31, 0, w - 0.02, 0.1, l - 0.08, "madera", { tint, faces: { py: null } });
      b.box(0, 0.41, 0, w, 0.18, l - 0.08, "sabana", { faces: NO_BOTTOM });
      // La colcha cae a los costados y deja la almohada afuera.
      b.box(0, 0.33, 0.24, w + 0.05, 0.275, l - 0.62, quilt, { faces: NO_BOTTOM, solid: false });
      const pw = w > 1.2 ? w * 0.42 : w * 0.7;
      for (const px of w > 1.2 ? [-w * 0.24, w * 0.24] : [0]) {
        b.lathe(px, 0.585, -l / 2 + 0.3, [[0.0001, 0], [0.8, 0.02], [1, 0.06], [0.8, 0.105], [0.0001, 0.125]], "sabana", { sx: pw / 2, sz: 0.19, seg: 12 });
      }
    }),
  );
}

export function velador(b: MapBuilder, x: number, y: number, z: number, shade: Tint = "#ffffff", light = 1): void {
  b.lathe(x, y, z, [[0.07, 0], [0.075, 0.02], [0.03, 0.05], [0.045, 0.13], [0.02, 0.2], [0.012, 0.26]], "liso", { tint: "#c65a3c", seg: 8 });
  b.lathe(x, y + 0.24, z, [[0.13, 0], [0.075, 0.17]], "tulipa", { tint: shade, seg: 12 });
  if (light > 0) b.lamp(x, y + 0.3, z, 0.16, [2.6 * light, 1.75 * light, 0.95 * light]);
}

export function mesitaLuz(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = WOOD_DARK, lit = true): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la mesita de luz", () => {
      b.box(0, 0.12, 0, 0.42, 0.44, 0.36, "madera", { tint, faces: { pz: { mat: "cajones", uv: "fit", tint } } });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.17, 0, sz * 0.14, 0.04, 0.12, 0.04, "madera", { tint, solid: false });
      velador(b, -0.04, 0.56, -0.02, "#ffffff", lit ? 1 : 0);
    }),
  );
}

export function ropero(b: MapBuilder, x: number, z: number, yaw: number, w = 1.6, h = 2.0, tint: Tint = WOOD): void {
  const d = 0.58;
  b.at(x, 0, z, yaw, () =>
    b.prop("el ropero", () => {
      b.box(0, 0.08, 0, w, h - 0.08, d, "madera", { tint });
      b.box(0, 0, 0, w - 0.08, 0.08, d - 0.08, "madera", { tint: WOOD_DARK, faces: { py: null } });
      b.box(0, h, 0.01, w + 0.08, 0.06, d + 0.08, "madera", { tint: WOOD_DARK });
      const n = Math.round(w / 0.53);
      const k = w / n;
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + k * (i + 0.5);
        b.box(cx, 0.16, d / 2 + 0.008, k - 0.05, h - 0.3, 0.02, "madera", { tint: WOOD_LIGHT, solid: false, faces: { nz: null } });
        b.box(cx, 0.26, d / 2 + 0.022, k - 0.2, h - 0.5, 0.012, "madera", { tint, solid: false, faces: { nz: null } });
        b.sphere(cx + (i % 2 === 0 ? 1 : -1) * (k / 2 - 0.06), 1.0, d / 2 + 0.035, 0.022, "liso", { tint: "#dba236", seg: 6 });
      }
    }),
  );
}

export function valija(b: MapBuilder, x: number, y: number, z: number, yaw: number, tint: Tint, w = 0.62): void {
  b.box(x, y, z, w, 0.2, 0.42, "liso", { tint, yaw });
  for (const s of [-1, 1]) b.box(x + s * w * 0.27 * Math.cos(yaw), y + 0.001, z - s * w * 0.27 * Math.sin(yaw), 0.045, 0.204, 0.426, "liso", { tint: "#5d3a24", yaw, solid: false });
}

export function comoda(b: MapBuilder, x: number, z: number, yaw: number, w = 1.1, tint: Tint = WOOD): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la cómoda", () => {
      b.box(0, 0.08, 0, w, 0.78, 0.44, "madera", { tint });
      b.box(0, 0.86, 0, w + 0.05, 0.035, 0.48, "madera", { tint: WOOD_DARK });
      b.box(0, 0, 0, w - 0.06, 0.08, 0.38, "madera", { tint: WOOD_DARK, faces: { py: null } });
      for (let i = 0; i < 3; i++) b.box(0, 0.11 + i * 0.25, 0.225, w - 0.06, 0.23, 0.02, "cajones", { tint: WOOD_LIGHT, uv: "fit", solid: false, faces: { nz: null, px: { mat: "madera", tint }, nx: { mat: "madera", tint }, py: { mat: "madera", tint }, ny: { mat: "madera", tint } } });
    }),
  );
}

export interface SillonOpts {
  w?: number;
  mat?: string;
  tint?: Tint;
  cushion?: Tint;
  label?: string;
}

export function sillon(b: MapBuilder, x: number, z: number, yaw: number, o: SillonOpts = {}): void {
  const w = o.w ?? 1.9;
  const mat = o.mat ?? "tapizado";
  const tint = o.tint;
  const arm = 0.17;
  const inner = w - arm * 2;
  b.at(x, 0, z, yaw, () =>
    b.prop(o.label ?? "el sillón", () => {
      b.box(0, 0.09, 0.02, w - 0.04, 0.22, 0.8, mat, { tint });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2 - 0.09), 0, sz * 0.32, 0.06, 0.09, 0.06, "madera", { tint: WOOD_DARK, solid: false, faces: { py: null } });
      const n = Math.max(1, Math.round(inner / 0.7));
      for (let i = 0; i < n; i++) b.box(-inner / 2 + (inner / n) * (i + 0.5), 0.31, 0.08, inner / n - 0.015, 0.14, 0.7, mat, { tint: o.cushion ?? tint, faces: NO_BOTTOM });
      b.box(0, 0.31, -0.32, w - 0.04, 0.58, 0.2, mat, { tint, tilt: -0.1 });
      for (const s of [-1, 1]) b.box(s * (w / 2 - arm / 2), 0.09, 0.03, arm, 0.52, 0.82, mat, { tint });
    }),
  );
}

export function tele(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("la tele", () => {
      b.box(0, 0.03, 0, 0.66, 0.48, 0.42, "madera", { tint: WOOD });
      b.box(-0.07, 0.08, 0.212, 0.46, 0.38, 0.02, "cuadros", { uv: "fit", solid: false, faces: { pz: { uv: cell(12) }, nz: null, px: { mat: "liso", tint: IRON }, nx: { mat: "liso", tint: IRON }, py: { mat: "liso", tint: IRON }, ny: { mat: "liso", tint: IRON } } });
      for (const yy of [0.18, 0.3, 0.4]) b.cyl(0.24, yy, 0.21, 0.025, 0.001, "liso", { tint: CREAM, seg: 6 });
      b.box(0.24, 0.14, 0.215, 0.1, 0.32, 0.012, "liso", { tint: CREAM, solid: false, faces: { nz: null } });
      b.bar([0, 0.51, -0.05], [-0.26, 0.95, -0.05], 0.006, "liso", { tint: METAL, sides: 4 });
      b.bar([0, 0.51, -0.05], [0.22, 0.98, -0.05], 0.006, "liso", { tint: METAL, sides: 4 });
      for (const sx of [-1, 1]) b.box(sx * 0.25, 0, 0, 0.05, 0.03, 0.34, "liso", { tint: IRON, solid: false });
    }),
  );
}

export function biblioteca(b: MapBuilder, x: number, z: number, yaw: number, w: number, h: number, o: { tint?: Tint; back?: string; label?: string; fill?: number } = {}): void {
  const d = 0.3;
  const tint = o.tint ?? WOOD;
  const t = 0.035;
  b.at(x, 0, z, yaw, () =>
    b.prop(o.label ?? "la biblioteca", () => {
      for (const s of [-1, 1]) b.box(s * (w / 2 - t / 2), 0, 0, t, h, d, "madera", { tint, solid: false });
      b.box(0, 0, -d / 2 + 0.012, w - 2 * t, h, 0.024, "machimbre", { tint, solid: false });
      const rows = Math.round(h / 0.36);
      const k = (h - t) / rows;
      for (let i = 0; i <= rows; i++) b.box(0, i * k, 0.01, w - 2 * t, t, d - 0.02, "madera", { tint, solid: false });
      for (let i = 0; i < rows; i++) {
        const y = i * k + t;
        const len = (w - 2 * t) * (0.45 + 0.5 * b.rnd());
        const side = i % 2 === 0 ? -1 : 1;
        const cx = side * ((w - 2 * t) / 2 - len / 2);
        if (b.rnd() < (o.fill ?? 0.86)) {
          b.box(cx, y, -0.01, len, 0.2 + 0.05 * b.rnd(), 0.2, "libros", { solid: false, uv: "world", faces: { ny: null, nz: null, py: { mat: "liso", tint: CREAM } } });
          const gap = (w - 2 * t) - len;
          if (gap > 0.2) florero(b, -side * ((w - 2 * t) / 2 - gap / 2), y, 0, 0.6 + 0.3 * b.rnd(), b.pick(["#2f5f8f", "#c65a3c", "#dba236", "#3f7a55"]), false);
        } else {
          for (let q = 0; q < 3; q++) florero(b, -w / 2 + 0.2 + q * 0.24, y, 0, 0.55, b.pick(["#2f5f8f", "#c65a3c", "#f3e6c8"]), false);
        }
      }
      b.solid(0, 0, 0, w, h, d);
    }),
  );
}

export function florero(b: MapBuilder, x: number, y: number, z: number, k: number, tint: Tint, flowers = true): void {
  b.lathe(x, y, z, [[0.05 * k, 0], [0.085 * k, 0.07 * k], [0.09 * k, 0.13 * k], [0.045 * k, 0.24 * k], [0.06 * k, 0.29 * k]], "liso", { tint, seg: 9 });
  if (!flowers) return;
  const colors = ["#c65a3c", "#dba236", "#dfa090", "#f8eed6"];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const r = i === 4 ? 0 : 0.09 * k;
    const p: V3 = [x + Math.sin(a) * r, y + (0.46 + 0.07 * (i % 2)) * k, z + Math.cos(a) * r];
    b.bar([x, y + 0.26 * k, z], p, 0.006, "liso", { tint: GREEN, sides: 3 });
    b.sphere(p[0], p[1], p[2], 0.05 * k, "liso", { tint: colors[i % 4], seg: 7, sy: 0.7 });
  }
}

export function vajillero(b: MapBuilder, x: number, z: number, yaw: number, w = 1.6, tint: Tint = WOOD_DARK): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el aparador", () => {
      b.box(0, 0.07, 0, w, 0.83, 0.46, "madera", { tint });
      b.box(0, 0, 0, w - 0.08, 0.07, 0.38, "madera", { tint: "#4b2d1b", faces: { py: null } });
      b.box(0, 0.9, 0.01, w + 0.05, 0.04, 0.52, "madera", { tint: WOOD });
      const n = 3;
      for (let i = 0; i < n; i++) {
        const k = w / n;
        const cx = -w / 2 + k * (i + 0.5);
        b.box(cx, 0.14, 0.235, k - 0.06, 0.48, 0.02, "madera", { tint: WOOD, solid: false, faces: { nz: null } });
        b.box(cx, 0.66, 0.235, k - 0.06, 0.18, 0.02, "madera", { tint: WOOD, solid: false, faces: { nz: null } });
        b.sphere(cx, 0.75, 0.255, 0.02, "liso", { tint: "#dba236", seg: 6 });
        b.sphere(cx + (i < 2 ? k / 2 - 0.08 : -k / 2 + 0.08), 0.4, 0.255, 0.02, "liso", { tint: "#dba236", seg: 6 });
      }
      // Alzada con platos parados.
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.02), 0.94, -0.1, 0.04, 0.95, 0.26, "madera", { tint, solid: false });
      b.box(0, 0.94, -0.215, w - 0.08, 0.95, 0.02, "machimbre", { tint: WOOD, solid: false, faces: { nz: null } });
      for (const y of [1.36, 1.86]) b.box(0, y, -0.1, w, 0.035, 0.26, "madera", { tint, solid: false });
      const colors = ["#f1ece0", "#2f5f8f", "#c65a3c", "#f1ece0", "#3f7a55"];
      for (let i = 0; i < 5; i++) {
        const cx = -w / 2 + 0.2 + (i * (w - 0.4)) / 4;
        plato(b, cx, 1.53, -0.15, 0.125, colors[i]);
      }
      for (let i = 0; i < 4; i++) {
        const cx = -w / 2 + 0.26 + (i * (w - 0.52)) / 3;
        if (i === 1) florero(b, cx, 0.94, -0.06, 0.85, "#2f5f8f", false);
        else plato(b, cx, 1.08, -0.15, 0.11, colors[(i + 2) % 5]);
      }
      b.solid(0, 0.9, -0.1, w, 1.0, 0.26);
    }),
  );
}

/** Plato parado contra la pared: redondo, con el centro claro. */
export function plato(b: MapBuilder, x: number, y: number, z: number, r: number, tint: Tint): void {
  b.at(x, y, z, 0, () => {
    const seg = 14;
    for (const [rr, dz, color] of [[r, 0, tint], [r * 0.62, 0.006, "#f8eed6"]] as const) {
      const pts: V3[] = [];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr, dz + 0.012]);
      }
      for (let i = 0; i < seg; i += 2) b.leaf([0, 0, dz + 0.012], pts[i], pts[i + 2], pts[i + 1], "liso", color);
    }
  });
}

export function cuadro(b: MapBuilder, x: number, y: number, z: number, yaw: number, i: number, w = 0.55, h = w): void {
  b.at(x, y, z, yaw, () => {
    b.box(0, 0, 0.012, w, h, 0.028, "cuadros", { uv: "fit", solid: false, faces: { pz: { uv: cell(i) }, nz: null, px: { mat: "madera", tint: WOOD_DARK }, nx: { mat: "madera", tint: WOOD_DARK }, py: { mat: "madera", tint: WOOD_DARK }, ny: { mat: "madera", tint: WOOD_DARK } } });
  });
}

export function cartel(b: MapBuilder, x: number, y: number, z: number, yaw: number, i: number, w: number, h: number): void {
  b.at(x, y, z, yaw, () => {
    b.box(0, 0, 0.01, w, h, 0.022, "carteles", { uv: "fit", solid: false, faces: { pz: { uv: cell(i) }, nz: null, px: { mat: "liso", tint: IRON }, nx: { mat: "liso", tint: IRON }, py: { mat: "liso", tint: IRON }, ny: { mat: "liso", tint: IRON } } });
  });
}

export function alfombra(b: MapBuilder, x: number, z: number, yaw: number, w: number, d: number, mat = "alfombra", tint?: Tint): void {
  b.box(x, 0.001, z, w, 0.014, d, mat, { yaw, tint, uv: mat === "alfombra" ? "fit" : "local", solid: false, faces: { ny: null, px: { mat: "liso", tint: "#5f2028" }, nx: { mat: "liso", tint: "#5f2028" }, pz: { mat: "liso", tint: "#e6cf98" }, nz: { mat: "liso", tint: "#e6cf98" } } });
}

// ---------- Estructura ----------

export function piso(b: MapBuilder, x0: number, z0: number, x1: number, z1: number, mat: string, tint?: string): void {
  b.box((x0 + x1) / 2, -0.05, (z0 + z1) / 2, x1 - x0, 0.05, z1 - z0, mat, { tint, uv: "world", solid: false, faces: { ny: null, px: null, nx: null, pz: null, nz: null } });
}

/** Techo de un ambiente: tapa el sol y se esconde en las vistas desde arriba. */
export function techo(b: MapBuilder, x0: number, z0: number, x1: number, z1: number, mat = "revoque", tint = "#f3ecdc"): void {
  b.box((x0 + x1) / 2, b.height, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, mat, { tint, uv: "world", roof: true, faces: { px: null, nx: null, pz: null, nz: null, py: null } });
}

/** La vereda de afuera: solo se ve desde arriba. */
export function vereda(b: MapBuilder): void {
  b.box(0, -0.14, 0, 46, 0.04, 46, "vereda", { uv: "world", solid: false, faces: { ny: null, px: null, nx: null, pz: null, nz: null } });
}

/** Medidas [ancho, alto, fondo] de cada paquete de la hoja `productos`. */
const PACKS: [number, number, number][] = [
  [0.13, 0.2, 0.09], [0.12, 0.22, 0.07], [0.2, 0.13, 0.08], [0.13, 0.19, 0.09],
  [0.16, 0.1, 0.08], [0.13, 0.15, 0.1], [0.13, 0.19, 0.08], [0.11, 0.13, 0.11],
  [0.11, 0.27, 0.09], [0.12, 0.09, 0.07], [0.1, 0.17, 0.07], [0.15, 0.09, 0.09],
  [0.14, 0.12, 0.13], [0.13, 0.19, 0.08], [0.14, 0.07, 0.1], [0.15, 0.11, 0.08],
];

/** Un estante lleno, como los acomoda un almacenero: varios iguales y al lado otros. */
export function estante(b: MapBuilder, x0: number, x1: number, y: number, z: number, room: number, k = 1.12): void {
  let x = x0;
  let item = Math.floor(b.rnd() * 16);
  // Se corta cuando ya nada entra en lo que queda.
  for (let miss = 0; miss < 12; miss++) {
    const [pw, ph, pd] = PACKS[item];
    const w = pw * k;
    const h = ph * k;
    const n = Math.min(2 + Math.floor(b.rnd() * 3), Math.floor((x1 - x) / (w + 0.006)));
    if (h < room && n > 0) {
      const high = Math.min(h < 0.14 ? 2 : 1, Math.floor(room / h));
      for (let r = 0; r < high; r++) {
        for (let i = 0; i < n; i++) {
          b.box(x + w * (i + 0.5) + 0.006 * i, y + r * h, z, w, h, pd * k, "productos", {
            uv: cell(item), solid: false,
            faces: { ny: null, nz: null, py: r === high - 1 ? { mat: "liso", tint: "#e9dcc0" } : null, nx: i === 0 ? undefined : null, px: i === n - 1 ? undefined : null },
          });
        }
      }
      x += n * (w + 0.006) + 0.02 + 0.05 * b.rnd();
      miss = 0;
    }
    item = (item + 1 + Math.floor(b.rnd() * 14)) % 16;
  }
}

export interface EstanteriaOpts {
  d?: number;
  rows?: number;
  tint?: Tint;
  label?: string;
  /** Cuantos estantes de abajo quedan vacios (o con otra cosa). */
  skip?: number;
}

/** Estanteria de pared con mercaderia. */
export function estanteria(b: MapBuilder, x: number, z: number, yaw: number, w: number, h: number, o: EstanteriaOpts = {}): void {
  const d = o.d ?? 0.32;
  const rows = o.rows ?? Math.round(h / 0.4);
  const tint = o.tint ?? WOOD_LIGHT;
  const t = 0.034;
  const k = (h - t) / rows;
  b.at(x, 0, z, yaw, () =>
    b.prop(o.label ?? "la estantería", () => {
      for (const s of [-1, 1]) b.box(s * (w / 2 - t / 2), 0, 0, t, h, d, "madera", { tint, solid: false });
      b.box(0, 0, -d / 2 + 0.012, w - 2 * t, h, 0.024, "machimbre", { tint, solid: false, faces: { nz: null, px: null, nx: null, py: null, ny: null } });
      for (let i = 0; i <= rows; i++) b.box(0, i * k, 0, w - 2 * t, t, d - 0.02, "madera", { tint, solid: false, faces: { nz: null, px: null, nx: null } });
      for (let i = o.skip ?? 0; i < rows; i++) estante(b, -w / 2 + t + 0.03, w / 2 - t - 0.02, i * k + t, 0.02, k - t - 0.02);
      b.solid(0, 0, 0, w, h, d);
    }),
  );
}

/** El gato, dormido y enroscado. Esta en los tres lugares: nunca se despierta. */
export function gato(b: MapBuilder, x: number, y: number, z: number, yaw: number, tint: Tint = "#d98a45"): void {
  const light = "#f3e2c4";
  b.at(x, y, z, yaw, () =>
    b.prop("el gato", () => {
      b.lathe(0, 0, 0, [[0.13, 0], [0.175, 0.05], [0.16, 0.1], [0.09, 0.14], [0.0001, 0.15]], "liso", { tint, seg: 12, sx: 1.12 });
      b.sphere(0.13, 0.1, 0.07, 0.072, "liso", { tint, seg: 9, sy: 0.85 });
      b.sphere(0.165, 0.085, 0.115, 0.034, "liso", { tint: light, seg: 7 });
      for (const s of [-1, 1]) b.leaf([0.13 + s * 0.055, 0.14, 0.05], [0.13 + s * 0.015, 0.155, 0.055], [0.13 + s * 0.045, 0.2, 0.045], [0.13 + s * 0.043, 0.2, 0.046], "liso", tint);
      // La cola le da la vuelta.
      for (let i = 0; i < 6; i++) {
        const a = 2.6 + i * 0.42;
        const c = 2.6 + (i + 1) * 0.42;
        const r = 0.185;
        b.bar([Math.cos(a) * r * 1.1, 0.03, Math.sin(a) * r], [Math.cos(c) * r * 1.1, 0.03, Math.sin(c) * r], 0.028, "liso", { tint: i > 3 ? light : tint, sides: 6 });
      }
      b.solid(0, 0, 0, 0.32, 0.13, 0.3);
    }),
  );
}

// ---------- Cocina ----------

export function mesada(b: MapBuilder, x: number, z: number, yaw: number, w: number, o: { door?: Tint; sink?: number; label?: string } = {}): void {
  b.at(x, 0, z, yaw, () =>
    b.prop(o.label ?? "la mesada", () => {
      const door = o.door ?? "#8fb39b";
      b.box(0, 0.09, 0, w, 0.75, 0.54, "liso", { tint: CREAM });
      b.box(0, 0, -0.03, w, 0.09, 0.46, "liso", { tint: "#6b5a4a", faces: { py: null } });
      b.box(0, 0.84, 0.01, w + 0.02, 0.045, 0.6, "granito");
      const n = Math.max(1, Math.round(w / 0.5));
      const k = w / n;
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + k * (i + 0.5);
        b.box(cx, 0.13, 0.275, k - 0.03, 0.67, 0.018, "liso", { tint: door, solid: false, faces: { nz: null } });
        b.box(cx + (i % 2 === 0 ? 1 : -1) * (k / 2 - 0.07), 0.62, 0.29, 0.02, 0.1, 0.02, "liso", { tint: METAL, solid: false });
      }
      if (o.sink !== undefined) {
        b.box(o.sink, 0.878, 0.03, 0.52, 0.01, 0.38, "liso", { tint: "#d5d2c8", solid: false });
        b.box(o.sink, 0.8785, 0.03, 0.44, 0.012, 0.3, "liso", { tint: "#8b8d88", solid: false });
        b.bar([o.sink, 0.88, -0.2], [o.sink, 1.12, -0.2], 0.013, "liso", { tint: METAL });
        b.bar([o.sink, 1.12, -0.2], [o.sink, 1.1, -0.02], 0.012, "liso", { tint: METAL });
      }
    }),
  );
}

export function alacena(b: MapBuilder, x: number, y: number, z: number, yaw: number, w: number, tint: Tint = "#8fb39b"): void {
  b.at(x, y, z, yaw, () =>
    b.prop("la alacena", () => {
      b.box(0, 0, 0, w, 0.62, 0.3, "liso", { tint: CREAM });
      const n = Math.max(1, Math.round(w / 0.45));
      const k = w / n;
      for (let i = 0; i < n; i++) b.box(-w / 2 + k * (i + 0.5), 0.02, 0.155, k - 0.025, 0.58, 0.016, "liso", { tint, solid: false, faces: { nz: null } });
    }),
  );
}

export function cocina(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la cocina", () => {
      b.box(0, 0.05, 0, 0.6, 0.82, 0.56, "liso", { tint: WHITE, faces: { pz: { mat: "carteles", uv: cell(15), tint: "#ffffff" }, ny: null } });
      b.box(0, 0.87, 0, 0.62, 0.02, 0.58, "liso", { tint: METAL });
      b.box(0, 0.87, -0.27, 0.6, 0.22, 0.03, "liso", { tint: WHITE });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 0.15, 0.89, sz * 0.13, 0.085, 0.014, "liso", { tint: IRON, seg: 10 });
      // Pava.
      b.lathe(0.15, 0.904, 0.13, [[0.085, 0], [0.095, 0.05], [0.075, 0.12], [0.03, 0.15], [0.012, 0.18]], "liso", { tint: "#3f7fa0", seg: 10 });
      b.bar([0.21, 0.96, 0.17], [0.29, 1.03, 0.22], 0.012, "liso", { tint: "#3f7fa0", sides: 5 });
    }),
  );
}

export function heladera(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = "#f3ead2"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la heladera", () => {
      b.box(0, 0.06, -0.02, 0.68, 1.5, 0.58, "liso", { tint });
      b.box(0, 0.1, 0.285, 0.66, 1.42, 0.05, "liso", { tint, faces: { pz: { mat: "carteles", uv: cell(13), tint: "#ffffff" }, nz: null } });
      b.box(0, 0, -0.02, 0.6, 0.06, 0.5, "liso", { tint: IRON, faces: { py: null } });
      b.box(-0.24, 0.86, 0.33, 0.035, 0.26, 0.03, "liso", { tint: METAL, solid: false });
      pinguino(b, -0.14, 1.56, 0);
      b.box(0.17, 1.56, -0.02, 0.26, 0.13, 0.2, "mimbre", { solid: false });
      for (const [dx, c] of [[-0.06, "#c65a3c"], [0.05, "#dba236"]] as const) b.sphere(0.17 + dx, 1.72, 0, 0.055, "liso", { tint: c, seg: 8 });
    }),
  );
}

/** La jarra de vino con forma de pinguino. */
export function pinguino(b: MapBuilder, x: number, y: number, z: number): void {
  b.lathe(x, y, z, [[0.06, 0], [0.085, 0.06], [0.075, 0.15], [0.045, 0.2], [0.05, 0.24], [0.02, 0.285], [0.0001, 0.29]], "liso", { tint: "#f8eed6", seg: 10 });
  b.lathe(x, y + 0.1, z - 0.012, [[0.08, 0], [0.079, 0.06], [0.05, 0.1], [0.056, 0.14], [0.02, 0.19], [0.0001, 0.195]], "liso", { tint: "#2f5f8f", seg: 10 });
  b.bar([x, y + 0.235, z + 0.03], [x, y + 0.225, z + 0.095], 0.016, "liso", { tint: "#dba236", r2: 0.004, sides: 5 });
}

export function calefon(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("el calefón", () => {
      b.box(0, 0, 0, 0.36, 0.66, 0.24, "liso", { tint: WHITE });
      b.box(0, 0.06, 0.125, 0.12, 0.05, 0.02, "liso", { tint: "#c65a3c", solid: false });
      b.bar([0, 0.66, 0], [0, 1.1, 0], 0.05, "liso", { tint: METAL, sides: 8 });
      for (const s of [-1, 1]) b.bar([s * 0.1, 0, 0], [s * 0.1, -0.35, -0.08], 0.012, "liso", { tint: "#b87f4a", sides: 5 });
    }),
  );
}

export function garrafa(b: MapBuilder, x: number, z: number, tint: Tint = "#dba236"): void {
  b.prop("la garrafa", () => {
    b.lathe(x, 0, z, [[0.13, 0], [0.155, 0.04], [0.155, 0.36], [0.11, 0.45], [0.05, 0.48], [0.05, 0.53], [0.0001, 0.53]], "liso", { tint, seg: 12, solid: true });
    b.lathe(x, 0.47, z, [[0.09, 0], [0.09, 0.09]], "liso", { tint: IRON, seg: 8 });
  });
}

export function tacho(b: MapBuilder, x: number, z: number, tint: Tint = "#8fb39b", h = 0.55): void {
  b.prop("el tacho", () => {
    b.lathe(x, 0, z, [[0.14, 0], [0.175, h], [0.185, h], [0.185, h + 0.03], [0.05, h + 0.08], [0.0001, h + 0.08]], "liso", { tint, seg: 12, solid: true });
  });
}

export function escoba(b: MapBuilder, x: number, z: number, lean: V3): void {
  b.bar([x, 0.24, z], [x + lean[0], 1.4, z + lean[2]], 0.012, "madera", { tint: WOOD_LIGHT, sides: 5 });
  b.box(x, 0, z, 0.3, 0.25, 0.06, "mimbre", { solid: false });
}

export function balde(b: MapBuilder, x: number, z: number, tint: Tint): void {
  b.lathe(x, 0, z, [[0.1, 0], [0.14, 0.26], [0.13, 0.26], [0.095, 0.02], [0.0001, 0.02]], "liso", { tint, seg: 11, solid: true });
}

// ---------- Baño ----------

export function inodoro(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el inodoro", () => {
      b.lathe(0, 0, 0.06, [[0.12, 0], [0.1, 0.12], [0.17, 0.32], [0.19, 0.38], [0.0001, 0.38]], "liso", { tint: WHITE, seg: 12, sz: 1.2 });
      b.lathe(0, 0.38, 0.06, [[0.195, 0], [0.195, 0.03], [0.0001, 0.035]], "madera", { tint: WOOD, seg: 12, sz: 1.2, uv: "local" });
      b.box(0, 0.36, -0.24, 0.42, 0.42, 0.17, "liso", { tint: WHITE });
      b.solid(0, 0, 0.06, 0.34, 0.41, 0.42);
    }),
  );
}

export function bidet(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el bidet", () => {
      b.lathe(0, 0, 0.04, [[0.12, 0], [0.1, 0.12], [0.17, 0.33], [0.185, 0.38], [0.14, 0.38], [0.1, 0.3], [0.0001, 0.28]], "liso", { tint: WHITE, seg: 12, sz: 1.25 });
      b.bar([0, 0.38, -0.16], [0, 0.46, -0.15], 0.012, "liso", { tint: METAL, sides: 5 });
      b.solid(0, 0, 0.04, 0.32, 0.38, 0.42);
    }),
  );
}

export function lavatorio(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el lavatorio", () => {
      b.lathe(0, 0, -0.04, [[0.11, 0], [0.07, 0.15], [0.08, 0.68]], "liso", { tint: WHITE, seg: 10 });
      b.box(0, 0.68, 0, 0.54, 0.17, 0.42, "liso", { tint: WHITE });
      b.box(0, 0.846, 0.02, 0.4, 0.006, 0.27, "liso", { tint: "#c9cfca", solid: false });
      for (const s of [-1, 1]) b.bar([s * 0.1, 0.85, -0.16], [s * 0.1, 0.92, -0.13], 0.014, "liso", { tint: METAL, sides: 5 });
      b.solid(0, 0, -0.04, 0.2, 0.68, 0.2);
    }),
  );
}

export function banadera(b: MapBuilder, x: number, z: number, yaw: number, w = 1.7): void {
  const d = 0.74;
  const h = 0.52;
  const t = 0.075;
  b.at(x, 0, z, yaw, () =>
    b.prop("la bañadera", () => {
      b.box(0, 0, d / 2 - t / 2, w, h, t, "liso", { tint: WHITE });
      b.box(0, 0, -d / 2 + t / 2, w, h, t, "liso", { tint: WHITE });
      for (const s of [-1, 1]) b.box(s * (w / 2 - t / 2), 0, 0, t, h, d - 2 * t, "liso", { tint: WHITE, faces: { pz: null, nz: null } });
      b.box(0, 0, 0, w - 2 * t, 0.1, d - 2 * t, "liso", { tint: "#e3e5de", faces: { ny: null, px: null, nx: null, pz: null, nz: null } });
      b.bar([-w / 2 + 0.12, h + 0.02, 0], [-w / 2 + 0.12, h + 0.17, 0], 0.016, "liso", { tint: METAL });
      b.bar([-w / 2 + 0.12, h + 0.17, 0], [-w / 2 + 0.24, h + 0.13, 0], 0.014, "liso", { tint: METAL });
    }),
  );
}

/** Tela colgada de un barral, con pliegues. */
export function cortina(b: MapBuilder, a: V3, c: V3, h: number, folds: number, mat = "cortina", tint?: Tint): void {
  b.cloth([a[0], a[1] - h, a[2]], [c[0], c[1] - h, c[2]], a, c, mat, { folds, depth: 0.035, tint });
}

export function barral(b: MapBuilder, a: V3, c: V3): void {
  b.bar(a, c, 0.014, "madera", { tint: WOOD_DARK });
}

// ---------- Plantas y patio ----------

export function maceta(b: MapBuilder, x: number, z: number, k: number, kind: "malvon" | "sansevieria" | "helecho" | "cactus" | "potus", y = 0, tint: Tint = "#c0623f"): void {
  b.prop("la maceta", () => {
    b.lathe(x, y, z, [[0.12 * k, 0], [0.17 * k, 0.26 * k], [0.19 * k, 0.26 * k], [0.19 * k, 0.32 * k], [0.15 * k, 0.32 * k]], "liso", { tint, seg: 11 });
    b.lathe(x, y + 0.3 * k, z, [[0.16 * k, 0], [0.0001, 0.01]], "liso", { tint: "#5d3a24", seg: 9 });
    const top = y + 0.31 * k;
    if (kind === "malvon") {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = i === 0 ? 0 : (0.09 + 0.05 * (i % 2)) * k;
        const h = (0.14 + 0.09 * ((i * 3) % 4)) * k;
        b.sphere(x + Math.sin(a) * r, top + h, z + Math.cos(a) * r, 0.105 * k, "liso", { tint: i % 2 ? "#4b8a55" : "#5f9a5c", seg: 7 });
        if (i % 2 === 0) b.sphere(x + Math.sin(a) * r * 1.3, top + h + 0.11 * k, z + Math.cos(a) * r * 1.3, 0.055 * k, "liso", { tint: "#c9483a", seg: 6 });
      }
    } else if (kind === "sansevieria") {
      for (let i = 0; i < 8; i++) {
        const a = i * 0.9;
        const r = 0.05 * k + 0.05 * k * (i % 3);
        const h = (0.5 + 0.14 * ((i * 5) % 4)) * k;
        const cx = x + Math.sin(a) * r;
        const cz = z + Math.cos(a) * r;
        const dx = Math.cos(a) * 0.045 * k;
        const dz = -Math.sin(a) * 0.045 * k;
        const tx = cx + Math.sin(a) * 0.1 * k;
        const tz = cz + Math.cos(a) * 0.1 * k;
        b.leaf([cx - dx, top, cz - dz], [cx + dx, top, cz + dz], [tx - dx * 0.2, top + h, tz - dz * 0.2], [tx + dx * 0.2, top + h, tz + dz * 0.2], "hojas", i % 2 ? "#5b8f4e" : "#87a94f");
      }
    } else if (kind === "cactus") {
      b.lathe(x, top, z, [[0.075 * k, 0], [0.095 * k, 0.1 * k], [0.09 * k, 0.75 * k], [0.05 * k, 0.86 * k], [0.0001, 0.88 * k]], "corderoy", { tint: "#5f9a5c", seg: 10 });
      b.bar([x, top + 0.34 * k, z], [x + 0.2 * k, top + 0.36 * k, z], 0.045 * k, "liso", { tint: "#5f9a5c" });
      b.lathe(x + 0.2 * k, top + 0.32 * k, z, [[0.048 * k, 0], [0.05 * k, 0.24 * k], [0.0001, 0.3 * k]], "corderoy", { tint: "#5f9a5c", seg: 8 });
    } else {
      const n = kind === "helecho" ? 12 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (i % 2) * 0.2;
        const len = (kind === "helecho" ? 0.42 : 0.3) * k * (0.8 + 0.4 * b.rnd());
        const up = (kind === "helecho" ? 0.2 : 0.26) * k;
        const wide = (kind === "helecho" ? 0.05 : 0.085) * k;
        const mx = x + Math.sin(a) * len * 0.55;
        const mz = z + Math.cos(a) * len * 0.55;
        const ex = x + Math.sin(a) * len;
        const ez = z + Math.cos(a) * len;
        const px = Math.cos(a) * wide;
        const pz = -Math.sin(a) * wide;
        const c1 = i % 2 ? "#4b8a55" : "#7da657";
        b.leaf([x - px * 0.4, top, z - pz * 0.4], [x + px * 0.4, top, z + pz * 0.4], [mx - px, top + up, mz - pz], [mx + px, top + up, mz + pz], "hojas", c1);
        b.leaf([mx - px, top + up, mz - pz], [mx + px, top + up, mz + pz], [ex - px * 0.2, top + up * (kind === "helecho" ? 0.2 : 0.9), ez - pz * 0.2], [ex + px * 0.2, top + up * (kind === "helecho" ? 0.2 : 0.9), ez + pz * 0.2], "hojas", c1);
      }
    }
    b.solid(x, y, z, 0.32 * k, 0.32 * k, 0.32 * k);
  });
}

export function limonero(b: MapBuilder, x: number, z: number): void {
  b.prop("el limonero", () => {
    b.box(x, 0, z, 0.62, 0.42, 0.62, "ladrillo", { faces: { py: { mat: "liso", tint: "#5d3a24" }, ny: null } });
    b.bar([x, 0.4, z], [x + 0.04, 1.3, z], 0.05, "madera", { tint: WOOD_DARK, sides: 7, r2: 0.035 });
    const blobs: [number, number, number, number][] = [[0, 1.65, 0, 0.42], [0.3, 1.5, 0.12, 0.3], [-0.3, 1.52, -0.08, 0.32], [0.06, 1.5, -0.3, 0.3], [-0.05, 1.98, 0.05, 0.28], [-0.08, 1.45, 0.3, 0.27]];
    blobs.forEach(([dx, y, dz, r], i) => b.sphere(x + dx, y, z + dz, r, "hojas", { tint: i % 2 ? "#4b8a55" : "#5f9a5c", seg: 10 }));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.2;
      b.sphere(x + Math.sin(a) * 0.5, 1.35 + 0.09 * (i % 6), z + Math.cos(a) * 0.46, 0.05, "liso", { tint: "#f0c93f", seg: 6 });
    }
    b.solid(x, 1.25, z, 0.7, 0.8, 0.7);
  });
}

/** Enano de jardin: un señuelo, casi del tamaño de una bolita. */
export function enano(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el enano de jardín", () => {
      b.lathe(0, 0, 0, [[0.13, 0], [0.15, 0.1], [0.12, 0.3], [0.09, 0.36]], "liso", { tint: "#2f5f8f", seg: 11 });
      b.sphere(0, 0.42, 0, 0.095, "liso", { tint: "#dcab86", seg: 10 });
      b.lathe(0, 0.45, -0.01, [[0.105, 0], [0.07, 0.12], [0.0001, 0.32]], "liso", { tint: "#c65a3c", seg: 11 });
      b.lathe(0, 0.24, 0.05, [[0.02, 0], [0.085, 0.11], [0.09, 0.17], [0.0001, 0.19]], "liso", { tint: "#f8eed6", seg: 9 });
      b.sphere(0, 0.43, 0.1, 0.02, "liso", { tint: "#c98068", seg: 6 });
      b.solid(0, 0, 0, 0.26, 0.7, 0.26);
    }),
  );
}

export function parrilla(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la parrilla", () => {
      for (const s of [-1, 1]) b.box(s * 0.52, 0, 0, 0.16, 0.82, 0.62, "ladrillo", { uv: "world" });
      b.box(0, 0, -0.24, 0.88, 0.82, 0.14, "ladrillo", { uv: "world" });
      b.box(0, 0.82, 0, 1.24, 0.07, 0.68, "cemento", { tint: "#c9c0b0" });
      b.box(0, 0.89, -0.25, 1.2, 0.62, 0.14, "ladrillo", { uv: "world" });
      for (const s of [-1, 1]) b.box(s * 0.54, 0.89, 0.04, 0.12, 0.62, 0.46, "ladrillo", { uv: "world" });
      b.box(0, 1.51, -0.02, 1.24, 0.14, 0.62, "ladrillo", { uv: "world" });
      b.box(0, 1.65, -0.12, 0.5, 0.85, 0.36, "ladrillo", { uv: "world" });
      b.box(0, 0.9, 0.0, 0.92, 0.03, 0.4, "liso", { tint: "#3d3532", solid: false });
      for (let i = 0; i < 9; i++) b.bar([-0.42 + i * 0.105, 1.08, -0.18], [-0.42 + i * 0.105, 1.08, 0.24], 0.008, "liso", { tint: IRON, sides: 4 });
      b.box(0, 0.02, 0.02, 0.6, 0.36, 0.3, "cajon", { solid: true });
    }),
  );
}

export function piletaLavar(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la pileta de lavar", () => {
      for (const s of [-1, 1]) b.box(s * 0.3, 0, 0, 0.1, 0.52, 0.44, "cemento", { tint: "#bdb6a8" });
      b.box(0, 0.5, 0.24, 0.76, 0.34, 0.06, "cemento", { tint: "#cfc8ba" });
      b.box(0, 0.5, -0.24, 0.76, 0.34, 0.06, "cemento", { tint: "#cfc8ba" });
      for (const s of [-1, 1]) b.box(s * 0.35, 0.5, 0, 0.06, 0.34, 0.42, "cemento", { tint: "#cfc8ba", faces: { pz: null, nz: null } });
      b.box(0, 0.5, 0, 0.64, 0.06, 0.42, "cemento", { tint: "#a9b7b5", faces: { px: null, nx: null, pz: null, nz: null } });
      b.box(0.12, 0.62, 0.06, 0.34, 0.02, 0.44, "corderoy", { tint: "#cfc8ba", solid: false, tilt: 0.5 });
      b.bar([0, 1.05, -0.27], [0, 1.02, -0.12], 0.016, "liso", { tint: "#b87f4a" });
    }),
  );
}

export function lavarropas(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el lavarropas", () => {
      b.box(0, 0.03, 0, 0.6, 0.83, 0.56, "liso", { tint: WHITE });
      b.box(0, 0.7, 0.285, 0.56, 0.12, 0.012, "liso", { tint: "#8fb9c4", solid: false });
      const ring = (r: number, dz: number, tint: Tint): void => {
        const seg = 14;
        for (let i = 0; i < seg; i += 2) {
          const p = (k: number): V3 => [Math.cos((k / seg) * Math.PI * 2) * r, 0.38 + Math.sin((k / seg) * Math.PI * 2) * r, 0.283 + dz];
          b.leaf([0, 0.38, 0.283 + dz], p(i), p(i + 2), p(i + 1), "liso", tint);
        }
      };
      ring(0.2, 0.002, METAL);
      ring(0.15, 0.006, "#3f6f86");
    }),
  );
}

/** Soga con ropa: las sabanas son paredes de tela en el medio del patio. */
export function soga(b: MapBuilder, a: V3, c: V3, items: { at: number; w: number; h: number; mat: string; tint?: Tint }[]): void {
  b.bar(a, c, 0.007, "liso", { tint: "#e8dcc0", sides: 4 });
  const dx = c[0] - a[0];
  const dz = c[2] - a[2];
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  b.prop("la ropa colgada", () => {
    for (const it of items) {
      const p = (s: number, y: number): V3 => [a[0] + ux * s, y, a[2] + uz * s];
      const y = a[1] - 0.005;
      b.cloth(p(it.at - it.w / 2, y - it.h), p(it.at + it.w / 2, y - it.h), p(it.at - it.w / 2, y), p(it.at + it.w / 2, y), it.mat, { folds: Math.max(1, Math.round(it.w * 1.4)), depth: 0.022, tint: it.tint });
      const [mx, , mz] = p(it.at, 0);
      b.solid(mx, y - it.h, mz, it.w, it.h, 0.05, Math.atan2(-uz, ux));
      for (const s of [-1, 1]) {
        const q = p(it.at + s * (it.w / 2 - 0.05), y);
        b.box(q[0], y - 0.05, q[2], 0.022, 0.085, 0.03, "madera", { tint: WOOD_LIGHT, solid: false, yaw: Math.atan2(-uz, ux) });
      }
    }
  });
}

export function reposera(b: MapBuilder, x: number, z: number, yaw: number, mat = "toalla"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la reposera", () => {
      for (const s of [-1, 1]) {
        b.bar([s * 0.28, 0.02, 0.55], [s * 0.28, 0.95, -0.45], 0.018, "madera", { tint: WOOD_LIGHT, sides: 5 });
        b.bar([s * 0.25, 0.02, -0.5], [s * 0.25, 0.42, 0.42], 0.018, "madera", { tint: WOOD_LIGHT, sides: 5 });
      }
      b.cloth([-0.25, 0.36, 0.42], [0.25, 0.36, 0.42], [-0.25, 0.93, -0.44], [0.25, 0.93, -0.44], mat, { nu: 2, nv: 1 });
      b.solid(0, 0, 0.2, 0.56, 0.42, 0.6);
      b.solid(0, 0, -0.3, 0.56, 0.85, 0.35);
    }),
  );
}

// ---------- Varios ----------

/** Busto de modista: otro señuelo, a la altura de un maniqui de verdad. */
export function modista(b: MapBuilder, x: number, z: number, mat = "cortina", tint?: Tint): void {
  b.prop("el maniquí de costura", () => {
    b.lathe(x, 0, z, [[0.17, 0], [0.16, 0.03], [0.03, 0.06], [0.025, 0.82]], "madera", { tint: WOOD_DARK, seg: 10 });
    b.lathe(x, 0.8, z, [[0.13, 0], [0.165, 0.06], [0.15, 0.16], [0.115, 0.27], [0.15, 0.42], [0.16, 0.5], [0.12, 0.58], [0.05, 0.62], [0.048, 0.7], [0.0001, 0.7]], mat, { tint, seg: 14, sz: 0.72 });
    b.sphere(x, 1.53, z, 0.035, "madera", { tint: WOOD_DARK, seg: 7 });
    b.solid(x, 0, z, 0.2, 0.8, 0.2);
    b.solid(x, 0.8, z, 0.3, 0.72, 0.22);
  });
}

export function maquinaCoser(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la máquina de coser", () => {
      b.box(0, 0.7, 0, 0.92, 0.045, 0.46, "madera", { tint: WOOD });
      for (const s of [-1, 1]) {
        b.bar([s * 0.34, 0, 0.16], [s * 0.34, 0.7, -0.12], 0.014, "liso", { tint: IRON, sides: 4 });
        b.bar([s * 0.34, 0, -0.16], [s * 0.34, 0.7, 0.12], 0.014, "liso", { tint: IRON, sides: 4 });
      }
      b.bar([-0.34, 0.1, 0], [0.34, 0.1, 0], 0.014, "liso", { tint: IRON, sides: 4 });
      b.box(0.04, 0.745, 0, 0.46, 0.05, 0.16, "liso", { tint: "#2f2a28" });
      b.box(0.2, 0.795, 0, 0.1, 0.2, 0.12, "liso", { tint: "#2f2a28" });
      b.box(0.02, 0.95, 0, 0.42, 0.08, 0.1, "liso", { tint: "#2f2a28" });
      b.box(-0.15, 0.82, 0, 0.08, 0.15, 0.09, "liso", { tint: "#2f2a28" });
      b.cyl(0.28, 0.9, 0, 0.055, 0.02, "liso", { tint: "#dba236", seg: 9 });
      b.solid(0, 0.3, 0, 0.86, 0.4, 0.4);
    }),
  );
}

export function relojPie(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el reloj de pie", () => {
      b.box(0, 0, 0, 0.46, 0.36, 0.3, "madera", { tint: WOOD_DARK });
      b.box(0, 0.36, 0, 0.36, 1.05, 0.24, "madera", { tint: WOOD });
      b.box(0, 0.44, 0.122, 0.22, 0.88, 0.012, "liso", { tint: "#3b2c28", solid: false });
      b.bar([0, 1.28, 0.135], [0, 0.72, 0.135], 0.007, "liso", { tint: "#dba236", sides: 4 });
      b.sphere(0, 0.68, 0.14, 0.055, "liso", { tint: "#dba236", seg: 8, sy: 0.9 });
      b.box(0, 1.41, 0, 0.48, 0.48, 0.28, "madera", { tint: WOOD_DARK });
      b.box(0, 1.45, 0.142, 0.4, 0.4, 0.012, "cuadros", { solid: false, faces: { pz: { uv: cell(13) }, nz: null } });
      b.box(0, 1.89, 0, 0.54, 0.07, 0.34, "madera", { tint: WOOD });
    }),
  );
}

export function perchero(b: MapBuilder, x: number, z: number, coats: { a: number; mat: string; tint: Tint; h: number }[]): void {
  b.prop("el perchero", () => {
    b.lathe(x, 0, z, [[0.2, 0], [0.19, 0.03], [0.035, 0.07], [0.025, 1.75], [0.04, 1.8], [0.0001, 1.84]], "madera", { tint: WOOD_DARK, seg: 9 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      b.bar([x, 1.62, z], [x + Math.sin(a) * 0.17, 1.74, z + Math.cos(a) * 0.17], 0.012, "madera", { tint: WOOD_DARK, sides: 5 });
    }
    for (const c of coats) {
      const px = x + Math.sin(c.a) * 0.16;
      const pz = z + Math.cos(c.a) * 0.16;
      b.lathe(px, 1.7 - c.h, pz, [[0.2, 0], [0.16, c.h * 0.6], [0.13, c.h * 0.9], [0.03, c.h]], c.mat, { tint: c.tint, seg: 9, sx: 1, sz: 0.55 });
    }
    // Sombrero.
    b.lathe(x, 1.82, z, [[0.18, 0], [0.18, 0.012], [0.095, 0.02], [0.09, 0.1], [0.0001, 0.12]], "liso", { tint: "#b8783f", seg: 12 });
    b.solid(x, 0, z, 0.34, 1.75, 0.34);
  });
}

export function mate(b: MapBuilder, x: number, y: number, z: number): void {
  b.lathe(x, y, z, [[0.025, 0], [0.045, 0.03], [0.045, 0.06], [0.03, 0.085], [0.0001, 0.08]], "liso", { tint: "#8c5a34", seg: 9 });
  b.bar([x, y + 0.06, z], [x + 0.05, y + 0.16, z + 0.02], 0.005, "liso", { tint: METAL, sides: 4 });
  b.lathe(x + 0.15, y, z - 0.03, [[0.045, 0], [0.047, 0.22], [0.03, 0.27], [0.032, 0.32], [0.0001, 0.33]], "liso", { tint: "#3f7a55", seg: 10 });
}

export function colgante(b: MapBuilder, x: number, z: number, y: number, ceil: number, tint: Tint, power = 1): void {
  b.bar([x, y + 0.2, z], [x, ceil, z], 0.008, "liso", { tint: IRON, sides: 4 });
  b.lathe(x, y, z, [[0.24, 0], [0.2, 0.1], [0.06, 0.21], [0.0001, 0.22]], "liso", { tint, seg: 14 });
  b.lathe(x, y + 0.012, z, [[0.0001, 0], [0.19, 0.002]], "tulipa", { seg: 14 });
  if (power > 0) b.lamp(x, y - 0.01, z, 0.34, [3 * power, 2.15 * power, 1.25 * power]);
}

/**
 * Ventana en una abertura: marco, travesaños, cielo afuera y entrada de luz. `dir` es
 * hacia donde mira el lado de AFUERA. Un volumen invisible tapa el hueco.
 */
export function ventana(b: MapBuilder, x: number, z: number, dir: "n" | "s" | "e" | "o", w: number, y0: number, y1: number, o: { frame?: Tint; bars?: boolean; sky?: boolean } = {}): void {
  const yaw = { n: Math.PI, s: 0, e: Q, o: -Q }[dir];
  const h = y1 - y0;
  const t = 0.05;
  const tint = o.frame ?? GREEN;
  b.at(x, y0, z, yaw, () => {
    for (const s of [-1, 1]) b.box(s * (w / 2 - t / 2), 0, 0, t, h, 0.09, "madera", { tint, solid: false });
    for (const y of [0, h - t]) b.box(0, y, 0, w - 2 * t, t, 0.09, "madera", { tint, solid: false });
    b.box(0, t, 0, 0.04, h - 2 * t, 0.05, "madera", { tint, solid: false });
    if (o.bars ?? true) b.box(0, h / 2 - 0.02, 0, w - 2 * t, 0.035, 0.045, "madera", { tint, solid: false });
    // Alfeizar para apoyar cosas.
    b.box(0, -0.035, -0.12, w + 0.12, 0.035, 0.16, "madera", { tint: CREAM, solid: false });
    if (o.sky ?? true) b.box(0, -1.6, 1.1, w + 5, h + 3.4, 0.02, "cielo", { uv: "fit", solid: false, roof: true, faces: { pz: null, px: null, nx: null, py: null, ny: null } });
    b.solid(0, 0, 0, w, h, 0.1);
  });
  // Rectangulo por el que entra la luz del cielo (mirando hacia adentro).
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const ux = Math.cos(yaw);
  const uz = -Math.sin(yaw);
  b.portal([x - (ux * w) / 2 + nx * 0.09, y0, z - (uz * w) / 2 + nz * 0.09], [ux * w, 0, uz * w], [0, h, 0]);
}

/** Marco de una abertura entre ambientes. */
export function marco(b: MapBuilder, x: number, z: number, along: "x" | "z", w: number, h: number, tint: Tint = CREAM, t = 0.18): void {
  const k = 0.07;
  b.at(x, 0, z, along === "x" ? 0 : Q, () => {
    for (const s of [-1, 1]) b.box(s * (w / 2 + k / 2 - 0.02), 0, 0, k, h + k, t, "madera", { tint, faces: { ny: null } });
    b.box(0, h - 0.02, 0, w - 0.04, k + 0.02, t, "madera", { tint, solid: false });
  });
}

/** Puerta cerrada (la de calle). */
export function puerta(b: MapBuilder, x: number, z: number, yaw: number, w: number, h: number, tint: Tint, label = "la puerta"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop(label, () => {
      b.box(0, 0, 0, w, h, 0.06, "madera", { tint, faces: { ny: null } });
      for (const [y, k] of [[0.18, 0.7], [1.0, 0.86]] as const) {
        for (const s of [-1, 1]) b.box(s * w * 0.22, y, 0.036, w * 0.34, k, 0.016, "madera", { tint: CREAM, solid: false, faces: { nz: null } });
      }
      b.sphere(w / 2 - 0.09, 0.98, 0.065, 0.032, "liso", { tint: "#dba236", seg: 8 });
    }),
  );
}

/** Zocalo de madera al pie de una pared (linea recta sobre un eje). */
export function rodapie(b: MapBuilder, x0: number, z0: number, x1: number, z1: number, tint: Tint, side: 1 | -1): void {
  const horizontal = Math.abs(z1 - z0) < 1e-6;
  const len = horizontal ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const off = 0.078 * side;
  b.box((x0 + x1) / 2 + (horizontal ? 0 : off), 0, (z0 + z1) / 2 + (horizontal ? off : 0), horizontal ? len : 0.016, 0.1, horizontal ? 0.016 : len, "madera", { tint, solid: false, faces: { ny: null } });
}
