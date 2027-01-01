/** Las horas del dia: paleta de vidrios y tonalidad de la piedra de cada vitral. */
export interface Theme {
  glass: [number, number, number][];
  /** Multiplica a la piedra. */
  stone: [number, number, number];
}

const hex = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

const theme = (stone: [number, number, number], ...glass: string[]): Theme => ({ stone, glass: glass.map(hex) });

const THEMES: Theme[] = [
  // Mediodia: los cinco colores clasicos de Chartres.
  theme([1, 1, 1.08], "#2a62e8", "#f2a51f", "#dd2436", "#169a63", "#f1e2b8"),
  // Tarde.
  theme([1.16, 0.96, 0.9], "#ea5526", "#f8bb3c", "#b01f55", "#1c9aa0", "#f9d3a0"),
  // Noche.
  theme([0.8, 0.9, 1.25], "#3563f0", "#8a48dc", "#43c8e4", "#d2429c", "#d3ddf4"),
  // Amanecer.
  theme([1.1, 0.97, 1.1], "#ec5a80", "#f6aa30", "#8f5cdc", "#48aeee", "#f4e0b4"),
  // Bosque.
  theme([0.92, 1.06, 0.98], "#149e62", "#8bb52e", "#1a8aa6", "#f2b02a", "#eee8bd"),
];

export const themeFor = (wave: number): Theme => THEMES[(Math.max(1, wave) - 1) % THEMES.length];
