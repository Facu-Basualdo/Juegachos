import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "blind-time",
  title: "Crono Ciego",
  description: "Mirá el cronómetro un segundo y medio, se cierra la tapa y frenalo a ciegas lo más cerca posible del tiempo que te piden.",
  path: "/games/blind-time/",
  controls: "ENTER o clic para arrancar, y de nuevo para frenar el cronómetro a ciegas.",
  howTo: {
    intro: "Frená el cronómetro a ciegas lo más cerca posible del tiempo que te piden.",
    actions: [
      { title: "Arrancar y frenar", icons: ["enter", "click", "tap"] },
    ],
  },
  accent: "#ffdd53",
  category: "Precisión",
  order: 200,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 60,
};

// Temporada 2: la version anterior tenia un latido de 1 s estando a ciegas que servia de
// metronomo; sin el, las marcas viejas no son comparables.
export const scoring: GameScoring = {
  direction: "lower",
  season: "2",
  format: (n) => `${Math.round(n)} ms`,
};
