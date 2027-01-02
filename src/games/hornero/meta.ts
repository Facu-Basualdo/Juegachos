import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "hornero",
  title: "Hornero",
  description:
    "Sos un hornero suelto en el patio: de un picotazo levantás una hilera entera de barro, y de otro la rompés. Comé semillas, moras y bichitos antes de que caiga la noche, escapate de Don Overo, un lagarto de sombrero que te persigue y atraviesa las paredes a cabezazos, y encerrá a los demás bichos hasta que queden horneados. Doce patios, solo o de a dos en el teclado. En salas están todos en el mismo mapa: al que lo toca un bicho queda afuera, y gana el último en pie.",
  path: "/games/hornero/",
  controls: "Movete con las flechas o WASD. Espacio levanta o rompe una hilera de barro. En el celu, arrastrá el dedo y tocá BARRO.",
  howTo: {
    intro: "Comé todo sin que te agarre Don Overo: el barro lo frena un rato. En sala, gana el último en pie.",
    actions: [
      { title: "Moverse", icons: ["arrows", "wasd", "swipe"] },
      { title: "Barro", icons: ["space", "btn:BARRO"], note: "levanta o rompe la hilera" },
    ],
  },
  accent: "#d9753f",
  category: "Arcade",
  order: 1100,
  added: "2026-12-23",
  mobile: true,
  /** El server corta a los 180 s (mas la espera y la cuenta regresiva); esto es la red. */
  roomTimeLimitSec: 240,
};

/** En sala el puntaje es aguantar y no comer: no se compara con el de un jugador. */
export const scoring: GameScoring = { direction: "higher", roomRanked: false };
