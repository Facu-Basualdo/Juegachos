import { COLS, ROWS } from "./constants";
import type { Rival, Rivals } from "./Rivals";
import { C, drawBird, drawFoe } from "./Sprites";
import { MUD, STONE, WATER, type Bird, type Foe } from "./World";

interface Card {
  rival: Rival;
  root: HTMLDivElement;
  info: HTMLSpanElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  sig: string;
}

/**
 * Un patio en miniatura por cada jugador de la sala, en vivo: su barro, su comida, sus
 * bichos y Don Overo corriendolo. Mientras se juega van a un costado (o abajo, en el
 * celu); al terminar la partida propia ocupan toda la pantalla para mirar al resto.
 */
export class RivalBoards {
  private readonly root = document.createElement("div");
  private readonly rivals: Rivals;
  private readonly cards: Card[];
  private skip = false;

  constructor(container: HTMLElement, rivals: Rivals) {
    this.rivals = rivals;
    this.root.className = "hr-rivals";
    this.root.style.setProperty("--n", String(rivals.list.length));
    container.append(this.root);
    this.cards = rivals.list.map((rival) => {
      const root = document.createElement("div");
      root.className = "hr-rival";
      const canvas = document.createElement("canvas");
      const head = document.createElement("div");
      head.className = "hr-rival__head";
      const name = document.createElement("span");
      name.className = "hr-rival__name";
      name.textContent = rival.name;
      const info = document.createElement("span");
      info.textContent = "...";
      head.append(name, info);
      root.append(canvas, head);
      this.root.append(root);
      return { rival, root, info, canvas, ctx: canvas.getContext("2d", { alpha: false })!, sig: "" };
    });
  }

  setSize(width: number, columns: number): void {
    this.root.style.setProperty("--card", `${width}px`);
    this.root.style.setProperty("--cols", String(columns));
  }

  /** Se redibujan cuadro por medio: a este tamaño no se nota y cuesta la mitad. */
  draw(time: number): void {
    this.skip = !this.skip;
    if (this.skip) return;
    for (const card of this.cards) {
      const r = card.rival;
      const live = this.rivals.live(r);
      const sig = `${r.level}:${r.score}:${r.lives}:${r.over}:${live}:${live && r.chased}`;
      if (sig !== card.sig) {
        card.sig = sig;
        card.root.classList.toggle("is-over", !live);
        card.root.classList.toggle("is-chased", live && r.chased);
        card.info.textContent = r.level < 0 ? "..." : r.over ? r.score.toLocaleString("es-AR") : `P${r.level + 1} · ${r.score.toLocaleString("es-AR")}`;
      }
      if (r.level >= 0) this.paint(card, time);
    }
  }

  private paint(card: Card, time: number): void {
    const { canvas, ctx: c, rival: r } = card;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    if (w < 8) return;
    const s = w / COLS;
    if (canvas.width !== w) {
      canvas.width = w;
      canvas.height = Math.round(s * ROWS);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = C.dirt;
    c.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < r.cells.length; i++) {
      const x = (i % COLS) * s;
      const y = Math.floor(i / COLS) * s;
      const cell = r.cells[i];
      if (cell === WATER) {
        c.fillStyle = C.water;
        c.fillRect(x, y, s + 0.5, s + 0.5);
      } else if (cell === MUD || cell === STONE) {
        c.fillStyle = cell === MUD ? C.baked : C.stone;
        c.fillRect(x, y, s + 0.5, s + 0.5);
        c.fillStyle = cell === MUD ? C.bakedTop : C.stoneTop;
        c.fillRect(x + s * 0.06, y, s * 0.88, s * 0.72);
      }
      if (r.food[i]) {
        c.fillStyle = "#a5265e";
        c.fillRect(x + s * 0.34, y + s * 0.3, s * 0.32, s * 0.32);
      }
    }
    const place = (x: number, y: number, k: number) => {
      c.setTransform(s * k, 0, 0, s * k, (x + 0.5) * s, (y + 0.8) * s);
    };
    // Un poco mas grandes que su celda: en miniatura lo que importa es quien corre a quien.
    for (const f of r.foes) {
      place(f.x, f.y, 1.25);
      drawFoe(c, { ...f, mode: "walk", moving: true, homeX: 0 } as unknown as Foe, false, time);
    }
    if (!r.over) {
      place(r.x, r.y, 1.35);
      drawBird(c, { id: 0, dir: r.dir, walk: r.walk, peckT: 0 } as unknown as Bird, r.moving, time);
    }
  }
}
