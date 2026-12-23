import type { MapBuilder, Tint } from "../MapBuilder";
import { CREAM, IRON, METAL, Q, WHITE, WOOD, WOOD_DARK, WOOD_LIGHT } from "./muebles";

/** Lo que hay en un club de barrio: escenario, metegol, lockers, colchonetas y trofeos. */

type V3 = [number, number, number];
const GOLD = "#d9a441";
const PANO = "#2f7d5a";

export function sillaPlegable(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = "#b5573c"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la silla", () => {
      for (const s of [-1, 1]) {
        b.bar([s * 0.2, 0, 0.2], [s * 0.2, 0.84, -0.2], 0.013, "liso", { tint: IRON, sides: 5 });
        b.bar([s * 0.17, 0, -0.2], [s * 0.17, 0.44, 0.16], 0.013, "liso", { tint: IRON, sides: 5 });
      }
      b.box(0, 0.44, 0, 0.4, 0.03, 0.38, "madera", { tint, solid: false });
      b.box(0, 0.62, -0.13, 0.4, 0.2, 0.02, "madera", { tint, solid: false, tilt: -0.35 });
      b.solid(0, 0, 0, 0.4, 0.47, 0.38);
      b.solid(0, 0.47, -0.17, 0.4, 0.38, 0.08);
    }),
  );
}

export function taburete(b: MapBuilder, x: number, z: number, tint: Tint = "#a8372f"): void {
  b.prop("la banqueta", () => {
    b.lathe(x, 0, z, [[0.17, 0], [0.16, 0.02], [0.03, 0.05], [0.028, 0.66]], "liso", { tint: METAL, seg: 10 });
    b.lathe(x, 0.66, z, [[0.13, 0], [0.17, 0.02], [0.17, 0.07], [0.12, 0.1], [0.0001, 0.1]], "liso", { tint, seg: 12 });
    b.lathe(x, 0.26, z, [[0.13, 0], [0.13, 0.02]], "liso", { tint: METAL, seg: 10 });
    b.solid(x, 0, z, 0.26, 0.76, 0.26);
  });
}

/** Fila de botellas en un estante. */
export function botellas(b: MapBuilder, x0: number, x1: number, y: number, z: number): void {
  const tints = ["#3f7a55", "#8c5a34", "#c6b48a", "#7b2b34", "#2f5f8f", "#d9a441", "#5b8f4e"];
  for (let x = x0; x < x1; ) {
    const r = 0.036 + 0.014 * b.rnd();
    const h = 0.2 + 0.07 * b.rnd();
    const t = b.pick(tints);
    b.lathe(x + r, y, z, [[r, 0], [r, h * 0.62], [r * 0.36, h * 0.8], [r * 0.4, h], [0.0001, h]], "liso", { tint: t, seg: 8 });
    b.lathe(x + r, y + h * 0.18, z, [[r * 1.04, 0], [r * 1.04, h * 0.26]], "liso", { tint: b.rnd() < 0.5 ? CREAM : GOLD, seg: 8 });
    x += r * 2 + 0.018;
  }
}

export function botellero(b: MapBuilder, x: number, z: number, yaw: number, w: number, tint: Tint = WOOD_DARK): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la estantería de las botellas", () => {
      b.box(0, 0, 0, w, 0.86, 0.34, "madera", { tint, faces: { nz: null } });
      b.box(0, 0.86, 0, w + 0.04, 0.04, 0.4, "madera", { tint: WOOD });
      b.box(0, 0.9, -0.15, w, 1.25, 0.03, "liso", { tint: "#b9cdc6", solid: false, faces: { nz: null } });
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.02), 0.9, -0.05, 0.04, 1.25, 0.22, "madera", { tint, solid: false });
      for (let i = 0; i < 3; i++) {
        const y = 0.9 + i * 0.41;
        if (i > 0) b.box(0, y - 0.02, -0.05, w - 0.06, 0.03, 0.2, "madera", { tint, solid: false, faces: { nz: null } });
        botellas(b, -w / 2 + 0.07, w / 2 - 0.12, y + (i > 0 ? 0.01 : 0), -0.05);
      }
      b.box(0, 2.13, -0.03, w + 0.06, 0.07, 0.28, "madera", { tint: WOOD });
      const n = Math.round(w / 0.55);
      for (let i = 0; i < n; i++) b.box(-w / 2 + (w / n) * (i + 0.5), 0.08, 0.175, w / n - 0.05, 0.7, 0.014, "madera", { tint: WOOD, solid: false, faces: { nz: null } });
      b.solid(0, 0.9, -0.05, w, 1.25, 0.24);
    }),
  );
}

