// A small seeded random number generator (mulberry32).
// The same seed always gives the same numbers, and `position` can be saved and
// restored to continue a game exactly where it left off (ADR-0001).
// Fine for a game; not for anything that must be secret.

export class SeededRandom {
  #position: number;

  /** Takes a seed, or a position saved from an earlier generator. */
  constructor(seedOrPosition: number) {
    this.#position = seedOrPosition >>> 0;
  }

  /** Save this with the game. */
  get position(): number {
    return this.#position;
  }

  /** The next number, from 0 up to, but not including, 1. Safe to pass around on its own. */
  readonly next = (): number => {
    this.#position = (this.#position + 0x6d2b79f5) >>> 0;
    let t = this.#position;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}
