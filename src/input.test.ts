import { describe, expect, it } from "vitest";
import { swipeDirection } from "./input";

describe("swipeDirection", () => {
  it("reads the four directions, with y growing downward", () => {
    expect(swipeDirection(40, 5)).toBe("right");
    expect(swipeDirection(-40, 5)).toBe("left");
    expect(swipeDirection(5, 40)).toBe("down");
    expect(swipeDirection(5, -40)).toBe("up");
  });

  it("waits until the finger has gone far enough", () => {
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(23, 0)).toBeNull();
    expect(swipeDirection(24, 0)).toBe("right");
  });

  it("doesn't guess at a diagonal", () => {
    expect(swipeDirection(40, 38)).toBeNull();
    expect(swipeDirection(-40, -40)).toBeNull();
  });
});
