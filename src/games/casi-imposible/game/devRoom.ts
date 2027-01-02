import type { RoomMode } from "../../../shared/room/roomMode";

/** Lo unico de la sala que usa Casi Imposible. */
export type RoomLink = Pick<RoomMode, "code" | "me" | "players" | "round" | "deadline" | "reportScore" | "broadcastLive" | "onLive">;

/**
 * Sala falsa SOLO para desarrollo: `?dev=NICK&roster=A,B,C&code=TEST`, una pestaña por
 * nickname. Los mensajes en vivo van por `BroadcastChannel` entre pestañas del mismo
 * navegador, sin Supabase. En el build devuelve siempre null y Vite lo elimina.
 */
export function devRoom(onStart: () => void): RoomLink | null {
  if (!import.meta.env.DEV) return null;
  const params = new URLSearchParams(window.location.search);
  const me = params.get("dev");
  if (!me) return null;
  const roster = (params.get("roster") ?? me).split(",").filter(Boolean);
  const code = params.get("code") ?? "DEVTEST";
  const bus = new BroadcastChannel(`casi-imposible-dev-${code}`);
  type Live = Parameters<RoomMode["broadcastLive"]>[0];
  const cbs: ((player: string, data: Live) => void)[] = [];
  bus.onmessage = (e: MessageEvent<{ player: string; data: Live }>) => {
    if (e.data.player !== me) for (const cb of cbs) cb(e.data.player, e.data.data);
  };
  window.setTimeout(onStart, 800);
  return {
    code,
    me,
    players: () => roster,
    round: () => Number(params.get("round") ?? 1),
    deadline: () => null,
    reportScore: (score) => {
      console.info(`[casi-imposible dev] ${me} reporta ${score}`);
      (window as unknown as { __ciScore?: number }).__ciScore = score;
    },
    broadcastLive: (data) => bus.postMessage({ player: me, data }),
    onLive: (cb) => cbs.push(cb),
  };
}
