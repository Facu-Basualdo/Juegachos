import type { GameEntry } from "../../games";

export const meta: GameEntry = {
  id: "kunai-throw",
  title: "Kunai Strike",
  description: "Clavá todos los kunais en el tronco que gira, a la luz de la luna, sin que uno le pegue a otro.",
  path: "/games/kunai-throw/",
  controls: "Espacio, clic o toque para arrojar el kunai.",
  howTo: {
    intro: "Clavá los kunais en el tronco que gira sin pegarle a otro kunai.",
    actions: [
      { title: "Lanzar", icons: ["space", "click", "tap"] },
    ],
  },
  accent: "#f5a623",
  category: "Precisión",
  order: 150,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 180,
};
