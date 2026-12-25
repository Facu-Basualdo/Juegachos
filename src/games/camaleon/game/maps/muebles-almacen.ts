import type { MapBuilder, Tint } from "../MapBuilder";
import { cell } from "../textures-cells";
import { CREAM, IRON, METAL, WHITE, WOOD, WOOD_DARK, WOOD_LIGHT, estante } from "./muebles";

/** Lo que hay en un almacen: mostrador, gondolas, heladeras, cajones y bolsas. */

const CARTON = "#c99c63";

export function mostrador(b: MapBuilder, x: number, z: number, yaw: number, w: number, tint: Tint = "#3f7a55"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el mostrador", () => {
      b.box(0, 0.1, 0, w, 0.82, 0.52, "machimbre", { tint, faces: { nz: { mat: "madera", tint: WOOD } } });
      b.box(0, 0, -0.02, w - 0.04, 0.1, 0.46, "madera", { tint: WOOD_DARK, faces: { py: null } });
      b.box(0, 0.92, 0.01, w + 0.06, 0.05, 0.64, "madera", { tint: WOOD });
      b.box(0, 0.12, 0.27, w, 0.07, 0.02, "madera", { tint: WOOD_DARK, solid: false, faces: { nz: null } });
    }),
  );
}

export function balanza(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("la balanza", () => {
      b.box(0, 0, 0, 0.36, 0.1, 0.24, "liso", { tint: "#c0483a" });
      b.box(0, 0.1, 0, 0.1, 0.16, 0.1, "liso", { tint: "#c0483a" });
      b.box(0, 0.26, 0.03, 0.34, 0.24, 0.07, "liso", { tint: WHITE });
      b.box(0, 0.28, 0.068, 0.26, 0.18, 0.008, "cuadros", { solid: false, faces: { pz: { uv: cell(13) }, nz: null } });
      b.lathe(0, 0.5, 0.02, [[0.05, 0], [0.17, 0.03], [0.18, 0.06], [0.0001, 0.035]], "liso", { tint: METAL, seg: 12 });
    }),
  );
}

export function caja(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("la caja registradora", () => {
      b.box(0, 0, 0, 0.44, 0.12, 0.4, "liso", { tint: "#7a4a30" });
      b.box(0, 0.12, -0.06, 0.4, 0.2, 0.26, "liso", { tint: "#3d5a52" });
      b.box(0, 0.12, 0.1, 0.38, 0.11, 0.12, "liso", { tint: "#3d5a52", tilt: -0.35 });
      b.box(0, 0.32, -0.08, 0.32, 0.12, 0.12, "liso", { tint: CREAM });
      for (let i = 0; i < 12; i++) b.box(-0.13 + (i % 4) * 0.087, 0.2 - Math.floor(i / 4) * 0.028, 0.1 + Math.floor(i / 4) * 0.038, 0.05, 0.02, 0.024, "liso", { tint: i === 11 ? "#c0483a" : CREAM, solid: false });
      b.bar([0.23, 0.18, -0.04], [0.3, 0.32, 0.02], 0.012, "liso", { tint: METAL, sides: 5 });
    }),
  );
}

/** Frasco de vidrio con caramelos. */
export function frasco(b: MapBuilder, x: number, y: number, z: number, tint: Tint, k = 1): void {
  b.lathe(x, y, z, [[0.075 * k, 0], [0.085 * k, 0.03 * k], [0.085 * k, 0.17 * k], [0.06 * k, 0.2 * k]], "liso", { tint, seg: 10 });
  b.lathe(x, y + 0.2 * k, z, [[0.068 * k, 0], [0.068 * k, 0.03 * k], [0.02 * k, 0.05 * k], [0.0001, 0.055 * k]], "liso", { tint: "#c0483a", seg: 10 });
}

