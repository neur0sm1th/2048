# ADR-0003: An expectimax solver that looks three moves ahead, in a Web Worker

- **Status:** Accepted
- **Date:** 2026-12-23
- **Related:** PRD-0001 2048 (phase 2), ADR-0001

## Decision

The solver uses **expectimax**: it looks three of its own moves ahead, averages over where the new tiles might land, and picks the move with the best average result. It is a pure module, `src/solver`, that plays by the rules engine in `src/rules`. The game runs it in a Web Worker, a background thread in the browser.

## Context

Phase 2 adds a hint button and a watch mode, with a target of reaching 2048 in at least 9 of 10 seeded games. A trial solver, built on the real rules engine, played seeded games until it made 2048 or got stuck:

| Moves ahead | Games | Reached 2048 | Typical time per move | Slowest 1% of moves |
| --- | --- | --- | --- | --- |
| 1 (greedy) | 500 | 0% | under 0.01 ms | under 0.01 ms |
| 2 | 300 | 76% | 0.02 ms | 0.07 ms |
| **3** | **500** | **97%** | **0.5 ms** | **1.8 ms** |
| 4 | 10 | 9 of 10 | 5 ms | 10 ms |

The finished solver then won 482 of 500 games (96%) at three moves ahead, on the same seeds. The times are from a cloud server, and a phone will be slower. Three moves beats the target. Four takes about nine times as long, and ten games are too few to show whether it wins more often.

## Design

- **Taking turns:** on the player's turn, the solver takes the best move. On the game's turn, it averages every empty cell, counting a 2 nine times out of ten and a 4 the rest.
- **Scoring a board:** each tile's value is multiplied by a weight for its cell. Weights are highest in one corner and fall along a path that snakes back and forth across the rows. Each empty cell adds a bonus. The scores are looked up a row at a time, like the move tables.
- **Any corner:** before it searches, the solver turns the board to whichever of its 8 views scores best, then turns the chosen move back. A hint then builds on the player's own corner, not always the top left. In trials, this cost almost no time and won just as often.
- **Less work:** it skips outcomes with less than a 0.2% chance, and remembers boards it has already scored during a search.
- **No randomness:** the same board always gets the same answer, so the tests can check results over fixed seeds.
- **The worker:** it starts the first time a player asks for a hint or watch mode. The page sends a board with a request number, and the worker sends back the number and a move. If the board has changed since then, the page ignores the answer.

## Consequences

- At this speed the solver might run smoothly without a worker. We use one anyway: it protects the animation on slow phones, leaves room to look further ahead, and the solver lab in phase 3 will need it.
- The worker loads its own copy of the move tables, plus about 2 MB of score tables. Players who never ask for help never load it.
- The solver reads the packed rows directly, for speed. This is the one exception to the rule in ADR-0001 that outside code uses the engine's helpers.
- The scoring weights are a first guess. Tuning them is the job of phase 3.

## Alternatives considered

- **Greedy, one move ahead:** simple and instant, but it never reached 2048 in 500 games. It stays in the code as a search depth of 1.
- **Scoring rows by order and matching neighbors:** a common approach, but in this trial it won 89% of 140 games at three moves ahead. Phase 3 can compare the two properly.
- **Running on the main thread:** less code, but one slow search would show as a stutter.
- **Playing many random games from each move and keeping the best:** needs no scoring rule, but takes far more work for each move. Not tested.
