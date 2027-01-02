import type { RoomMode } from "../../../shared/room/roomMode";

/** Lo unico de la sala que usa La Pared. */
export type RoomLink = Pick<RoomMode, "code" | "me" | "players" | "round" | "reportScore" | "broadcastLive" | "onLive" | "deadline" | "presentPlayers">;

type Data = Record<string, number | string | boolean>;

/**
 * Sala falsa SOLO para desarrollo: `?dev=NICK&roster=A,B,C&code=TEST`, una pestaña por
 * nickname. Los mensajes viajan por un `BroadcastChannel`. `&lag=300` demora cada
 * mensaje entre la mitad y el doble de esos ms y `&loss=0.2` pierde uno de cada cinco.
 * Arranca sola al segundo (como el `onStart` de RoomMode) y el puntaje reportado queda
 * en `window.__report`. En el build `import.meta.env.DEV` es false y esto desaparece.
 */
export function devRoom(onStart: () => void): RoomLink | null {
  if (!import.meta.env.DEV) return null;
  const params = new URLSearchParams(window.location.search);
  const me = params.get("dev");
  if (!me) return null;
  const roster = (params.get("roster") ?? me).split(",").filter(Boolean);
  const code = params.get("code") ?? "DEVTEST";
  const lag = Number(params.get("lag") ?? 0);
  const loss = Number(params.get("loss") ?? 0);
  const round = Number(params.get("round") ?? 1);
  const bus = new BroadcastChannel(`la-pared-dev-${code}`);
  const cbs: ((player: string, data: Data) => void)[] = [];
  bus.onmessage = (e: MessageEvent) => {
    const msg = e.data as { player: string; data: Data };
    if (!msg?.player || msg.player === me || Math.random() < loss) return;
    const deliver = () => cbs.forEach((cb) => cb(msg.player, msg.data));
    if (lag > 0) window.setTimeout(deliver, lag * (0.5 + Math.random() * 1.5));
    else deliver();
  };
  window.setTimeout(onStart, 1000);
  return {
    code,
    me,
    players: () => roster,
    presentPlayers: () => roster,
    round: () => round,
    reportScore: (score: number) => {
      console.info(`[la-pared dev] ${me} reporta ${score}`);
      (window as unknown as { __report?: number }).__report = score;
    },
    broadcastLive: (data) => bus.postMessage({ player: me, data }),
    onLive: (cb) => cbs.push(cb),
    deadline: () => null,
  };
}
