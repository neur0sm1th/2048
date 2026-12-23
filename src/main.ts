// Temporary: a plain text board for trying the rules engine with the arrow keys.
// The real display replaces this file.

import { canMove, hasWon, move, newGame, spawn, tileAt, type Direction } from "./rules";
import { SeededRandom } from "./random";

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const random = new SeededRandom(Date.now());
const board = document.querySelector<HTMLPreElement>("#board")!;
let state = newGame(random.next);

function draw(): void {
  const rows = [0, 1, 2, 3].map((row) =>
    [0, 1, 2, 3].map((column) => String(tileAt(state, row, column) || ".").padStart(6)).join(""),
  );
  const status = !canMove(state) ? "Game over" : hasWon(state) ? "You reached 2048! Keep going." : "";
  board.textContent = [`Score ${state.score}`, "", ...rows, "", status].join("\n");
}

window.addEventListener("keydown", (event) => {
  const direction = KEYS[event.key];
  if (!direction) return;
  event.preventDefault();
  const moved = move(state, direction);
  if (moved === state) return;
  state = spawn(moved, random.next);
  draw();
});

draw();
