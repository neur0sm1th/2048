// Turns key presses and swipes into moves, and H into a hint.

import type { Direction } from "./rules";

// Letters go by their place on the keyboard, so WASD works on any layout.
const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

/** How far a finger travels, in CSS pixels, before it counts as a swipe. */
const SWIPE_DISTANCE = 24;

/** The direction of a drag, or null if it's too short or too close to diagonal to be sure. */
export function swipeDirection(dx: number, dy: number): Direction | null {
  const across = Math.abs(dx);
  const along = Math.abs(dy);
  const longer = Math.max(across, along);
  if (longer < SWIPE_DISTANCE || longer < 1.25 * Math.min(across, along)) return null;
  if (across > along) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

export interface InputHandlers {
  onMove(direction: Direction): void;
  onHint(): void;
}

export function listenForInput(surface: HTMLElement, { onMove, onHint }: InputHandlers): void {
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    // The speed buttons use the arrow keys themselves.
    if (event.target instanceof HTMLInputElement) return;
    if (event.code === "KeyH" && !event.repeat) return onHint();
    const direction = KEYS[event.code];
    if (!direction) return;
    event.preventDefault();
    if (!event.repeat) onMove(direction); // holding a key shouldn't run the game away
  });

  // A swipe counts as soon as it's far enough, without waiting for the finger to lift.
  let start: { id: number; x: number; y: number } | null = null;

  surface.addEventListener("pointerdown", (event) => {
    const onButton = (event.target as Element).closest("button, label") !== null;
    // A second finger means a pinch, not a swipe.
    start = event.isPrimary && !onButton ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  });
  window.addEventListener("pointermove", (event) => {
    if (start?.id !== event.pointerId) return;
    const direction = swipeDirection(event.clientX - start.x, event.clientY - start.y);
    if (!direction) return;
    start = null; // one move per swipe
    onMove(direction);
  });
  const end = () => (start = null);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
