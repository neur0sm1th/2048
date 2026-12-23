// Draws the board with ordinary page elements and animates each turn.

import type { Turn } from "./game";
import { tileAt, traceMove, type Cell, type Direction, type GameState } from "./rules";

const SLIDE_MS = 100;
const POP_MS = 160;
const APPEAR_MS = 140;
const NUDGE_MS = 520;

const CELLS: readonly Cell[] = Array.from({ length: 16 }, (_, i) => ({ row: Math.floor(i / 4), column: i % 4 }));

export class BoardView {
  readonly #root: HTMLElement;
  readonly #tiles = new Map<string, HTMLElement>();
  readonly #stillMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  #nudges: Animation[] = [];
  #arrow: HTMLElement | null = null;
  /** Finishes the turn being animated, if there is one. */
  #settle: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
    for (const cell of CELLS) {
      const well = document.createElement("div");
      well.className = "well";
      place(well, cell);
      root.append(well);
    }
  }

  /** Shows a board at once, with no animation. */
  show(state: GameState): void {
    this.clearHint();
    this.#settle = null;
    for (const tile of this.#tiles.values()) tile.remove();
    this.#tiles.clear();
    for (const cell of CELLS) {
      if (tileAt(state, cell.row, cell.column) !== 0) this.#addTile(state, cell);
    }
    this.#describe(state);
  }

  /** Animates one turn. If the last turn is still moving, that one finishes first. */
  play(turn: Turn, state: GameState): void {
    this.clearHint();
    this.#settle?.();

    const sliding = turn.moves.map((tileMove) => {
      const element = this.#tiles.get(key(tileMove.from))!;
      return { ...tileMove, element };
    });
    this.#tiles.clear();

    const merged: { element: HTMLElement; to: Cell }[] = [];
    const animations: Animation[] = [];
    for (const { element, from, to, merges } of sliding) {
      const start = getComputedStyle(element).translate;
      place(element, to);
      if (key(from) !== key(to) && !this.#stillMotion.matches) {
        const slide = [{ translate: start }, { translate: getComputedStyle(element).translate }];
        animations.push(element.animate(slide, { duration: SLIDE_MS, easing: "ease-out" }));
      }
      if (merges) merged.push({ element, to });
      else this.#tiles.set(key(to), element);
    }

    const settle = () => {
      if (this.#settle !== settle) return; // a newer turn or a new game took over
      this.#settle = null;
      for (const animation of animations) animation.cancel();
      const joined = new Map(merged.map(({ to }) => [key(to), to]));
      for (const { element } of merged) element.remove();
      for (const cell of joined.values()) {
        this.#animate(this.#addTile(state, cell), [{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], POP_MS);
      }
      const appear = [{ scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1 }];
      this.#animate(this.#addTile(state, turn.spawned), appear, APPEAR_MS);
    };
    this.#settle = settle;

    if (this.#stillMotion.matches) settle();
    else setTimeout(settle, SLIDE_MS);
    this.#describe(state);
  }

  /** Suggests a move: the tiles it would move lean that way, and an arrow marks the edge. */
  hint(state: GameState, direction: Direction): void {
    this.#settle?.();
    this.clearHint();

    const x = direction === "left" ? -1 : direction === "right" ? 1 : 0;
    const y = direction === "up" ? -1 : direction === "down" ? 1 : 0;
    const lean = ["none", `translate(${x * 14}%, ${y * 14}%)`, "none"].map((transform) => ({ transform }));
    if (!this.#stillMotion.matches) {
      for (const { from, to } of traceMove(state, direction)) {
        if (key(from) === key(to)) continue;
        const tile = this.#tiles.get(key(from))!;
        this.#nudges.push(tile.animate(lean, { duration: NUDGE_MS, iterations: 2, easing: "ease-in-out" }));
      }
    }

    this.#arrow = document.createElement("div");
    this.#arrow.className = "arrow";
    this.#arrow.dataset.direction = direction;
    this.#arrow.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18V6M6.5 11.5 12 6l5.5 5.5"/></svg>`;
    this.#root.after(this.#arrow);
  }

  clearHint(): void {
    for (const nudge of this.#nudges) nudge.cancel();
    this.#nudges = [];
    this.#arrow?.remove();
    this.#arrow = null;
  }

  set isOver(over: boolean) {
    this.#root.classList.toggle("is-over", over);
  }

  #addTile(state: GameState, cell: Cell): HTMLElement {
    const value = String(tileAt(state, cell.row, cell.column));
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.dataset.value = value;
    tile.dataset.digits = String(value.length);
    tile.textContent = value;
    place(tile, cell);
    this.#root.append(tile);
    this.#tiles.set(key(cell), tile);
    return tile;
  }

  #animate(element: HTMLElement, frames: Keyframe[], duration: number): void {
    if (!this.#stillMotion.matches) element.animate(frames, { duration, easing: "ease-out" });
  }

  /** Describes the board in words, for screen readers. */
  #describe(state: GameState): void {
    const rows = [0, 1, 2, 3].map((row) =>
      [0, 1, 2, 3].map((column) => tileAt(state, row, column) || "empty").join(", "),
    );
    this.#root.ariaLabel = `Board, from the top row: ${rows.join("; ")}`;
  }
}

const key = ({ row, column }: Cell) => `${row},${column}`;

function place(element: HTMLElement, { row, column }: Cell): void {
  element.style.setProperty("--row", String(row));
  element.style.setProperty("--column", String(column));
}
