// Move tables for the rules engine (ADR-0001). Only src/rules and the solver, which
// needs the speed (ADR-0003), use this file.
//
// A row is 16 bits, 4 per tile, with the leftmost tile in the highest bits, so a
// row reads left to right in hex: 0x1230 is a 2, a 4, an 8, and an empty cell.
// Each tile is stored as its power of two: 0 is empty, 1 is a 2, 11 is a 2048.

export const ROW_COUNT = 0x10000;

/** 2 to the 15th, or 32,768: the largest tile that fits in 4 bits. */
export const MAX_POWER = 15;

/** What each row becomes when it slides left or right. */
export const slideLeft = new Uint16Array(ROW_COUNT);
export const slideRight = new Uint16Array(ROW_COUNT);

/** Points earned by sliding each row. Left and right always earn the same. */
export const slidePoints = new Uint32Array(ROW_COUNT);

/** The power stored in one column of a row. Column 0 is on the left. */
export function powerAt(row: number, column: number): number {
  return (row >>> (12 - column * 4)) & 0xf;
}

export function packRow(a: number, b: number, c: number, d: number): number {
  return (a << 12) | (b << 8) | (c << 4) | d;
}

function reverseRow(row: number): number {
  return packRow(powerAt(row, 3), powerAt(row, 2), powerAt(row, 1), powerAt(row, 0));
}

export interface TileSlide {
  from: number;
  to: number;
  power: number;
  /** True for both tiles of a merging pair. */
  merges: boolean;
}

/**
 * Slides one row left and says where each tile went. This is the only place the
 * slide and merge rule is written: the tables and traceMove are both built from it.
 */
export function traceRowLeft(row: number): TileSlide[] {
  const slides: TileSlide[] = [];
  let nextColumn = 0;
  let waiting: TileSlide | null = null; // the last tile, if it can still merge

  for (let from = 0; from < 4; from++) {
    const power = powerAt(row, from);
    if (power === 0) continue;

    if (waiting !== null && waiting.power === power && power < MAX_POWER) {
      waiting.merges = true;
      slides.push({ from, to: waiting.to, power, merges: true });
      waiting = null; // a tile merges only once per move
    } else {
      const slide: TileSlide = { from, to: nextColumn, power, merges: false };
      slides.push(slide);
      waiting = slide;
      nextColumn++;
    }
  }
  return slides;
}

for (let row = 0; row < ROW_COUNT; row++) {
  const result = [0, 0, 0, 0];
  let points = 0;
  for (const { to, power, merges } of traceRowLeft(row)) {
    result[to] = merges ? power + 1 : power;
    if (merges) points += 2 ** power; // each half of a pair adds half of the new tile
  }

  const slid = packRow(result[0], result[1], result[2], result[3]);
  const mirrored = reverseRow(row);
  slideLeft[row] = slid;
  slideRight[mirrored] = reverseRow(slid);
  slidePoints[row] = points;
}