export function metegol(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el metegol", () => {
      const w = 1.3;
      const d = 0.76;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.09, 0.6, 0.09, "madera", { tint: WOOD_DARK, solid: false });
      b.box(0, 0.6, 0, w, 0.12, d, "madera", { tint: "#2f5f8f" });
      for (const s of [-1, 1]) {
        b.box(0, 0.72, s * (d / 2 - 0.02), w, 0.18, 0.04, "madera", { tint: "#2f5f8f", solid: false });
        b.box(s * (w / 2 - 0.02), 0.72, 0, 0.04, 0.18, d - 0.08, "madera", { tint: "#2f5f8f", solid: false });
      }
      b.box(0, 0.721, 0, w - 0.08, 0.004, d - 0.08, "liso", { tint: PANO, solid: false });
      b.box(0, 0.7255, 0, 0.012, 0.002, d - 0.08, "liso", { tint: CREAM, solid: false });
      for (let i = 0; i < 8; i++) {
        const bx = -w / 2 + 0.13 + i * ((w - 0.26) / 7);
        const mine = i === 0 || i === 1 || i === 3 || i === 5;
        const out = mine ? 1 : -1;
        b.bar([bx, 0.86, -out * (d / 2 + 0.05)], [bx, 0.86, out * (d / 2 + 0.2)], 0.008, "liso", { tint: METAL, sides: 5 });
        b.bar([bx, 0.86, out * (d / 2 + 0.12)], [bx, 0.86, out * (d / 2 + 0.23)], 0.018, "liso", { tint: IRON });
        const n = [1, 2, 3, 5, 5, 3, 2, 1][i];
        for (let k = 0; k < n; k++) b.box(bx, 0.755, (k - (n - 1) / 2) * (0.6 / n) * 0.95, 0.024, 0.13, 0.04, "liso", { tint: mine ? "#c0483a" : "#8fc1c4", solid: false });
      }
      b.solid(0, 0, 0, w, 0.9, d);
    }),
  );
}

export function pool(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la mesa de pool", () => {
      const w = 2.0;
      const d = 1.1;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.lathe(sx * (w / 2 - 0.17), 0, sz * (d / 2 - 0.17), [[0.07, 0], [0.05, 0.12], [0.09, 0.3], [0.1, 0.55]], "madera", { tint: WOOD_DARK, seg: 9 });
      b.box(0, 0.55, 0, w - 0.06, 0.2, d - 0.06, "madera", { tint: WOOD_DARK });
      b.box(0, 0.75, 0, w - 0.18, 0.012, d - 0.18, "liso", { tint: PANO, solid: false });
      for (const s of [-1, 1]) {
        b.box(0, 0.72, s * (d / 2 - 0.05), w, 0.09, 0.1, "madera", { tint: WOOD, solid: false });
        b.box(s * (w / 2 - 0.05), 0.72, 0, 0.1, 0.09, d - 0.2, "madera", { tint: WOOD, solid: false });
      }
      const balls = ["#dba236", "#2f5f8f", "#c0483a", "#5a3a5c", "#e08a3a", "#3f7a55", "#8c3b30"];
      balls.forEach((t, i) => b.sphere(0.32 + Math.floor((i + 1) / 2) * 0.07 * (i % 2 ? 1 : 1.2), 0.79, ((i % 3) - 1) * 0.075, 0.028, "liso", { tint: t, seg: 8 }));
      b.sphere(-0.5, 0.79, 0.06, 0.028, "liso", { tint: CREAM, seg: 8 });
      b.bar([-0.62, 0.84, 0.1], [-1.2, 0.95, 0.35], 0.011, "madera", { tint: WOOD_LIGHT });
      b.solid(0, 0, 0, w, 0.81, d);
    }),
  );
}

export function escenario(b: MapBuilder, x0: number, z0: number, x1: number, z1: number, h: number): void {
  b.prop("el escenario", () => {
    b.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, h, z1 - z0, "machimbre", { tint: WOOD, faces: { py: { mat: "tablones", tint: "#b98a58", uv: "world" }, ny: null } });
    b.box(x1 + 0.005, h - 0.05, (z0 + z1) / 2, 0.04, 0.06, z1 - z0, "madera", { tint: WOOD_DARK, solid: false });
  });
}

