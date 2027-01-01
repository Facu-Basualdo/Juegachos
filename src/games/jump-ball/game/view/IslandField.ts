import * as THREE from "three";
import { VIEW_AHEAD, VIEW_BEHIND } from "../constants";
import { tileX, type Row, type Tile } from "../course.types";
import type { Run } from "../Run";
import { Halos } from "./Halos";
import {
  gemGeometry,
  islandGeometry,
  linkGeometry,
  mushroomGeometry,
  postGeometry,
  raftGeometry,
  ropeGeometry,
  slabGeometry,
  thornGeometry,
} from "./pieces";
import { Batch } from "./worldMaterial";

const ISLAND_LOOKS = 4;
/** Las islas del fondo terminan de subir de las nubes en estos metros. */
const RISE = 26;
const FALL_SHOWN = 1.5;

/**
 * Dibuja las filas vivas del recorrido. Cada cuadro vuelca lo que se ve en unas pocas
 * mallas instanciadas: no hay objetos por isla que crear, reciclar ni sincronizar.
 */
export class IslandField {
  readonly object = new THREE.Group();
  private readonly islands: Batch[] = [];
  private readonly mushrooms: Batch;
  private readonly slabs: Batch[] = [];
  private readonly links: Batch;
  private readonly rafts: Batch;
  private readonly ropes: Batch;
  private readonly posts: Batch;
  private readonly thorns: Batch;
  private readonly gems: Batch;
  private readonly all: Batch[];
  private readonly halos = new Halos(64);

  constructor(material: THREE.Material, shiny: THREE.Material) {
    for (let i = 0; i < ISLAND_LOOKS; i++) this.islands.push(new Batch(islandGeometry(100 + i * 17), material, 48));
    for (let i = 0; i < 2; i++) this.slabs.push(new Batch(slabGeometry(60 + i * 9), material, 32));
    this.mushrooms = new Batch(mushroomGeometry(), shiny, 16);
    this.links = new Batch(linkGeometry(), material, 32);
    this.rafts = new Batch(raftGeometry(), material, 16);
    this.ropes = new Batch(ropeGeometry(), material, 16);
    this.posts = new Batch(postGeometry(), material, 32);
    this.thorns = new Batch(thornGeometry(), shiny, 32);
    this.gems = new Batch(gemGeometry(), shiny, 64);
    this.all = [
      ...this.islands,
      ...this.slabs,
      this.mushrooms,
      this.links,
      this.rafts,
      this.ropes,
      this.posts,
      this.thorns,
      this.gems,
    ];
    for (const b of this.all) this.object.add(b.mesh);
    this.object.add(this.halos.mesh);
  }

  /** `distance` es la de la camara: durante la caida sigue un poco mas que la partida. */
  update(run: Run, distance: number, time: number): void {
    for (const b of this.all) b.begin();
    this.halos.begin();
    const rows = run.course.rows;
    for (let i = 0; i < rows.length; i++) {
      const ahead = rows[i].z - distance;
      if (ahead < -VIEW_BEHIND) continue;
      if (ahead > VIEW_AHEAD) break;
      const k = Math.min(1, (VIEW_AHEAD - ahead) / RISE);
      const sink = (1 - k) * (1 - k) * -11;
      this.drawRow(rows[i], rows[i + 1], run.elapsed, -ahead, sink, time);
    }
    for (const b of this.all) b.end();
    this.halos.end();
  }

  private drawRow(row: Row, next: Row | undefined, now: number, z: number, sink: number, time: number): void {
    for (const tile of row.tiles) {
      const x = tileX(tile, now);
      const since = tile.landedAt >= 0 ? now - tile.landedAt : 99;
      const dip = since < 1.2 ? -0.34 * Math.exp(-since * 6) * Math.sin(since * 17) : 0;
      const flash = Math.exp(-since * 7);
      const fallen = tile.brokenAt >= 0 ? now - tile.brokenAt + 0.001 : 0;
      if (fallen > FALL_SHOWN) continue;
      const y = sink + dip;
      const h = tile.half;
      switch (tile.kind) {
        case "isla": {
          const look = Math.floor(tile.look * 997) % ISLAND_LOOKS;
          this.islands[look].put(x, y, z, h, 0.9 + 0.3 * tile.look, 0.84 + 0.16 * h, tile.look < 0.5 ? 0 : Math.PI, flash, 0, tile.look);
          break;
        }
        case "hongo": {
          const squash = since < 1.2 ? 0.5 * Math.exp(-since * 6) * Math.cos(since * 24) : 0;
          this.mushrooms.put(x, sink - squash * 0.35, z, h * (1 + squash * 0.25), 1 - squash, h * (1 + squash * 0.25), tile.look * 6, flash, 0, tile.look);
          break;
        }
        case "laja":
          this.slabs[tile.look < 0.5 ? 0 : 1].put(x, fallen ? sink : y, z, h, 1, 1, 0, flash * 0.5, fallen, tile.look);
          if (next) this.drawLink(tile, row, next, now, z, sink);
          break;
        case "balsa":
          this.rafts.put(x, y + Math.sin(time * 2 + tile.look * 9) * 0.03, z, h, 1, 1, 0, flash, 0, tile.look);
          this.ropes.put(tile.x, sink - 0.3, z, tile.amp + h + 0.35, 1, 1);
          this.posts.put(tile.x - tile.amp - h - 0.35, sink - 0.28, z, 1, 1, 1, 0, 0, 0, 0.2);
          this.posts.put(tile.x + tile.amp + h + 0.35, sink - 0.28, z, 1, 1, 1, 0, 0, 0, 0.7);
          break;
        case "zarza":
          this.thorns.put(x, sink, z, h, 1, 0.95, 0, 0, 0, tile.look);
          break;
      }
    }
    for (const gem of row.gems) {
      if (gem.taken || (gem.tile && gem.tile.brokenAt >= 0)) continue;
      const x = gem.tile ? tileX(gem.tile, now) : gem.x;
      // Las del aire estan entre dos filas: se ubican por el segundo en que se cruzan.
      const gz = gem.tile ? z : z + (row.t - gem.t) * 16;
      const y = gem.y + sink + Math.sin(time * 3 + row.index + gem.t * 5) * 0.07;
      this.gems.put(x, y, gz, 1, 1, 1, time * 2.4 + row.index, 0, 0, 0);
      this.halos.put(x, y, gz, 1.5, 0.3, 0.95, 0.95, 0.5);
    }
  }

  private drawLink(tile: Tile, row: Row, next: Row, now: number, z: number, sink: number): void {
    for (const b of next.tiles) {
      if (b.column !== tile.column) continue;
      const fallen = b.brokenAt >= 0 ? now - b.brokenAt + 0.001 : 0;
      if (fallen > FALL_SHOWN) continue;
      const gap = next.z - row.z;
      this.links.put((tile.x + b.x) / 2, sink, z - gap / 2, 1, 1, Math.max(1, (gap - 2.5) * 0.9), 0, 0, fallen, tile.look);
    }
  }
}
