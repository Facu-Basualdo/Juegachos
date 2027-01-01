import * as THREE from "three";
import { MAPS } from "./maps";
import { World } from "./World";

/** Las letras de los carteles se pintan en canvas: sin la fuente cargada salen en Arial. */
const FONT_WAIT_MS = 2500;

/**
 * Arma los escenarios. Cada uno cuesta unas decimas de segundo de CPU (bastante mas en un
 * celu), asi que se hace cuando no se nota: el primero durante el cartel de rol y el que
 * sigue mientras se mira la tabla de la tanda. La luz (un WebP) se baja antes.
 */
export class MapLoader {
  private readonly anisotropy: number;
  private readonly worlds = new Map<string, Promise<World>>();
  private readonly lights = new Map<string, Promise<THREE.Texture | null>>();

  constructor(anisotropy: number) {
    this.anisotropy = anisotropy;
  }

  load(id: string): Promise<World> {
    let world = this.worlds.get(id);
    if (!world) {
      world = this.build(id);
      this.worlds.set(id, world);
    }
    return world;
  }

  private async build(id: string): Promise<World> {
    const map = (MAPS[id] ?? MAPS.casa).build();
    const [light] = await Promise.all([this.light(id, map.layoutHash), fonts()]);
    return new World(map, light, this.anisotropy);
  }

  /**
   * El nombre lleva la huella del reparto (`layoutHash`): si el mapa cambio y nadie lo
   * volvio a hornear, el archivo no existe y se juega con luz plana en vez de con las
   * sombras corridas. `npx tsx scripts/camaleon/bake.ts --check` avisa antes.
   */
  private light(id: string, hash: number): Promise<THREE.Texture | null> {
    const url = `/camaleon/${id}-${hash}.webp`;
    let light = this.lights.get(url);
    if (!light) {
      light = new THREE.TextureLoader().loadAsync(url).then(
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.flipY = false;
          t.channel = 1;
          t.generateMipmaps = false;
          t.minFilter = THREE.LinearFilter;
          t.anisotropy = 4;
          return t;
        },
        () => {
          console.warn(`[camaleon] falta la luz horneada ${url}: se juega con luz plana`);
          return null;
        },
      );
      this.lights.set(url, light);
    }
    return light;
  }

  /** Suelta la memoria de un escenario que ya se jugo. */
  drop(id: string): void {
    const world = this.worlds.get(id);
    this.worlds.delete(id);
    this.lights.clear();
    void world?.then((w) => w.dispose());
  }
}

let ready: Promise<unknown> | null = null;

function fonts(): Promise<unknown> {
  ready ??= Promise.race([
    Promise.all([document.fonts.load('20px "Lilita One"'), document.fonts.load('600 20px "Archivo"')]),
    new Promise((r) => window.setTimeout(r, FONT_WAIT_MS)),
  ]).catch(() => undefined);
  return ready;
}