/** Gondola de dos caras, para caminar alrededor. */
export function gondola(b: MapBuilder, x: number, z: number, yaw: number, w = 1.9, h = 1.36, tint: Tint = "#e6d3a6"): void {
  const rows = 3;
  const k = (h - 0.14) / rows;
  b.at(x, 0, z, yaw, () =>
    b.prop("la góndola", () => {
      b.box(0, 0, 0, w, 0.12, 0.74, "liso", { tint: "#7a4a30" });
      b.box(0, 0.12, 0, w - 0.02, h - 0.12, 0.03, "persiana", { tint, solid: false });
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.015), 0.12, 0, 0.03, h - 0.12, 0.62, "liso", { tint: "#3f7a55", solid: false });
      b.box(0, h, 0, w, 0.03, 0.5, "liso", { tint: "#3f7a55" });
      for (const side of [0, Math.PI]) {
        b.at(0, 0, 0, side, () => {
          for (let i = 0; i < rows; i++) {
            const y = 0.12 + i * k;
            if (i > 0) b.box(0, y - 0.022, 0.18, w - 0.06, 0.022, 0.3, "liso", { tint: CREAM, solid: false, faces: { nz: null, px: null, nx: null } });
            // Tira de precios.
            b.box(0, y - 0.03, 0.335 + (i === 0 ? 0.03 : 0), w - 0.06, 0.04, 0.01, "liso", { tint: "#dba236", solid: false, faces: { nz: null } });
            estante(b, -w / 2 + 0.06, w / 2 - 0.05, y, 0.22, k - 0.05);
          }
        });
      }
      b.solid(0, 0.12, 0, w, h - 0.12, 0.62);
    }),
  );
}

/** Heladera exhibidora de gaseosas, sin puerta. */
export function exhibidora(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = "#b8372f", w = 0.9): void {
  const h = 1.95;
  b.at(x, 0, z, yaw, () =>
    b.prop("la heladera de las gaseosas", () => {
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.03), 0, 0, 0.06, h, 0.62, "liso", { tint, solid: false });
      b.box(0, 0, 0, w - 0.12, 0.3, 0.62, "liso", { tint, solid: false });
      b.box(0, 0.05, 0.313, w - 0.2, 0.2, 0.01, "persiana", { tint: IRON, solid: false });
      b.box(0, h - 0.34, 0, w - 0.12, 0.34, 0.62, "liso", { tint, solid: false });
      b.box(0, h - 0.32, 0.316, w - 0.08, 0.3, 0.02, "carteles", { solid: false, faces: { pz: { uv: cell(11) }, nz: null, px: { mat: "liso", tint }, nx: { mat: "liso", tint }, py: { mat: "liso", tint }, ny: { mat: "liso", tint } } });
      b.box(0, 0.3, -0.28, w - 0.12, h - 0.64, 0.04, "liso", { tint: "#dfe9e4", solid: false, faces: { nz: null } });
      const drinks = ["#c65a3c", "#e2b04a", "#4b8a55", "#2f5f8f", "#d98a45", "#8fc1c4"];
      for (let r = 0; r < 4; r++) {
        const y = 0.3 + r * 0.33;
        b.box(0, y, 0.0, w - 0.12, 0.02, 0.54, "liso", { tint: METAL, solid: false, faces: { nz: null, px: null, nx: null } });
        const n = Math.floor((w - 0.16) / 0.105);
        for (let i = 0; i < n; i++) {
          const t = drinks[(r * 2 + Math.floor(i / 2)) % drinks.length];
          const bx = -((n - 1) * 0.105) / 2 + i * 0.105;
          b.lathe(bx, y + 0.02, 0.16, [[0.042, 0], [0.044, 0.15], [0.018, 0.22], [0.02, 0.27], [0.0001, 0.27]], "liso", { tint: t, seg: 8 });
          b.lathe(bx, y + 0.075, 0.16, [[0.0455, 0], [0.0455, 0.06]], "liso", { tint: CREAM, seg: 8 });
        }
      }
      b.solid(0, 0, 0, w, h, 0.62);
    }),
  );
}

export function freezer(b: MapBuilder, x: number, z: number, yaw: number, w = 1.2): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el freezer de los helados", () => {
      b.box(0, 0.06, 0, w, 0.76, 0.6, "liso", { tint: WHITE });
      b.box(0, 0, 0, w - 0.08, 0.06, 0.52, "liso", { tint: IRON, faces: { py: null } });
      b.box(0, 0.82, 0, w + 0.02, 0.05, 0.62, "liso", { tint: "#5f9fb0" });
      b.box(-0.2, 0.2, 0.306, 0.52, 0.52, 0.014, "carteles", { solid: false, faces: { pz: { uv: cell(12) }, nz: null, px: { mat: "liso" }, nx: { mat: "liso" }, py: { mat: "liso" }, ny: { mat: "liso" } } });
      b.box(0.36, 0.3, 0.306, 0.26, 0.26, 0.012, "persiana", { tint: METAL, solid: false });
    }),
  );
}

