// How good a board looks to the solver (ADR-0003). Higher is better.
//
// Each tile counts for its value times a weight for its cell. The weights are
// highest in the top left corner and fall along a path that snakes back and forth:
//
//   15 → 14 → 13 → 12
//                    ↓
//    8 ←  9 ← 10 ← 11
//    ↓
//    7 →  6 →  5 →  4
//                    ↓
//    0 ←  1 ←  2 ←  3
//
// So the best boards keep the largest tile in a corner and the rest in order behind it.
// Empty cells add a bonus, because room to move is what keeps a game alive.

import type { GameState } from "../rules";
import { ROW_COUNT, powerAt } from "../rules/tables";

const PATH = [
  [15, 14, 13, 12],
  [8, 9, 10, 11],
  [7, 6, 5, 4],
  [0, 1, 2, 3],
];

// First guesses that beat the PRD's target. Phase 3 is for tuning them.
const WEIGHT_PER_STEP = 2 ** 0.9;
const EMPTY_BONUS = 200;

/** The score of every possible row, worked out once for each of the four places it can be. */
const rowScores = PATH.map((steps) => {
  const weights = steps.map((step) => WEIGHT_PER_STEP ** step);
  const scores = new Float64Array(ROW_COUNT);
  for (let row = 0; row < ROW_COUNT; row++) {
    for (let column = 0; column < 4; column++) {
      const power = powerAt(row, column);
      scores[row] += power === 0 ? EMPTY_BONUS : 2 ** power * weights[column];
    }
  }
  return scores;
});

export function scoreBoard({ rows }: GameState): number {
  return rowScores[0][rows[0]] + rowScores[1][rows[1]] + rowScores[2][rows[2]] + rowScores[3][rows[3]];
}
