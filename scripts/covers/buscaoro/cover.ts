import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { glowTexture, smokeTexture } from "../../../src/games/buscaoro/game/geo";
import { Kit, Miner } from "../../../src/games/buscaoro/game/models";
import { buildCloud, buildGround, buildHills, buildWall, skyMaterial, wallMaterial } from "../../../src/games/buscaoro/game/world";

/**
 * Portada de Buscaoro: el carpincho tira de la soga con todo y un pepon mas grande que
 * el revienta el pasto, con el topo ladron colgado arriba. Abajo, en la tierra, la mecha
 * de un barril ya esta prendida. Mismos modelos, materiales y cielo que el juego.
 */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(800, 800);
renderer.shadowMap.enabled = true;
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
camera.position.set(-0.6, 0.5, 15.4);
camera.lookAt(0.1, 0.55, 0);

function environment(walls: string, power: number): THREE.Texture {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: walls, side: THREE.BackSide })));
  for (const [c, k, w, h, x, y, z] of [["#fff0c8", 9, 6, 4, -5, 6, 5], ["#ffb050", 4, 3, 8, 8, 1, 4], ["#8a6bff", 3, 4, 6, -8, -2, 3], ["#ffcf90", 2.5, 9, 1.6, 0, -5, 7]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k * power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture;
}
scene.environment = environment("#3a2050", 1);
scene.environmentIntensity = 0.45;
const kit = new Kit(environment("#1c0a18", 1.3));

// Luces: sol bajo de contra que recorta, relleno frio y un golpe calido desde el pozo.
scene.add(new THREE.HemisphereLight("#a99cff", "#3a1c34", 0.85));
const key = new THREE.DirectionalLight("#fff0d8", 1.7);
key.position.set(-5, 6, 10);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.04;
for (const [k, v] of [["left", -8], ["right", 8], ["top", 8], ["bottom", -8]] as const) key.shadow.camera[k] = v;
scene.add(key);
const rim = new THREE.DirectionalLight("#ff9a4a", 3.4);
rim.position.set(7, 6, -9);
scene.add(rim);
const cool = new THREE.DirectionalLight("#7f8cff", 1.5);
cool.position.set(-9, 1, -4);
scene.add(cool);

// Cielo, cerros y suelo.
const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), skyMaterial());
sky.position.set(0, 18, -60);
sky.material.uniforms.aspect.value = 1.5;
sky.material.uniforms.sun.value.set(0.545, 0.33);
sky.material.uniforms.time.value = 6;
scene.add(sky);
for (const h of buildHills(20)) scene.add(h);
const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffd9c2", emissive: "#e07a5a", emissiveIntensity: 0.25, roughness: 1 });
for (const [x, y, s, k] of [[-9, 9.4, 1.3, 20], [12, 11.5, 1.4, 26], [-15, 13.5, 1.6, 29]] as const) {
  const c = new THREE.Mesh(buildCloud(k), cloudMat);
  c.position.set(x, y, -26);
  c.scale.setScalar(s);
  scene.add(c);
}
const HX = 1.75;
const { ground, blades } = buildGround(22);
const soil = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
soil.receiveShadow = true;
soil.position.x = blades.position.x = HX;
scene.add(soil, blades);
const wm = wallMaterial();
wm.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.02)];
const wall = new THREE.Mesh(buildWall(0, 20, 9, [{ x: 0, y: 0.6, w: 3.4, h: 3 }], -4, 12), wm);
wall.position.set(HX, 0, -0.1);
wall.receiveShadow = true;
scene.add(wall);

const cast = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0): T => {
  o.position.set(x, y, z);
  o.scale.setScalar(s);
  o.rotation.set(rx, ry, rz);
  scene.add(o);
  return o;
};

// El pepon saliendo de la tierra, con el gancho mordido y el topo agarrado.
const PX = HX + 0.15;
const PY = 0.35;
cast(kit.item("pepon", 1), PX, PY, 0.4, 2.05, 0.15, 0.4, 0.3);
const hook = cast(kit.hook(), PX - 1.25, PY + 1.75, 0.95, 2.1, 0, 0, 0.95);
hook.traverse((o) => {
  if (o.name.startsWith("claw")) o.rotation.z = 0.3;
});
cast(kit.item("topo", 0), PX + 0.75, PY + 2.45, 0.7, 1.12, 0, -0.45, -0.32);

