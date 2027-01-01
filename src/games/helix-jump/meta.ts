import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "helix-jump",
  title: "Helix Jump",
  description:
    "Girá la torre de juguete para que la pelota baje por los huecos. Encadená tres pisos sin picar y se prende fuego: rompe lo que toque.",
  path: "/games/helix-jump/",
  controls: "Flechas o A/D, o arrastrá, para girar la torre.",
  howTo: {
    intro: "Bajá por los huecos sin tocar las púas. Tres pisos seguidos sin picar y la pelota rompe todo.",
    actions: [{ title: "Girar", icons: ["ad", "arrows-lr", "drag", "swipe"] }],
  },
  accent: "#ff3f78",
  category: "Arcade",
  order: 55,
  added: "2026-07-03",
  mobile: true,

  // Quieta pica para siempre en la largada: el tope es lo que cierra la ronda.
  roomTimeLimitSec: 180,
};

/** Temporada 2: torre, fisica y puntaje nuevos; las marcas viejas no se comparan. */
export const scoring: GameScoring = { direction: "higher", season: "2" };
