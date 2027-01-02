import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "buscaoro",
  title: "Buscaoro",
  description:
    "Un carpincho minero, un gancho que se balancea y sesenta segundos para vaciar la mina. Soltalo justo cuando apunta al oro: lo grande vale más pero tarda una eternidad en subir, las piedras no valen nada, y adentro de una heladera vieja puede haber cualquier cosa. Encadená aciertos y todo vale hasta el triple. En sala, todos cavan la misma mina a la vez.",
  path: "/games/buscaoro/",
  controls: "ESPACIO o un toque suelta el gancho. Si trae basura, otra vez la suelta.",
  howTo: {
    intro: "Soltá el gancho cuando apunte al oro. Tenés un minuto. Encadená aciertos y todo vale hasta el triple.",
    actions: [{ title: "Soltar el gancho", icons: ["space", "tap"], note: "¿trae basura? otra vez y la tirás" }],
  },
  accent: "#f6bd3f",
  category: "Precisión",
  order: 1200,
  added: "2027-01-02",
  mobile: true,
  // La partida dura un minuto y termina sola; esto es la red por si una pestaña se cuelga.
  roomTimeLimitSec: 90,
};

export const scoring: GameScoring = {
  direction: "higher",
  format: (score) => `$${Math.round(score).toLocaleString("es-AR")}`,
};
