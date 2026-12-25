import type { BuiltMap } from "../MapBuilder";
import { almacen } from "./almacen";
import { casa } from "./casa";
import { club } from "./club";

export interface MapDef {
  /** Como se presenta en el cartel de la tanda. */
  name: string;
  build: () => BuiltMap;
}

/** Los ids son los que sortea el server (`MAP_IDS` en `server/src/games/camaleon.ts`). */
export const MAPS: Record<string, MapDef> = {
  casa: { name: "Lo de la abuela", build: casa },
  almacen: { name: "El almacén de Tito", build: almacen },
  club: { name: "El Club La Siesta", build: club },
};
