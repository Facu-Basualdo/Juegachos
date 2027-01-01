import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "block-paddle",
  title: "Block Paddle",
  description:
    "Rompé vitrales con un punto de luz. Encadená golpes sin volver a la barra para multiplicar los puntos y atajá las mejoras que caen.",
  path: "/games/block-paddle/",
  controls: "Flechas, A/D, mouse o dedo para mover la barra. Espacio, clic o toque para soltar la pelota.",
  howTo: {
    intro: "Rompé todos los vidrios sin que se caiga la luz. Cada golpe sin volver a la barra vale más.",
    actions: [
      { title: "Mover", icons: ["arrows-lr", "ad", "mouse", "swipe"] },
      { title: "Soltar", icons: ["space", "click", "tap"] },
    ],
  },
  accent: "#f0b23c",
  category: "Arcade",
  order: 230,
  added: "2026-07-03",
  mobile: true,

  // Quieta se pierde sola; el tope es para que un buen jugador no deje esperando a la sala.
  roomTimeLimitSec: 240,
};

/** Temporada 2: paso de contar rebotes a romper vitrales; las marcas viejas no se comparan. */
export const scoring: GameScoring = { direction: "higher", season: "2" };
