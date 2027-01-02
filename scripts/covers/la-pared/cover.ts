import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { Contestant, Materials } from "../../../src/games/la-pared/game/models";
import { buildFrame, buildStudio, buildWall, dropTexture, WATER_Y } from "../../../src/games/la-pared/game/studio";

/**
 * Portada de La Pared: la pared trae un agujero con los brazos al costado y el
 * concursante, que no llego, sale volando hacia la pileta con cara de susto. Otro ya
 * flota con el patito puesto y lo mira venir. Mismos modelos y estudio que el juego.
 */
await document.fonts.load("400 100px 'Lilita One'");
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(800, 800);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#1f0d3d");
scene.fog = new THREE.Fog("#33155c", 24, 60);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
camera.position.set(0.5, 0.75, 9.3);
camera.lookAt(0.05, 2.05, 0);

const env = new THREE.Scene();
env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: "#4a2378", side: THREE.BackSide })));
for (const [c, k, w, h, x, y, z] of [["#fff2e0", 9, 6, 4, -4, 6, 5], ["#ff8fd0", 5, 3, 7, 8, 1, 2], ["#ffd9a0", 3, 5, 5, -8, 0, 0], ["#8dfff4", 3, 8, 2, 0, -5, 6]] as const) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
  m.position.set(x, y, z);
  m.lookAt(0, 0, 0);
  env.add(m);
}
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture;
scene.environmentIntensity = 0.45;
scene.add(new THREE.HemisphereLight("#ffc9ec", "#3a5a9a", 1.05));
const key = new THREE.SpotLight("#fff0da", 420, 40, 0.6, 0.6, 1.6);
key.position.set(-5, 8.5, 11);
key.target.position.set(0.3, 1.8, 0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.03;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight("#ff8fd0", 2.2);
rim.position.set(6, 6, -8);
scene.add(rim);

const mats = new Materials();
const studio = buildStudio(mats, 6.2);
studio.water.material.uniforms.t.value = 7.3;
studio.screen.visible = false;
studio.sign.visible = false;
studio.crowd.forEach((c, i) => (c.position.y = i % 2 ? 0.3 : 0));
scene.add(studio.root);

// La pared, llegando torcida, con el agujero que habia que hacer.
const wall = new THREE.Group();
const foam = new THREE.Mesh(buildWall({ l: 1, r: 2, legs: 2, c: 0 }, [0.1], 6.2, 0), mats.foam);
const frame = new THREE.Mesh(buildFrame(6.2), mats.shiny);
foam.castShadow = foam.receiveShadow = frame.castShadow = true;
const light = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3), new THREE.MeshBasicMaterial({ color: "#2fe9df" }));
light.position.set(0, 1.6, -0.8);
wall.add(foam, frame, light);
wall.position.set(-0.35, 0.05, -0.4);
wall.rotation.set(0.05, 0.2, 0.045);
scene.add(wall);

const settle = (c: Contestant, s: Parameters<Contestant["animate"]>[0], turn: number) => {
  for (let i = 0; i < 160; i++) c.animate(s, turn, 0.4, 0.016);
};

// El que no llego: de frente, abierto de par en par, volando a la camara.
const flying = new Contestant(mats, 0, 1);
settle(flying, { l: 1.75, r: 1.2, open: 1, lift: 0, c: 0 }, 1);
flying.face("scared");
flying.root.position.set(0.72, 0.6, 2.7);
flying.root.rotation.set(0.35, -0.25, -0.42);
scene.add(flying.root);

// El de azul, ya en remojo.
const wet = new Contestant(mats, 1, 2);
settle(wet, { l: 1.5, r: 1.5, open: 0.4, lift: 0, c: 0.2 }, 1);
wet.face("wet");
wet.duck.visible = true;
wet.duck.position.y = 1.02;
wet.root.position.set(-1.35, WATER_Y - 0.66, 3.6);
wet.root.rotation.set(0, 0.6, 0.1);
wet.root.scale.setScalar(0.9);
scene.add(wet.root);

let seed = 5;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const drops = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dropTexture(), transparent: true, depthWrite: false }), 46);
const m4 = new THREE.Matrix4();
for (let i = 0; i < 46; i++) {
  const a = r() * Math.PI;
  const d = 0.5 + r() * 1.7;
  const s = 0.07 + r() * 0.2;
  drops.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(1.5 + Math.cos(a) * d * 1.3, WATER_Y + Math.sin(a) * d * 1.05, 4 + r()));
}
scene.add(drops);
const paper = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.6, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 54);
const q = new THREE.Quaternion();
for (let i = 0; i < 54; i++) {
  const s = 0.06 + r() * 0.07;
  q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
  paper.setMatrixAt(i, m4.compose(new THREE.Vector3((r() - 0.5) * 9, 1.2 + r() * 4.4, -1 + r() * 5), q, new THREE.Vector3(s, s, s)));
  paper.setColorAt(i, new THREE.Color(["#ffd23f", "#ff5fa2", "#ffffff", "#8a4dff"][i % 4]));
}
scene.add(paper);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(800, 800, { type: THREE.HalfFloatType, samples: 8 }));
composer.setSize(800, 800);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(800, 800), 0.09, 0.4, 1.15));
composer.addPass(new OutputPass());
composer.render();
composer.render();
(window as unknown as { __ready: boolean }).__ready = true;
