// The 8 ways to look at a board: turned and mirrored. The score favors the top left
// corner, so the solver picks the view that suits the board, then turns its answer back.

import type { Direction, GameState } from "../rules";
import { packRow, powerAt } from "../rules/tables";

export interface View {
  readonly state: GameState;
  /** Turns a direction in this view into the same move on the real board. */
  toBoard(direction: Direction): Direction;
}

type Rows = GameState["rows"];
type Swap = Record<Direction, Direction>;

const SIDEWAYS: Swap = { left: "right", right: "left", up: "up", down: "down" };
const UPSIDE_DOWN: Swap = { left: "left", right: "right", up: "down", down: "up" };
const ROWS_AS_COLUMNS: Swap = { left: "up", up: "left", right: "down", down: "right" };

export function allViews(state: GameState): View[] {
  const views: View[] = [];
  for (const swapped of [false, true]) {
    for (const mirrored of [false, true]) {
      for (const flipped of [false, true]) {
        let rows = state.rows;
        if (swapped) rows = columnsOf(rows);
        if (mirrored) rows = rows.map(reverseRow) as unknown as Rows;
        if (flipped) rows = [rows[3], rows[2], rows[1], rows[0]];

        views.push({
          state: { rows, score: state.score },
          // The same steps, undone in the opposite order.
          toBoard(direction) {
            if (flipped) direction = UPSIDE_DOWN[direction];
            if (mirrored) direction = SIDEWAYS[direction];
            if (swapped) direction = ROWS_AS_COLUMNS[direction];
            return direction;
          },
        });
      }
    }
  }
  return views;
}

function reverseRow(row: number): number {
  return packRow(powerAt(row, 3), powerAt(row, 2), powerAt(row, 1), powerAt(row, 0));
}

function columnsOf([a, b, c, d]: Rows): Rows {
  const column = (i: number) => packRow(powerAt(a, i), powerAt(b, i), powerAt(c, i), powerAt(d, i));
  return [column(0), column(1), column(2), column(3)];
}
