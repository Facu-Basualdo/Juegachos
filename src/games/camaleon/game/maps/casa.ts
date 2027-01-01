import { MapBuilder, type BuiltMap, type WallSide } from "../MapBuilder";
import * as m from "./muebles";
import { CREAM, GREEN, IRON, METAL, Q, WHITE, WOOD, WOOD_DARK } from "./muebles";

/**
 * Lo de la abuela: dormitorio, baño y cocina al norte, living comedor al sur y patio con
 * parrilla. x crece al este y z al sur; el sol de la siesta entra del noroeste.
 */

const H = 2.7;
const DOOR = { y0: 0, y1: 2.1 };

const FUERA: WallSide = { mat: "revoque", tint: "#e0b070" };
const DORMI: WallSide = { mat: "rayas" };
const LIVING: WallSide = { mat: "empapelado", dado: 0.9, dadoMat: "machimbre", dadoTint: "#8c5a34" };
const BANO: WallSide = { mat: "revoque", tint: "#dfe8df", dado: 1.6, dadoMat: "azulejo" };
const COCINA: WallSide = { mat: "revoque", tint: "#f0d9a0", dado: 1.45, dadoMat: "azulejo-verde" };
const PATIO: WallSide = { mat: "revoque", tint: "#dd9a6b", dado: 0.7, dadoMat: "revoque", dadoTint: "#9c4a34" };
const MEDIANERA: WallSide = { mat: "ladrillo" };

export function casa(): BuiltMap {
  const b = new MapBuilder();
  b.reseed(7117);
  b.bounds = { x0: -6, z0: -4.5, x1: 6, z1: 4.5 };
  b.height = H;
  b.sun = { dir: [0.52, -0.7, 0.49], color: [7.2, 5.9, 4.1] };
  b.sky = [1.5, 1.75, 2.0];

  b.rooms.push(
    { name: "el dormitorio", x0: -6, z0: -4.5, x1: -1.5, z1: -0.9 },
    { name: "el baño", x0: -1.5, z0: -4.5, x1: 1.2, z1: -0.9 },
    { name: "la cocina", x0: 1.2, z0: -4.5, x1: 6, z1: -0.9 },
    { name: "el living", x0: -6, z0: -0.9, x1: 2.4, z1: 4.5 },
    { name: "el patio", x0: 2.4, z0: -0.9, x1: 6, z1: 4.5 },
  );

  estructura(b);
  dormitorio(b);
  bano(b);
  cocina(b);
  living(b);
  patio(b);

  b.seekerSpawns.push({ x: -0.6, z: 3.75, yaw: Math.PI }, { x: -1.3, z: 3.6, yaw: Math.PI }, { x: 0.05, z: 3.35, yaw: Math.PI }, { x: -0.6, z: 3.1, yaw: Math.PI });
  b.hiderSpawns.push(
    { x: -1.9, z: 1.1, yaw: 0 },
    { x: -2.8, z: 0.4, yaw: 0.6 },
    { x: 3.4, z: 2.6, yaw: -1.2 },
    { x: 2.4, z: -1.6, yaw: 0.4 },
    { x: -2.7, z: -1.7, yaw: -0.8 },
    { x: 0.1, z: -2.6, yaw: 0 },
    { x: -2.6, z: 2.2, yaw: 1.4 },
  );
  return b.build();
}