export type Verdura = "tomate" | "limon" | "lechuga" | "naranja" | "papa" | "berenjena";
const VERDURAS: Record<Verdura, { tint: Tint; r: number }> = {
  tomate: { tint: "#c9483a", r: 0.052 },
  limon: { tint: "#e8c23f", r: 0.045 },
  lechuga: { tint: "#7da657", r: 0.082 },
  naranja: { tint: "#e08a3a", r: 0.056 },
  papa: { tint: "#b98d5c", r: 0.052 },
  berenjena: { tint: "#5a3a5c", r: 0.06 },
};

/** Cajon de madera con verdura, apoyado o inclinado en el exhibidor. */
export function cajonVerdura(b: MapBuilder, x: number, y: number, z: number, yaw: number, kind: Verdura | null, solid = true): void {
  const w = 0.5;
  const d = 0.36;
  const h = 0.2;
  b.at(x, y, z, yaw, () => {
    b.box(0, 0, d / 2 - 0.01, w, h, 0.02, "cajon", { solid: false });
    b.box(0, 0, -d / 2 + 0.01, w, h, 0.02, "cajon", { solid: false });
    for (const s of [-1, 1]) b.box(s * (w / 2 - 0.01), 0, 0, 0.02, h, d - 0.04, "cajon", { solid: false, faces: { pz: null, nz: null } });
    b.box(0, 0, 0, w - 0.04, 0.03, d - 0.04, "madera", { tint: WOOD_LIGHT, solid: false, faces: { ny: null, px: null, nx: null, pz: null, nz: null } });
    if (kind) {
      const { tint, r } = VERDURAS[kind];
      const nx = Math.floor((w - 0.05) / (r * 2));
      const nz = Math.floor((d - 0.05) / (r * 2));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          b.sphere((i - (nx - 1) / 2) * r * 2.02, h - r * 0.45 + 0.012 * ((i * 5 + j * 3) % 3), (j - (nz - 1) / 2) * r * 2.02, r, kind === "lechuga" ? "hojas" : "liso", { tint, seg: 7 });
        }
      }
      b.box(0, 0.03, 0, w - 0.045, h - 0.09, d - 0.045, "liso", { tint: WOOD_DARK, solid: false, faces: { ny: null, px: null, nx: null, pz: null, nz: null } });
    }
    if (solid) b.solid(0, 0, 0, w, kind ? h + 0.03 : h, d);
  });
}

/** Exhibidor escalonado de verduleria: dos pisos de cajones. */
export function verduleria(b: MapBuilder, x: number, z: number, yaw: number, kinds: Verdura[]): void {
  const n = Math.ceil(kinds.length / 2);
  const w = n * 0.53;
  b.at(x, 0, z, yaw, () =>
    b.prop("los cajones de verdura", () => {
      b.box(0, 0, 0.2, w, 0.42, 0.42, "madera", { tint: "#3f7a55" });
      b.box(0, 0, -0.2, w, 0.8, 0.4, "madera", { tint: "#3f7a55" });
      kinds.forEach((k, i) => {
        const row = Math.floor(i / n);
        cajonVerdura(b, -w / 2 + 0.265 + (i % n) * 0.53, row === 0 ? 0.42 : 0.8, row === 0 ? 0.21 : -0.19, 0, k, false);
      });
      b.solid(0, 0.42, 0.2, w, 0.22, 0.4);
      b.solid(0, 0.8, -0.2, w, 0.22, 0.38);
    }),
  );
}

