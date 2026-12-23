# ADR-0001: A pure rules engine with the board packed into four rows

- **Status:** Proposed
- **Date:** 2026-12-23
- **Related:** PRD-0001 2048

## Decision

All of the game's rules live in one pure TypeScript module, `src/rules`, with no DOM, clock, or random numbers of its own. The board is stored as four 16-bit numbers, one per row, and moves are looked up in tables instead of being worked out each time.

## Context

A person makes one move at a time, but the solver in phase 2 will try thousands of moves before it picks one. Both must play by exactly the same rules. The board format affects every function in the engine, so changing it later would mean rewriting most of it.

## Design

- **Packed rows:** each tile takes 4 bits and is stored as its power of two (0 is empty, 1 is a 2, 11 is a 2048). Four tiles fill 16 bits, which is one row.
- **Move tables:** a row has 65,536 possible states. At startup, the engine works out the result of sliding each one left and right, plus the points earned. The tables take about 512 KB of memory. Up and down use the same tables by turning the board's columns into rows first.
- **Functions return new state and never change the old:** for example `newGame(random)`, `move(state, direction)`, `spawn(state, random)`, `canMove(state)`, and `hasWon(state)`.
- **Random numbers come from the caller:** the engine is handed a random function. The game uses a small seeded generator in its own module, and its position is saved with the game, so a reloaded game continues exactly as it would have.
- **A second function for animation:** the tables say what a row becomes, not which tile went where. `traceMove(state, direction)` returns each tile's start, end, and merge for the display to animate. The solver never calls it.
- **Tests with Vitest:** a plain, easy to read version of the slide rule checks all 65,536 rows in both tables. The tests also confirm that `traceMove` and `move` always agree.

## Consequences

- The solver can use the engine as it is, with no second copy of the rules.
- Code outside the engine never handles packed numbers. It reads the board through helpers such as `tileAt(state, row, column)`.
- The largest tile is 32,768. Two of them won't merge, because the result doesn't fit in 4 bits.

## Alternatives considered

- **A plain array of 16 numbers:** the easiest to read, and fast enough for a person, but slower for a deep search.
- **One 64-bit `BigInt` for the whole board:** the closest match to a C# `ulong`, but JavaScript's `BigInt` is much slower than ordinary numbers for this kind of work.
- **C# compiled to WebAssembly:** keeps the `ulong`, but adds a larger download and a second toolchain to a small game.
