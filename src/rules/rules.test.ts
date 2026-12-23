import { describe, expect, it } from "vitest";
import {
  DIRECTIONS,
  RulesError,
  canMove,
  emptyCells,
  fromTiles,
  hasWon,
  largestTile,
  move,
  newGame,
  placeTile,
  spawn,
  tileAt,
  traceMove,
  type GameState,
} from ".";
import { SeededRandom } from "../random";
import { ROW_COUNT, powerAt, slideLeft, slidePoints, slideRight } from "./tables";

const tilesOf = (state: GameState) =>
  [0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((column) => tileAt(state, row, column)));

const E = [0, 0, 0, 0];
/** One row of tiles on an otherwise empty board, moved left. */
const left = (...row: number[]) => {
  const after = move(fromTiles([row, E, E, E]), "left");
  return { row: tilesOf(after)[0], score: after.score };
};

/**
 * The slide rule written a second time, in the plainest way: drop the gaps, merge
 * neighbors from the near side, and fill with empty cells. It shares no code with
 * the engine, so a mistake would have to be made twice to go unnoticed.
 */
function plainSlideLeft(row: number[]): { row: number[]; points: number } {
  const tiles = row.filter((tile) => tile !== 0);
  const result: number[] = [];
  let points = 0;
  while (tiles.length > 0) {
    const tile = tiles.shift()!;
    if (tiles[0] === tile && tile !== 32768) {
      tiles.shift();
      result.push(tile * 2);
      points += tile * 2;
    } else {
      result.push(tile);
    }
  }
  while (result.length < 4) result.push(0);
  return { row: result, points };
}

const unpack = (row: number) =>
  [0, 1, 2, 3].map((column) => powerAt(row, column)).map((power) => (power === 0 ? 0 : 2 ** power));

describe("sliding and merging", () => {
  it("slides tiles across empty cells", () => {
    expect(left(0, 0, 0, 2)).toEqual({ row: [2, 0, 0, 0], score: 0 });
    expect(left(0, 2, 0, 4)).toEqual({ row: [2, 4, 0, 0], score: 0 });
  });

  it("merges a matching pair and scores the new tile", () => {
    expect(left(2, 0, 0, 2)).toEqual({ row: [4, 0, 0, 0], score: 4 });
  });

  it("merges a tile only once per move", () => {
    expect(left(2, 2, 2, 2)).toEqual({ row: [4, 4, 0, 0], score: 8 });
    expect(left(4, 2, 2, 0)).toEqual({ row: [4, 4, 0, 0], score: 4 });
  });

  it("merges first on the side the tiles move toward", () => {
    expect(left(2, 2, 2, 0)).toEqual({ row: [4, 2, 0, 0], score: 4 });
    const right = move(fromTiles([[0, 2, 2, 2], E, E, E]), "right");
    expect(tilesOf(right)[0]).toEqual([0, 0, 2, 4]);
  });

  it("doesn't merge past a different tile", () => {
    expect(left(2, 4, 2, 0)).toEqual({ row: [2, 4, 2, 0], score: 0 });
  });

  it("doesn't merge two 32,768 tiles", () => {
    expect(left(32768, 32768, 0, 0)).toEqual({ row: [32768, 32768, 0, 0], score: 0 });
  });

  it("moves the board in all four directions", () => {
    const start = fromTiles([
      [2, 0, 0, 2],
      [0, 4, 0, 0],
      [0, 0, 8, 0],
      [2, 0, 0, 16],
    ]);
    expect(tilesOf(move(start, "left"))).toEqual([[4, 0, 0, 0], [4, 0, 0, 0], [8, 0, 0, 0], [2, 16, 0, 0]]);
    expect(tilesOf(move(start, "right"))).toEqual([[0, 0, 0, 4], [0, 0, 0, 4], [0, 0, 0, 8], [0, 0, 2, 16]]);
    expect(tilesOf(move(start, "up"))).toEqual([[4, 4, 8, 2], [0, 0, 0, 16], E, E]);
    expect(tilesOf(move(start, "down"))).toEqual([E, E, [0, 0, 0, 2], [4, 4, 8, 16]]);
  });

  it("returns the same state when nothing changes, and never edits the one it was given", () => {
    const state = Object.freeze(fromTiles([[2, 4, 0, 0], E, E, E]));
    Object.freeze(state.rows);
    expect(move(state, "left")).toBe(state);
    expect(move(state, "right")).not.toBe(state);
    expect(tilesOf(state)[0]).toEqual([2, 4, 0, 0]);
  });
});

describe("move tables", () => {
  it("match the plain rule for all 65,536 rows, both ways", () => {
    const wrong: string[] = [];
    for (let row = 0; row < ROW_COUNT; row++) {
      const tiles = unpack(row);
      const toLeft = plainSlideLeft(tiles);
      const toRight = plainSlideLeft([...tiles].reverse());
      const ok =
        unpack(slideLeft[row]).join() === toLeft.row.join() &&
        unpack(slideRight[row]).join() === toRight.row.reverse().join() &&
        slidePoints[row] === toLeft.points &&
        slidePoints[row] === toRight.points;
      if (!ok) wrong.push(tiles.join());
    }
    expect(wrong).toEqual([]);
  });
});

