import * as THREE from "three";
import { Body, poseData } from "./Body";
import { POSES } from "./poses";

const SIZE = 100;
/** Madera oscura: sobre la cartulina crema, el blanco del maniqui no se ve. */
const WOOD = "#6d4029";
/** Desde donde se dibuja cada pose: adelante y un poco de costado, o de mas arriba si esta en el piso. */
const VIEW: Record<string, [yaw: number, pitch: number]> = {
  siesta: [1.15, 0.5],
  zocalo: [0.25, 0.42],
  mesita: [1.1, 0.24],
  sentado: [0.95, 0.22],
  bolita: [0.95, 0.18],
};

/** Los iconos de las poses son el propio maniqui, dibujado una vez al cargar. */
export function poseIcons(renderer: THREE.WebGLRenderer): ImageData[] {
  const body = new Body();
  body.paint.fill(WOOD);
  const scene = new THREE.Scene();
  scene.add(body.group);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  camera.rotation.order = "YXZ";
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);

  const out = POSES.map((pose, id) => {
    body.setPose(id, true);
    body.place(0, 0, 0, 0);
    const [yaw, pitch] = VIEW[pose.id] ?? [0.32, 0.08];
    camera.rotation.set(-pitch, yaw, 0);
    camera.position.set(0, 0, 5).applyEuler(camera.rotation);
    camera.updateMatrixWorld();
    // Encuadre: la caja de sus bolitas de choque, vista desde esa camara.
    const inv = camera.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const p = poseData(id).probes;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 4) {
      v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(inv);
      box.expandByPoint(v.clone().addScalar(p[i + 3] + 0.03));
      box.expandByPoint(v.addScalar(-p[i + 3] - 0.03));
    }
    const c = box.getCenter(new THREE.Vector3());
    const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * 1.06;
    camera.left = c.x - half;
    camera.right = c.x + half;
    camera.bottom = c.y - half;
    camera.top = c.y + half;
    camera.updateProjectionMatrix();
    // En cada vuelta: leer los pixeles deja enlazado el bufer sin antialias.
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    return read(renderer, target);
  });

  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  target.dispose();
  body.dispose();
  return out;
}

/** El target queda en espacio lineal y con el alfa multiplicado: se deshacen las dos cosas. */
function read(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget): ImageData {
  const px = new Uint8Array(SIZE * SIZE * 4);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
  const img = new ImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = ((SIZE - 1 - y) * SIZE + x) * 4;
      const o = (y * SIZE + x) * 4;
      const a = px[i + 3] / 255;
      if (a === 0) continue;
      for (let k = 0; k < 3; k++) img.data[o + k] = Math.pow(Math.min(1, px[i + k] / 255 / a), 1 / 2.2) * 255;
      img.data[o + 3] = px[i + 3];
    }
  }
  return img;
}
