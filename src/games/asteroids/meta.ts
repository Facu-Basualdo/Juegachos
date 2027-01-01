import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "asteroids",
  title: "Asteroides",
  description:
    "Pilotá una nave con inercia en un monitor vectorial: partí rocas con peso propio, bajá platillos, cazadores y minas, y agarrá mejoras para aguantar una oleada más.",
  path: "/games/asteroids/",
  controls:
    "Flechas o A/D para girar, W o flecha arriba para acelerar y espacio para disparar (mantenelo apretado). Con el mouse: apuntás, clic dispara y clic derecho acelera.",
  howTo: {
    intro: "Rompé rocas y enemigos oleada tras oleada. Tenés tres vidas y las cápsulas ámbar te mejoran.",
    actions: [
      { title: "Girar", icons: ["ad", "arrows-lr", "mouse", "tap"] },
      { title: "Acelerar", icons: ["key:W", "arrow-up", "tap"], note: "o clic derecho" },
      { title: "Disparar", icons: ["space", "click", "tap"], note: "mantené apretado" },
    ],
  },
  accent: "#5dffa6",
  category: "Arcade",
  order: 90,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 180,
};

// Temporada 2: tres vidas, enemigos y mejoras. Las marcas de la version vieja no comparan.
export const scoring: GameScoring = { direction: "higher", season: "2" };
