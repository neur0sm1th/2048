import { describe, expect, it } from "vitest";
import { SeededRandom } from ".";

const take = (random: SeededRandom, count: number) => Array.from({ length: count }, random.next);

describe("SeededRandom", () => {
  it("gives the same numbers for the same seed", () => {
    expect(take(new SeededRandom(2048), 100)).toEqual(take(new SeededRandom(2048), 100));
  });

  it("gives different numbers for different seeds", () => {
    expect(take(new SeededRandom(1), 10)).not.toEqual(take(new SeededRandom(2), 10));
  });

  it("continues exactly from a saved position", () => {
    const original = new SeededRandom(7);
    take(original, 50);
    const restored = new SeededRandom(original.position);
    expect(take(restored, 50)).toEqual(take(original, 50));
  });

  it("stays from 0 up to 1 and spreads evenly", () => {
    const numbers = take(new SeededRandom(99), 100_000);
    expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true);
    const buckets = new Array<number>(10).fill(0);
    for (const n of numbers) buckets[Math.floor(n * 10)]++;
    for (const count of buckets) expect(Math.abs(count - 10_000)).toBeLessThan(500);
  });
});
