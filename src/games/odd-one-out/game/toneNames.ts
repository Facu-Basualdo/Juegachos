/**
 * Nombre de catalogo de cada tono, uno cada 15 grados de matiz. Es de la LAMINA
 * entera (las dos pinturas comparten matiz), asi que no delata cual es la distinta.
 */
const TONE_NAMES: readonly string[] = [
  "Rojo colectivo", "Ladrillo", "Mandarina", "Yema", "Limón", "Mate",
  "Yerba", "Pasto recién cortado", "Cancha", "Menta", "Botella", "Laguna",
  "Glaciar", "Pileta", "Mediodía", "Enero", "Tinta de birome", "Lavanda",
  "Jacarandá", "Uva chinche", "Fucsia", "Lapacho", "Ceibo", "Frutilla",
];

export function toneName(hue: number): string {
  return TONE_NAMES[Math.round(hue / 15) % TONE_NAMES.length];
}
