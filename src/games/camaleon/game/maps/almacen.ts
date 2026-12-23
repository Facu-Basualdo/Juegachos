import { MapBuilder, type BuiltMap, type WallSide } from "../MapBuilder";
import * as m from "./muebles";
import { CREAM, GREEN, IRON, METAL, Q, WHITE, WOOD, WOOD_DARK, WOOD_LIGHT } from "./muebles";
import * as a from "./muebles-almacen";

/**
 * El almacen de Tito: salon con gondolas y mostrador, verduleria a la calle, fiambreria
 * atras del mostrador, trastienda donde vive el dueño y deposito. x al este, z al sur.
 */

const H = 3.1;
const DOOR = { y0: 0, y1: 2.15 };

const FUERA: WallSide = { mat: "revoque", tint: "#c9d3b0" };
const SALON: WallSide = { mat: "revoque", tint: "#edd292", dado: 1.1, dadoMat: "machimbre", dadoTint: "#4f8a68" };
const FIAMBRE: WallSide = { mat: "revoque", tint: "#f1ead6", dado: 1.75, dadoMat: "azulejo" };
const TRAS: WallSide = { mat: "empapelado", tint: "#f2dfe0", dado: 0.85, dadoMat: "revoque", dadoTint: "#b5685a" };
const DEPO: WallSide = { mat: "ladrillo", tint: "#f4dcc8" };
const VERDU: WallSide = { mat: "revoque", tint: "#f1e2bd", dado: 1.5, dadoMat: "azulejo-verde" };

export function almacen(): BuiltMap {
  const b = new MapBuilder();
  b.reseed(4242);
  b.bounds = { x0: -5.5, z0: -4.5, x1: 5.5, z1: 4.5 };
  b.height = H;
  b.sun = { dir: [0.42, -0.66, -0.62], color: [7.4, 6.0, 4.1] };
  b.sky = [1.55, 1.75, 1.95];

  b.rooms.push(
    { name: "la trastienda", x0: -5.5, z0: -4.5, x1: -1.4, z1: -1.4 },
    { name: "la fiambrería", x0: -1.4, z0: -4.5, x1: 2.4, z1: -1.4 },
    { name: "el depósito", x0: 2.4, z0: -4.5, x1: 5.5, z1: 0.6 },
    { name: "el salón", x0: -5.5, z0: -1.4, x1: 2.4, z1: 4.5 },
    { name: "la verdulería", x0: 2.4, z0: 0.6, x1: 5.5, z1: 4.5 },
  );

  estructura(b);
  salon(b);
  fiambreria(b);
  trastienda(b);
  deposito(b);
  verduleria(b);

  b.seekerSpawns.push({ x: -1.2, z: 3.7, yaw: Math.PI }, { x: -1.9, z: 3.5, yaw: Math.PI }, { x: -0.5, z: 3.5, yaw: Math.PI }, { x: -1.2, z: 3.0, yaw: Math.PI });
  b.hiderSpawns.push(
    { x: -1.6, z: 2.0, yaw: 0 },
    { x: -4.3, z: 1.6, yaw: 1.2 },
    { x: 3.6, z: 2.6, yaw: -1.2 },
    { x: 3.9, z: -0.75, yaw: -0.4 },
    { x: 0.5, z: -1.8, yaw: 0.2 },
    { x: -3.95, z: -2.75, yaw: 0.8 },
    { x: 1.6, z: 1.4, yaw: -0.8 },
  );
  return b.build();
}

