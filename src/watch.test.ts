import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseMove } from "./solver";
import { SolverClient, type SolverWorker } from "./solver/client";
import { SPEEDS, Watch } from "./watch";

/** The real solver, one move deep to be quick, answering at once. */
const solver = () =>
  new SolverClient(() => {
    const worker: SolverWorker = {
      onmessage: null,
      onerror: null,
      postMessage: ({ id, state }) =>
        worker.onmessage!({ data: { id, direction: chooseMove(state, 1) } } as MessageEvent),
    };
    return worker;
  });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("Watch", () => {
  it("plays a turn at a time, at the chosen speed", () => {
    const onTurn = vi.fn();
    const watch = new Watch(solver(), () => 1, "slow", onTurn);
    vi.advanceTimersByTime(SPEEDS.slow * 3);
    expect(onTurn).toHaveBeenCalledTimes(3);
    watch.speed = "fast"; // takes effect after the wait already started
    vi.advanceTimersByTime(SPEEDS.slow + SPEEDS.fast * 2);
    expect(onTurn).toHaveBeenCalledTimes(6);
    watch.stop();
  });

  it("stops for good when told to", () => {
    const onTurn = vi.fn();
    const watch = new Watch(solver(), () => 1, "fast", onTurn);
    vi.advanceTimersByTime(SPEEDS.fast * 2);
    watch.stop();
    vi.advanceTimersByTime(60_000);
    expect(onTurn).toHaveBeenCalledTimes(2);
  });

  it("plays until no move is left, then rests", () => {
    const watch = new Watch(solver(), () => 1, "fast", vi.fn());
    vi.runAllTimers();
    expect(watch.game.isOver).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
