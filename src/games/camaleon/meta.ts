import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "camaleon",
  title: "Camaleón",
  description:
    "Escondidas con pintura en la casa de la abuela, el almacén y el club. Sos un muñeco chiquito y blanco: copiá los colores de la pared, pintate cada parte del cuerpo, elegí una pose y quedate quieto mientras te buscan. Después te toca a vos buscar, con pocas bolitas de pintura y mucha desconfianza. Solo se juega en salas, de a dos o más.",
  path: "/games/camaleon/",
  controls:
    "Clic o toque en la escena copia el color; en una parte de tu cuerpo, la pinta. WASD o el joystick para caminar. Al buscar, clic o toque para tirar.",
  howTo: {
    // Dos tarjetas a proposito: con mas, en un celu el boton LISTO queda abajo de la pantalla.
    // Caminar, posar y tirar los explica el juego cuando hacen falta.
    intro: "Pintate igual que la pared, elegí una pose y quedate quieto. Si te toca buscar, tirale a lo raro.",
    actions: [
      { title: "Copiar color", icons: ["click", "tap"], note: "de la pared, el piso, un mueble" },
      { title: "Pintarte", icons: ["click", "tap"], note: "la parte del cuerpo que toques" },
    ],
  },
  accent: "#2f7d4f",
  category: "Party",
  order: 1100,
  added: "2026-12-23",
  mobile: true,
  // Sin `roomTimeLimitSec`: el server cierra cada fase por su cuenta, tambien si nadie toca nada.
  roomsOnly: true,
  seo: { title: "Camaleón - escondidas con pintura online con amigos" },
};

/** En sala el puntaje depende de cuantos juegan, asi que el ranking global cuenta victorias. */
export const scoring: GameScoring = {
  direction: "higher",
  ranking: "wins",
  format: (n) => `${Math.round(n)} puntos`,
};
