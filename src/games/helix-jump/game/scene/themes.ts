import { FLOORS_PER_LEVEL } from "../constants";

/** Una "tirada de fabrica": los colores de un nivel. Ver DESIGN.md. */
export interface Theme {
  skyTop: number;
  skyBottom: number;
  /** Lunares del fondo. */
  dots: number;
  /** Dos tonos que se alternan piso a piso. */
  floors: [number, number];
  pillar: number;
  ball: number;
  /** Juguetes que flotan a los costados. */
  toys: [number, number, number];
}

export const THEMES: Theme[] = [
  // Pileta: turquesa + coral
  {
    skyTop: 0xa9e2ff, skyBottom: 0xfff0d6, dots: 0xffffff,
    floors: [0x14c4bd, 0x2fd9c6], pillar: 0xfffaf0, ball: 0xff3f78,
    toys: [0xffc9d9, 0xfff0a8, 0xbdf3ea],
  },
  // Durazno: azul + amarillo
  {
    skyTop: 0xffcfb3, skyBottom: 0xffe9ee, dots: 0xfff6e8,
    floors: [0x2f7bff, 0x4f95ff], pillar: 0xfff4ea, ball: 0xffc800,
    toys: [0xffe29a, 0xbfd8ff, 0xffb8c4],
  },
  // Menta: rosa chicle + violeta
  {
    skyTop: 0xbdf2d3, skyBottom: 0xfffbd8, dots: 0xffffff,
    floors: [0xff6fa3, 0xff8fba], pillar: 0xfffdf0, ball: 0x6a35f5,
    toys: [0xffd0e0, 0xd6c8ff, 0x9fe8c0],
  },
  // Lavanda: amarillo + magenta
  {
    skyTop: 0xd9cbff, skyBottom: 0xffe6f1, dots: 0xffffff,
    floors: [0xffc21f, 0xffd44d], pillar: 0xfff8ff, ball: 0xf5309a,
    toys: [0xffc4e2, 0xfff1b0, 0xbfb0ff],
  },
  // Limon: violeta + verde
  {
    skyTop: 0xfff09e, skyBottom: 0xd9f6ff, dots: 0xffffff,
    floors: [0x8457ff, 0x9d78ff], pillar: 0xfffef2, ball: 0x18c46a,
    toys: [0xbdf0cf, 0xffd9a8, 0xd2c4ff],
  },
  // Algodon: verde + azul
  {
    skyTop: 0xffc2db, skyBottom: 0xfff3dc, dots: 0xffffff,
    floors: [0x27bf74, 0x47d48b], pillar: 0xfff7fa, ball: 0x2b62ff,
    toys: [0xc4f3d6, 0xbcd0ff, 0xffe3a3],
  },
];

export function levelOf(floor: number): number {
  return Math.floor(Math.max(0, floor) / FLOORS_PER_LEVEL);
}

export function themeOf(floor: number): Theme {
  return THEMES[levelOf(floor) % THEMES.length];
}