export function piano(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("el piano", () => {
      b.box(0, 0.05, -0.1, 1.35, 1.1, 0.36, "madera", { tint: "#5a2f22" });
      b.box(0, 1.15, -0.09, 1.4, 0.05, 0.42, "madera", { tint: "#6e3a28" });
      b.box(0, 0.62, 0.17, 1.35, 0.08, 0.2, "madera", { tint: "#6e3a28" });
      b.box(0, 0.7, 0.18, 1.2, 0.02, 0.15, "liso", { tint: CREAM, solid: false });
      for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(-0.54 + i * 0.077, 0.72, 0.15, 0.03, 0.014, 0.09, "liso", { tint: IRON, solid: false });
      for (const s of [-1, 1]) b.box(s * 0.62, 0, 0.2, 0.08, 0.62, 0.1, "madera", { tint: "#5a2f22" });
      b.box(0, 0.82, 0.085, 0.5, 0.26, 0.015, "liso", { tint: CREAM, solid: false, tilt: -0.12 });
    }),
  );
}

export function parlante(b: MapBuilder, x: number, y: number, z: number, yaw: number, h = 0.95): void {
  b.at(x, y, z, yaw, () =>
    b.prop("el parlante", () => {
      b.box(0, 0, 0, 0.46, h, 0.38, "madera", { tint: "#4b3a33" });
      disco(b, 0, h * 0.34, 0.194, 0.16, IRON, "#8b8177");
      disco(b, 0, h * 0.76, 0.194, 0.08, IRON, "#8b8177");
    }),
  );
}

/** Disco plano mirando a +z, con centro de otro color. */
function disco(b: MapBuilder, x: number, y: number, z: number, r: number, tint: Tint, core: Tint): void {
  const seg = 14;
  for (const [rr, dz, t] of [[r, 0, tint], [r * 0.5, 0.004, core]] as const) {
    const p = (k: number): V3 => [x + Math.cos((k / seg) * Math.PI * 2) * rr, y + Math.sin((k / seg) * Math.PI * 2) * rr, z + dz];
    for (let i = 0; i < seg; i += 2) b.leaf([x, y, z + dz], p(i), p(i + 2), p(i + 1), "liso", t);
  }
}

export function microfono(b: MapBuilder, x: number, y: number, z: number): void {
  b.lathe(x, y, z, [[0.14, 0], [0.13, 0.025], [0.014, 0.04], [0.012, 1.25]], "liso", { tint: IRON, seg: 9 });
  b.lathe(x, y + 1.25, z, [[0.02, 0], [0.024, 0.1], [0.036, 0.13], [0.036, 0.17], [0.0001, 0.2]], "liso", { tint: METAL, seg: 8 });
}

export function bombo(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("el bombo", () => {
      const seg = 16;
      const r = 0.36;
      const p = (k: number, dz: number, rr = r): V3 => [Math.cos((k / seg) * Math.PI * 2) * rr, r + 0.02 + Math.sin((k / seg) * Math.PI * 2) * rr, dz];
      for (let i = 0; i < seg; i++) {
        b.leaf(p(i, 0.18), p(i, -0.18), p(i + 1, 0.18), p(i + 1, -0.18), "liso", i % 2 ? "#a8372f" : "#e6d3a6");
      }
      disco(b, 0, r + 0.02, 0.18, r * 0.98, CREAM, "#d9c9a0");
      b.at(0, 0, 0, Math.PI, () => disco(b, 0, r + 0.02, 0.18, r * 0.98, CREAM, "#d9c9a0"));
      b.solid(0, 0, 0, 0.62, 0.74, 0.36);
    }),
  );
}

export function copa(b: MapBuilder, x: number, y: number, z: number, k: number, tint: Tint = GOLD): void {
  b.box(x, y, z, 0.12 * k, 0.07 * k, 0.12 * k, "madera", { tint: WOOD_DARK, solid: false });
  b.lathe(x, y + 0.07 * k, z, [[0.05 * k, 0], [0.018 * k, 0.04 * k], [0.018 * k, 0.1 * k], [0.06 * k, 0.15 * k], [0.085 * k, 0.28 * k], [0.07 * k, 0.28 * k], [0.0001, 0.2 * k]], "liso", { tint, seg: 10 });
  for (const s of [-1, 1]) {
    b.bar([x + s * 0.075 * k, y + 0.32 * k, z], [x + s * 0.13 * k, y + 0.29 * k, z], 0.009 * k, "liso", { tint, sides: 4 });
    b.bar([x + s * 0.13 * k, y + 0.29 * k, z], [x + s * 0.06 * k, y + 0.21 * k, z], 0.009 * k, "liso", { tint, sides: 4 });
  }
}

