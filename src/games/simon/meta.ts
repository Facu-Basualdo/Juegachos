import type { GameEntry } from "../../games";

export const meta: GameEntry = {
  id: "simon",
  title: "Simon",
  description: "Memorizá la secuencia de colores y repetila. Cada ronda suma un paso más: gana quien aguanta más lejos.",
  path: "/games/simon/",
  controls: "Clic o toque en los pulsadores, repitiendo la secuencia.",
  howTo: {
    intro: "Memorizá la secuencia de colores y repetila. Cada ronda suma un paso más.",
    actions: [
      { title: "Repetir", icons: ["click", "tap"] },
    ],
  },
  accent: "#f0812c",
  category: "Reflejos",
  order: 240,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 180,
};
