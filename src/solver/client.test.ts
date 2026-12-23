import { describe, expect, it, vi } from "vitest";
import { fromTiles } from "../rules";
import { SolverClient, type Question, type SolverWorker } from "./client";

const E = [0, 0, 0, 0];
const board = fromTiles([[2, 2, 0, 0], E, E, E]);

function setUp() {
  const questions: Question[] = [];
  const workers: SolverWorker[] = [];
  const client = new SolverClient(() => {
    const worker: SolverWorker = { postMessage: (question) => questions.push(question), onmessage: null, onerror: null };
    workers.push(worker);
    return worker;
  });
  const answer = (index: number, direction: "left" | "up") =>
    workers.at(-1)!.onmessage!({ data: { id: questions[index].id, direction } } as MessageEvent);
  return { client, questions, workers, answer };
}

describe("SolverClient", () => {
  it("starts one worker, and only when it's first asked", () => {
    const { client, workers } = setUp();
    expect(workers).toHaveLength(0);
    client.ask(board, vi.fn());
    client.ask(board, vi.fn());
    expect(workers).toHaveLength(1);
  });

  it("passes the answer along once", () => {
    const { client, answer } = setUp();
    const onAnswer = vi.fn();
    client.ask(board, onAnswer);
    answer(0, "left");
    answer(0, "left");
    expect(onAnswer.mock.calls).toEqual([["left"]]);
  });

  it("ignores an answer to an old question", () => {
    const { client, answer } = setUp();
    const [first, second] = [vi.fn(), vi.fn()];
    client.ask(board, first);
    client.ask(board, second);
    answer(0, "left");
    answer(1, "up");
    expect(first).not.toHaveBeenCalled();
    expect(second.mock.calls).toEqual([["up"]]);
  });

  it("ignores an answer after cancelling", () => {
    const { client, answer } = setUp();
    const onAnswer = vi.fn();
    client.ask(board, onAnswer);
    client.cancel();
    answer(0, "left");
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("answers null when the worker fails, then starts a new one", () => {
    const { client, workers } = setUp();
    const onAnswer = vi.fn();
    client.ask(board, onAnswer);
    workers[0].onerror!({} as ErrorEvent);
    expect(onAnswer.mock.calls).toEqual([[null]]);
    client.ask(board, vi.fn());
    expect(workers).toHaveLength(2);
  });
});
