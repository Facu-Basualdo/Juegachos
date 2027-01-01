import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "flappy-bird",
  title: "Flappy Bird",
  description:
    "Aleteá con un benteveo viajero por el campo, el pueblo, las sierras y la costa: pasá entre las columnas y comé toda la fruta que te animes.",
  path: "/games/flappy-bird/",
  controls: "Espacio, clic o toque para aletear.",
  howTo: {
    intro: "Aleteá y pasá entre las columnas: cada una suma 1. La fruta suma 1 más, si te animás a buscarla.",
    actions: [{ title: "Aletear", icons: ["space", "click", "tap"] }],
  },
  accent: "#c42f2b",
  category: "Arcade",
  order: 20,
  added: "2026-07-03",
  mobile: true,
};

/** Temporada 2: la dificultad ahora sube y la fruta suma, las marcas viejas no se comparan. */
export const scoring: GameScoring = { direction: "higher", season: "2" };