function estructura(b: MapBuilder): void {
  m.vereda(b);
  // Pisos: un dibujo por ambiente.
  m.piso(b, -6, -4.5, -1.5, -0.9, "parquet");
  m.piso(b, -1.5, -4.5, 1.2, -0.9, "hexagonos");
  m.piso(b, 1.2, -4.5, 6, -0.9, "damero");
  m.piso(b, -6, -0.9, 2.4, 4.5, "calcarea");
  m.piso(b, 2.4, -0.9, 4.75, 4.5, "ladrillo", "#f0ddd0");
  m.piso(b, 4.75, -0.9, 6, 4.5, "pasto");
  for (const [x0, z0, x1, z1] of [[-6, -4.5, 1.2, -0.9], [1.2, -4.5, 6, -0.9], [-6, -0.9, 2.4, 4.5]] as const) m.techo(b, x0, z0, x1, z1);

  // Contorno.
  b.wall([-6.07, -4.5], [-1.5, -4.5], H, FUERA, DORMI, [{ at: 2.47, w: 1.4, y0: 0.95, y1: 2.15 }]);
  b.wall([-1.5, -4.5], [1.2, -4.5], H, FUERA, BANO, [{ at: 0.92, w: 0.8, y0: 1.6, y1: 2.2 }]);
  b.wall([1.2, -4.5], [6.07, -4.5], H, FUERA, COCINA, [{ at: 2.06, w: 1.3, y0: 1.15, y1: 2.15 }]);
  b.wall([-6, -4.5], [-6, -0.9], H, DORMI, FUERA);
  b.wall([-6, -0.9], [-6, 4.5], H, LIVING, FUERA, [{ at: 3.2, w: 1.5, y0: 0.95, y1: 2.15 }]);
  b.wall([-6.07, 4.5], [2.4, 4.5], H, LIVING, FUERA, [{ at: 1.87, w: 1.7, y0: 1.0, y1: 2.15 }]);
  b.wall([6, -4.5], [6, -0.9], H, FUERA, COCINA);
  m.ventana(b, -3.6, -4.5, "n", 1.4, 0.95, 2.15);
  m.ventana(b, -0.58, -4.5, "n", 0.8, 1.6, 2.2, { frame: WHITE, bars: false });
  m.ventana(b, 3.26, -4.5, "n", 1.3, 1.15, 2.15);
  m.ventana(b, -6, 2.3, "o", 1.5, 0.95, 2.15);
  m.ventana(b, -4.2, 4.5, "s", 1.7, 1.0, 2.15);

  // Interiores.
  b.wall([-6, -0.9], [-1.5, -0.9], H, DORMI, LIVING, [{ at: 2.8, w: 1.0, ...DOOR }]);
  b.wall([-1.5, -0.9], [1.2, -0.9], H, BANO, LIVING, [{ at: 1.35, w: 0.9, ...DOOR }]);
  b.wall([1.2, -0.9], [2.4, -0.9], H, COCINA, LIVING, [{ at: 0.6, w: 0.94, ...DOOR }]);
  b.wall([2.4, -0.9], [6, -0.9], H, COCINA, PATIO, [{ at: 2.2, w: 0.95, ...DOOR }]);
  b.wall([-1.5, -4.5], [-1.5, -0.9], H, BANO, DORMI, [{ at: 2.8, w: 0.86, ...DOOR }]);
  b.wall([1.2, -4.5], [1.2, -0.9], H, COCINA, BANO);
  b.wall([2.4, -0.9], [2.4, 4.5], H, PATIO, LIVING, [{ at: 1.4, w: 1.2, y0: 0.95, y1: 2.1 }, { at: 3.55, w: 1.5, y0: 0, y1: 2.15 }]);
  m.marco(b, -3.2, -0.9, "x", 1.0, 2.1);
  m.marco(b, -0.15, -0.9, "x", 0.9, 2.1);
  m.marco(b, 1.8, -0.9, "x", 0.94, 2.1);
  m.marco(b, 4.6, -0.9, "x", 0.95, 2.1, GREEN);
  m.marco(b, -1.5, -1.7, "z", 0.86, 2.1);
  m.marco(b, 2.4, 2.65, "z", 1.5, 2.15, GREEN);
  m.ventana(b, 2.4, 0.5, "e", 1.2, 0.95, 2.1, { sky: false });

  // Medianeras del patio, con tejas arriba. Mas arriba hay un tope invisible.
  const M = 2.3;
  b.wall([6, -0.9], [6, 4.57], M, FUERA, MEDIANERA);
  b.wall([2.4, 4.5], [6, 4.5], M, MEDIANERA, FUERA);
  b.box(6, M, 1.8, 0.24, 0.06, 5.5, "liso", { tint: "#b5573c", solid: false });
  b.box(4.2, M, 4.5, 3.6, 0.06, 0.24, "liso", { tint: "#b5573c", solid: false });
  b.solid(6.05, M, 1.8, 0.24, 4, 5.8);
  b.solid(4.2, M, 4.55, 3.8, 4, 0.24);
  b.solid(4.2, H, -0.95, 3.8, 4, 0.24);
  b.solid(2.35, H, 1.8, 0.24, 4, 5.8);
  b.portal([2.47, M, -0.83], [3.46, 0, 0], [0, 0, 5.26]);
}

