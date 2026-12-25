import type { CmState } from "./CamaleonProtocol";
import { bodyCenter } from "./CameraRig";
import type { Actor } from "./Cast";
import type { TableRow } from "./Hud";
import type { Kit } from "./Kit";
import { SoundEffects } from "./SoundEffects";
import type { World } from "./World";
import * as THREE from "three";

/** Lo que dura cada presentacion como mucho, y el tope de todas juntas (igual que el server). */
const PER_SURVIVOR_MS = 3200;
const MAX_SHOW_MS = 11_000;
/** Parte de cada presentacion en la que todavia no se lo señala: que lo busquen en la pantalla. */
const HIDDEN_PART = 0.36;

/**
 * El final de la tanda: la camara visita a cada uno que se salvo, lo deja un momento
 * escondido a la vista de todos y recien ahi lo pinta de su color. Despues, la tabla.
 *
 * Todo sale del reloj de la fase: el que vuelve de un F5 cae en el mismo lugar.
 */
export class Reveal {
  private readonly kit: Kit;
  private readonly world: World;
  private readonly alive: Actor[];
  private readonly per: number;
  private index = -1;
  private shown = false;
  private near = 0;
  private table = false;
  private readonly state: () => CmState;
  /** Se abrio la tabla. */
  private readonly onTable: () => void;

  constructor(kit: Kit, world: World, state: () => CmState, onTable: () => void) {
    this.kit = kit;
    this.world = world;
    this.state = state;
    this.onTable = onTable;
    const s = state();
    this.alive = kit.cast.actors.filter((a) => s.role[a.seat] === "hide" && s.found[a.seat] < 0 && a.placed);
    const hiding = s.role.filter((r, i) => r === "hide" && s.found[i] < 0).length;
    this.per = hiding > 0 ? Math.min(PER_SURVIVOR_MS, MAX_SHOW_MS / hiding) : 0;
  }

  /** A quien se esta mostrando (null con la maqueta de fondo). */
  get star(): Actor | null {
    return this.alive[Math.min(Math.max(0, this.index), this.alive.length - 1)] ?? null;
  }

  /** `ms`: desde que arranco la fase (el reloj del cuadro puede venir un pelo atrasado). */
  update(dt: number, ms: number): void {
    const { rig, hud, fx } = this.kit;
    const elapsed = Math.max(0, ms);
    const i = this.per > 0 ? Math.floor(elapsed / this.per) : this.alive.length;
    if (i < this.alive.length) {
      const actor = this.alive[i];
      if (i !== this.index) {
        this.index = i;
        this.shown = false;
        hud.banner(i === 0 ? "¿Dónde estaban?" : null, "", this.per * HIDDEN_PART);
        rig.frame(actor.body, this.world);
        this.near = rig.dist * 0.86;
      }
      if (!this.shown && elapsed - i * this.per > this.per * HIDDEN_PART) {
        this.shown = true;
        actor.uncover();
        SoundEffects.playSaved(i);
        const at = bodyCenter(actor.body, _c);
        fx.confetti(at, [actor.color, "#fbf1d8", "#e8aa24"], 40);
        hud.banner(`¡Zafó ${actor.name}!`, `Estaba ${this.world.placeName(actor.x, actor.y, actor.z, actor.body.height)}`, this.per * (1 - HIDDEN_PART), "green");
      }
      rig.yaw += dt * 0.16;
      rig.dist = Math.max(this.near, rig.dist - dt * 0.09);
      rig.follow(bodyCenter(actor.body, _c), dt, this.world);
      return;
    }
    if (!this.table) {
      this.table = true;
      hud.banner(null);
      const s = this.state();
      const nobody = this.alive.length === 0;
      hud.showTable(
        nobody && s.reason !== "gone" ? "¡Los encontraron a todos!" : `Tanda ${s.turn + 1} de ${s.turns}`,
        rows(this.kit.cast.actors, s, this.mine, false),
        why(s),
      );
      SoundEffects.playTable();
      this.onTable();
      if (nobody) this.world.showRoof(false);
    }
    // De fondo queda el ultimo que se salvo, o la maqueta.
    const last = this.alive[this.alive.length - 1];
    if (last) {
      rig.yaw += dt * 0.1;
      rig.follow(bodyCenter(last.body, _c), dt, this.world);
    } else rig.aerial(performance.now(), this.world);
  }

  mine = -1;
}

const _c = new THREE.Vector3();

/** Por que se termino la tanda. */
function why(s: CmState): string {
  const seekers = s.role.filter((r) => r === "seek").length;
  switch (s.reason) {
    case "time":
      return "Se acabó el tiempo";
    case "ammo":
      return seekers > 1 ? "Se quedaron sin pintura" : "Se quedó sin pintura";
    case "gone":
      return s.role.some((r, i) => r === "seek" && s.on[i]) ? "Se fueron los que se escondían" : "Se fue quien buscaba";
    default:
      return "";
  }
}

/** Filas de la tabla, de mas a menos puntos. `final`: con lo de esta tanda ya sumado. */
export function rows(actors: Actor[], s: CmState, mine: number, final: boolean): TableRow[] {
  return actors
    .map((a) => ({
      seat: a.seat,
      name: a.name,
      color: a.color,
      note: final ? "" : note(s, a.seat),
      gain: final ? null : (s.gain[a.seat] ?? 0),
      total: (s.total[a.seat] ?? 0) + (final ? 0 : (s.gain[a.seat] ?? 0)),
      mine: a.seat === mine,
    }))
    .sort((a, b) => b.total - a.total);
}

function note(s: CmState, seat: number): string {
  const hiders = s.role.filter((r) => r === "hide").length;
  switch (s.role[seat]) {
    case "seek": {
      const n = s.by.filter((b) => b === seat).length;
      return `buscó: ${n} de ${hiders}`;
    }
    case "hide":
      return s.found[seat] < 0 ? "zafó" : hiders > 1 ? `piedra libre n.º ${s.found[seat] + 1}` : "piedra libre";
    default:
      return "no jugó esta tanda";
  }
}
