import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FLOOR_SPACING } from "../constants";
import { expEase } from "../ease";
import { Backdrop } from "./Backdrop";
import { CameraRig } from "./CameraRig";
import { THEMES, type Theme } from "./themes";
import { Toys } from "./Toys";

const SUN_OFFSET = new THREE.Vector3(3.4, 9, 6.2);

/** Renderer, luces, cielo y camara: el decorado, sin nada de la partida. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly rig = new CameraRig();
  /** Color del pilar, ya mezclado entre nivel y nivel. */
  readonly pillarColor = new THREE.Color(THEMES[0].pillar);

  private readonly renderer: THREE.WebGLRenderer;
  private readonly backdrop = new Backdrop(THEMES[0]);
  private readonly toys = new Toys();
  private readonly sun = new THREE.DirectionalLight(0xfff3e0, 2.1);
  private readonly pillarTarget = new THREE.Color(THEMES[0].pillar);

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Neutral respeta los colores de la caja: ACES los lavaria.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    container.appendChild(this.renderer.domElement);

    // Reflejos de un estudio blanco generado por codigo: el brillo ancho del vinilo.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    room.dispose();
    pmrem.dispose();

    this.scene.fog = this.backdrop.fog;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9c4, 0.85));

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 34;
    sun.shadow.camera.left = -4.5;
    sun.shadow.camera.right = 4.5;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.radius = 5;
    sun.shadow.intensity = 0.55;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target, this.backdrop.object, this.toys.object);
    this.toys.setTheme(THEMES[0]);

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  setTheme(theme: Theme, instant = false): void {
    this.backdrop.setTheme(theme, instant);
    this.toys.setTheme(theme);
    this.pillarTarget.setHex(theme.pillar);
    if (instant) this.pillarColor.copy(this.pillarTarget);
  }

  /** Dibuja el cuadro con la pelota en `ballY`. */
  render(dt: number, ballY: number): void {
    const { rig, sun } = this;
    rig.update(dt, ballY);
    const aspect = rig.camera.aspect;
    this.backdrop.update(dt, rig.y, aspect);
    this.toys.update(dt, rig.y);
    this.pillarColor.lerp(this.pillarTarget, expEase(3, dt));

    // El sol baja de a pisos enteros: siguiendo a la camara, el borde de las sombras hierve.
    const y = Math.round(rig.y / FLOOR_SPACING) * FLOOR_SPACING - FLOOR_SPACING;
    sun.target.position.set(0, y, 0);
    sun.position.copy(SUN_OFFSET).multiplyScalar(1.5);
    sun.position.y += y;

    this.renderer.render(this.scene, rig.camera);
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height);
    this.rig.resize(width, height);
    this.backdrop.fog.near = this.rig.distance + 2;
    this.backdrop.fog.far = this.rig.distance + 24;
  }
}
