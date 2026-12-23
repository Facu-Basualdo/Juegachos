import { MapBuilder, type BuiltMap, type WallSide } from "../MapBuilder";
import * as m from "./muebles";
import { CREAM, GREEN, IRON, Q, WHITE, WOOD, WOOD_DARK } from "./muebles";
import * as a from "./muebles-almacen";
import * as c from "./muebles-club";

/**
 * El Club La Siesta: salon con escenario, buffet, vestuario con duchas, gimnasio y
 * secretaria. x al este, z al sur; el sol entra por los ventanales del gimnasio.
 */

const H = 3.5;
const STAGE = 0.28;
const DOOR = { y0: 0, y1: 2.2 };

const FUERA: WallSide = { mat: "revoque", tint: "#d8c9a4" };
const SALON: WallSide = { mat: "revoque", tint: "#f0dcae", dado: 1.15, dadoMat: "revoque", dadoTint: "#8c3b34" };
const BUFFET: WallSide = { mat: "revoque", tint: "#e9c982", dado: 1.3, dadoMat: "machimbre", dadoTint: "#a3683c" };
const VESTU: WallSide = { mat: "revoque", tint: "#e6ecdf", dado: 2.0, dadoMat: "azulejo-verde" };
const GIMNASIO: WallSide = { mat: "ladrillo", tint: "#ffffff", dado: 1.4, dadoMat: "revoque", dadoTint: "#5f9fb0" };
const SECRE: WallSide = { mat: "rayas", tint: "#f6e2c8", dado: 0.95, dadoMat: "machimbre", dadoTint: "#6e4228" };

export function club(): BuiltMap {
  const b = new MapBuilder();
  b.reseed(1912);
  b.bounds = { x0: -6.5, z0: -4.75, x1: 6.5, z1: 4.75 };
  b.height = H;
  b.sun = { dir: [0.3, -0.72, 0.62], color: [7.4, 6.0, 4.1] };
  b.sky = [1.6, 1.8, 2.0];

  b.rooms.push(
    { name: "la secretaría", x0: -6.5, z0: -4.75, x1: -3.3, z1: -1.2 },
    { name: "el gimnasio", x0: -3.3, z0: -4.75, x1: 2.2, z1: -1.2 },
    { name: "el vestuario", x0: 2.2, z0: -4.75, x1: 6.5, z1: 0.4 },
    { name: "el salón", x0: -6.5, z0: -1.2, x1: 2.2, z1: 4.75 },
    { name: "el buffet", x0: 2.2, z0: 0.4, x1: 6.5, z1: 4.75 },
  );

  estructura(b);
  salon(b);
  buffet(b);
  vestuario(b);
  gimnasio(b);
  secretaria(b);

  b.seekerSpawns.push({ x: 0.5, z: 3.95, yaw: Math.PI }, { x: -0.2, z: 3.8, yaw: Math.PI }, { x: 1.2, z: 3.7, yaw: Math.PI }, { x: 0.5, z: 3.3, yaw: Math.PI });
  b.hiderSpawns.push(
    { x: -0.4, z: 1.3, yaw: 0 },
    { x: -3.6, z: 0.4, yaw: 0.8 },
    { x: 3.4, z: 1.2, yaw: -1.0 },
    { x: 4.4, z: -1.4, yaw: -0.5 },
    { x: -0.6, z: -2.4, yaw: 0.3 },
    { x: -4.0, z: -2.2, yaw: 0.9 },
    { x: -2.4, z: 2.3, yaw: 1.2 },
  );
  return b.build();
}

