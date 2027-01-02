import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "../../../shared/supabase";
import type { FlipMessage } from "./wire";

/** Backoff entre intentos de rearmar un canal que el server cerro (ms). */
const RETRY_BASE_MS = 700;
const RETRY_MAX_MS = 5000;

/**
 * Canal efimero por sala y ronda (broadcast puro, sin DB). La reconexion sigue el
 * patron de `src/shared/room/channel.ts`, NO el de InkChannel / DodgeChannel:
 *
 * - CHANNEL_ERROR / TIMED_OUT: realtime-js vuelve a unir el canal solo. Aca se baja
 *   `ready` y nada mas; desarmarlo en ese momento lo termina cerrando del todo.
 * - CLOSED que no pedimos: ahi si se rearma, con backoff y esperando a que el viejo
 *   salga de la lista (`supabase.channel()` devuelve el existente mientras tanto).
 * - `send` solo sale con el canal unido: si no, cada mensaje seria un POST.
 */
export class FlipChannel {
  private readonly topic: string;
  private readonly onMessage: (m: FlipMessage) => void;
  private channel: RealtimeChannel | null = null;
  private closed: RealtimeChannel | null = null;
  private ready = false;
  private retries = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(code: string, round: number, onMessage: (m: FlipMessage) => void) {
    this.topic = `patas-arriba:${code}:${round}`;
    this.onMessage = onMessage;
    this.open();
  }

  private open(): void {
    const supabase = getSupabase();
    if (!supabase || this.disposed) return;
    const channel = supabase.channel(this.topic, { config: { broadcast: { self: false } } });
    if (channel === this.closed) {
      this.scheduleReopen();
      return;
    }
    this.closed = null;
    this.channel = channel;
    channel.on("broadcast", { event: "flip" }, ({ payload }) => {
      if (isFlipMessage(payload)) this.onMessage(payload);
    });
    channel.subscribe((status) => {
      if (this.disposed || channel !== this.channel) return;
      if (status === "SUBSCRIBED") {
        this.ready = true;
        this.retries = 0;
        return;
      }
      this.ready = false;
      if (status === "CLOSED") {
        this.closed = channel;
        this.channel = null;
        this.scheduleReopen();
      }
    });
  }

  private scheduleReopen(): void {
    if (this.disposed || this.timer !== null) return;
    const delay = Math.min(RETRY_BASE_MS * 2 ** this.retries, RETRY_MAX_MS);
    this.retries++;
    this.timer = setTimeout(() => {
      this.timer = null;
      const supabase = getSupabase();
      if (!supabase || this.disposed) return;
      const removal = this.closed ? supabase.removeChannel(this.closed) : Promise.resolve("ok");
      void removal.catch(() => "error").then(() => this.open());
    }, delay);
  }

  /** False si el canal no esta unido: el Outbox lo vuelve a intentar. */
  send(m: FlipMessage): boolean {
    if (!this.channel || !this.ready) return false;
    void this.channel.send({ type: "broadcast", event: "flip", payload: m });
    return true;
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer !== null) clearTimeout(this.timer);
    const supabase = getSupabase();
    if (supabase && this.channel) void supabase.removeChannel(this.channel);
    this.channel = null;
    this.ready = false;
  }
}

/** Lo que llega lo escribio otro cliente: se valida lo justo para no romper nada. */
function isFlipMessage(v: unknown): v is FlipMessage {
  if (!v || typeof v !== "object") return false;
  const m = v as Partial<FlipMessage>;
  return (
    typeof m.p === "string" &&
    Number.isInteger(m.r) &&
    Number.isInteger(m.n) &&
    Number.isInteger(m.c) &&
    Number.isInteger(m.d) &&
    (m.n as number) >= 0 &&
    (m.n as number) < 1_000_000 &&
    Array.isArray(m.f) &&
    m.f.length <= (m.c as number) &&
    m.f.length < 5000 &&
    m.f.every((x) => Number.isInteger(x) && x > 0)
  );
}