export function vitrina(b: MapBuilder, x: number, z: number, yaw: number, w = 1.5): void {
  const d = 0.36;
  const h = 1.85;
  b.at(x, 0, z, yaw, () =>
    b.prop("la vitrina de los trofeos", () => {
      b.box(0, 0, 0, w, 0.5, d, "madera", { tint: WOOD_DARK, solid: false });
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.02), 0.5, 0, 0.04, h - 0.5, d, "madera", { tint: WOOD_DARK, solid: false });
      b.box(0, 0.5, -d / 2 + 0.015, w - 0.08, h - 0.5, 0.03, "corderoy", { tint: "#8c2f38", solid: false, faces: { nz: null } });
      b.box(0, h, 0, w + 0.05, 0.07, d + 0.04, "madera", { tint: WOOD });
      for (let r = 0; r < 3; r++) {
        const y = 0.5 + r * 0.45;
        if (r > 0) b.box(0, y - 0.024, 0, w - 0.08, 0.024, d - 0.04, "madera", { tint: WOOD, solid: false, faces: { nz: null } });
        const n = 4 + (r % 2);
        for (let i = 0; i < n; i++) copa(b, -w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1), y, 0.02, 0.78 + 0.32 * b.rnd(), b.pick([GOLD, "#c9ccc4", "#b87f4a", GOLD]));
      }
      b.solid(0, 0, 0, w, h, d);
    }),
  );
}

export function lockers(b: MapBuilder, x: number, z: number, yaw: number, n: number, tints: Tint[] = ["#5f9fb0", "#5f9fb0", "#d9a441"]): void {
  const k = 0.4;
  const w = n * k;
  const h = 1.8;
  b.at(x, 0, z, yaw, () =>
    b.prop("los lockers", () => {
      b.box(0, 0, 0, w, 0.08, 0.42, "liso", { tint: IRON, solid: false });
      b.box(0, 0.08, 0, w, h - 0.08, 0.44, "liso", { tint: "#8fb6bd", faces: { pz: null, ny: null } });
      for (let i = 0; i < n; i++) {
        b.box(-w / 2 + k * (i + 0.5), 0.08, 0.223, k - 0.008, h - 0.09, 0.012, "locker", { tint: tints[i % tints.length], uv: "fit", solid: false, faces: { nz: null, px: { mat: "liso", tint: IRON }, nx: { mat: "liso", tint: IRON }, py: { mat: "liso", tint: IRON }, ny: null } });
      }
      b.solid(0, 0, 0, w, h, 0.46);
    }),
  );
}

export function banco(b: MapBuilder, x: number, z: number, yaw: number, w = 1.6, tint: Tint = WOOD_LIGHT): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el banco", () => {
      for (const dz of [-0.11, 0, 0.11]) b.box(0, 0.42, dz, w, 0.035, 0.09, "madera", { tint, solid: false });
      for (const s of [-1, 1]) {
        b.box(s * (w / 2 - 0.16), 0, 0, 0.05, 0.42, 0.3, "liso", { tint: IRON, solid: false });
      }
      b.solid(0, 0.36, 0, w, 0.095, 0.33);
      for (const s of [-1, 1]) b.solid(s * (w / 2 - 0.16), 0, 0, 0.05, 0.38, 0.3);
    }),
  );
}

/** Tabique bajo de ducha, revestido. */
export function tabique(b: MapBuilder, x: number, z: number, yaw: number, w: number, h: number): void {
  b.box(x, 0, z, w, h, 0.09, "azulejo-verde", { yaw, uv: "world", faces: { py: { mat: "liso", tint: CREAM }, ny: null } });
}