function estructura(b: MapBuilder): void {
  m.vereda(b);
  m.piso(b, -6.5, -1.2, 2.2, 4.75, "parquet");
  m.piso(b, 2.2, 0.4, 6.5, 4.75, "damero", "#efe0c4");
  m.piso(b, 2.2, -4.75, 6.5, 0.4, "azulejo");
  m.piso(b, -3.3, -4.75, 2.2, -1.2, "tablones", "#d09a5e");
  m.piso(b, -6.5, -4.75, -3.3, -1.2, "calcarea");
  for (const [x0, z0, x1, z1] of [[-6.5, -1.2, 2.2, 4.75], [2.2, 0.4, 6.5, 4.75], [2.2, -4.75, 6.5, 0.4], [-6.5, -4.75, -3.3, -1.2]] as const) m.techo(b, x0, z0, x1, z1);
  m.techo(b, -3.3, -4.75, 2.2, -1.2, "chapa", "#d8d2c2");

  b.wall([-6.57, -4.75], [-3.3, -4.75], H, FUERA, SECRE, [{ at: 1.7, w: 1.4, y0: 1.0, y1: 2.3 }]);
  b.wall([-3.3, -4.75], [2.2, -4.75], H, FUERA, GIMNASIO, [{ at: 1.55, w: 1.7, y0: 1.6, y1: 2.9 }, { at: 3.95, w: 1.7, y0: 1.6, y1: 2.9 }]);
  b.wall([2.2, -4.75], [6.57, -4.75], H, FUERA, VESTU, [{ at: 2.1, w: 2.2, y0: 2.3, y1: 2.9 }]);
  b.wall([-6.5, -4.75], [-6.5, -1.2], H, SECRE, FUERA);
  b.wall([-6.5, -1.2], [-6.5, 4.75], H, SALON, FUERA);
  b.wall([6.5, -4.75], [6.5, 0.4], H, FUERA, VESTU);
  b.wall([6.5, 0.4], [6.5, 4.75], H, FUERA, BUFFET);
  b.wall([-6.57, 4.75], [2.2, 4.75], H, SALON, FUERA, [{ at: 4.2, w: 1.7, y0: 1.1, y1: 2.5 }]);
  b.wall([2.2, 4.75], [6.5, 4.75], H, BUFFET, FUERA, [{ at: 1.7, w: 1.7, y0: 1.0, y1: 2.4 }]);
  m.ventana(b, -4.87, -4.75, "n", 1.4, 1.0, 2.3, { frame: WOOD_DARK });
  m.ventana(b, -1.75, -4.75, "n", 1.7, 1.6, 2.9, { frame: IRON });
  m.ventana(b, 0.65, -4.75, "n", 1.7, 1.6, 2.9, { frame: IRON });
  m.ventana(b, 4.3, -4.75, "n", 2.2, 2.3, 2.9, { frame: WHITE, bars: false });
  m.ventana(b, -2.37, 4.75, "s", 1.7, 1.1, 2.5, { frame: "#8c3b34" });
  m.ventana(b, 3.9, 4.75, "s", 1.7, 1.0, 2.4, { frame: WOOD_DARK });

  b.wall([-6.5, -1.2], [-3.3, -1.2], H, SECRE, SALON, [{ at: 2.6, w: 0.92, ...DOOR }]);
  b.wall([-3.3, -1.2], [2.2, -1.2], H, GIMNASIO, SALON, [{ at: 2.9, w: 1.9, y0: 0, y1: 2.5 }]);
  b.wall([-3.3, -4.75], [-3.3, -1.2], H, GIMNASIO, SECRE, [{ at: 1.95, w: 0.92, ...DOOR }]);
  b.wall([2.2, -4.75], [2.2, -1.2], H, VESTU, GIMNASIO, [{ at: 2.55, w: 0.95, ...DOOR }]);
  b.wall([2.2, -1.2], [2.2, 0.4], H, VESTU, SALON);
  b.wall([2.2, 0.4], [2.2, 4.75], H, BUFFET, SALON, [{ at: 1.15, w: 1.2, y0: 0, y1: 2.4 }, { at: 3.05, w: 1.7, y0: 1.0, y1: 2.2 }]);
  b.wall([2.2, 0.4], [6.5, 0.4], H, VESTU, BUFFET, [{ at: 0.95, w: 0.95, ...DOOR }]);
  m.marco(b, -3.9, -1.2, "x", 0.92, 2.2, WOOD_DARK);
  m.marco(b, -0.4, -1.2, "x", 1.9, 2.5, "#8c3b34");
  m.marco(b, -3.3, -2.8, "z", 0.92, 2.2, WOOD_DARK);
  m.marco(b, 2.2, -2.2, "z", 0.95, 2.2, CREAM);
  m.marco(b, 2.2, 1.55, "z", 1.2, 2.4, "#8c3b34");
  m.marco(b, 3.15, 0.4, "x", 0.95, 2.2, CREAM);
  // Pasaplatos entre el salon y el buffet.
  b.box(2.2, 0.965, 3.45, 0.42, 0.04, 1.8, "madera", { tint: WOOD });
  b.solid(2.2, 1.0, 3.45, 0.1, 1.2, 1.7);
}

