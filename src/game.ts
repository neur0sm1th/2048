// One player's game: the current board, the best score, and saving both.
// The rules themselves live in src/rules, and nothing here touches the page.

import { SeededRandom } from "./random";
import {
  canMove,
  emptyCells,
  fromTiles,
  hasWon,
  move,
  newGame,
  spawn,
  tileAt,
  traceMove,
  type Cell,
  type Direction,
  type GameState,
  type TileMove,
} from "./rules";
import type { Store } from "./storage";

const GAME_KEY = "2048.game";
const BEST_KEY = "2048.best";

interface SavedGame {
  version: 1;
  tiles: number[][];
  score: number;
  /** Where the random numbers had got to, so the next tile is the same after a reload. */
  random: number;
}

/** Everything the display needs to animate one turn. */
export interface Turn {
  moves: TileMove[];
  spawned: Cell;
}

export class Game {
  readonly #store: Store;
  readonly #newSeed: () => number;
  #random: SeededRandom;
  #state: GameState;
  #best: number;

  /** Continues the saved game if there is one; otherwise starts a new one. */
  constructor(store: Store, newSeed: () => number) {
    this.#store = store;
    this.#newSeed = newSeed;

    const saved = loadGame(store);
    this.#random = saved?.random ?? new SeededRandom(newSeed());
    this.#state = saved?.state ?? newGame(this.#random.next);
    this.#best = Math.max(loadBest(store), this.#state.score);
    this.#save();
  }

  get state(): GameState {
    return this.#state;
  }
  get best(): number {
    return this.#best;
  }
  get isWon(): boolean {
    return hasWon(this.#state);
  }
  get isOver(): boolean {
    return !canMove(this.#state);
  }

  /** Plays one turn. Returns null when the move wouldn't change the board. */
  play(direction: Direction): Turn | null {
    const before = this.#state;
    const moved = move(before, direction);
    if (moved === before) return null;

    const after = spawn(moved, this.#random.next);
    const spawned = emptyCells(moved).find(({ row, column }) => tileAt(after, row, column) !== 0)!;

    this.#state = after;
    this.#best = Math.max(this.#best, after.score);
    this.#save();
    return { moves: traceMove(before, direction), spawned };
  }

  startOver(): void {
    this.#random = new SeededRandom(this.#newSeed());
    this.#state = newGame(this.#random.next);
    this.#save();
  }

  #save(): void {
    const saved: SavedGame = {
      version: 1,
      tiles: [0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((column) => tileAt(this.#state, row, column))),
      score: this.#state.score,
      random: this.#random.position,
    };
    this.#store.write(GAME_KEY, JSON.stringify(saved));
    this.#store.write(BEST_KEY, String(this.#best));
  }
}

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function loadBest(store: Store): number {
  const best = Number(store.read(BEST_KEY) ?? 0);
  return isCount(best) ? best : 0;
}

/** Reads the saved game, or returns null if it's missing or damaged. */
function loadGame(store: Store): { state: GameState; random: SeededRandom } | null {
  try {
    const saved = JSON.parse(store.read(GAME_KEY) ?? "null") as SavedGame | null;
    if (saved?.version !== 1 || !isCount(saved.score) || !isCount(saved.random)) return null;
    const state = fromTiles(saved.tiles, saved.score);
    if (emptyCells(state).length === 16) return null;
    return { state, random: new SeededRandom(saved.random) };
  } catch {
    return null;
  }
}
