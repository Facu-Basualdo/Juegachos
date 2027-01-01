import type { Socket } from "socket.io-client";
import type { CmInit, CmPaint, CmPos, CmShot, CmSnap, CmState, CmWhistle, Vec3 } from "./CamaleonProtocol";

export interface CamaleonHandlers {
  init(msg: CmInit): void;
  state(msg: CmState): void;
  snap(msg: CmSnap): void;
  paint(msg: CmPaint): void;
  shot(msg: CmShot): void;
  whistle(msg: CmWhistle): void;
}

/**
 * Transporte socket.io contra el namespace `/camaleon`. La lib se carga con import
 * dinamico. Al reconectar se vuelve a mandar el join y el server contesta con un
 * `cm:init` completo (mas las pinturas que a ese jugador le toca ver).
 */
export interface CamaleonJoin {
  code: string;
  nickname: string;
  roster: string[];
  round: number;
  /**
   * Numero de la partida en la que estaba esta pestana, 0 si todavia no entro a ninguna.
   * La ronda sola no alcanza para saber si vengo de un F5 o a la revancha, que tras "Volver
   * a la sala" vuelve a ser la 1 (ver `isNew` en el server).
   */
  match: number;
}

export class CamaleonSocket {
  private socket: Socket | null = null;
  private closed = false;
  private readonly serverUrl: string;
  private readonly join: CamaleonJoin;
  private readonly on: CamaleonHandlers;

  constructor(serverUrl: string, join: CamaleonJoin, on: CamaleonHandlers) {
    this.serverUrl = serverUrl;
    this.join = join;
    this.on = on;
  }

  async connect(): Promise<void> {
    const { io } = await import("socket.io-client");
    if (this.closed) return;
    const base = this.serverUrl.replace(/\/$/, "");
    const socket = io(`${base}/camaleon`, { transports: ["websocket"], reconnection: true });
    this.socket = socket;
    socket.on("connect", () => socket.emit("cm:join", this.join));
    socket.on("cm:init", (m: CmInit) => {
      this.join.match = m.match;
      this.on.init(m);
    });
    socket.on("cm:state", (m: CmState) => this.on.state(m));
    socket.on("cm:snap", (m: CmSnap) => this.on.snap(m));
    // El binario llega como ArrayBuffer.
    socket.on("cm:paint", (m: { seat: number; d: ArrayBuffer | Uint8Array }) =>
      this.on.paint({ seat: m.seat, d: m.d instanceof Uint8Array ? m.d : new Uint8Array(m.d) }),
    );
    socket.on("cm:shot", (m: CmShot) => this.on.shot(m));
    socket.on("cm:whistle", (m: CmWhistle) => this.on.whistle(m));
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  /** Se va del todo: sin esto el socket se reconecta solo y el server lo vuelve a contar. */
  close(): void {
    this.closed = true;
    this.socket?.disconnect();
  }

  sendPos(pos: CmPos): void {
    if (!this.connected) return;
    this.socket!.emit("cm:pos", {
      x: round3(pos.x),
      y: round3(pos.y),
      z: round3(pos.z),
      r: round3(pos.r),
      p: round3(pos.p),
      s: pos.s,
      m: pos.m,
    });
  }

  /** Devuelve false si no habia conexion: el que llama lo reintenta. */
  sendPaint(data: Uint8Array): boolean {
    if (!this.connected) return false;
    this.socket!.emit("cm:paint", data);
    return true;
  }

  /** Sin conexion no se guarda para despues: al volver saldria antes que el join. */
  sendReady(on: boolean): void {
    if (this.connected) this.socket!.emit("cm:ready", { on });
  }

  sendShot(o: Vec3, h: Vec3, n: Vec3, t: number): void {
    if (!this.connected) return;
    this.socket!.emit("cm:shot", { o: o.map(round3), h: h.map(round3), n: n.map(round3), t });
  }

  sendWhistle(): void {
    if (this.connected) this.socket!.emit("cm:whistle", {});
  }
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