function salon(b: MapBuilder): void {
  m.puerta(b, 0.5, 4.65, Math.PI, 1.3, 2.35, "#8c3b34", "la puerta de calle");
  for (const s of [-1, 1]) b.box(0.5 + s * 0.69, 0, 4.65, 0.09, 2.36, 0.1, "madera", { tint: CREAM });
  b.box(0.5, 2.35, 4.65, 1.48, 0.1, 0.1, "madera", { tint: CREAM, solid: false });
  m.cartel(b, 0.5, 2.6, 4.66, Math.PI, 5, 1.5, 0.75);
  m.alfombra(b, 0.5, 4.15, 0, 1.3, 0.6, "arpillera", "#5f9a5c");

  // Escenario al fondo, con telon a medio abrir y un paisaje pintado.
  c.escenario(b, -6.43, 0.1, -4.35, 4.68, STAGE);
  m.cuadro(b, -6.42, STAGE + 0.35, 2.4, Q, 11, 3.3, 2.3);
  m.barral(b, [-4.55, 3.2, 0.1], [-4.55, 3.2, 4.68]);
  b.cloth([-4.55, STAGE + 0.02, 1.35], [-4.55, STAGE + 0.02, 0.15], [-4.55, 3.2, 1.35], [-4.55, 3.2, 0.15], "corderoy", { tint: "#9c2f36", folds: 6, depth: 0.05 });
  b.cloth([-4.55, STAGE + 0.02, 4.66], [-4.55, STAGE + 0.02, 3.55], [-4.55, 3.2, 4.66], [-4.55, 3.2, 3.55], "corderoy", { tint: "#9c2f36", folds: 6, depth: 0.05 });
  b.solid(-4.55, STAGE, 0.75, 0.1, 2.9, 1.2);
  b.solid(-4.55, STAGE, 4.1, 0.1, 2.9, 1.1);
  b.cloth([-4.5, 2.85, 4.66], [-4.5, 2.85, 0.12], [-4.5, 3.35, 4.66], [-4.5, 3.35, 0.12], "corderoy", { tint: "#d9a441", folds: 14, depth: 0.04 });
  c.piano(b, -5.95, STAGE, 0.95, Q);
  c.microfono(b, -4.95, STAGE, 2.35);
  c.parlante(b, -5.0, STAGE, 3.3, Q - 0.3);
  c.bombo(b, -5.9, STAGE, 3.75, Q - 0.2);
  b.at(-5.45, STAGE, 1.9, 0.6, () => b.prop("la banqueta del piano", () => b.lathe(0, 0, 0, [[0.16, 0], [0.05, 0.05], [0.05, 0.4], [0.2, 0.44], [0.2, 0.5], [0.0001, 0.51]], "madera", { tint: WOOD_DARK, seg: 11, solid: true })));

  // Mesas de la cena show.
  const mesas: [number, number, string, string | undefined][] = [[-3.0, 1.0, "mantel", undefined], [-3.05, 3.35, "mantel", undefined], [-1.0, 2.35, "mantel", undefined]];
  for (const [x, z, cloth, tint] of mesas) {
    m.mesa(b, x, z, 0, { w: 1.05, d: 0.8, cloth, clothTint: tint, label: "la mesa del salón" });
    c.sillaPlegable(b, x + 0.05, z + 0.66, Math.PI + 0.1);
    c.sillaPlegable(b, x - 0.1, z - 0.66, 0.12);
    c.sillaPlegable(b, x + 0.82, z, -Q + 0.1);
  }
  a.frasco(b, -1.0, 0.79, 2.3, "#8fc1c4", 0.9);
  m.florero(b, -3.0, 0.79, 1.0, 0.8, "#2f5f8f");
  m.florero(b, -3.05, 0.79, 3.35, 0.8, "#dba236");
  c.metegol(b, 1.15, 0.35, Q);
  c.vitrina(b, 1.42, -0.96, 0, 1.3);
  c.vitrina(b, -2.35, -0.96, 0, 1.5);
  c.sillasApiladas(b, -0.95, 4.45, Math.PI, 6);
  c.sillasApiladas(b, -3.75, 4.45, Math.PI, 5, "#2f6f5a");
  m.maceta(b, 1.9, 4.35, 1.25, "sansevieria");
  m.maceta(b, -4.75, -0.86, 1.1, "helecho");
  m.cuadro(b, 2.12, 1.5, 0.35, -Q, 5, 0.8, 0.6);
  m.cuadro(b, 2.12, 1.5, -0.6, -Q, 12, 0.55, 0.45);
  m.cartel(b, 2.12, 2.55, 2.45, -Q, 8, 1.3, 0.75);
  m.cuadro(b, -2.4, 2.1, -1.12, 0, 5, 0.9, 0.65);
  m.cuadro(b, 1.42, 2.1, -1.12, 0, 7, 0.75, 0.65);
  m.cuadro(b, -0.85, 1.45, 4.67, Math.PI, 2, 0.6, 0.72);
  m.cuadro(b, 1.75, 1.5, 4.67, Math.PI, 14, 0.42, 0.56);
  c.banderines(b, [-4.4, 3.15, 0.3], [2.1, 3.05, 4.4], 22);
  c.banderines(b, [-4.4, 3.15, 4.5], [2.1, 3.05, 0.0], 22);
  m.colgante(b, -2.6, 2.3, 2.55, H, "#8c3b34", 1.3);
  m.colgante(b, 0.6, 1.7, 2.55, H, "#8c3b34", 1.3);
}