function estructura(b: MapBuilder): void {
  m.vereda(b);
  m.piso(b, -5.5, -1.4, 2.4, 4.5, "tablones", "#c08a54");
  m.piso(b, -1.4, -4.5, 2.4, -1.4, "damero", "#f4ecdc");
  m.piso(b, -5.5, -4.5, -1.4, -1.4, "hexagonos");
  m.piso(b, 2.4, -4.5, 5.5, 0.6, "cemento", "#cdbfa8");
  m.piso(b, 2.4, 0.6, 5.5, 4.5, "calcarea", "#e8ead8");
  for (const [x0, z0, x1, z1] of [[-5.5, -1.4, 2.4, 4.5], [-1.4, -4.5, 2.4, -1.4], [-5.5, -4.5, -1.4, -1.4], [2.4, 0.6, 5.5, 4.5]] as const) m.techo(b, x0, z0, x1, z1, "machimbre", "#ead9b4");
  m.techo(b, 2.4, -4.5, 5.5, 0.6, "chapa", "#c9c4b8");

  // Contorno.
  b.wall([-5.57, -4.5], [-1.4, -4.5], H, FUERA, TRAS, [{ at: 2.2, w: 1.3, y0: 1.0, y1: 2.2 }]);
  b.wall([-1.4, -4.5], [2.4, -4.5], H, FUERA, FIAMBRE);
  b.wall([2.4, -4.5], [5.57, -4.5], H, FUERA, DEPO, [{ at: 1.6, w: 1.4, y0: 2.0, y1: 2.6 }]);
  b.wall([-5.5, -4.5], [-5.5, -1.4], H, TRAS, FUERA);
  b.wall([-5.5, -1.4], [-5.5, 4.5], H, SALON, FUERA);
  b.wall([5.5, -4.5], [5.5, 0.6], H, FUERA, DEPO);
  b.wall([5.5, 0.6], [5.5, 4.5], H, FUERA, VERDU, [{ at: 2.0, w: 1.6, y0: 1.0, y1: 2.3 }]);
  // El frente: puerta en el medio y una vidriera de cada lado.
  b.wall([-5.57, 4.5], [2.4, 4.5], H, SALON, FUERA, [{ at: 2.05, w: 2.3, y0: 0.7, y1: 2.35 }, { at: 6.45, w: 1.7, y0: 0.7, y1: 2.35 }]);
  b.wall([2.4, 4.5], [5.5, 4.5], H, VERDU, FUERA, [{ at: 1.55, w: 1.9, y0: 0.9, y1: 2.35 }]);
  m.ventana(b, -3.37, -4.5, "n", 1.3, 1.0, 2.2, { frame: "#8c4a32" });
  m.ventana(b, 4.0, -4.5, "n", 1.4, 2.0, 2.6, { frame: IRON, bars: false });
  m.ventana(b, 5.5, 2.6, "e", 1.6, 1.0, 2.3);
  m.ventana(b, -3.52, 4.5, "s", 2.3, 0.7, 2.35);
  m.ventana(b, 0.88, 4.5, "s", 1.7, 0.7, 2.35);
  m.ventana(b, 3.95, 4.5, "s", 1.9, 0.9, 2.35);

  // Interiores.
  b.wall([-5.5, -1.4], [-1.4, -1.4], H, TRAS, SALON, [{ at: 0.95, w: 0.92, ...DOOR }]);
  b.wall([-1.4, -1.4], [2.4, -1.4], H, FIAMBRE, SALON, [{ at: 1.9, w: 2.7, y0: 0, y1: 2.35 }]);
  b.wall([-1.4, -4.5], [-1.4, -1.4], H, FIAMBRE, TRAS, [{ at: 1.05, w: 0.88, ...DOOR }]);
  b.wall([2.4, -4.5], [2.4, -1.4], H, DEPO, FIAMBRE, [{ at: 1.7, w: 1.0, ...DOOR }]);
  b.wall([2.4, -1.4], [2.4, 0.6], H, DEPO, SALON);
  b.wall([2.4, 0.6], [2.4, 4.5], H, VERDU, SALON, [{ at: 1.75, w: 2.0, y0: 0, y1: 2.35 }]);
  b.wall([2.4, 0.6], [5.5, 0.6], H, DEPO, VERDU, [{ at: 2.35, w: 0.95, ...DOOR }]);
  m.marco(b, -4.55, -1.4, "x", 0.92, 2.15, GREEN);
  m.marco(b, 0.5, -1.4, "x", 2.7, 2.35, GREEN);
  m.marco(b, -1.4, -3.45, "z", 0.88, 2.15, CREAM);
  m.marco(b, 2.4, -2.8, "z", 1.0, 2.15, GREEN);
  m.marco(b, 2.4, 2.35, "z", 2.0, 2.35, GREEN);
  m.marco(b, 4.75, 0.6, "x", 0.95, 2.15, CREAM);
}