describe("new tiles", () => {
  it("starts a game with two tiles, each a 2 or a 4", () => {
    for (let seed = 0; seed < 200; seed++) {
      const tiles = tilesOf(newGame(new SeededRandom(seed).next)).flat().filter((tile) => tile !== 0);
      expect(tiles).toHaveLength(2);
      expect(tiles.every((tile) => tile === 2 || tile === 4)).toBe(true);
    }
  });

  it("adds a 2 about nine times out of ten, in any empty cell", () => {
    const random = new SeededRandom(1).next;
    const start = fromTiles([[8, 0, 0, 0], E, E, E]);
    const cells = new Map<string, number>();
    let twos = 0;
    for (let i = 0; i < 30_000; i++) {
      const after = tilesOf(spawn(start, random)).flat();
      const index = after.findIndex((tile, at) => at > 0 && tile !== 0);
      if (after[index] === 2) twos++;
      cells.set(String(index), (cells.get(String(index)) ?? 0) + 1);
    }
    expect(twos / 30_000).toBeCloseTo(0.9, 1);
    expect(cells.size).toBe(15);
    for (const count of cells.values()) expect(Math.abs(count - 2000)).toBeLessThan(250);
  });

  it("refuses to add a tile where there is no room", () => {
    const full = fromTiles([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
    expect(() => spawn(full, () => 0)).toThrow(RulesError);
    expect(() => placeTile(full, { row: 0, column: 0 }, 2)).toThrow(RulesError);
  });
});

describe("winning and losing", () => {
  it("finds the largest tile", () => {
    expect(largestTile(fromTiles([[2, 4, 0, 0], E, [0, 512, 8, 0], E]))).toBe(512);
  });

  it("wins at 2048 and stays won with larger tiles", () => {
    expect(hasWon(fromTiles([[1024, 1024, 0, 0], E, E, E]))).toBe(false);
    expect(hasWon(fromTiles([E, E, [0, 0, 2048, 0], E]))).toBe(true);
    expect(hasWon(fromTiles([E, E, E, [0, 0, 0, 4096]]))).toBe(true);
  });

  it("ends when the board is full and nothing matches", () => {
    expect(canMove(fromTiles([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]))).toBe(false);
  });

  it("continues on a full board that still has a match, across or down", () => {
    expect(canMove(fromTiles([[2, 2, 8, 4], [4, 8, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]))).toBe(true);
    expect(canMove(fromTiles([[2, 4, 2, 4], [2, 8, 4, 2], [8, 4, 2, 4], [4, 2, 4, 2]]))).toBe(true);
  });
});

describe("reading and building boards", () => {
  it("rejects bad tiles, bad shapes, and cells off the board", () => {
    expect(() => fromTiles([[3, 0, 0, 0], E, E, E])).toThrow(RulesError);
    expect(() => fromTiles([[1, 0, 0, 0], E, E, E])).toThrow(RulesError);
    expect(() => fromTiles([[65536, 0, 0, 0], E, E, E])).toThrow(RulesError);
    expect(() => fromTiles([E, E, E])).toThrow(RulesError);
    expect(() => tileAt(fromTiles([E, E, E, E]), 4, 0)).toThrow(RulesError);
  });
});

describe("whole games played at random", () => {
  /** Plays until no move is left, calling check before each move is applied. */
  function playOut(seed: number, check?: (state: GameState) => void): GameState {
    const random = new SeededRandom(seed);
    const choose = new SeededRandom(seed + 1_000_000);
    let state = newGame(random.next);
    while (canMove(state)) {
      check?.(state);
      const legal = DIRECTIONS.filter((direction) => move(state, direction) !== state);
      state = spawn(move(state, legal[Math.floor(choose.next() * legal.length)]), random.next);
    }
    return state;
  }

  it("replays exactly from the same seed and moves", () => {
    expect(playOut(42)).toEqual(playOut(42));
  });

  it("traceMove always agrees with move", () => {
    for (let seed = 0; seed < 50; seed++) {
      playOut(seed, (state) => {
        for (const direction of DIRECTIONS) {
          const rebuilt = [[...E], [...E], [...E], [...E]];
          let points = 0;
          const moves = traceMove(state, direction);
          for (const { from, to, value, merges } of moves) {
            expect(tileAt(state, from.row, from.column)).toBe(value);
            rebuilt[to.row][to.column] += value;
            if (merges) points += value;
          }
          const after = move(state, direction);
          expect(moves).toHaveLength(16 - emptyCells(state).length);
          expect(rebuilt).toEqual(tilesOf(after));
          expect(state.score + points).toBe(after.score);
        }
      });
    }
  });

  it("moving never changes the total of the tiles", () => {
    const total = (state: GameState) => tilesOf(state).flat().reduce((sum, tile) => sum + tile, 0);
    for (let seed = 0; seed < 50; seed++) {
      playOut(seed, (state) => {
        for (const direction of DIRECTIONS) expect(total(move(state, direction))).toBe(total(state));
      });
    }
  });
});
