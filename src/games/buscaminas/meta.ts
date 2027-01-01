import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";
import { formatResult, LEVEL_IDS, LEVELS, type LevelId } from "./rules";

export const meta: GameEntry = {
  id: "buscaminas",
  title: "Buscaminas",
  description:
    "El clásico de la compu del 95: cada número te dice cuántas minas tiene alrededor. Marcá las minas con banderas y despejá el tablero lo más rápido que puedas. Ningún tablero te obliga a adivinar: siempre se puede resolver pensando.",
  path: "/games/buscaminas/",
  controls:
    "Clic o toque para abrir, clic derecho (o dejar apretado) para poner una bandera. También con flechas, espacio y F.",
  howTo: {
    intro: "Cada número dice cuántas minas lo rodean. Abrí todas las casillas que no tienen mina.",
    actions: [
      { title: "Abrir", icons: ["click", "tap"] },
      { title: "Bandera", icons: ["key:F", "hold"], note: "o clic derecho" },
      { title: "Abrir vecinas", icons: ["click", "tap"], note: "en un número con sus banderas" },
    ],
  },
  accent: "#008080",
  category: "Puzzle",
  order: 1110,
  added: "2027-01-01",
  mobile: true,
  // Sin tocar nada el tablero no termina nunca: hace falta el tope.
  roomTimeLimitSec: 120,
  seo: { title: "Buscaminas online gratis, el clásico de Windows" },
};

export const scoring: GameScoring = {
  direction: "lower",
  variants: LEVEL_IDS,
  variantLabel: (v) => LEVELS[v as LevelId]?.name ?? v,
  format: formatResult,
};
