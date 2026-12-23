import { describe, expect, it } from "vitest";
import { chooseMove } from ".";
import { SeededRandom } from "../random";
import { DIRECTIONS, canMove, fromTiles, hasWon, move, newGame, spawn, tileAt, type GameState } from "../rules";
import { scoreBoard } from "./score";
import { allViews } from "./views";

const E = [0, 0, 0, 0];
const FULL = fromTiles([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
const legalMoves = (state: GameState) => DIRECTIONS.filter((direction) => move(state, direction) !== state);

/** Boards from games played at random, to try things on. */
function sampleBoards(count: number): GameState[] {
  const random = new SeededRandom(count);
  const boards: GameState[] = [];
  let state = newGame(random.next);
  while (boards.length < count) {
    boards.push(state);
    const legal = legalMoves(state);
    state = legal.length
      ? spawn(move(state, legal[Math.floor(random.next() * legal.length)]), random.next)
      : newGame(random.next);
  }
  return boards;
}

/** Lets the solver play a seeded game until it makes 2048 or gets stuck. */
function solve(seed: number, depth?: number): GameState {
  const random = new SeededRandom(seed);
  let state = newGame(random.next);
  while (canMove(state) && !hasWon(state)) state = spawn(move(state, chooseMove(state, depth)!), random.next);
  return state;
}

describe("chooseMove", () => {
  it("has no answer when the game is over", () => {
    expect(chooseMove(FULL)).toBeNull();
  });

  it("always chooses a move the rules allow, at every depth", () => {
    for (const state of sampleBoards(200)) {
      for (const depth of [1, 2, 3]) {
        const legal = legalMoves(state);
        if (legal.length) expect(legal).toContain(chooseMove(state, depth));
      }
    }
  });

  it("gives the same answer every time, and leaves the board alone", () => {
    for (const state of sampleBoards(50)) {
      Object.freeze(state);
      Object.freeze(state.rows);
      expect(chooseMove(state)).toBe(chooseMove(state));
    }
  });

  it("makes 2048 when it's one move away", () => {
    const state = fromTiles([[1024, 1024, 8, 2], [4, 8, 16, 32], E, E]);
    expect(hasWon(move(state, chooseMove(state)!))).toBe(true);
  });

  it("builds on the player's own corner, whichever it is", () => {
    const tiles = [[512, 256, 128, 64], [2, 4, 16, 32], [0, 2, 0, 0], E];
    for (const { state } of allViews(fromTiles(tiles))) {
      const corner = [0, 3].flatMap((row) => [0, 3].map((column) => ({ row, column })));
      const home = corner.find(({ row, column }) => tileAt(state, row, column) === 512)!;
      const after = move(state, chooseMove(state)!);
      expect(tileAt(after, home.row, home.column)).toBe(512);
    }
  });

  it("reaches 2048 in at least 9 of 10 seeded games (the PRD's target)", { timeout: 120_000 }, () => {
    const wins = Array.from({ length: 10 }, (_, seed) => solve(seed)).filter(hasWon);
    expect(wins.length).toBeGreaterThanOrEqual(9);
  });
});

describe("scoreBoard", () => {
  it("prefers a large tile in the corner, and tiles in order", () => {
    const inCorner = fromTiles([[64, 32, 16, 8], E, E, E]);
    expect(scoreBoard(inCorner)).toBeGreaterThan(scoreBoard(fromTiles([[32, 64, 16, 8], E, E, E])));
    expect(scoreBoard(inCorner)).toBeGreaterThan(scoreBoard(fromTiles([[8, 16, 32, 64], E, E, E])));
  });

  it("scores every board above zero, even a stuck one", () => {
    expect(scoreBoard(FULL)).toBeGreaterThan(0);
  });
});

describe("allViews", () => {
  it("shows a board 8 different ways", () => {
    const state = fromTiles([[2, 4, 8, 16], [32, 64, 128, 256], E, E]);
    expect(new Set(allViews(state).map((view) => view.state.rows.join())).size).toBe(8);
  });

  it("turns every move back into the same move on the real board", () => {
    for (const state of sampleBoards(100)) {
      allViews(state).forEach((view, i) => {
        for (const direction of DIRECTIONS) {
          const inView = move(view.state, direction);
          const onBoard = move(state, view.toBoard(direction));
          expect(allViews(onBoard)[i].state).toEqual(inView);
        }
      });
    }
  });
});