function dormitorio(b: MapBuilder): void {
  m.cama(b, -4.87, -2.7, Q, 1.4, 1.95);
  m.mesitaLuz(b, -5.73, -3.72, Q);
  m.mesitaLuz(b, -5.73, -1.68, Q, WOOD_DARK, false);
  m.ropero(b, -1.87, -3.45, -Q, 1.6, 2.0);
  m.valija(b, -1.85, 2.06, -3.8, Q, "#8c4a32");
  m.valija(b, -1.88, 2.06, -3.05, Q + 0.12, "#3f6f86", 0.54);
  m.valija(b, -1.85, 2.26, -3.78, Q - 0.1, "#dba236", 0.5);
  m.comoda(b, -4.75, -1.21, Math.PI, 1.1);
  b.at(-4.75, 0.895, -1.18, Math.PI, () => {
    m.velador(b, 0.36, 0, 0, "#ffffff", 0);
    m.florero(b, -0.34, 0, 0.02, 0.8, "#2f5f8f");
    // Portarretratos.
    b.box(0, 0, 0, 0.2, 0.24, 0.02, "cuadros", { tilt: -0.2, solid: false, faces: { pz: { uv: "fit", mat: "cuadros" } }, uv: [0.002, 0.502, 0.248, 0.748] });
  });
  // Espejo del tocador.
  b.at(-4.75, 1.35, -0.975, Math.PI, () => {
    b.box(0, 0, 0.012, 0.8, 0.72, 0.03, "madera", { tint: WOOD_DARK, solid: false });
    b.box(0, 0.05, 0.03, 0.7, 0.62, 0.01, "liso", { tint: "#c3d3d0", solid: false, faces: { nz: null } });
  });
  m.maquinaCoser(b, -3.6, -4.18, 0);
  m.silla(b, -3.55, -3.62, Math.PI, WOOD_DARK, "tapizado");
  m.modista(b, -2.5, -4.12);
  // Baul al pie de la cama.
  b.at(-3.56, 0, -2.7, Q, () =>
    b.prop("el baúl", () => {
      b.box(0, 0.03, 0, 0.95, 0.36, 0.44, "madera", { tint: "#8c4a32" });
      b.box(0, 0.39, 0, 0.98, 0.08, 0.47, "madera", { tint: "#7a3d28" });
      for (const x of [-0.32, 0, 0.32]) b.box(x, 0.02, 0, 0.05, 0.455, 0.485, "liso", { tint: "#dba236", solid: false });
      b.box(0.1, 0.47, 0, 0.5, 0.07, 0.36, "colcha", { solid: false });
    }),
  );
  m.alfombra(b, -2.85, -2.35, Q, 1.5, 0.85);
  m.cuadro(b, -5.92, 1.5, -2.7, Q, 4, 0.62, 0.7);
  m.cuadro(b, -5.92, 1.55, -3.72, Q, 9, 0.42);
  m.cuadro(b, -5.92, 1.55, -1.68, Q, 6, 0.42);
  m.cuadro(b, -2.1, 1.5, -0.98, Math.PI, 14, 0.42, 0.56);
  m.barral(b, [-4.55, 2.3, -4.36], [-2.65, 2.3, -4.36]);
  m.cortina(b, [-4.5, 2.3, -4.36], [-4.15, 2.3, -4.36], 1.95, 3, "cortina");
  m.cortina(b, [-3.05, 2.3, -4.36], [-2.7, 2.3, -4.36], 1.95, 3, "cortina");
  b.at(-5.5, 0, -4.2, 0, () => {
    b.box(0, 0, 0, 0.5, 0.32, 0.32, "arpillera", { tint: "#dcb98c" });
    b.box(0.02, 0.32, 0, 0.42, 0.26, 0.3, "mimbre");
  });
}

