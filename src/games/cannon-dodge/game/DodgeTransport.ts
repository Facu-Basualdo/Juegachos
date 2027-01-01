/**
 * Contrato del enlace de sala de Cannon Dodge, con dos implementaciones
 * intercambiables (mismo esquema que Neon Drift):
 *
 * - [DodgeSocket](DodgeSocket.ts): el game server (namespace `/cannondodge`). Es el
 *   camino por defecto cuando hay `VITE_GAME_SERVER_URL`.
 * - [DodgeChannel](DodgeChannel.ts): broadcast efimero de Supabase. Fallback cuando
 *   no hay game server configurado.
 *
 * **La eleccion es por configuracion, nunca en runtime.** Toda la sala tiene que
 * terminar en el MISMO enlace o los piratas quedan en islas separadas sin verse. La
 * env es la misma para todos los clientes del deploy, asi que decidir por config
 * hace que todos coincidan.
 *
 * `DodgePayload` espeja `CdPos` de `server/src/protocol.ts`; por la regla de
 * decoupling no se comparte modulo entre `src/` y `server/`: si cambia, tocar los dos.
 */

/** Posicion de un pirata, que cada cliente emite varias veces por segundo. */
export interface DodgePayload {
  /** Nickname del emisor. */
  p: string;
  x: number;
  y: number;
  /** Hacia donde mira, en radianes. */
  a: number;
  /** False desde que lo hundieron (se dibuja como naufragio). */
  alive: boolean;
}

/** Enlace de sala: posiciones en vivo de los piratas. */
export interface DodgeLink {
  send(payload: DodgePayload): void;
  onPos(cb: (p: DodgePayload) => void): void;
  dispose(): void;
}