export function ducha(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () => {
    b.bar([0, 1.0, 0.03], [0, 2.1, 0.03], 0.014, "liso", { tint: METAL });
    b.bar([0, 2.1, 0.03], [0, 2.12, 0.24], 0.014, "liso", { tint: METAL });
    b.lathe(0, 2.06, 0.26, [[0.085, 0], [0.03, 0.05], [0.0001, 0.06]], "liso", { tint: METAL, seg: 10 });
    for (const s of [-1, 1]) b.sphere(s * 0.09, 1.05, 0.04, 0.03, "liso", { tint: s < 0 ? "#2f5f8f" : "#c0483a", seg: 7 });
    b.bar([-0.09, 1.05, 0.03], [0.09, 1.05, 0.03], 0.012, "liso", { tint: METAL });
  });
}

export function colchoneta(b: MapBuilder, x: number, y: number, z: number, yaw: number, tint: Tint = "#2f5f8f", w = 1.7, d = 0.9): void {
  b.prop("las colchonetas", () => {
    b.box(x, y, z, w, 0.09, d, "corderoy", { tint, yaw, faces: { pz: { mat: "liso", tint: CREAM }, nz: { mat: "liso", tint: CREAM }, px: { mat: "liso", tint: CREAM }, nx: { mat: "liso", tint: CREAM } } });
  });
}

export function espaldera(b: MapBuilder, x: number, z: number, yaw: number, w = 0.95, h = 2.4): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la espaldera", () => {
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.03), 0, 0.02, 0.06, h, 0.13, "madera", { tint: WOOD, solid: false });
      const n = 12;
      for (let i = 0; i < n; i++) b.bar([-w / 2 + 0.05, 0.14 + (i * (h - 0.26)) / (n - 1), 0.045], [w / 2 - 0.05, 0.14 + (i * (h - 0.26)) / (n - 1), 0.045], 0.02, "madera", { tint: WOOD_LIGHT, sides: 6 });
      b.solid(0, 0, 0.02, w, h, 0.13);
    }),
  );
}

/** Cajon de salto: escalonado, con franjas. */
export function cajonSalto(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el cajón de salto", () => {
      for (let i = 0; i < 4; i++) b.box(0, i * 0.2, 0, 1.15 - i * 0.07, 0.195, 0.56 - i * 0.05, "madera", { tint: i % 2 ? CREAM : "#c98a4c" });
      b.box(0, 0.8, 0, 0.92, 0.1, 0.4, "corderoy", { tint: "#8c4a32" });
    }),
  );
}

export function potro(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el potro", () => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bar([sx * 0.42, 0, sz * 0.24], [sx * 0.3, 0.72, sz * 0.09], 0.024, "liso", { tint: METAL });
      b.box(0, 0.7, 0, 1.05, 0.28, 0.34, "corderoy", { tint: "#8c4a32" });
      for (const s of [-1, 1]) {
        b.bar([s * 0.18, 0.98, -0.1], [s * 0.18, 1.1, -0.06], 0.014, "liso", { tint: METAL });
        b.bar([s * 0.18, 1.1, -0.06], [s * 0.18, 1.1, 0.06], 0.017, "madera", { tint: WOOD_LIGHT });
        b.bar([s * 0.18, 1.1, 0.06], [s * 0.18, 0.98, 0.1], 0.014, "liso", { tint: METAL });
      }
      b.solid(0, 0, 0, 0.8, 0.7, 0.3);
    }),
  );
}

/** Bolsa de boxeo: cuelga a la altura de una persona. */
export function bolsaBoxeo(b: MapBuilder, x: number, z: number, ceil: number, tint: Tint = "#a8372f"): void {
  b.prop("la bolsa de boxeo", () => {
    b.lathe(x, 0.55, z, [[0.0001, 0], [0.16, 0.02], [0.18, 0.08], [0.18, 0.3]], "liso", { tint, seg: 13 });
    b.lathe(x, 0.85, z, [[0.181, 0], [0.181, 0.4]], "liso", { tint: CREAM, seg: 13 });
    b.lathe(x, 1.25, z, [[0.18, 0], [0.18, 0.36], [0.15, 0.42], [0.0001, 0.42]], "liso", { tint, seg: 13 });
    b.bar([x, 1.66, z], [x, ceil, z], 0.012, "liso", { tint: METAL, sides: 5 });
    b.solid(x, 0.55, z, 0.3, 1.12, 0.3);
  });
}

export function pelota(b: MapBuilder, x: number, y: number, z: number, r: number, tint: Tint, band: Tint): void {
  b.prop("las pelotas", () => {
    b.sphere(x, y + r, z, r, "liso", { tint, seg: 12, solid: true });
    b.lathe(x, y + r * 0.82, z, [[r * 0.995, 0], [r * 1.012, r * 0.18], [r * 0.995, r * 0.36]], "liso", { tint: band, seg: 12 });
  });
}