function bano(b: MapBuilder): void {
  m.banadera(b, -0.58, -4.06, 0);
  m.barral(b, [-1.43, 2.0, -3.66], [1.13, 2.0, -3.66]);
  // Cortina a medio correr: tapa la mitad de la bañadera.
  m.cortina(b, [-1.4, 2.0, -3.66], [-0.5, 2.0, -3.66], 1.72, 5, "toalla");
  m.inodoro(b, 0.8, -3.3, -Q);
  m.bidet(b, 0.86, -2.55, -Q);
  m.lavatorio(b, 0.92, -1.75, -Q);
  b.at(1.12, 1.2, -1.75, -Q, () => {
    b.box(0, 0, 0.02, 0.56, 0.7, 0.06, "liso", { tint: WHITE, solid: false });
    b.box(0, 0.05, 0.052, 0.48, 0.6, 0.008, "liso", { tint: "#c3d3d0", solid: false, faces: { nz: null } });
  });
  m.calefon(b, -1.31, 1.25, -2.95, Q);
  // Toallon colgado.
  m.barral(b, [-1.39, 1.35, -2.55], [-1.39, 1.35, -2.2]);
  b.cloth([-1.38, 0.55, -2.22], [-1.38, 0.55, -2.53], [-1.38, 1.35, -2.22], [-1.38, 1.35, -2.53], "toalla", { tint: "#ffffff" });
  // Canasto de la ropa.
  b.prop("el canasto de la ropa", () => {
    b.lathe(0.82, 0, -1.2, [[0.17, 0], [0.21, 0.5], [0.22, 0.52], [0.21, 0.56], [0.0001, 0.6]], "mimbre", { seg: 12, solid: true });
  });
  m.alfombra(b, -0.45, -3.2, 0, 0.9, 0.55, "toalla", "#dfe8df");
  m.maceta(b, -1.15, -1.18, 0.7, "potus");
  m.cuadro(b, 0.72, 1.75, -0.98, Math.PI, 1, 0.42);
  m.balde(b, 0.75, -4.15, "#2f5f8f");
  b.lamp(-0.15, 2.66, -2.6, 0.3, [2.6, 2.3, 1.8]);
  b.lathe(-0.15, 2.58, -2.6, [[0.0001, 0], [0.13, 0.04], [0.15, 0.12]], "tulipa", { seg: 12 });
}

function cocina(b: MapBuilder): void {
  m.heladera(b, 1.65, -4.1, 0);
  m.mesada(b, 3.27, -4.15, 0, 2.46, { sink: 0 });
  m.cocina(b, 4.83, -4.14, 0);
  m.mesada(b, 5.54, -4.15, 0, 0.78, { label: "la mesada" });
  m.alacena(b, 2.26, 1.5, -4.27, 0, 0.5);
  m.alacena(b, 5.5, 1.5, -4.27, 0, 0.84);
  m.calefon(b, 4.8, 1.35, -4.3, 0);
  m.cortina(b, [2.62, 2.2, -4.38], [2.92, 2.2, -4.38], 0.72, 2, "mantel");
  m.cortina(b, [3.6, 2.2, -4.38], [3.9, 2.2, -4.38], 0.72, 2, "mantel");
  // Cosas arriba de la mesada.
  m.mate(b, 2.5, 0.886, -4.1);
  b.prop("la frutera", () => {
    b.lathe(5.5, 0.886, -4.12, [[0.09, 0], [0.18, 0.08], [0.2, 0.1], [0.17, 0.08], [0.0001, 0.05]], "liso", { tint: "#dba236", seg: 12 });
    for (const [dx, dz, c] of [[-0.06, 0, "#c65a3c"], [0.05, 0.04, "#e08a3a"], [0.02, -0.06, "#8fae4e"], [0, 0.02, "#dba236"]] as const) b.sphere(5.5 + dx, c === "#dba236" ? 1.06 : 1.0, -4.12 + dz, 0.055, "liso", { tint: c, seg: 8 });
  });
  for (let i = 0; i < 4; i++) b.lathe(3.98 + i * 0.13, 0.886, -4.3, [[0.055 - i * 0.004, 0], [0.055 - i * 0.004, 0.2 - i * 0.03], [0.04, 0.215 - i * 0.03], [0.0001, 0.22 - i * 0.03]], "liso", { tint: ["#c65a3c", "#f3e6c8", "#3f7a55", "#dba236"][i], seg: 10 });

  m.mesa(b, 3.3, -2.35, 0, { w: 1.35, d: 0.82, cloth: "mantel", label: "la mesa de la cocina" });
  m.silla(b, 2.95, -1.72, Math.PI + 0.12);
  m.silla(b, 3.72, -1.75, Math.PI - 0.2);
  m.silla(b, 2.95, -2.98, 0.05);
  m.silla(b, 4.28, -2.45, -Q + 0.15);
  m.mate(b, 3.2, 0.79, -2.3);
  b.lathe(3.68, 0.79, -2.45, [[0.05, 0], [0.12, 0.05], [0.13, 0.06], [0.0001, 0.02]], "liso", { tint: "#2f5f8f", seg: 11 });

  m.estanteria(b, 5.78, -2.75, -Q, 1.35, 1.75, { rows: 4, label: "la despensa" });
  m.garrafa(b, 5.62, -1.32);
  m.tacho(b, 5.55, -1.78, "#3f7a55");
  m.escoba(b, 5.3, -1.08, [0.06, 0, 0.06]);
  m.cuadro(b, 1.28, 1.7, -2.6, Q, 13, 0.4);
  m.cuadro(b, 3.2, 1.65, -0.98, Math.PI, 6, 0.5);
  m.cuadro(b, 1.28, 1.65, -1.8, Q, 14, 0.36, 0.48);
  m.colgante(b, 3.3, -2.35, 1.95, H, "#3f7a55", 0.9);
  m.maceta(b, 1.62, -3.35, 0.95, "helecho");
}

