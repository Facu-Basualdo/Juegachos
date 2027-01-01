import { ROCK_RADII } from "./constants";
import type { Rock } from "./sim/types";
import type { World } from "./sim/World";
import { SoundEffects } from "./SoundEffects";
import type { Debris } from "./view/Debris";
import { GIFT, MATTER, SHIP, THREAT } from "./view/palette";
import { EDGE_BACK, eachEdge } from "./view/RockMesh";
import { HUNTER_HULL, MINE_HULL, SAUCER_HULL, SHIP_DETAIL, SHIP_HULL } from "./view/shapes";
import type { TubeHud } from "./view/TubeHud";
import type { Rgb } from "./view/BeamRenderer";
import { POWER_LABEL, SHIP_SIZE } from "./constants";

const HULLS = { saucer: SAUCER_HULL, hunter: HUNTER_HULL, mine: MINE_HULL };
const ROCK_SHAKE = [0, 1.2, 2.2, 4, 11];

/**
 * Traduce lo que paso en el mundo a lo que se siente: escombros, destello del tubo,
 * sacudida, sonido y carteles. No decide nada del juego.
 */
export class Effects {
  readonly flash: [number, number, number] = [0, 0, 0];
  shakeX = 0;
  shakeY = 0;
  private shake = 0;
  private readonly debris: Debris;
  private readonly hud: TubeHud;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(debris: Debris, hud: TubeHud) {
    this.debris = debris;
    this.hud = hud;
  }

  reset(): void {
    this.shake = 0;
    this.flash.fill(0);
  }

  update(dt: number): void {
    this.shake *= Math.exp(-8 * dt);
    const k = Math.exp(-6.5 * dt);
    for (let i = 0; i < 3; i++) this.flash[i] *= k;
    this.shakeX = (Math.random() - 0.5) * 2 * this.shake;
    this.shakeY = (Math.random() - 0.5) * 2 * this.shake;
  }

  /** `power` en pixeles de sacudida. */
  private kick(power: number): void {
    if (!this.calm.matches) this.shake = Math.min(14, Math.max(this.shake, power));
  }

  private glare(c: Rgb, power: number): void {
    if (this.calm.matches) return;
    for (let i = 0; i < 3; i++) this.flash[i] = Math.min(0.3, this.flash[i] + c[i] * power);
  }

