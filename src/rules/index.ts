// 2048 rules engine (ADR-0001).
// Pure: no DOM, no Node APIs, no clock, no randomness of its own.
// Functions return new state and never change the state they are given.
// Random numbers always come from the caller.

import { MAX_POWER, packRow, powerAt, slideLeft, slidePoints, slideRight, traceRowLeft } from "./tables";

export type Direction = "up" | "down" | "left" | "right";
export const DIRECTIONS: readonly Direction[] = Object.freeze(["up", "down", "left", "right"]);

/** Returns a number from 0 up to, but not including, 1, like Math.random. */
export type RandomSource = () => number;

type Rows = readonly [number, number, number, number];

export interface GameState {
  /** The board, packed. Read it with tileAt, not directly. */
  readonly rows: Rows;
  readonly score: number;
}

export interface Cell {
  /** 0 at the top. */
  readonly row: number;
  /** 0 on the left. */
  readonly column: number;
}

/** Where one tile went during a move, for the display to animate. */
export interface TileMove {
  readonly from: Cell;
  readonly to: Cell;
  /** The tile's number before the move. */
  readonly value: number;
  /** True for both tiles of a merging pair. They share the same `to` cell. */
  readonly merges: boolean;
}

/** Thrown when a caller asks for something the rules don't allow. */
export class RulesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RulesError";
  }
}

const WINNING_POWER = 11; // 2 to the 11th is 2048
const CHANCE_OF_TWO = 0.9;

/** Starts a game with two tiles. */
export function newGame(random: RandomSource): GameState {
  const empty: GameState = { rows: [0, 0, 0, 0], score: 0 };
  return spawn(spawn(empty, random), random);
}

/**
 * Slides and merges the tiles. Returns the very same state object when nothing
 * would change, so `move(state, direction) === state` means the move doesn't count.
 * It doesn't add the new tile: call spawn for that.
 */
export function move(state: GameState, direction: Direction): GameState {
  const vertical = direction === "up" || direction === "down";
  const table = direction === "left" || direction === "up" ? slideLeft : slideRight;
  const [a, b, c, d] = vertical ? transpose(state.rows) : state.rows;

  const slid: Rows = [table[a], table[b], table[c], table[d]];
  if (slid[0] === a && slid[1] === b && slid[2] === c && slid[3] === d) return state;

  return {
    rows: vertical ? transpose(slid) : slid,
    score: state.score + slidePoints[a] + slidePoints[b] + slidePoints[c] + slidePoints[d],
  };
}

/** Adds one tile to a random empty cell: a 2 nine times out of ten, otherwise a 4. */
export function spawn(state: GameState, random: RandomSource): GameState {
  const empty = emptyCells(state);
  if (empty.length === 0) throw new RulesError("There is no empty cell for a new tile.");

  const cell = empty[Math.floor(random() * empty.length)];
  const value = random() < CHANCE_OF_TWO ? 2 : 4;
  return placeTile(state, cell, value);
}

/** Puts a 2 or a 4 in a chosen empty cell. The solver uses this to try each possible spawn. */
export function placeTile(state: GameState, cell: Cell, value: 2 | 4): GameState {
  if (tileAt(state, cell.row, cell.column) !== 0) throw new RulesError("That cell already has a tile.");
  const rows: [number, number, number, number] = [...state.rows];
  rows[cell.row] |= (value === 2 ? 1 : 2) << (12 - cell.column * 4);
  return { rows, score: state.score };
}

/** True if any move would change the board. When this is false, the game is over. */
export function canMove(state: GameState): boolean {
  return DIRECTIONS.some((direction) => move(state, direction) !== state);
}

/** True once a 2048 tile, or a larger one, is on the board. */
export function hasWon(state: GameState): boolean {
  return state.rows.some((row) => [0, 1, 2, 3].some((column) => powerAt(row, column) >= WINNING_POWER));
}

/** The largest number on the board. */
export function largestTile(state: GameState): number {
  return 2 ** Math.max(...state.rows.flatMap((row) => [0, 1, 2, 3].map((column) => powerAt(row, column))));
}

/** The number on a tile, or 0 for an empty cell. */
export function tileAt(state: GameState, row: number, column: number): number {
  checkCell(row, column);
  const power = powerAt(state.rows[row], column);
  return power === 0 ? 0 : 2 ** power;
}

export function emptyCells(state: GameState): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      if (powerAt(state.rows[row], column) === 0) cells.push({ row, column });
    }
  }
  return cells;
}

/**
 * Says where every tile goes during a move, including tiles that stay put.
 * For the display only: move is the fast path, and the tests check that the two agree.
 */
export function traceMove(state: GameState, direction: Direction): TileMove[] {
  const vertical = direction === "up" || direction === "down";
  const reversed = direction === "right" || direction === "down";
  const lines = vertical ? transpose(state.rows) : state.rows;

  // Turn "column in a line that slides left" back into a cell on the real board.
  const toCell = (line: number, position: number): Cell => {
    const along = reversed ? 3 - position : position;
    return vertical ? { row: along, column: line } : { row: line, column: along };
  };

  return lines.flatMap((packed, line) => {
    const leftward = reversed
      ? packRow(powerAt(packed, 3), powerAt(packed, 2), powerAt(packed, 1), powerAt(packed, 0))
      : packed;
    return traceRowLeft(leftward).map(({ from, to, power, merges }) => ({
      from: toCell(line, from),
      to: toCell(line, to),
      value: 2 ** power,
      merges,
    }));
  });
}

/** Builds a state from ordinary numbers, top row first. For tests and saved games. */
export function fromTiles(tiles: readonly (readonly number[])[], score = 0): GameState {
  if (tiles.length !== 4 || tiles.some((row) => row.length !== 4)) {
    throw new RulesError("A board needs four rows of four tiles.");
  }
  const [a, b, c, d] = tiles.map((row) => {
    const [w, x, y, z] = row.map(toPower);
    return packRow(w, x, y, z);
  });
  return { rows: [a, b, c, d], score };
}

function toPower(value: number): number {
  if (value === 0) return 0;
  const power = Math.log2(value);
  if (!Number.isInteger(power) || power < 1 || power > MAX_POWER) {
    throw new RulesError(`Invalid tile: ${value}.`);
  }
  return power;
}

function checkCell(row: number, column: number): void {
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 3;
  if (!valid(row) || !valid(column)) throw new RulesError(`No such cell: row ${row}, column ${column}.`);
}

/** Turns columns into rows, so up and down can use the left and right tables. */
function transpose([a, b, c, d]: Rows): Rows {
  return [
    (a & 0xf000) | ((b & 0xf000) >>> 4) | ((c & 0xf000) >>> 8) | ((d & 0xf000) >>> 12),
    ((a & 0x0f00) << 4) | (b & 0x0f00) | ((c & 0x0f00) >>> 4) | ((d & 0x0f00) >>> 8),
    ((a & 0x00f0) << 8) | ((b & 0x00f0) << 4) | (c & 0x00f0) | ((d & 0x00f0) >>> 4),
    ((a & 0x000f) << 12) | ((b & 0x000f) << 8) | ((c & 0x000f) << 4) | (d & 0x000f),
  ];
}
