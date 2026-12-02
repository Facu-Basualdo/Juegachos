import type { Socket } from "socket.io-client";
import type { DodgeLink, DodgePayload } from "./DodgeTransport";

/**
 * Transporte socket.io contra el namespace `/cannondodge` del game server (relay
 * puro, ver `server/src/games/cannondodge.ts`). Se carga con import dinamico, asi no
 * pesa en solitario.
 *
 * Reemplaza al broadcast de Supabase ([DodgeChannel](DodgeChannel.ts)) cuando hay
 * game server configurado: sin tope de mensajes/s (una sala llena rozaba el de
 * Realtime y los piratas desaparecian), reconexion de fabrica, y al reconectar el
 * server reenvia la ultima posicion de cada uno.
 */
export class DodgeSocket implements DodgeLink {
  private socket: Socket | null = null;
  private readonly cbs: Array<(p: DodgePayload) => void> = [];
  private disposed = false;

  private readonly serverUrl: string;
  private readonly code: string;
  private readonly nickname: string;
  private readonly roster: string[];
  private readonly round: number;

  constructor(serverUrl: string, code: string, nickname: string, roster: string[], round: number) {
    this.serverUrl = serverUrl;
    this.code = code;
    this.nickname = nickname;
    this.roster = roster;
    this.round = round;
  }

  async connect(): Promise<void> {
    const { io } = await import("socket.io-client");
    if (this.disposed) return;
    const base = this.serverUrl.replace(/\/$/, "");
    const socket = io(`${base}/cannondodge`, {
      transports: ["websocket"],
      reconnection: true,
    });
    this.socket = socket;

    // Tambien en cada reconexion: el server vuelve a mandar donde esta cada pirata.
    socket.on("connect", () => {
      socket.emit("cd:join", {
        code: this.code,
        nickname: this.nickname,
        roster: this.roster,
        round: this.round,
      });
    });

    socket.on("cd:pos", (p: DodgePayload) => {
      for (const cb of this.cbs) cb(p);
    });
  }

  send(payload: DodgePayload): void {
    // El `p` lo estampa el server con el nickname del socket; no se manda.
    if (!this.socket?.connected) return;
    const { p: _p, ...pos } = payload;
    this.socket.emit("cd:pos", pos);
  }

  onPos(cb: (p: DodgePayload) => void): void {
    this.cbs.push(cb);
  }

  dispose(): void {
    this.disposed = true;
    this.socket?.disconnect();
    this.socket = null;
  }
}