  consume(world: World): void {
    const { debris, hud } = this;
    for (const e of world.events) {
      switch (e.type) {
        case "shot":
          SoundEffects.playShot(e.weapon);
          if (e.weapon === "ray") this.kick(1.5);
          break;
        case "rockBreak":
          this.breakRock(e.rock);
          if (e.points > 0) hud.popup(e.rock.x, e.rock.y, `+${e.points}`);
          break;
        case "rockHit":
          SoundEffects.playHit();
          debris.sparks(e.rock.x, e.rock.y, 6, e.rock.r * 3.4, 0.4, MATTER, 1);
          break;
        case "bump":
          SoundEffects.playBump(e.force);
          debris.sparks(e.x, e.y, 4, 80, 0.35, MATTER, 0.8);
          break;
        case "enemyBreak": {
          const { x, y, r, angle, kind, vx, vy } = e.enemy;
          this.breakShape(HULLS[kind], x, y, kind === "saucer" ? 0 : angle, r, vx * 0.3, vy * 0.3, 150, 0.95, THREAT);
          debris.sparks(x, y, 20, 260, 0.6, THREAT, 1.1);
          if (kind !== "mine") SoundEffects.playEnemyBreak();
          this.kick(4);
          this.glare(THREAT, 0.022);
          if (e.points > 0) hud.popup(x, y, `+${e.points}`, "threat");
          break;
        }
        case "enemyHit":
          SoundEffects.playHit();
          debris.sparks(e.enemy.x, e.enemy.y, 8, 190, 0.35, THREAT, 1.1);
          break;
        case "enemyAim":
          SoundEffects.playEnemyAim();
          break;
        case "enemyShot":
          SoundEffects.playEnemyShot();
          break;
        case "hunterLock":
          SoundEffects.playLock();
          break;
        case "hunterDash":
          SoundEffects.playDash();
          break;
        case "mineArmed":
          SoundEffects.playMineArmed();
          break;
        case "blast": {
          const bomb = e.blast.source === "bomb";
          SoundEffects.playBlast(bomb);
          this.kick(bomb ? 9 : 6);
          this.glare(e.blast.source === "mine" ? THREAT : SHIP, bomb ? 0.09 : 0.04);
          debris.sparks(e.blast.x, e.blast.y, bomb ? 40 : 22, e.blast.maxRadius * 2, 0.55, e.blast.source === "mine" ? THREAT : SHIP, 1);
          break;
        }
        case "capsule":
          debris.sparks(e.capsule.x, e.capsule.y, 10, 90, 0.5, GIFT, 1);
          break;
        case "power":
          SoundEffects.playPower(e.kind);
          hud.popup(e.x, e.y, POWER_LABEL[e.kind], "gift");
          debris.sparks(e.x, e.y, 16, 170, 0.5, GIFT, 1.1);
          break;
        case "powerEnd":
          SoundEffects.playPowerEnd();
          break;
        case "shieldHit":
          SoundEffects.playShield(e.broke);
          debris.sparks(e.x, e.y, e.broke ? 26 : 7, e.broke ? 240 : 130, 0.45, e.broke ? GIFT : SHIP, 1);
          if (e.broke) this.kick(5);
          break;
        case "shipBreak":
          this.breakShape(SHIP_HULL, e.x, e.y, e.angle, SHIP_SIZE, e.vx * 0.5, e.vy * 0.5, 80, 2, SHIP);
          this.breakShape(SHIP_DETAIL, e.x, e.y, e.angle, SHIP_SIZE, e.vx * 0.5, e.vy * 0.5, 120, 1.5, SHIP);
          debris.sparks(e.x, e.y, 46, 330, 0.9, SHIP, 1.2, 0, Math.PI * 2, e.vx * 0.3, e.vy * 0.3);
          SoundEffects.playShipBreak();
          this.kick(13);
          this.glare(SHIP, 0.1);
          break;
        case "respawn":
          SoundEffects.playRespawn();
          break;
        case "waveStart":
          SoundEffects.playWave();
          hud.announce(e.name, `OLEADA ${e.wave} · ${e.tip}`);
          break;
        case "waveClear":
          SoundEffects.playWaveClear();
          hud.announce("LIMPIO", `+${e.points}`, "ship", 1.5);
          break;
        case "hurry":
          SoundEffects.playLock();
          hud.announce("TE ENCONTRARON", "VIENE UN CAZADOR", "threat", 1.8);
          break;
      }
    }
    world.events.length = 0;
  }

  private breakRock(rock: Rock): void {
    const size = rock.size;
    const life = 0.5 + size * 0.2;
    const speed = 90 + ROCK_RADII[size] * 1.9;
    eachEdge(rock, (x0, y0, x1, y1, kind, crease, i) => {
      // Las mallas grandes tienen demasiadas aristas para soltarlas todas.
      if (kind === EDGE_BACK || (kind === 1 && size >= 3 && (crease < 0.4 || i % 2 === 0))) return;
      this.debris.edge(x0, y0, x1, y1, rock.x, rock.y, rock.vx * 0.6, rock.vy * 0.6, speed, life, MATTER, kind === 2 ? 0.95 : 0.5);
    });
    this.debris.sparks(rock.x, rock.y, 5 + size * 6, 110 + size * 55, 0.35 + size * 0.14, MATTER, 1);
    SoundEffects.playRock(size);
    this.kick(ROCK_SHAKE[size]);
    if (size >= 3) this.glare(MATTER, size === 4 ? 0.07 : 0.018);
  }

  private breakShape(lines: readonly number[], x: number, y: number, angle: number, scale: number, vx: number, vy: number, burst: number, life: number, c: Rgb): void {
    const ca = Math.cos(angle) * scale;
    const sa = Math.sin(angle) * scale;
    for (let i = 0; i < lines.length; i += 4) {
      this.debris.edge(
        x + lines[i] * ca - lines[i + 1] * sa, y + lines[i] * sa + lines[i + 1] * ca,
        x + lines[i + 2] * ca - lines[i + 3] * sa, y + lines[i + 2] * sa + lines[i + 3] * ca,
        x, y, vx, vy, burst, life, c, 1.2,
      );
    }
  }
}