export function aro(b: MapBuilder, x: number, y: number, z: number, yaw: number): void {
  b.at(x, y, z, yaw, () =>
    b.prop("el aro de básquet", () => {
      b.box(0, 0, 0.05, 1.1, 0.75, 0.04, "madera", { tint: CREAM, solid: false });
      for (const [px, py, w, h] of [[0, 0.1, 0.44, 0.025], [0, 0.42, 0.44, 0.025], [-0.21, 0.1, 0.025, 0.34], [0.21, 0.1, 0.025, 0.34]] as const) b.box(px, py, 0.072, w, h, 0.006, "liso", { tint: "#c0483a", solid: false });
      const seg = 12;
      const p = (k: number, r = 0.2, yy = 0.1): V3 => [Math.cos((k / seg) * Math.PI * 2) * r, yy, 0.3 + Math.sin((k / seg) * Math.PI * 2) * r];
      for (let i = 0; i < seg; i++) {
        b.bar(p(i), p(i + 1), 0.012, "liso", { tint: "#d9682c", sides: 4 });
        b.bar(p(i), p(i + 1, 0.12, -0.22), 0.004, "liso", { tint: CREAM, sides: 3 });
      }
    }),
  );
}

/** Banderines de punta a punta. */
export function banderines(b: MapBuilder, a: V3, c: V3, n: number, sag = 0.28): void {
  const tints = ["#c0483a", "#f3e6c8", "#2f5f8f", "#dba236", "#3f7a55"];
  const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
  const ux = (c[0] - a[0]) / len;
  const uz = (c[2] - a[2]) / len;
  const p = (t: number): V3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (c[2] - a[2]) * t];
  for (let i = 0; i < n; i++) {
    const q = p(i / n);
    const r = p((i + 1) / n);
    b.bar(q, r, 0.005, "liso", { tint: CREAM, sides: 3 });
    const m = p((i + 0.5) / n);
    const k = (len / n) * 0.42;
    const top = m[1] - 0.004;
    b.leaf([m[0] - ux * 0.004, top - 0.24, m[2] - uz * 0.004], [m[0] + ux * 0.004, top - 0.24, m[2] + uz * 0.004], [m[0] - ux * k, top, m[2] - uz * k], [m[0] + ux * k, top, m[2] + uz * k], "liso", tints[i % tints.length]);
  }
}

export function escritorio(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el escritorio", () => {
      b.box(0, 0.7, 0, 1.4, 0.05, 0.7, "madera", { tint: WOOD });
      for (const s of [-1, 1]) {
        b.box(s * 0.48, 0.06, 0, 0.38, 0.64, 0.6, "madera", { tint: WOOD_DARK });
        for (let i = 0; i < 3; i++) b.box(s * 0.48, 0.09 + i * 0.205, -0.305, 0.34, 0.185, 0.014, "cajones", { tint: WOOD, uv: "fit", solid: false, faces: { pz: null } });
      }
      b.box(0, 0.2, 0.27, 0.6, 0.5, 0.03, "madera", { tint: WOOD_DARK });
      // Maquina de escribir y papeles.
      b.box(-0.1, 0.75, 0, 0.38, 0.09, 0.32, "liso", { tint: "#3f6f86" });
      b.box(-0.1, 0.84, 0.07, 0.34, 0.08, 0.16, "liso", { tint: "#3f6f86" });
      b.bar([-0.33, 0.95, 0.08], [0.13, 0.95, 0.08], 0.028, "liso", { tint: IRON });
      b.box(-0.1, 0.94, 0.09, 0.24, 0.24, 0.006, "liso", { tint: "#fbf6e8", solid: false, tilt: 0.12 });
      b.box(0.42, 0.75, -0.05, 0.24, 0.06, 0.32, "diario", { yaw: 0.15, solid: false });
    }),
  );
}

export function archivero(b: MapBuilder, x: number, z: number, yaw: number, tint: Tint = "#7f9a86"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("el archivero", () => {
      b.box(0, 0, 0, 0.46, 1.32, 0.52, "liso", { tint });
      for (let i = 0; i < 4; i++) b.box(0, 0.04 + i * 0.32, 0.264, 0.42, 0.29, 0.014, "cajones", { tint, uv: "fit", solid: false, faces: { nz: null } });
    }),
  );
}