function living(b: MapBuilder): void {
  m.puerta(b, -0.6, 4.4, Math.PI, 0.98, 2.12, GREEN, "la puerta de calle");
  b.box(-0.6, 2.12, 4.4, 1.14, 0.1, 0.1, "madera", { tint: CREAM, solid: false });
  for (const s of [-1, 1]) b.box(-0.6 + s * 0.53, 0, 4.4, 0.09, 2.12, 0.1, "madera", { tint: CREAM });
  m.alfombra(b, -0.6, 3.95, 0, 0.85, 0.5, "arpillera", "#c98d5a");

  // Living.
  m.alfombra(b, -4.0, 2.45, 0, 2.5, 1.75);
  m.sillon(b, -4.2, 3.96, Math.PI, { w: 2.05 });
  m.sillon(b, -5.4, 2.3, Q, { w: 0.98, mat: "corderoy", tint: "#4f8a68", label: "el sillón del abuelo" });
  m.mesa(b, -4.0, 2.55, 0, { w: 1.0, d: 0.55, h: 0.42, label: "la mesa ratona" });
  m.florero(b, -3.75, 0.42, 2.5, 0.75, "#c65a3c");
  m.mate(b, -4.25, 0.42, 2.6);
  b.box(-4.02, 0.42, 2.7, 0.3, 0.02, 0.22, "diario", { yaw: 0.3, solid: false });
  m.mesa(b, -4.85, -0.55, 0, { w: 0.95, d: 0.46, h: 0.58, tint: WOOD_DARK, label: "la mesa de la tele" });
  m.tele(b, -4.85, 0.58, -0.55, 0);
  m.biblioteca(b, -5.77, 0.45, Q, 1.5, 2.05);
  m.maceta(b, -5.62, 1.5, 1.0, "sansevieria");
  m.maceta(b, -5.6, 3.95, 1.35, "potus");
  m.mesitaLuz(b, -2.92, 4.12, Math.PI, WOOD);
  m.relojPie(b, -2.15, -0.66, 0);
  // Estufa a gas.
  b.at(-1.28, 0.12, -0.7, 0, () =>
    b.prop("la estufa", () => {
      b.box(0, 0, 0, 0.7, 0.56, 0.22, "liso", { tint: "#d9c7a4" });
      b.box(0, 0.06, 0.112, 0.6, 0.3, 0.01, "persiana", { tint: IRON, solid: false });
      b.box(0, 0.56, 0, 0.72, 0.03, 0.24, "liso", { tint: IRON, solid: false });
    }),
  );
  m.pinguino(b, -1.45, 0.71, -0.7);
  m.florero(b, -1.1, 0.71, -0.7, 0.6, "#dba236");

  // Comedor.
  m.mesa(b, 0.25, 1.7, 0, { w: 1.75, d: 0.95, cloth: "sabana", clothTint: "#ffffff", label: "la mesa del comedor" });
  m.silla(b, -0.2, 2.42, Math.PI - 0.08, WOOD, "tapizado");
  m.silla(b, 0.7, 2.4, Math.PI + 0.15, WOOD, "tapizado");
  m.silla(b, -0.2, 0.98, 0.1, WOOD, "tapizado");
  m.silla(b, 0.72, 0.95, -0.12, WOOD, "tapizado");
  m.silla(b, -0.92, 1.7, Q + 0.1, WOOD, "tapizado");
  m.florero(b, 0.25, 0.79, 1.7, 1.1, "#2f5f8f");
  b.lathe(0.75, 0.79, 1.55, [[0.06, 0], [0.13, 0.05], [0.14, 0.06], [0.0001, 0.02]], "liso", { tint: "#c65a3c", seg: 12 });
  m.colgante(b, 0.25, 1.7, 1.72, H, "#c65a3c", 1.1);
  m.vajillero(b, 1.42, 4.17, Math.PI, 1.6);
  m.perchero(b, 0.2, 4.1, [{ a: 2.6, mat: "tapizado", tint: "#ffffff", h: 0.95 }, { a: 4.2, mat: "corderoy", tint: "#8c4a32", h: 1.1 }]);
  m.maceta(b, 2.05, 1.45, 1.0, "helecho");
  // Macetitas en la ventana al patio.
  for (const [z, c] of [[0.15, "#c65a3c"], [0.5, "#dba236"], [0.85, "#2f5f8f"]] as const) m.maceta(b, 2.26, z, 0.42, "malvon", 0.95, c);

  // Paredes.
  m.cuadro(b, -5.92, 1.45, 3.55, Q, 0, 0.62);
  m.cuadro(b, -1.35, 1.4, -0.82, 0, 5, 0.75, 0.6);
  m.cuadro(b, 0.75, 1.45, -0.82, 0, 2, 0.6, 0.72);
  m.cuadro(b, -4.85, 1.5, -0.82, 0, 7, 0.7, 0.6);
  m.cuadro(b, -2.45, 1.35, 4.42, Math.PI, 3, 0.62);
  m.cuadro(b, -1.65, 1.5, 4.42, Math.PI, 11, 0.7, 0.55);
  m.cuadro(b, 2.32, 1.45, 3.95, -Q, 8, 0.6);
  m.barral(b, [-5.3, 2.3, 4.36], [-3.1, 2.3, 4.36]);
  m.cortina(b, [-5.25, 2.3, 4.36], [-4.85, 2.3, 4.36], 1.4, 3, "cortina");
  m.cortina(b, [-3.55, 2.3, 4.36], [-3.15, 2.3, 4.36], 1.4, 3, "cortina");
  m.barral(b, [-5.86, 2.3, 1.35], [-5.86, 2.3, 3.25]);
  m.cortina(b, [-5.86, 2.3, 1.72], [-5.86, 2.3, 1.4], 1.4, 2, "cortina");
  m.cortina(b, [-5.86, 2.3, 3.2], [-5.86, 2.3, 2.88], 1.4, 2, "cortina");
}

