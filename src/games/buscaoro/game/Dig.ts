import {
  BLAST_R,
  DESCENT_TIME,
  HOOK_R,
  LAUNCH_SPEED,
  LAYERS,
  LAYER_TIME,
  MINE_D,
  MINE_W,
  PIVOT_X,
  PIVOT_Y,
  REEL_EMPTY,
  RELEASE_GUARD,
  ROPE_REST,
  RUN_TIME,
  STREAK_MAX,
  STREAK_STEP,
  STUN_TIME,
  SWING_AMP,
  SWING_FLAT,
  SWING_PERIOD,
} from "./constants";
import { ITEMS, buildLayer, moleX, type Item, type Surprise } from "./Mine";

export type HookState = "swing" | "out" | "back" | "descend" | "stun";

export type DigEvent =
  | { type: "launch" }
  | { type: "hit"; item: Item }
  | { type: "miss" }
  | { type: "blast"; item: Item; lost: Item[] }
  | { type: "release"; item: Item }
  | { type: "score"; item: Item; value: number; mult: number; surprise: Surprise | null }
  | { type: "streak"; lost: number }
  | { type: "layer"; layer: number }
  | { type: "over"; hanging: Item | null };

/** Desde este valor algo cuenta como bueno para la racha. */
const GOOD_VALUE = 50;

/**
 * La excavacion: pendulo por formula cerrada + maquina de estados del gancho (metodo
 * aprobado, ver CLAUDE.md). No sabe nada de dibujo ni de red. `step` avanza un paso
 * fijo y `press` es el unico control del juego.
 */
export class Dig {
  readonly seed: number;
  t = 0;
  score = 0;
  layer = 0;
  /** Segundos dentro de la capa (mueve a los topos). */
  layerT = 0;
  items: Item[];
  /** La capa anterior, mientras baja el ascensor (solo para dibujarla). */
  leaving: Item[] = [];
  state: HookState = "swing";
  stateT = 0;
  phase: number;
  angle = 0;
  rope = ROPE_REST;
  held: Item | null = null;
  over = false;
  /** Cosas buenas seguidas (ver STREAK_STEP). */
  streak = 0;
  /** Todo lo que llego arriba, en orden (para el carro y el final). */
  readonly haul: { item: Item; value: number }[] = [];
  readonly events: DigEvent[] = [];
  /** Ids de todo lo que ya no esta en la mina. */
  readonly taken = new Set<number>();

  constructor(seed: number) {
    this.seed = seed;
    this.items = buildLayer(seed, 0);
    // Arranca siempre de la misma punta: nadie sortea una salida mejor.
    this.phase = -Math.PI / 2;
    this.angle = swingAngle(this.phase);
  }

  get hookX(): number {
    return PIVOT_X + Math.sin(this.angle) * this.rope;
  }

  get hookY(): number {
    return PIVOT_Y + Math.cos(this.angle) * this.rope;
  }

  itemX(it: Item): number {
    return it.kind === "topo" ? moleX(it, this.layerT) : it.x;
  }

  /** Por cuanto se multiplica lo proximo que llegue arriba. */
  get mult(): number {
    return Math.min(STREAK_MAX, 1 + this.streak * STREAK_STEP);
  }

  /**
   * Retoma una partida recargada en una sala: el reloj donde va, y sin lo que ya se saco
   * (si la mina se rellenara, recargar serviria para cobrar dos veces lo mismo).
   */
  resume(t: number, score: number, streak: number, taken: number[]): void {
    this.t = t;
    this.score = score;
    this.streak = streak;
    this.layer = Math.min(LAYERS - 1, Math.floor(t / LAYER_TIME));
    this.layerT = t - this.layer * LAYER_TIME;
    this.items = buildLayer(this.seed, this.layer);
    for (const id of taken) this.taken.add(id);
    for (const it of this.items) it.taken = this.taken.has(it.id);
  }

  /** El unico boton: soltar el gancho, o tirar la basura que viene subiendo. */
  press(): void {
    if (this.over) return;
    if (this.state === "swing") {
      this.set("out");
      this.events.push({ type: "launch" });
    } else if (this.state === "back" && this.held && ITEMS[this.held.kind].junk && this.stateT > RELEASE_GUARD) {
      const item = this.held;
      this.held = null;
      // Tirar la basura no corta la racha: cuesta tiempo, que ya es bastante.
      this.events.push({ type: "release", item });
    }
  }