export function bolsa(b: MapBuilder, x: number, y: number, z: number, k: number, fill: Tint | null = null, tint: Tint = "#dcbd8c"): void {
  b.prop("las bolsas", () => {
    if (fill) {
      b.lathe(x, y, z, [[0.17 * k, 0], [0.225 * k, 0.12 * k], [0.215 * k, 0.42 * k], [0.225 * k, 0.5 * k], [0.19 * k, 0.5 * k]], "arpillera", { tint, seg: 12, solid: true });
      b.lathe(x, y + 0.45 * k, z, [[0.2 * k, 0], [0.12 * k, 0.05 * k], [0.0001, 0.08 * k]], "liso", { tint: fill, seg: 10 });
    } else {
      b.lathe(x, y, z, [[0.17 * k, 0], [0.225 * k, 0.12 * k], [0.21 * k, 0.4 * k], [0.09 * k, 0.55 * k], [0.05 * k, 0.6 * k], [0.09 * k, 0.68 * k]], "arpillera", { tint, seg: 12, solid: true });
      b.lathe(x, y + 0.585 * k, z, [[0.062 * k, 0], [0.062 * k, 0.03 * k]], "liso", { tint: "#7a4a30", seg: 8 });
    }
  });
}

export function damajuana(b: MapBuilder, x: number, z: number, k = 1): void {
  b.prop("la damajuana", () => {
    b.lathe(x, 0, z, [[0.15 * k, 0], [0.2 * k, 0.1 * k], [0.2 * k, 0.28 * k], [0.15 * k, 0.36 * k]], "mimbre", { seg: 12, solid: true });
    b.lathe(x, 0.35 * k, z, [[0.155 * k, 0], [0.09 * k, 0.09 * k], [0.035 * k, 0.15 * k], [0.035 * k, 0.24 * k], [0.0001, 0.24 * k]], "liso", { tint: "#3f7a55", seg: 11 });
  });
}

export function carton(b: MapBuilder, x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, tint: Tint = CARTON): void {
  b.prop("las cajas de cartón", () => {
    b.box(x, y, z, w, h, d, "liso", { tint, yaw });
    b.box(x, y + h, z, 0.055, 0.003, d + 0.002, "liso", { tint: "#e3c79a", yaw, solid: false });
    b.box(x, y + h * 0.45, z, w + 0.003, 0.05, d + 0.003, "liso", { tint: "#b07f48", yaw, solid: false, faces: { py: null, ny: null } });
  });
}

/** Pila de latas, la clasica piramide de oferta. */
export function piramide(b: MapBuilder, x: number, z: number, tint: Tint, n = 4): void {
  const r = 0.056;
  b.prop("la pila de latas", () => {
    for (let k = 0; k < n; k++) {
      const m = n - k;
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < m; j++) {
          // Solo las de afuera: las de adentro no se ven.
          if (i > 0 && j > 0 && i < m - 1 && j < m - 1) continue;
          const px = x + (i - (m - 1) / 2) * r * 2.06;
          const pz = z + (j - (m - 1) / 2) * r * 2.06;
          b.lathe(px, k * 0.135, pz, [[r, 0], [r, 0.03]], "liso", { tint: METAL, seg: 9 });
          b.lathe(px, k * 0.135 + 0.03, pz, [[r, 0], [r, 0.075]], "liso", { tint: k % 2 ? CREAM : tint, seg: 9 });
          b.lathe(px, k * 0.135 + 0.105, pz, [[r, 0], [r, 0.03], [0.0001, 0.03]], "liso", { tint: METAL, seg: 9 });
        }
      }
      const side = (n - k) * r * 2.06;
      b.solid(x, k * 0.135, z, side, 0.135, side);
    }
  });
}

export function escalera(b: MapBuilder, x: number, z: number, yaw: number, h = 1.7): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la escalera", () => {
      const open = 0.34;
      for (const s of [-1, 1]) {
        b.bar([s * 0.24, 0, open], [s * 0.17, h, 0], 0.022, "madera", { tint: WOOD_LIGHT, sides: 4 });
        b.bar([s * 0.24, 0, -open], [s * 0.17, h, 0], 0.018, "madera", { tint: WOOD_LIGHT, sides: 4 });
      }
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        b.box(0, t * h, open * (1 - t), 0.44 - 0.1 * t, 0.025, 0.09, "madera", { tint: WOOD_LIGHT, solid: false });
      }
      b.box(0, h, 0, 0.4, 0.03, 0.2, "madera", { tint: WOOD });
      b.solid(0, 0, 0, 0.44, h, 0.36);
    }),
  );
}