function patio(b: MapBuilder): void {
  m.piletaLavar(b, 3.05, -0.52, 0);
  m.lavarropas(b, 3.78, -0.53, 0);
  m.parrilla(b, 5.28, 4.08, Math.PI);
  m.limonero(b, 5.45, 2.45);
  m.enano(b, 5.62, 1.3, -1.2);
  m.enano(b, 5.05, 3.25, -2.2);
  m.soga(b, [2.48, 2.12, 1.15], [5.92, 2.12, 1.15], [
    { at: 0.95, w: 1.25, h: 1.55, mat: "sabana" },
    { at: 1.95, w: 0.5, h: 0.62, mat: "toalla" },
    { at: 2.65, w: 0.72, h: 1.15, mat: "colcha" },
  ]);
  m.reposera(b, 3.35, 3.75, 2.75);
  m.maceta(b, 2.78, 1.62, 1.15, "malvon");
  m.maceta(b, 2.75, 3.72, 1.3, "sansevieria", 0, "#dba236");
  m.gato(b, 3.78, 0.86, -0.55, 0.4);
  m.maceta(b, 5.6, -0.45, 1.3, "cactus");
  m.maceta(b, 5.62, 0.35, 1.0, "malvon", 0, "#f3e6c8");
  m.maceta(b, 4.3, 4.18, 1.2, "helecho", 0, "#2f5f8f");
  m.balde(b, 3.42, -0.05, "#c65a3c");
  // Cajones de soda.
  b.prop("el cajón de soda", () => {
    b.box(2.72, 0, 4.22, 0.44, 0.32, 0.34, "cajon");
    b.box(2.74, 0.32, 4.2, 0.44, 0.32, 0.34, "cajon", { yaw: 0.12 });
    for (let i = 0; i < 6; i++) b.lathe(2.6 + (i % 3) * 0.13, 0.56, 4.12 + Math.floor(i / 3) * 0.15, [[0.045, 0], [0.045, 0.14], [0.02, 0.2], [0.024, 0.24], [0.0001, 0.25]], "liso", { tint: i % 2 ? "#6fa9b8" : "#8fc1c4", seg: 8 });
  });
  // Regadera.
  b.lathe(4.45, 0, 0.35, [[0.1, 0], [0.11, 0.2], [0.05, 0.24], [0.0001, 0.24]], "liso", { tint: METAL, seg: 10, solid: true });
  b.bar([4.45, 0.08, 0.45], [4.45, 0.28, 0.66], 0.014, "liso", { tint: METAL, sides: 5 });
  b.box(4.75, 0, 1.8, 0.06, 0.07, 5.3, "ladrillo", { uv: "world", solid: false });
}
