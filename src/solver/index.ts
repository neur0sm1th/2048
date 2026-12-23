// The 2048 solver (ADR-0003): expectimax, which takes turns with chance.
// On the player's turn it takes the best move. On the game's turn it can't choose,
// so it averages every place a new tile might land.
// Pure, like the rules: the same board always gets the same answer.

import { DIRECTIONS, emptyCells, move, placeTile, type Direction, type GameState } from "../rules";
import { scoreBoard } from "./score";
import { allViews } from "./views";

/** How many of its own moves the solver looks ahead. 1 is greedy: it only compares the next move. */
export const DEFAULT_DEPTH = 3;

const CHANCE_OF_TWO = 0.9;
const CHANCE_OF_FOUR = 0.1;

/** Outcomes less likely than this are scored as they stand, not searched further. */
const TOO_UNLIKELY = 0.002;

/** A board with no moves left is worth nothing. Every other board scores above zero. */
const STUCK = 0;

/** Average scores already worked out in this search, by board and moves left. */
type Seen = Map<string, number>;

/** The move the solver would make, or null when the game is over. */
export function chooseMove(state: GameState, depth = DEFAULT_DEPTH): Direction | null {
  // Look at the board from whichever side suits it, so the solver builds on the
  // player's own corner.
  const view = allViews(state).reduce((best, next) =>
    scoreBoard(next.state) > scoreBoard(best.state) ? next : best,
  );

  const seen: Seen = new Map();
  let bestMove: Direction | null = null;
  let bestScore = -Infinity;
  for (const direction of DIRECTIONS) {
    const moved = move(view.state, direction);
    if (moved === view.state) continue;
    const score = scoreAfterMove(moved, depth, 1, seen);
    if (score > bestScore) {
      bestScore = score;
      bestMove = direction;
    }
  }
  return bestMove && view.toBoard(bestMove);
}

/** Scores the board a move leaves behind, counting that move as one of the `depth`. */
function scoreAfterMove(moved: GameState, depth: number, chance: number, seen: Seen): number {
  return depth <= 1 ? scoreBoard(moved) : averageSpawn(moved, depth - 1, chance, seen);
}

/** The player's turn: the score of the best move. */
function bestMoveScore(state: GameState, depth: number, chance: number, seen: Seen): number {
  let best = STUCK;
  for (const direction of DIRECTIONS) {
    const moved = move(state, direction);
    if (moved !== state) best = Math.max(best, scoreAfterMove(moved, depth, chance, seen));
  }
  return best;
}

/** The game's turn: the average over every new tile, by how likely each one is. */
function averageSpawn(state: GameState, depth: number, chance: number, seen: Seen): number {
  if (chance < TOO_UNLIKELY) return scoreBoard(state);

  const key = `${depth}:${state.rows.join()}`;
  const known = seen.get(key);
  if (known !== undefined) return known;

  const cells = emptyCells(state);
  const chanceOfCell = chance / cells.length;
  let total = 0;
  for (const cell of cells) {
    total +=
      CHANCE_OF_TWO * bestMoveScore(placeTile(state, cell, 2), depth, chanceOfCell * CHANCE_OF_TWO, seen) +
      CHANCE_OF_FOUR * bestMoveScore(placeTile(state, cell, 4), depth, chanceOfCell * CHANCE_OF_FOUR, seen);
  }

  const average = total / cells.length;
  seen.set(key, average);
  return average;
}