function salon(b: MapBuilder): void {
  m.puerta(b, -1.4, 4.4, Math.PI, 1.05, 2.3, GREEN, "la puerta de calle");
  for (const s of [-1, 1]) b.box(-1.4 + s * 0.57, 0, 4.4, 0.09, 2.32, 0.1, "madera", { tint: CREAM });
  b.box(-1.4, 2.3, 4.4, 1.24, 0.1, 0.1, "madera", { tint: CREAM, solid: false });
  m.alfombra(b, -1.4, 3.95, 0, 1.0, 0.55, "arpillera", "#b5573c");

  // Paredes llenas de estantes.
  m.estanteria(b, -5.27, -0.25, Q, 1.7, 2.2, { tint: WOOD });
  m.estanteria(b, -5.27, 1.5, Q, 1.7, 2.2, { tint: WOOD });
  m.estanteria(b, -5.27, 3.2, Q, 1.6, 1.8, { tint: WOOD });
  m.estanteria(b, -2.65, -1.17, 0, 2.2, 2.2, { tint: WOOD });
  a.gondola(b, -3.2, 2.0, Q, 2.0);
  a.gondola(b, -1.35, 1.1, 0, 1.7);
  a.piramide(b, 0.55, 2.65, "#c0483a", 5);
  m.mesa(b, 0.55, 1.2, 0, { w: 1.2, d: 0.7, cloth: "mantel", label: "la mesa de las ofertas" });
  b.prop("la canasta de pan", () => {
    b.lathe(0.3, 0.79, 1.2, [[0.16, 0], [0.22, 0.14], [0.2, 0.14], [0.0001, 0.08]], "mimbre", { seg: 12 });
    for (const [dx, dz, y] of [[-0.08, 0.02, 0.92], [0.07, 0.06, 0.92], [0.02, -0.08, 0.92], [0.0, 0.0, 0.98]] as const) b.lathe(0.3 + dx, y - 0.04, 1.2 + dz, [[0.0001, 0], [0.075, 0.03], [0.06, 0.07], [0.0001, 0.085]], "liso", { tint: "#d59a55", seg: 9, sx: 1.25 });
  });
  m.estante(b, 0.66, 1.1, 0.79, 1.2, 0.5, 1.25);
  a.freezer(b, 1.45, 4.08, Math.PI, 1.25);
  // El mostrador separa el salon de la fiambreria.
  a.mostrador(b, 0.78, -0.42, 0, 2.0);
  a.balanza(b, 1.45, 0.97, -0.42, 0.15);
  a.caja(b, 0.4, 0.97, -0.46, 0.1);
  a.frasco(b, 0.76, 0.97, -0.3, "#e08a3a");
  a.frasco(b, 0.94, 0.97, -0.36, "#c0483a");
  a.frasco(b, 1.12, 0.97, -0.3, "#8fae4e");
  m.gato(b, 0.0, 0.97, -0.36, 0.5, "#8c8378");
  a.bolsa(b, 2.08, 0, -0.42, 1.1, "#e6d0a0");
  a.bolsa(b, -1.28, 0, -1.08, 1.15);
  a.exhibidora(b, 2.02, 0.38, -Q);
  a.escalera(b, -4.6, 0.65, 0.5, 1.7);

  // Vidriera: mercaderia en la repisa.
  b.prop("la vidriera", () => {
    b.box(-3.52, 0, 4.22, 2.3, 0.62, 0.36, "madera", { tint: WOOD_DARK });
    m.estante(b, -4.55, -2.5, 0.62, 4.22, 0.4, 1.35);
  });
  m.maceta(b, -5.15, 4.1, 0.95, "potus");
  m.maceta(b, 0.35, 4.15, 1.0, "malvon", 0, "#dba236");
  m.cartel(b, -5.42, 2.35, 0.6, Q, 0, 1.25, 0.6);
  m.cartel(b, -2.65, 2.4, -1.32, 0, 1, 0.95, 0.55);
  m.cartel(b, 2.32, 2.42, -0.55, -Q, 10, 0.95, 0.5);
  m.cartel(b, 2.32, 1.55, 3.95, -Q, 2, 0.75, 0.6);
  m.cuadro(b, 2.32, 1.55, 1.05, -Q, 5, 0.6, 0.45);
  m.cartel(b, -0.35, 1.7, 4.42, Math.PI, 11, 0.5, 0.7);
  m.colgante(b, -3.3, 1.6, 2.2, H, "#4f8a68", 1.2);
  m.colgante(b, 0.5, 1.5, 2.2, H, "#4f8a68", 1.2);
  b.prop("el diariero", () => {
    b.box(-2.3, 0, 4.18, 0.44, 0.5, 0.36, "madera", { tint: WOOD_LIGHT });
    for (let i = 0; i < 3; i++) b.box(-2.3, 0.5 + i * 0.05, 4.18, 0.4, 0.05, 0.32, "diario", { solid: false, yaw: 0.06 * (i - 1) });
    b.solid(-2.3, 0.5, 4.18, 0.4, 0.15, 0.32);
  });
}

