import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ORBIT_RADIUS } from "../constants";
import type { Run } from "../course/Run";
import { Atmosphere } from "./Atmosphere";
import { Ball } from "./Ball";
import { CameraRig } from "./CameraRig";
import { GateField } from "./GateField";
import { OrbField } from "./OrbField";
import { Sparks } from "./Sparks";
import { Trail } from "./Trail";
import { Tunnel } from "./Tunnel";
import { zoneAt } from "./zones";

/** Cuadros que se promedian antes de decidir si hay que bajar la calidad. */
const PROBE_FRAMES = 90;
const SLOW_FRAME = 1 / 42;

/** Todo lo que se dibuja. Lee una `Run` y no decide nada del juego. */
export class Stage {
  readonly sparks = new Sparks();
  readonly rig: CameraRig;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly atmosphere = new Atmosphere();
  private readonly tunnel: Tunnel;
  private readonly gates: GateField;
  private readonly orbs: OrbField;
  private readonly ball = new Ball();
  private readonly trail = new Trail();
  private readonly container: HTMLElement;
  private time = 0;
  private zone = -1;
  private ballVisible = true;
  private pixelRatio = Math.min(window.devicePixelRatio, 2);
  private quality = 2;
  private probeTime = 0;
  private probeCount = 0;

  constructor(container: HTMLElement, calm: boolean) {
    this.container = container;
    this.rig = new CameraRig(calm);
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(this.renderer.domElement);

    const scene = new THREE.Scene();
    this.tunnel = new Tunnel(this.atmosphere);
    this.gates = new GateField(this.atmosphere);
    this.orbs = new OrbField(this.atmosphere);
    scene.add(this.tunnel.mesh, this.gates.mesh, this.orbs.group, this.trail.mesh, this.ball.object, this.sparks.points);

    // MSAA en el destino del composer: los filos de los discos son geometria. Con el doble de
    // pixeles (celulares) alcanza con la mitad de las muestras.
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.pixelRatio > 1.5 ? 2 : 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(scene, this.rig.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.5, 0.8);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  /** Arranca un recorrido nuevo: nada del anterior queda en pantalla. */
  reset(): void {
    this.trail.reset();
    this.gates.fatal = -1;
    this.ballVisible = true;
  }

  /** La esfera se hace anicos contra el disco `gate`. */
  shatter(run: Run, gate: number): void {
    this.ballVisible = false;
    this.gates.fatal = gate;
    this.rig.hit();
    const zone = zoneAt(run.zone);
    this.burstAt(run.angle, zone.lip, 46, 13, 0.5, 0.9);
    this.burstAt(run.angle, zone.glow, 30, 8, 0.36, 1.1);
  }

  burstAt(angle: number, color: string, count: number, speed: number, size: number, life: number): void {
    this.sparks.burst(ORBIT_RADIUS * Math.sin(angle), -ORBIT_RADIUS * Math.cos(angle), 0, color, count, speed, size, life);
  }

  render(run: Run, steer: number, dt: number): void {
    this.time += dt;
    if (run.zone !== this.zone) {
      this.zone = run.zone;
      const zone = zoneAt(run.zone);
      this.ball.setColors(zone.glow, zone.ink);
      this.trail.setColor(zone.glow);
    }
    this.atmosphere.update(this.time, run.travel, run.course.zones);
    this.rig.update(run, steer, dt);
    this.tunnel.update(run, this.ballVisible, dt);
    this.gates.update(run);
    this.orbs.update(run, this.time);
    this.ball.object.visible = this.ballVisible;
    this.trail.mesh.visible = this.ballVisible;
    if (this.ballVisible) {
      this.ball.update(run, steer, dt);
      this.trail.update(run);
    }
    this.sparks.update(dt);
    this.composer.render(dt);
  }

  /** Si el equipo no llega a ~42 fps, primero baja la resolucion y despues saca el resplandor. */
  probe(dt: number): void {
    if (this.quality === 0 || document.hidden) return;
    this.probeTime += dt;
    if (++this.probeCount < PROBE_FRAMES) return;
    if (this.probeTime / this.probeCount > SLOW_FRAME) {
      this.quality--;
      if (this.quality === 1) this.pixelRatio = Math.min(this.pixelRatio, 1.25);
      else this.bloom.enabled = false;
      this.resize();
    }
    this.probeTime = 0;
    this.probeCount = 0;
  }

  private resize(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.rig.resize(width, height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(width, height);
    const w = width * this.pixelRatio;
    const h = height * this.pixelRatio;
    this.bloom.setSize(w / 2, h / 2);
    this.atmosphere.setViewport(w, h, (h / 2) * this.rig.skyUnit, this.rig.z);
    this.sparks.setPixels(h / 2 / this.rig.tan);
  }
}
