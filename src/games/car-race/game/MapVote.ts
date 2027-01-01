import type { RaceLink } from "./RaceTransport";

/** Duracion de la votacion de circuito en sala. */
const VOTE_MS = 12000;
/** Gracia extra del no-host antes de decidir por su cuenta si el host no anuncia. */
const FALLBACK_MS = 3500;

/**
 * Votacion de circuito de una ronda de sala. El anfitrion cierra (todos votaron o se
 * acabo el tiempo) y anuncia; el resto aplica el anuncio. Si el anuncio no llega, cada
 * uno recalcula el mismo ganador: los votos y el desempate por seed son los mismos.
 */
export class MapVote {
  private readonly votes = new Map<string, number>();
  private readonly tracks: number;
  private readonly me: string;
  private readonly isHost: boolean;
  private readonly players: number;
  private readonly seed: number;
  private readonly fallback: number;
  private readonly onDecided: (idx: number) => void;
  /** Votacion en pantalla (los votos ajenos pueden llegar antes). */
  private open = false;
  private decided = false;
  private endsAt = 0;
  link: RaceLink | null = null;
  mine: number | null = null;

  constructor(opts: {
    tracks: number;
    me: string;
    isHost: boolean;
    players: number;
    seed: number;
    /** Circuito si nadie vota. */
    fallback: number;
    onDecided: (idx: number) => void;
  }) {
    this.tracks = opts.tracks;
    this.me = opts.me;
    this.isHost = opts.isHost;
    this.players = opts.players;
    this.seed = opts.seed;
    this.fallback = opts.fallback;
    this.onDecided = opts.onDecided;
  }

  start(): void {
    this.open = true;
    this.endsAt = performance.now() + VOTE_MS;
    // Un anuncio que llego antes de abrir (entre tarde) vale igual.
    if (this.announced !== null) this.settle(this.announced);
  }

  /** La carrera ya estaba corriendo (F5): no hay nada que votar. */
  skip(): void {
    this.decided = true;
  }

  cast(idx: number): void {
    if (!this.open || this.decided) return;
    this.mine = idx;
    this.votes.set(this.me, idx);
    this.link?.sendVote({ p: this.me, m: idx });
  }

  receive(player: string, idx: number): void {
    if (player === this.me || !this.valid(idx)) return;
    this.votes.set(player, idx);
  }

  private announced: number | null = null;
  announce(idx: number): void {
    if (this.decided || !this.valid(idx)) return;
    if (this.open) this.settle(idx);
    else this.announced = idx;
  }

  /** Una vez por cuadro mientras se vota. */
  tick(): void {
    if (!this.open || this.decided) return;
    const now = performance.now();
    if (this.isHost) {
      if (this.votes.size < this.players && now < this.endsAt) return;
      const winner = this.winner();
      this.link?.sendMap({ m: winner });
      this.settle(winner);
    } else if (now >= this.endsAt + FALLBACK_MS) {
      this.settle(this.winner());
    }
  }

  counts(): number[] {
    const counts = new Array<number>(this.tracks).fill(0);
    for (const idx of this.votes.values()) counts[idx]++;
    return counts;
  }

  get secondsLeft(): number {
    return Math.max(0, Math.ceil((this.endsAt - performance.now()) / 1000));
  }

  private valid(idx: number): boolean {
    return Number.isInteger(idx) && idx >= 0 && idx < this.tracks;
  }

  /** Mas votos; empate al azar por seed; sin votos, el circuito de la seed. */
  private winner(): number {
    const counts = this.counts();
    const max = Math.max(...counts);
    if (max === 0) return this.fallback;
    const tied: number[] = [];
    counts.forEach((c, i) => {
      if (c === max) tied.push(i);
    });
    return tied[this.seed % tied.length];
  }

  private settle(idx: number): void {
    this.decided = true;
    this.open = false;
    this.onDecided(idx);
  }
}