// El carpincho, tirando para atras con los dientes afuera.
const miner = new Miner(kit, "#e2402c", true);
miner.pose("happy", 0, 0.75, 0.05);
cast(miner.root, -2.25, 0.02, 0.5, 1.95, 0, 0.42, 0.2);
const arms = miner as unknown as { armL: THREE.Group; armR: THREE.Group };
arms.armL.rotation.set(-1.5, 0.15, 0.62);
arms.armR.rotation.set(-1.45, 0.1, 0.5);
scene.updateMatrixWorld(true);
const hand = arms.armR.localToWorld(new THREE.Vector3(0, -0.52, 0.05));
const back = arms.armL.localToWorld(new THREE.Vector3(0, -0.52, 0.05));
const eye = hook.localToWorld(new THREE.Vector3(0, 0.2, 0));
const ropeMat = new THREE.MeshStandardMaterial({ color: "#f3d69e", roughness: 0.85 });
const tube = (pts: THREE.Vector3[], r: number) => {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 9), ropeMat);
  m.castShadow = true;
  scene.add(m);
};
tube([eye, hand.clone().lerp(eye, 0.5), hand, back, back.clone().add(new THREE.Vector3(-0.7, -0.5, 0.2)), back.clone().add(new THREE.Vector3(-0.9, -1.5, 0.3)), back.clone().add(new THREE.Vector3(-1.6, -1.95, 0.4))], 0.075);

// En la tierra: barril con la mecha prendida, diamante y pepitas.
cast(kit.item("barril", 0), -3.05, -1.35, 0.95, 0.72, 0.1, 0.3, 0.3);
cast(kit.item("diamante", 0), -1.35, -1.25, 0.9, 0.46, 0, 0.3, 0.2);
cast(kit.item("hueso", 0), 4.35, -1.15, 0.9, 0.5, 0, 0.2, 0.6);

const tex = glowTexture();
const smoke = smokeTexture();
const sprite = (map: THREE.Texture, x: number, y: number, z: number, s: number, c: string, k: number, add: boolean, rot = 0) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(c).multiplyScalar(k), blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: add ? 1 : 0.75, rotation: rot, depthWrite: false, transparent: true }));
  sp.position.set(x, y, z);
  sp.scale.setScalar(s);
  scene.add(sp);
};
sprite(tex, PX, PY, -1.6, 9.5, "#ffb347", 0.55, true);
sprite(tex, -3.27, -0.62, 1.4, 1.5, "#ff9a2e", 1.2, true);
sprite(tex, -3.27, -0.62, 1.5, 0.5, "#fff2c0", 1.4, true);
const lamp = miner.lamp.getWorldPosition(new THREE.Vector3());
sprite(tex, lamp.x, lamp.y, lamp.z + 0.2, 2, "#ffe2a0", 0.55, true);
for (const [x, y, s, r] of [[-0.35, -0.1, 1.7, 0], [3.9, -0.05, 1.8, 2], [0.1, -0.5, 1.4, 4], [3.5, -0.5, 1.5, 1]] as const) sprite(smoke, x, y, 1.5, s, "#c98a6a", 0.8, false, r);

// Tierra y oro volando del pozo.
let seed = 11;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const spray = (n: number, mat: THREE.Material, min: number, max: number, detail: number) => {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, detail), mat, n);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.02 + r() * 0.96);
    const d = 2.25 + r() * 1.9;
    const s = min + r() * (max - min);
    q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0));
    m4.compose(new THREE.Vector3(PX + Math.cos(a) * d * 0.95, PY - 0.3 + Math.sin(a) * d, 0.6 + r() * 1.6), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m4);
  }
  mesh.castShadow = true;
  scene.add(mesh);
};
spray(26, new THREE.MeshStandardMaterial({ color: "#7a3f3a", roughness: 0.95, flatShading: true }), 0.05, 0.16, 0);
spray(24, kit.gold, 0.05, 0.13, 1);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(800, 800, { type: THREE.HalfFloatType, samples: 8 }));
composer.setSize(800, 800);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(800, 800), 0.16, 0.45, 1.3));
composer.addPass(new OutputPass());
composer.render();
composer.render();
(window as unknown as { __ready: boolean }).__ready = true;