/** Salames y ristras colgados de una barra. */
export function embutidos(b: MapBuilder, a: [number, number, number], c: [number, number, number], n: number): void {
  b.prop("los salames", () => {
    b.bar(a, c, 0.014, "liso", { tint: IRON });
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = a[0] + (c[0] - a[0]) * t;
      const z = a[2] + (c[2] - a[2]) * t;
      const y = a[1] + (c[1] - a[1]) * t;
      const k = 0.85 + 0.3 * b.rnd();
      if (i % 4 === 3) {
        for (let q = 0; q < 4; q++) b.sphere(x, y - 0.12 - q * 0.085, z, 0.05, "liso", { tint: q % 2 ? "#f3e6c8" : "#e6d0b0", seg: 7 });
      } else {
        b.lathe(x, y - 0.12 - 0.34 * k, z, [[0.0001, 0], [0.036 * k, 0.03], [0.042 * k, 0.17 * k], [0.034 * k, 0.32 * k], [0.0001, 0.35 * k]], "liso", { tint: i % 2 ? "#8c3b30" : "#a5523c", seg: 8 });
      }
      b.bar([x, y, z], [x, y - 0.13, z], 0.004, "liso", { tint: CREAM, sides: 3 });
    }
  });
}

/** Horma de queso. */
export function queso(b: MapBuilder, x: number, y: number, z: number, r = 0.15): void {
  b.lathe(x, y, z, [[r * 0.92, 0], [r, r * 0.3], [r * 0.92, r * 0.62], [0.0001, r * 0.62]], "liso", { tint: "#e8c25a", seg: 13 });
}

/** Persiana metalica de local, cerrada. */
export function cortinaMetalica(b: MapBuilder, x: number, z: number, yaw: number, w: number, h: number, tint: Tint): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la persiana", () => {
      b.box(0, 0, 0, w, h, 0.05, "persiana", { tint, uv: "world" });
      b.box(0, h, 0.02, w + 0.1, 0.24, 0.24, "liso", { tint: "#7a4a30" });
      for (const s of [-1, 1]) b.box(s * (w / 2 + 0.02), 0, 0.01, 0.06, h, 0.1, "liso", { tint: IRON });
    }),
  );
}

export function tambor(b: MapBuilder, x: number, z: number, tint: Tint): void {
  b.prop("el tambor", () => {
    b.lathe(x, 0, z, [[0.27, 0], [0.27, 0.28], [0.285, 0.3], [0.27, 0.32], [0.27, 0.58], [0.285, 0.6], [0.27, 0.62], [0.27, 0.88], [0.24, 0.88], [0.24, 0.865], [0.0001, 0.865]], "liso", { tint, seg: 14, solid: true });
  });
}

/** Bicicleta de reparto con canasto, apoyada contra la pared. */
export function bicicleta(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = "#c0483a"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la bicicleta", () => {
      const wheel = (cx: number): void => {
        const n = 14;
        for (let i = 0; i < n; i++) {
          const p = (k: number): [number, number, number] => [cx + Math.cos((k / n) * Math.PI * 2) * 0.32, 0.33 + Math.sin((k / n) * Math.PI * 2) * 0.32, 0];
          b.bar(p(i), p(i + 1), 0.016, "liso", { tint: IRON, sides: 4 });
          if (i % 2 === 0) b.bar([cx, 0.33, 0], p(i), 0.004, "liso", { tint: METAL, sides: 3 });
        }
      };
      wheel(-0.52);
      wheel(0.52);
      const f: [[number, number, number], [number, number, number]][] = [
        [[-0.52, 0.33, 0], [-0.22, 0.72, 0]], [[-0.52, 0.33, 0], [-0.08, 0.32, 0]], [[-0.08, 0.32, 0], [-0.24, 0.82, 0]],
        [[-0.22, 0.7, 0], [0.34, 0.76, 0]], [[-0.08, 0.32, 0], [0.36, 0.7, 0]], [[0.52, 0.33, 0], [0.32, 0.9, 0]],
      ];
      for (const [p, q] of f) b.bar(p, q, 0.018, "liso", { tint, sides: 5 });
      b.box(-0.25, 0.82, 0, 0.24, 0.05, 0.13, "liso", { tint: WOOD_DARK, solid: false });
      b.bar([0.31, 0.92, -0.22], [0.31, 0.92, 0.22], 0.014, "liso", { tint: METAL, sides: 5 });
      b.box(0.56, 0.72, 0, 0.36, 0.26, 0.38, "mimbre", { solid: false });
      b.solid(0, 0, 0, 1.6, 0.95, 0.16);
    }),
  );
}
