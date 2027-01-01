import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "vector-rush",
  title: "Space Rush",
  description: "Piloteá un caza por el espacio, metete en los marcos entre meteoritos, hielo y chatarra, y arriesgate por las celdas de energía.",
  path: "/games/vector-rush/",
  controls: "Flechas o WASD, o arrastrá el dedo, para pasar por los marcos.",
  howTo: {
    intro: "Pasá por adentro de los marcos, cada vez más rápido. La celda verde suma 3.",
    actions: [
      { title: "Pilotear", icons: ["arrows", "wasd", "swipe"], note: "la celda verde suma 3" },
    ],
  },
  accent: "#00fff2",
  category: "Arcade",
  order: 1,
  added: "2026-07-04",
  mobile: true,
};

// Temporada 2: la curva de dificultad y las celdas cambiaron el puntaje.
export const scoring: GameScoring = { direction: "higher", season: "2" };
