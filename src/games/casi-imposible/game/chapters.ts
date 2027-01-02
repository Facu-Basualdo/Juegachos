/** Los seis colores de mesa, uno cada cinco niveles (ver DESIGN.md). */
export interface Chapter {
  name: string;
  table: string;
  tileA: string;
  tileB: string;
  rim: string;
  /** Color del texto sobre la mesa. */
  ink: string;
  ball: string;
}

const DAY = "#1f49d8";
const NIGHT = "#4f8dff";

export const CHAPTERS: Chapter[] = [
  { name: "Lavanda", table: "#b9b5e8", tileA: "#fbfaff", tileB: "#dcd7f6", rim: "#2a2550", ink: "#1f1a40", ball: DAY },
  { name: "Arena", table: "#e6c994", tileA: "#fffaf0", tileB: "#f1dfbb", rim: "#4a3418", ink: "#38260f", ball: DAY },
  { name: "Durazno", table: "#efb39c", tileA: "#fff7f2", tileB: "#f9d8c9", rim: "#5a2430", ink: "#431821", ball: DAY },
  { name: "Hielo", table: "#9fcadb", tileA: "#f7fcfe", tileB: "#cfe6ef", rim: "#17384a", ink: "#0f2a38", ball: DAY },
  { name: "Grafito", table: "#4b4e5c", tileA: "#a3a7b8", tileB: "#8d91a4", rim: "#1b1c24", ink: "#f3f3f7", ball: "#2456f0" },
  { name: "Noche", table: "#1d1930", tileA: "#5d5580", tileB: "#4c456c", rim: "#0b0914", ink: "#efeafc", ball: NIGHT },
];

export function chapterOf(levelIndex: number): Chapter {
  return CHAPTERS[Math.min(CHAPTERS.length - 1, Math.floor(levelIndex / 5))];
}
