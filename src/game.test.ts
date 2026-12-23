import { describe, expect, it } from "vitest";
import { Game } from "./game";
import { DIRECTIONS, emptyCells, fromTiles, tileAt } from "./rules";
import type { Store } from "./storage";

function memoryStore(entries: Record<string, string> = {}) {
  const data = new Map(Object.entries(entries));
  const store: Store = { read: (key) => data.get(key) ?? null, write: (key, value) => void data.set(key, value) };
  return { store, data };
}

const saved = (tiles: number[][], score = 0, random = 1) =>
  JSON.stringify({ version: 1, tiles, score, random });

const E = [0, 0, 0, 0];
const FULL = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];

/** Plays the first legal move, up to a number of turns. */
function playTurns(game: Game, turns: number) {
  for (let i = 0; i < turns && !game.isOver; i++) DIRECTIONS.some((direction) => game.play(direction));
}

describe("Game", () => {
  it("starts with two tiles and no score", () => {
    const game = new Game(memoryStore().store, () => 5);
    expect(emptyCells(game.state)).toHaveLength(14);
    expect(game.state.score).toBe(0);
    expect(game.best).toBe(0);
  });

  it("continues a saved game exactly as if the page had never closed", () => {
    const { store, data } = memoryStore();
    const original = new Game(store, () => 5);
    playTurns(original, 40);

    const reloaded = new Game(memoryStore(Object.fromEntries(data)).store, () => 999);
    expect(reloaded.state).toEqual(original.state);
    playTurns(original, 40);
    playTurns(reloaded, 40);
    expect(reloaded.state).toEqual(original.state);
  });

  it("reports the turn for the display, with the new tile in a cell that was free", () => {
    const { store } = memoryStore({ "2048.game": saved([[2, 0, 0, 2], E, E, E]) });
    const game = new Game(store, () => 1);
    const turn = game.play("left")!;
    expect(turn.moves).toHaveLength(2);
    expect(turn.moves.every((tile) => tile.merges && tile.to.column === 0)).toBe(true);
    expect(tileAt(game.state, 0, 0)).toBe(4);
    expect([2, 4]).toContain(tileAt(game.state, turn.spawned.row, turn.spawned.column));
    expect(turn.spawned).not.toEqual({ row: 0, column: 0 });
  });

  it("does nothing when a move changes nothing", () => {
    const { store, data } = memoryStore({ "2048.game": saved([[2, 4, 0, 0], E, E, E]) });
    const game = new Game(store, () => 1);
    const before = data.get("2048.game");
    expect(game.play("left")).toBeNull();
    expect(data.get("2048.game")).toBe(before);
  });

  it("raises the best score as it's beaten, and keeps it when starting over", () => {
    const { store } = memoryStore({ "2048.game": saved([[64, 64, 0, 0], E, E, E], 100), "2048.best": "150" });
    const game = new Game(store, () => 1);
    expect(game.best).toBe(150);
    game.play("left");
    expect(game.state.score).toBe(228);
    expect(game.best).toBe(228);
    game.startOver();
    expect(game.state.score).toBe(0);
    expect(new Game(store, () => 1).best).toBe(228);
  });

  it("knows when it's won and when it's over", () => {
    const won = new Game(memoryStore({ "2048.game": saved([[2048, 0, 0, 0], E, E, E]) }).store, () => 1);
    expect([won.isWon, won.isOver]).toEqual([true, false]);
    const over = new Game(memoryStore({ "2048.game": saved(FULL) }).store, () => 1);
    expect([over.isWon, over.isOver]).toEqual([false, true]);
  });

  it("starts fresh when the save is damaged, but keeps the best score", () => {
    const damaged = [
      "not json",
      "[]",
      "null",
      saved([[3, 0, 0, 0], E, E, E]),
      saved([E, E, E, E]),
      saved([E, E]),
      saved(FULL, -5),
      JSON.stringify({ version: 2, tiles: FULL, score: 0, random: 1 }),
      JSON.stringify({ version: 1, score: 0, random: 1 }),
    ];
    for (const text of damaged) {
      const game = new Game(memoryStore({ "2048.game": text, "2048.best": "777" }).store, () => 1);
      expect(emptyCells(game.state)).toHaveLength(14);
      expect(game.best).toBe(777);
    }
    expect(new Game(memoryStore({ "2048.best": "lots" }).store, () => 1).best).toBe(0);
  });

  it("saves the board as ordinary numbers", () => {
    const { store, data } = memoryStore();
    const game = new Game(store, () => 5);
    const { tiles, score } = JSON.parse(data.get("2048.game")!);
    expect(fromTiles(tiles, score)).toEqual(game.state);
  });
});