function fiambreria(b: MapBuilder): void {
  m.estanteria(b, -0.15, -4.26, 0, 2.3, 2.3, { rows: 6, tint: WOOD });
  a.embutidos(b, [-0.75, 2.5, -1.75], [1.75, 2.5, -1.75], 14);
  // Mesa de corte con la cortadora de fiambre.
  m.mesa(b, 0.85, -2.65, 0, { w: 1.5, d: 0.75, h: 0.86, tint: WOOD_LIGHT, label: "la mesa de los fiambres" });
  a.queso(b, 0.4, 0.86, -2.55, 0.16);
  a.queso(b, 0.4, 0.96, -2.55, 0.14);
  b.prop("la cortadora de fiambre", () => {
    b.box(1.15, 0.86, -2.7, 0.5, 0.1, 0.36, "liso", { tint: "#c0483a" });
    b.box(1.22, 0.96, -2.78, 0.1, 0.26, 0.2, "liso", { tint: "#c0483a" });
    b.at(1.12, 1.12, -2.62, 0, () => b.lathe(0, -0.13, 0, [[0.0001, 0], [0.13, 0.04], [0.13, 0.22], [0.0001, 0.26]], "liso", { tint: METAL, seg: 12, sz: 0.2 }));
  });
  m.heladera(b, 1.98, -4.1, 0, "#dfe9e0");
  m.mesada(b, -0.95, -2.2, Q, 1.1, { sink: 0, door: "#c98068", label: "la pileta" });
  m.cuadro(b, 2.32, 1.95, -3.75, -Q, 13, 0.42);
  m.cuadro(b, -1.32, 1.85, -2.2, Q, 14, 0.36, 0.48);
  a.damajuana(b, 1.95, -1.8, 1.1);
  a.damajuana(b, 1.55, -1.75, 0.85);
  a.bolsa(b, -1.02, 0, -4.05, 1.1, "#f0e6d0");
  b.lamp(0.6, 3.05, -2.9, 0.3, [2.6, 2.2, 1.6]);
  b.lathe(0.6, 2.96, -2.9, [[0.0001, 0], [0.15, 0.04], [0.17, 0.13]], "tulipa", { seg: 12 });
}

function trastienda(b: MapBuilder): void {
  m.cama(b, -4.45, -4.0, Q, 0.92, 1.9, "colcha", WOOD);
  m.mesitaLuz(b, -5.22, -3.22, Q);
  m.mesa(b, -2.65, -2.2, 0, { w: 0.95, d: 0.75, cloth: "mantel" });
  m.silla(b, -2.62, -1.65, Math.PI);
  m.silla(b, -3.32, -2.24, Q + 0.1);
  m.mate(b, -2.7, 0.79, -2.15);
  m.ropero(b, -1.78, -1.85, -Q, 0.86, 1.9, WOOD);
  m.mesada(b, -2.15, -4.15, 0, 1.3, { sink: 0.1, door: "#dba236" });
  m.cocina(b, -3.13, -4.14, 0);
  m.sillon(b, -4.98, -2.4, Q, { w: 1.0, mat: "corderoy", tint: "#c98a4c", label: "el sillón" });
  m.alfombra(b, -4.0, -2.6, 0, 1.0, 1.2, "alfombra");
  m.tele(b, -5.2, 0.56, -3.2, Q);
  m.cuadro(b, -5.42, 1.55, -4.0, Q, 0, 0.6);
  m.cuadro(b, -5.42, 1.5, -2.3, Q, 7, 0.62, 0.52);
  m.cuadro(b, -3.7, 1.55, -1.48, Math.PI, 11, 0.56, 0.45);
  m.cuadro(b, -1.48, 1.6, -2.72, -Q, 10, 0.5);
  m.perchero(b, -3.2, -1.66, [{ a: 1.2, mat: "corderoy", tint: "#2f5f8f", h: 1.0 }]);
  m.cortina(b, [-4.0, 2.25, -4.38], [-3.7, 2.25, -4.38], 1.25, 2, "mantel");
  m.cortina(b, [-3.02, 2.25, -4.38], [-2.72, 2.25, -4.38], 1.25, 2, "mantel");
  m.barral(b, [-4.05, 2.27, -4.36], [-2.68, 2.27, -4.36]);
  m.colgante(b, -2.65, -2.2, 1.95, H, "#dba236", 0.8);
}

