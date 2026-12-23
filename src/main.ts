import "./cabinet.css";
import "./style.css";
import { BoardView } from "./board";
import { Game } from "./game";
import { listenForMoves } from "./input";
import { deviceStore } from "./storage";

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const game = new Game(deviceStore, newSeed);
const board = new BoardView(find("#board"));
const confirmDialog = find<HTMLDialogElement>("#confirm");

function message(): string {
  if (game.isOver) return game.isWon ? "Game over, and\nyou made 2048!" : "Game over.\nNo moves left.";
  return game.isWon ? "You made 2048!\nKeep going." : "Join the tiles\nto make 2048.";
}

function updateCabinet(): void {
  find("#score").textContent = game.state.score.toLocaleString("en-US");
  find("#best").textContent = game.best.toLocaleString("en-US");
  find(".cabinet-scores").classList.toggle("is-long", game.best >= 100_000);
  // Only write when it changes, so a screen reader doesn't repeat it every turn.
  const text = message();
  if (find("#message").textContent !== text) find("#message").textContent = text;
  board.isOver = game.isOver;
}

function startOver(): void {
  game.startOver();
  board.show(game.state);
  updateCabinet();
}

listenForMoves(find(".cabinet"), (direction) => {
  const turn = game.play(direction);
  if (!turn) return;
  board.play(turn, game.state);
  updateCabinet();
});

find("#new-game").addEventListener("click", () => {
  // Ask first only when there's something to lose.
  if (game.isOver || game.state.score === 0) return startOver();
  confirmDialog.returnValue = "";
  confirmDialog.showModal();
});

confirmDialog.addEventListener("close", () => {
  if (confirmDialog.returnValue === "new") startOver();
});

board.show(game.state);
updateCabinet();