function buffet(b: MapBuilder): void {
  a.mostrador(b, 5.2, 2.75, -Q, 2.9, "#8c4a32");
  a.mostrador(b, 5.95, 4.4, Math.PI, 0.95, "#8c4a32");
  c.botellero(b, 6.24, 2.5, -Q, 2.5);
  for (const z of [1.7, 2.35, 3.0, 3.65]) c.taburete(b, 4.62, z);
  a.exhibidora(b, 6.05, 0.82, 0, "#2f5f8f", 0.8);
  a.caja(b, 5.2, 0.97, 3.9, -Q);
  m.mate(b, 5.15, 0.97, 2.1);
  a.queso(b, 5.2, 0.97, 2.75, 0.15);
  a.frasco(b, 5.22, 0.97, 1.6, "#dba236");
  m.mesa(b, 3.35, 2.75, 0, { w: 0.85, d: 0.85, tint: WOOD_DARK, label: "la mesa del truco" });
  for (const [x, z, r] of [[3.2, 2.65, 0.3], [3.42, 2.9, -0.4], [3.5, 2.62, 1.0], [3.28, 2.86, 0.8]] as const) b.box(x, 0.78, z, 0.06, 0.004, 0.095, "liso", { tint: "#fbf6e8", yaw: r, solid: false });
  c.sillaPlegable(b, 3.35, 3.42, Math.PI, "#8c4a32");
  c.sillaPlegable(b, 3.35, 2.08, 0.05, "#8c4a32");
  c.sillaPlegable(b, 2.72, 2.75, Q, "#8c4a32");
  m.mesa(b, 4.35, 4.25, 0, { w: 0.8, d: 0.6, tint: WOOD_DARK, label: "la mesita de la ventana" });
  c.taburete(b, 3.6, 4.3, "#dba236");
  m.cartel(b, 6.42, 2.55, 2.5, -Q, 4, 1.6, 0.8);
  m.cartel(b, 5.55, 2.0, 4.67, Math.PI, 9, 0.8, 0.8);
  m.cuadro(b, 2.88, 1.6, 4.67, Math.PI, 15, 0.6, 0.8);
  m.cartel(b, 4.6, 1.75, 0.48, 0, 6, 0.95, 0.7);
  m.cuadro(b, 2.28, 1.6, 0.78, Q, 13, 0.42);
  m.gato(b, 4.35, 0.78, 4.25, 2.4, "#3d3532");
  m.colgante(b, 3.35, 2.75, 1.95, H, "#dba236", 1.1);
  m.colgante(b, 5.2, 2.6, 2.1, H, "#dba236", 0.9);
  m.maceta(b, 2.62, 4.3, 1.1, "potus");
}

