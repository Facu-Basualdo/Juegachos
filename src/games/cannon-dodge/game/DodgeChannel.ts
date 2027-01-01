import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "../../../shared/supabase";
import type { DodgeLink, DodgePayload } from "./DodgeTransport";

export type { DodgePayload } from "./DodgeTransport";

/** Backoff entre intentos de rearmar un canal que el server cerro (ms). */
const RETRY_BASE_MS = 700;
const RETRY_MAX_MS = 5000;

/**
 * Fallback sin game server: canal efimero de Supabase por sala+ronda, puro
 * broadcast (sin DB) de la posicion de cada pirata, separado del RoomChannel para
 * que el trafico de alta frecuencia no se mezcle con el sync de la sala.
 *
 * Sigue el patron de `src/shared/room/channel.ts` (ver "Canales efimeros" en el
 * CLAUDE.md raiz). Antes rearmaba el canal ante CHANNEL_ERROR / TIMED_OUT, y eso
 * era justamente lo que hacia desaparecer a todos a mitad de la ronda:
 * `supabase.channel(topic)` devuelve el canal existente mientras no termine de
 * sacarse, asi que el "canal nuevo" era el mismo objeto, `subscribe()` no hacia
 * nada y el `removeChannel` pendiente terminaba cerrandolo para siempre. Ahora:
 *
 * - CHANNEL_ERROR / TIMED_OUT: solo se deja de emitir. realtime-js lo vuelve a unir
 *   solo cuando el socket reconecta (llega otro SUBSCRIBED).
 * - CLOSED que no provocamos: ahi si se rearma, esperando a que el viejo haya
 *   salido de la lista.
 */
export class DodgeChannel implements DodgeLink {
  private readonly code: string;
  private readonly round: number;
  private channel: RealtimeChannel | null = null;
  /** Canal que el server cerro, mientras se rearma: el nuevo no puede ser este objeto. */
  private closedChannel: RealtimeChannel | null = null;
  private readonly cbs: Array<(p: DodgePayload) => void> = [];
  /** True solo mientras el canal esta unido y puede empujar por el websocket. */
  private ready = false;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(code: string, round: number) {
    this.code = code;
    this.round = round;
    if (!getSupabase()) return;
    this.open();
    window.addEventListener("online", this.onOnline);
  }

  /** Volvio la red: pedirle al socket que reconecte ya, sin esperar su backoff. */
  private readonly onOnline = (): void => {
    if (this.disposed) return;
    const supabase = getSupabase();
    try {
      if (supabase && !supabase.realtime.isConnected()) supabase.realtime.connect();
    } catch {
      // Reconecta solo igual, con su backoff.
    }
  };

  private open(): void {
    const supabase = getSupabase();
    if (!supabase || this.disposed) return;

    const channel = supabase.channel(`dodge:${this.code}:${this.round}`, {
      config: { broadcast: { self: false } },
    });
    // Todavia esta en la lista el canal cerrado: suscribirlo no haria nada y le
    // duplicaria los handlers. Se reintenta mas tarde.
    if (channel === this.closedChannel) {
      this.scheduleRecreate();
      return;
    }
    this.closedChannel = null;
    this.channel = channel;

    channel.on("broadcast", { event: "pos" }, ({ payload }) => {
      for (const cb of this.cbs) cb(payload as DodgePayload);
    });
    channel.subscribe((status) => {
      if (this.disposed || channel !== this.channel) return;
      if (status === "SUBSCRIBED") {
        this.ready = true;
        this.retries = 0;
        return;
      }
      // Caido: no emitir (un send() sobre un canal caido cae al fallback REST, un
      // POST por envio). CHANNEL_ERROR / TIMED_OUT se reunen solos.
      this.ready = false;
      if (status === "CLOSED") {
        this.closedChannel = channel;
        this.channel = null;
        this.scheduleRecreate();
      }
    });
  }

  /** Rearma un canal que el server cerro, con backoff. */
  private scheduleRecreate(): void {
    if (this.disposed || this.retryTimer !== null) return;
    const delay = Math.min(RETRY_BASE_MS * 2 ** this.retries, RETRY_MAX_MS);
    this.retries += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      const supabase = getSupabase();
      const closed = this.closedChannel;
      if (!supabase || this.disposed) return;
      // Sacarlo de la lista antes de pedir otro (channel() devuelve el existente).
      const removal = closed ? supabase.removeChannel(closed) : Promise.resolve("ok");
      void removal.catch(() => "error").then(() => this.open());
    }, delay);
  }

  send(payload: DodgePayload): void {
    if (!this.channel || !this.ready) return;
    void this.channel.send({ type: "broadcast", event: "pos", payload });
  }

  onPos(cb: (p: DodgePayload) => void): void {
    this.cbs.push(cb);
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener("online", this.onOnline);
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const channel = this.channel;
    this.channel = null;
    this.ready = false;
    const supabase = getSupabase();
    if (supabase && channel) void supabase.removeChannel(channel);
  }
}
