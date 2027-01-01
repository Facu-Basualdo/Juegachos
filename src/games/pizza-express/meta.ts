import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "pizza-express",
  title: "Pizza Express",
  description:
    "Repartí pizzas en scooter por Cheesetown al atardecer: esquivá autos, pozos y perros mientras le tirás pizzas a los buzones que piden. Cuanto más rápido vas, más se complica.",
  path: "/games/pizza-express/",
  controls:
    "Flechas o A/D (o arrastrá el dedo) para esquivar. Espacio o tocá para lanzar una pizza al buzón que pide. Un choque y se acaba.",
  howTo: {
    intro: "Repartí pizzas en scooter: esquivá autos y pozos y tirale la pizza al buzón que la pide.",
    actions: [
      { title: "Esquivar", icons: ["ad", "arrows-lr", "swipe"] },
      { title: "Tirar pizza", icons: ["space", "tap"] },
    ],
  },
  accent: "#d83a2b",
  category: "Arcade",
  order: 370,
  added: "2026-07-09",
  mobile: true,

  roomTimeLimitSec: 150,
};

// Puntaje = puntos por entregas (con combo). Temporada 2: se corrigió el ritmo de filas y
// clientes (antes se iban separando solos), así que las marcas viejas no son comparables.
export const scoring: GameScoring = { direction: "higher", season: "2" };
