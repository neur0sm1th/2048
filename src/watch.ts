// Watch mode: the solver plays a game of its own. The player's game and best score
// are never touched (PRD-0001 Amendment 2), because this game is saved nowhere.

import { Game, type Turn } from "./game";
import type { SolverClient } from "./solver/client";
import type { Store } from "./storage";

/** Time between moves, in milliseconds. */
export const SPEEDS = { slow: 700, medium: 280, fast: 90 } as const;
export type Speed = keyof typeof SPEEDS;

const forgetful: Store = { read: () => null, write: () => {} };

export class Watch {
  readonly game: Game;
  speed: Speed;
  readonly #solver: SolverClient;
  readonly #onTurn: (turn: Turn) => void;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(solver: SolverClient, newSeed: () => number, speed: Speed, onTurn: (turn: Turn) => void) {
    this.#solver = solver;
    this.#onTurn = onTurn;
    this.speed = speed;
    this.game = new Game(forgetful, newSeed);
    this.#wait();
  }

  stop(): void {
    clearTimeout(this.#timer);
    this.#solver.cancel();
  }

  #wait(): void {
    this.#timer = setTimeout(() => this.#playTurn(), SPEEDS[this.speed]);
  }

  #playTurn(): void {
    this.#solver.ask(this.game.state, (direction) => {
      const turn = direction && this.game.play(direction);
      if (turn) this.#onTurn(turn);
      if (!this.game.isOver) this.#wait(); // also tries again if the solver failed
    });
  }
}
