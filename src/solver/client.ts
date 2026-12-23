// The page's side of the solver: starts the worker the first time it's needed, and
// ignores answers about a board that has since changed (ADR-0003).

import type { Direction, GameState } from "../rules";

export interface Question {
  id: number;
  state: GameState;
}

export interface Answer {
  id: number;
  direction: Direction | null;
}

/** The parts of a Worker the client uses, so the tests can stand in for one. */
export interface SolverWorker {
  postMessage(question: Question): void;
  onmessage: ((event: MessageEvent<Answer>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

const startWorker = (): SolverWorker =>
  new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "solver" });

export class SolverClient {
  readonly #start: () => SolverWorker;
  #worker: SolverWorker | null = null;
  #latestId = 0;
  #onAnswer: ((direction: Direction | null) => void) | null = null;

  constructor(start = startWorker) {
    this.#start = start;
  }

  /**
   * Asks for the best move. The answer is null if the solver couldn't give one.
   * Asking again, or cancelling, drops any question still waiting.
   */
  ask(state: GameState, onAnswer: (direction: Direction | null) => void): void {
    this.cancel();
    this.#onAnswer = onAnswer;
    this.#worker ??= this.#connect();
    this.#worker.postMessage({ id: this.#latestId, state });
  }

  cancel(): void {
    this.#latestId++;
    this.#onAnswer = null;
  }

  #connect(): SolverWorker {
    const worker = this.#start();
    worker.onmessage = ({ data }) => {
      if (data.id === this.#latestId) this.#finish(data.direction);
    };
    worker.onerror = () => {
      this.#worker = null; // try a new one next time
      this.#finish(null);
    };
    return worker;
  }

  #finish(direction: Direction | null): void {
    const onAnswer = this.#onAnswer;
    this.#onAnswer = null;
    onAnswer?.(direction);
  }
}