  step(dt: number): void {
    if (this.over) return;
    this.t += dt;
    this.stateT += dt;
    if (this.state !== "descend") this.layerT += dt;
    if (this.t >= RUN_TIME) {
      this.over = true;
      this.events.push({ type: "over", hanging: this.held });
      return;
    }
    switch (this.state) {
      case "swing": {
        const next = Math.min(LAYERS - 1, Math.floor(this.t / LAYER_TIME));
        if (next > this.layer) {
          this.leaving = this.items;
          this.layer = next;
          this.layerT = 0;
          this.items = buildLayer(this.seed, next);
          this.set("descend");
          this.events.push({ type: "layer", layer: next });
          break;
        }
        this.phase += (2 * Math.PI * dt) / SWING_PERIOD[this.layer];
        this.angle = swingAngle(this.phase);
        break;
      }
      case "out": {
        this.rope += LAUNCH_SPEED * dt;
        const x = this.hookX;
        const y = this.hookY;
        const hit = this.hitAt(x, y);
        if (hit) {
          hit.taken = true;
          this.taken.add(hit.id);
          if (hit.kind === "barril") {
            this.blast(hit);
          } else {
            this.held = hit;
            this.set("back");
            this.events.push({ type: "hit", item: hit });
          }
        } else if (y > MINE_D - 0.05 || x < 0.05 || x > MINE_W - 0.05) {
          this.set("back");
          this.events.push({ type: "miss" });
          this.cutStreak();
        }
        break;
      }
      case "back": {
        this.rope -= (this.held ? ITEMS[this.held.kind].reel : REEL_EMPTY) * dt;
        if (this.rope <= ROPE_REST) {
          this.rope = ROPE_REST;
          this.set("swing");
          if (this.held) this.bank(this.held);
        }
        break;
      }
      case "stun":
        this.rope = Math.max(ROPE_REST, this.rope - REEL_EMPTY * dt);
        if (this.stateT >= STUN_TIME) {
          this.rope = ROPE_REST;
          this.set("swing");
        }
        break;
      case "descend":
        if (this.stateT >= DESCENT_TIME) {
          this.leaving = [];
          this.set("swing");
        }
        break;
    }
  }

  private set(state: HookState): void {
    this.state = state;
    this.stateT = 0;
  }

  private hitAt(x: number, y: number): Item | null {
    for (const it of this.items) {
      if (it.taken) continue;
      const dx = this.itemX(it) - x;
      const dy = it.y - y;
      const r = ITEMS[it.kind].r + HOOK_R;
      if (dx * dx + dy * dy < r * r) return it;
    }
    return null;
  }

  private blast(barrel: Item): void {
    const lost: Item[] = [];
    for (const it of this.items) {
      if (it.taken) continue;
      if (Math.hypot(this.itemX(it) - barrel.x, it.y - barrel.y) < BLAST_R + ITEMS[it.kind].r * 0.5) {
        it.taken = true;
        this.taken.add(it.id);
        lost.push(it);
      }
    }
    this.set("stun");
    this.events.push({ type: "blast", item: barrel, lost });
    this.cutStreak();
  }

  private cutStreak(): void {
    if (this.streak > 1) this.events.push({ type: "streak", lost: this.streak });
    this.streak = 0;
  }

  private bank(item: Item): void {
    this.held = null;
    const raw = item.surprise ? item.surprise.value : ITEMS[item.kind].value;
    const good = raw >= GOOD_VALUE;
    const mult = good ? this.mult : 1;
    const value = Math.round(raw * mult);
    this.score += value;
    this.haul.push({ item, value });
    this.events.push({ type: "score", item, value, mult, surprise: item.surprise });
    if (good) this.streak++;
    else this.cutStreak();
    if (item.surprise?.kind === "murcielagos") this.set("stun");
  }
}

/** Angulo del balanceo (0 = vertical). Seno aplanado: velocidad casi pareja. */
export function swingAngle(phase: number): number {
  return (SWING_AMP * Math.asin(SWING_FLAT * Math.sin(phase))) / Math.asin(SWING_FLAT);
}
