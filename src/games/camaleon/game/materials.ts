/**
 * Tabla de materiales, sin DOM: la usan el juego y el horneador de luz.
 *
 * `size` son los metros que cubre una repeticion de la textura. `avg` es el color medio
 * del dibujo, para que la luz que rebota se tiña como corresponde (se mide con
 * `scripts/camaleon/README.md`, paso "colores medios"). `glow` marca lo que emite luz
 * propia (el cielo de las ventanas, las tulipas) o no se ilumina (los cantos y la vereda
 * de la vista desde arriba): no lleva lightmap.
 */
export interface MaterialDef {
  size: [number, number];
  avg: string;
  glow?: number;
}

export const MATERIALS: Record<string, MaterialDef> = {
  liso: { size: [1, 1], avg: "#fefefe" },
  revoque: { size: [1.6, 1.6], avg: "#f3f3f3" },
  empapelado: { size: [0.72, 0.72], avg: "#e0caa2" },
  rayas: { size: [0.36, 0.36], avg: "#d3d6c3" },
  azulejo: { size: [0.4, 0.4], avg: "#e4e7de" },
  "azulejo-verde": { size: [0.4, 0.4], avg: "#81a88d" },
  calcarea: { size: [0.44, 0.44], avg: "#d2ba99" },
  hexagonos: { size: [0.42, 0.2425], avg: "#b6b5b1" },
  damero: { size: [0.6, 0.6], avg: "#c1a285" },
  parquet: { size: [0.52, 0.52], avg: "#b68148" },
  tablones: { size: [0.9, 0.9], avg: "#dddcdc" },
  madera: { size: [0.5, 0.5], avg: "#eeeeed" },
  machimbre: { size: [0.44, 0.44], avg: "#e8e8e7" },
  mantel: { size: [0.18, 0.18], avg: "#d99f8e" },
  colcha: { size: [0.5, 0.5], avg: "#a88a6a" },
  tapizado: { size: [0.4, 0.4], avg: "#928144" },
  corderoy: { size: [0.18, 0.18], avg: "#e6e4e2" },
  cortina: { size: [0.36, 0.36], avg: "#f4e7d1" },
  sabana: { size: [0.42, 0.42], avg: "#d8deda" },
  toalla: { size: [0.42, 0.42], avg: "#d0bd9b" },
  alfombra: { size: [1, 1], avg: "#9f7661" },
  persiana: { size: [0.24, 0.24], avg: "#e5e5e5" },
  chapa: { size: [0.3, 0.3], avg: "#e3e3e3" },
  ladrillo: { size: [0.5, 0.32], avg: "#b86e56" },
  cemento: { size: [1.8, 1.8], avg: "#e7e2db" },
  granito: { size: [0.42, 0.42], avg: "#daceb9" },
  pasto: { size: [0.7, 0.7], avg: "#8fa253" },
  libros: { size: [0.62, 0.24], avg: "#938262" },
  diario: { size: [0.42, 0.56], avg: "#d9d2bf" },
  arpillera: { size: [0.3, 0.3], avg: "#e1d7c9" },
  mimbre: { size: [0.16, 0.16], avg: "#bd8e50" },
  cajon: { size: [0.36, 0.36], avg: "#bc8f59" },
  hojas: { size: [0.3, 0.3], avg: "#f2f2f2" },
  locker: { size: [0.4, 0.9], avg: "#ebebea" },
  cajones: { size: [0.6, 0.25], avg: "#e7e6e4" },
  cielo: { size: [1, 1], avg: "#d4e2db", glow: 1 },
  tulipa: { size: [1, 1], avg: "#ffedc4", glow: 1 },
  canto: { size: [1, 1], avg: "#efe3c8", glow: 1 },
  vereda: { size: [0.8, 0.8], avg: "#c9bc9c", glow: 1 },
  productos: { size: [1, 1], avg: "#bda790" },
  cuadros: { size: [1, 1], avg: "#a8937b" },
  carteles: { size: [1, 1], avg: "#bba995" },
};