/** Pila de sillas plegables contra la pared. */
export function sillasApiladas(b: MapBuilder, x: number, z: number, yaw: number, n: number, tint: Tint = "#b5573c"): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("las sillas apiladas", () => {
      for (let i = 0; i < n; i++) {
        const dz = i * 0.055;
        for (const s of [-1, 1]) b.bar([s * 0.2, 0, 0.16 + dz], [s * 0.2, 0.92, 0.02 + dz], 0.013, "liso", { tint: IRON, sides: 5 });
        b.box(0, 0.3, 0.09 + dz, 0.38, 0.32, 0.025, "madera", { tint, solid: false, tilt: -0.15 });
        b.box(0, 0.7, 0.04 + dz, 0.38, 0.17, 0.02, "madera", { tint, solid: false, tilt: -0.15 });
      }
      b.solid(0, 0, 0.08 + n * 0.028, 0.44, 0.92, 0.14 + n * 0.055);
    }),
  );
}

/** Pizarron con el fixture. */
export function pizarron(b: MapBuilder, x: number, y: number, z: number, yaw: number, w: number, h: number): void {
  b.at(x, y, z, yaw, () => {
    b.box(0, 0, 0.015, w, h, 0.03, "madera", { tint: WOOD, solid: false });
    b.box(0, 0.05, 0.034, w - 0.1, h - 0.1, 0.006, "liso", { tint: "#2f5548", solid: false, faces: { nz: null } });
    for (let i = 0; i < 4; i++) {
      b.box(-w * 0.18, h * 0.24 + i * h * 0.15, 0.039, w * (0.3 + 0.06 * (i % 2)), 0.018, 0.002, "liso", { tint: CREAM, solid: false, faces: { nz: null } });
      b.box(w * 0.27, h * 0.24 + i * h * 0.15, 0.039, w * 0.12, 0.018, 0.002, "liso", { tint: GOLD, solid: false, faces: { nz: null } });
    }
  });
}

/** Red de ping pong y mesa plegada en dos: alta y angosta, buena para pegarse atras. */
export function pingPongPlegada(b: MapBuilder, x: number, z: number, yaw: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("la mesa de ping pong", () => {
      for (const s of [-1, 1]) {
        b.box(0, 0.16, s * 0.1, 1.45, 1.3, 0.035, "liso", { tint: "#2f6f5a" });
        b.box(0, 0.16, s * 0.1 + s * 0.02, 0.025, 1.3, 0.004, "liso", { tint: CREAM, solid: false });
        for (const e of [-1, 1]) b.box(e * 0.7, 0.16, s * 0.1 + s * 0.02, 0.03, 1.3, 0.004, "liso", { tint: CREAM, solid: false });
      }
      for (const sx of [-1, 1]) {
        b.box(sx * 0.5, 0.06, 0, 0.05, 0.1, 0.5, "liso", { tint: IRON, solid: false });
        for (const sz of [-1, 1]) b.at(sx * 0.5, 0, sz * 0.22, Q, () => b.lathe(0, 0, 0, [[0.03, 0], [0.03, 0.06], [0.0001, 0.06]], "liso", { tint: IRON, seg: 7 }));
      }
      b.solid(0, 0, 0, 1.45, 0.16, 0.24);
    }),
  );
}

/** Lavatorio corrido de vestuario. */
export function piletones(b: MapBuilder, x: number, z: number, yaw: number, w: number): void {
  b.at(x, 0, z, yaw, () =>
    b.prop("los piletones", () => {
      b.box(0, 0.55, 0, w, 0.3, 0.46, "azulejo", { uv: "world", faces: { ny: { mat: "liso", tint: CREAM } } });
      b.box(0, 0.851, 0.02, w - 0.1, 0.006, 0.32, "liso", { tint: "#c9d3cd", solid: false });
      for (const s of [-1, 1]) b.box(s * (w / 2 - 0.08), 0, 0, 0.12, 0.55, 0.4, "liso", { tint: WHITE });
      const n = Math.round(w / 0.55);
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + (w / n) * (i + 0.5);
        b.bar([cx, 0.85, -0.2], [cx, 1.0, -0.2], 0.014, "liso", { tint: METAL });
        b.bar([cx, 1.0, -0.2], [cx, 0.98, -0.06], 0.012, "liso", { tint: METAL });
      }
    }),
  );
}
