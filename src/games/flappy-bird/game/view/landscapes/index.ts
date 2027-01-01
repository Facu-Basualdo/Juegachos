import { campo } from "./campo";
import { costa } from "./costa";
import { pueblo } from "./pueblo";
import { sierras } from "./sierras";
import { LIGHTS, type Light } from "../light";
import type { Landscape } from "./types";

export type PlaceId = "campo" | "pueblo" | "sierras" | "costa";

export interface Place {
  id: PlaceId;
  name: string;
  /** Para "Llegaste hasta ...". */
  phrase: string;
  paint: Landscape;
}

export const PLACES: readonly Place[] = [
  { id: "campo", name: "EL CAMPO", phrase: "el campo", paint: campo },
  { id: "pueblo", name: "EL PUEBLO", phrase: "el pueblo", paint: pueblo },
  { id: "sierras", name: "LAS SIERRAS", phrase: "las sierras", paint: sierras },
  { id: "costa", name: "LA COSTA", phrase: "la costa", paint: costa },
];

/** Cuatro lugares por cinco horas: veinte tramos sin repetir. */
export const placeAt = (stage: number): Place => PLACES[stage % PLACES.length];
export const lightAt = (stage: number): Light => LIGHTS[stage % LIGHTS.length];