function deposito(b: MapBuilder): void {
  // Pilas de cartones y cajones: rincones para meterse.
  a.carton(b, 5.0, 0, -4.05, 0, 0.7, 0.5, 0.6);
  a.carton(b, 5.02, 0.5, -4.05, 0.08, 0.62, 0.45, 0.55, "#d3aa74");
  a.carton(b, 4.98, 0.95, -4.05, -0.05, 0.5, 0.38, 0.5);
  a.carton(b, 4.25, 0, -4.1, 0.05, 0.6, 0.55, 0.55, "#d3aa74");
  a.carton(b, 4.27, 0.55, -4.1, -0.12, 0.5, 0.42, 0.46);
  a.carton(b, 5.05, 0, -3.35, 0, 0.6, 0.62, 0.6);
  a.carton(b, 3.55, 0, -4.12, 0.1, 0.55, 0.4, 0.5);
  m.estanteria(b, 5.27, -1.9, -Q, 1.9, 2.3, { rows: 5, tint: "#9aa39a", d: 0.36, label: "la estantería del depósito" });
  for (let i = 0; i < 5; i++) a.cajonVerdura(b, 2.78, i * 0.205, -0.35, Q, null);
  for (let i = 0; i < 3; i++) a.cajonVerdura(b, 2.78, i * 0.205, -0.92, Q + 0.05, i === 2 ? "papa" : null);
  a.bolsa(b, 3.73, 0, 0.18, 1.3);
  a.bolsa(b, 3.26, 0, 0.2, 1.25, null, "#e6cfa6");
  a.bolsa(b, 3.5, 0.6, 0.18, 1.0);
  a.tambor(b, 5.1, -0.35, "#3f6f86");
  a.tambor(b, 2.77, -4.12, "#c0483a");
  a.damajuana(b, 2.7, -3.58, 1.2);
  m.escoba(b, 2.6, -1.95, [0.0, 0, 0.12]);
  m.balde(b, 2.72, -1.6, "#dba236");
  a.escalera(b, 3.95, -2.85, 0.35, 1.9);
  m.garrafa(b, 4.55, -3.35);
  m.garrafa(b, 4.2, -3.42, "#5f9fb0");
  b.box(3.7, 0, -1.55, 1.1, 0.13, 0.9, "cajon", { yaw: 0.12 });
  a.carton(b, 3.55, 0.13, -1.6, 0.2, 0.5, 0.42, 0.42, "#d3aa74");
  a.carton(b, 4.02, 0.13, -1.5, 0.05, 0.4, 0.3, 0.4);
  m.colgante(b, 4.0, -1.8, 2.3, H, "#8b8f86", 1.1);
  m.cartel(b, 2.48, 1.75, -4.0, Q, 1, 0.7, 0.5);
}

function verduleria(b: MapBuilder): void {
  a.verduleria(b, 3.62, 1.0, 0, ["tomate", "lechuga", "limon", "naranja", "papa", "berenjena"]);
  a.verduleria(b, 5.08, 2.05, -Q, ["naranja", "tomate", "lechuga", "papa"]);
  a.cajonVerdura(b, 3.0, 0, 4.12, 0.1, "limon");
  a.cajonVerdura(b, 3.02, 0.23, 4.12, -0.08, "tomate");
  a.cajonVerdura(b, 3.62, 0, 4.15, -0.05, "papa");
  a.bolsa(b, 5.15, 0, 3.3, 1.3, "#b98d5c");
  a.bolsa(b, 5.12, 0, 3.82, 1.25, "#c9a06a");
  a.bolsa(b, 4.68, 0, 4.12, 1.15, "#e6d0a0");
  a.damajuana(b, 4.27, 4.22, 1.05);
  a.bicicleta(b, 2.62, 3.92, Q);
  m.cartel(b, 3.62, 1.9, 0.68, 0, 3, 1.1, 0.6);
  m.cuadro(b, 5.42, 1.95, 1.25, -Q, 15, 0.55, 0.7);
  m.colgante(b, 3.8, 2.5, 2.2, H, "#c0483a", 1.2);
  b.prop("la balanza romana", () => {
    b.bar([4.35, 2.1, 3.2], [4.35, H, 3.2], 0.01, "liso", { tint: IRON });
    b.box(4.35, 1.9, 3.2, 0.24, 0.24, 0.05, "liso", { tint: WHITE, solid: false });
    b.lathe(4.35, 1.5, 3.2, [[0.05, 0], [0.18, 0.06], [0.19, 0.08], [0.0001, 0.05]], "liso", { tint: METAL, seg: 12 });
    for (const s of [-1, 1]) b.bar([4.35 + s * 0.17, 1.57, 3.2], [4.35 + s * 0.06, 1.9, 3.2], 0.005, "liso", { tint: IRON, sides: 3 });
  });
}
