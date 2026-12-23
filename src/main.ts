import "./cabinet.css";
import "./style.css";
import { BoardView } from "./board";
import { Game, type Turn } from "./game";
import { listenForInput } from "./input";
import { largestTile } from "./rules";
import { SolverClient } from "./solver/client";
import { deviceStore } from "./storage";
import { Watch, type Speed } from "./watch";

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const game = new Game(deviceStore, newSeed);
const solver = new SolverClient();
const board = new BoardView(find("#board"));
const mainButton = find<HTMLButtonElement>("#main-button");
const hintButton = find<HTMLButtonElement>("#hint");
const confirmDialog = find<HTMLDialogElement>("#confirm");
const touchScreen = window.matchMedia("(hover: none) and (pointer: coarse)");

/** The solver's game, while one is being watched. */
let watch: Watch | null = null;
/** What the last hint said, until the next move. */
let hintMessage: string | null = null;

function message(): string {
  if (watch) {
    if (watch.game.isOver) return `Game over. It made\n${largestTile(watch.game.state).toLocaleString("en-US")}.`;
    return watch.game.isWon ? "The solver made\n2048!" : "Watching the\nsolver play.";
  }
  if (game.isOver) return game.isWon ? "Game over, and\nyou made 2048!" : "Game over.\nNo moves left.";
  if (hintMessage) return hintMessage;
  if (game.isWon) return "You made 2048!\nKeep going.";
  return touchScreen.matches ? "Swipe the tiles\nto make 2048." : "Use arrow keys\nto make 2048.";
}

function updateCabinet(): void {
  const shown = watch?.game ?? game;
  find("#score").textContent = shown.state.score.toLocaleString("en-US");
  find("#best").textContent = game.best.toLocaleString("en-US");
  find(".cabinet-scores").classList.toggle("is-long", Math.max(game.best, shown.state.score) >= 100_000);
  // Only write when it changes, so a screen reader doesn't repeat it every turn.
  const text = message();
  if (find("#message").textContent !== text) find("#message").textContent = text;
  board.isOver = shown.isOver;

  mainButton.textContent = watch ? "Stop" : "New game";
  hintButton.disabled = game.isOver;
  find("#play-controls").hidden = watch !== null;
  find("#speed-controls").hidden = !watch || watch.game.isOver;
  find("#again-controls").hidden = !watch?.game.isOver;
}

/** Shows a different board: a new game, or a change between the player's and the solver's. */
function showBoard(): void {
  solver.cancel();
  hintMessage = null;
  board.show((watch?.game ?? game).state);
  updateCabinet();
}

function startOver(): void {
  game.startOver();
  showBoard();
}

function askForHint(): void {
  if (watch || game.isOver) return;
  solver.ask(game.state, (direction) => {
    if (direction) board.hint(game.state, direction);
    hintMessage = direction ? `Hint:\ntry ${direction}.` : "No hint this time.\nTry again.";
    updateCabinet();
  });
}

function startWatching(): void {
  watch?.stop();
  const speed = find<HTMLInputElement>("input[name=speed]:checked").value as Speed;
  watch = new Watch(solver, newSeed, speed, (turn: Turn) => {
    board.play(turn, watch!.game.state);
    updateCabinet();
  });
  showBoard();
  mainButton.focus({ preventScroll: true }); // the button just pressed is now hidden
}

function stopWatching(): void {
  watch?.stop();
  watch = null;
  showBoard();
}

listenForInput(find(".cabinet"), {
  onMove(direction) {
    if (watch) return;
    const turn = game.play(direction);
    if (!turn) return;
    solver.cancel(); // a hint for the old board is no use now
    hintMessage = null;
    board.play(turn, game.state);
    updateCabinet();
  },
  onHint: askForHint,
});

hintButton.addEventListener("click", askForHint);
find("#watch").addEventListener("click", startWatching);
find("#watch-again").addEventListener("click", startWatching);
find("#speed-controls").addEventListener("change", (event) => {
  if (watch) watch.speed = (event.target as HTMLInputElement).value as Speed;
});

mainButton.addEventListener("click", () => {
  if (watch) return stopWatching();
  // Ask first only when there's something to lose.
  if (game.isOver || game.state.score === 0) return startOver();
  confirmDialog.returnValue = "";
  confirmDialog.showModal();
});

confirmDialog.addEventListener("close", () => {
  if (confirmDialog.returnValue === "new") startOver();
});

showBoard();