function vestuario(b: MapBuilder): void {
  // Tres duchas con cortina.
  for (let i = 0; i < 3; i++) {
    const x = 2.75 + i * 1.02;
    c.ducha(b, x, -4.66, 0);
    c.tabique(b, x + 0.51, -4.14, Q, 1.1, 1.95);
  }
  m.barral(b, [2.28, 2.05, -3.6], [5.33, 2.05, -3.6]);
  m.cortina(b, [2.3, 2.04, -3.6], [2.95, 2.04, -3.6], 1.8, 3, "azulejo", "#ffffff");
  m.cortina(b, [3.32, 2.04, -3.6], [3.72, 2.04, -3.6], 1.8, 2, "toalla");
  m.cortina(b, [4.35, 2.04, -3.6], [5.2, 2.04, -3.6], 1.8, 4, "azulejo", "#ffffff");
  c.lockers(b, 6.2, -2.9, -Q, 6);
  c.lockers(b, 6.2, -0.75, -Q, 4, ["#d9a441", "#5f9fb0"]);
  c.banco(b, 4.45, -2.35, 0, 1.9);
  c.banco(b, 5.3, -1.2, Q, 1.6);
  c.piletones(b, 2.52, -0.6, Q, 1.5);
  b.at(2.28, 1.2, -0.6, Q, () => {
    b.box(0, 0, 0.012, 1.3, 0.75, 0.03, "liso", { tint: WHITE, solid: false });
    b.box(0, 0.05, 0.03, 1.2, 0.65, 0.01, "liso", { tint: "#c3d3d0", solid: false, faces: { nz: null } });
  });
  m.inodoro(b, 5.0, 0.0, Math.PI);
  c.tabique(b, 4.5, -0.05, Q, 0.85, 1.6);
  c.tabique(b, 5.5, -0.05, Q, 0.85, 1.6);
  // Ropa y toallas olvidadas.
  b.box(4.1, 0.455, -2.35, 0.42, 0.06, 0.28, "toalla", { solid: false, yaw: 0.2 });
  c.pelota(b, 4.9, 0.455, -2.35, 0.1, CREAM, IRON);
  m.valija(b, 5.75, 0, -1.55, Q, "#c0483a", 0.55);
  m.balde(b, 4.15, 0.05, "#dba236");
  m.escoba(b, 3.8, 0.24, [0.05, 0, 0.05]);
  m.cartel(b, 3.15, 2.42, 0.32, Math.PI, 7, 1.0, 0.6);
  m.alfombra(b, 3.75, -3.15, 0, 1.4, 0.6, "toalla");
  b.lamp(4.3, 3.45, -1.8, 0.35, [3.2, 3.0, 2.5]);
  b.lathe(4.3, 3.36, -1.8, [[0.0001, 0], [0.16, 0.04], [0.18, 0.13]], "tulipa", { seg: 12 });
}

function gimnasio(b: MapBuilder): void {
  c.espaldera(b, -2.95, -4.62, 0, 0.7, 2.3);
  c.espaldera(b, -0.55, -4.62, 0, 0.7, 2.3);
  // Pila de colchonetas y una en el piso.
  for (let i = 0; i < 6; i++) c.colchoneta(b, -2.07 + 0.03 * (i % 2), i * 0.092, -1.78, 0.02 * (i % 3), i % 2 ? "#2f5f8f" : "#c0483a", 1.25, 0.95);
  c.colchoneta(b, -1.5, 0, -3.3, 0.04, "#2f5f8f", 1.9, 1.0);
  c.potro(b, 0.35, -3.35, 0.1);
  c.cajonSalto(b, 1.45, -1.72, 0.05);
  c.bolsaBoxeo(b, 1.6, -3.9, H);
  c.aro(b, 2.12, 2.45, -3.7, -Q);
  c.pingPongPlegada(b, -0.55, -4.18, 0.04);
  b.prop("las pelotas", () => {
    b.box(1.0, 0, -4.38, 1.1, 0.5, 0.42, "cajon");
    const tints: [string, string][] = [["#d9682c", IRON], [CREAM, "#2f5f8f"], ["#d9682c", IRON], ["#c0483a", CREAM]];
    tints.forEach(([t, k], i) => c.pelota(b, 0.6 + i * 0.26, 0.46, -4.38, 0.115, t, k));
  });
  c.pelota(b, -0.35, 0, -1.7, 0.12, "#d9682c", IRON);
  c.pelota(b, 0.4, 0, -4.05, 0.11, CREAM, "#2f5f8f");
  m.cuadro(b, 1.5, 1.6, -1.28, Math.PI, 5, 0.7, 0.5);
  c.pizarron(b, -2.55, 1.35, -1.28, Math.PI, 1.0, 0.8);
  c.banco(b, -3.05, -3.88, Q, 1.1);
  b.lamp(-0.5, 3.4, -2.9, 0.4, [2.6, 2.3, 1.8]);
}

function secretaria(b: MapBuilder): void {
  c.escritorio(b, -5.15, -3.35, Math.PI);
  m.silla(b, -5.15, -4.02, 0, WOOD_DARK, "tapizado");
  c.sillaPlegable(b, -4.75, -2.62, Math.PI + 0.2, "#2f6f5a");
  c.archivero(b, -6.18, -4.3, Q);
  c.archivero(b, -6.18, -3.8, Q);
  m.biblioteca(b, -6.27, -2.55, Q, 1.5, 2.2, { tint: WOOD_DARK, fill: 0.75 });
  m.sillon(b, -5.35, -1.68, Math.PI, { w: 1.5, mat: "corderoy", tint: "#7b3a34" });
  m.maceta(b, -3.62, -4.35, 1.15, "sansevieria");
  m.perchero(b, -3.65, -3.66, [{ a: 4.6, mat: "corderoy", tint: "#4f8a68", h: 1.05 }]);
  m.alfombra(b, -4.75, -2.5, 0, 1.6, 0.95);
  m.cuadro(b, -6.42, 1.62, -4.05, Q, 5, 0.75, 0.55);
  m.cuadro(b, -3.38, 1.55, -4.0, -Q, 14, 0.42, 0.56);
  m.cuadro(b, -5.35, 1.45, -1.28, Math.PI, 5, 0.85, 0.65);
  m.cuadro(b, -3.38, 1.6, -1.8, -Q, 3, 0.4);
  c.copa(b, -4.7, 0.75, -3.3, 1.3);
  m.cortina(b, [-5.62, 2.38, -4.63], [-5.3, 2.38, -4.63], 1.45, 2, "cortina");
  m.cortina(b, [-4.44, 2.38, -4.63], [-4.12, 2.38, -4.63], 1.45, 2, "cortina");
  m.barral(b, [-5.66, 2.4, -4.61], [-4.08, 2.4, -4.61]);
  m.colgante(b, -4.95, -2.95, 2.1, H, GREEN, 0.9);
}
