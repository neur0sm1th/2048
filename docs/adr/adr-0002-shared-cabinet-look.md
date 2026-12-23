# ADR-0002: A shared cabinet look, copied between games instead of a library

- **Status:** Proposed
- **Date:** 2026-12-23
- **Related:** PRD-0001 2048, ADR-0001, [2048 style options](https://claude.ai/artifact/9oHzFnNro54pANP3Kd8Nvr)

## Decision

2048 and the falling blocks game after it share one look for the frame around the game, called the **cabinet**. Each game designs its own **playfield** inside it. The cabinet lives in one file, `src/cabinet.css`, and the next game starts from a copy of that file. It is not a shared package.

## Context

The next game on the roadmap is also a grid game with a score, so the two should look like machines in the same arcade. Mockups of both, side by side, showed that the header, type, and buttons carry over well. They also showed that the space below the header does not: falling blocks need nearly the whole height of a phone, and 2048 doesn't.

## Design

- **The cabinet has:** the color tokens, the Oxanium font, the gold title, score and best score, a short status area with one main button beside it, panels, and the confirmation dialog.
- **The playfield has:** the pieces and their colors, the board's size, touch controls, and animation. For 2048, that is `src/style.css` and `src/board.ts`.
- **One lighting rule for pieces:** light along the top edge and dark along the bottom, with square shapes. Round pieces were tried first, but falling blocks have to join into one solid shape.
- **Smooth lettering, not pixels:** Oxanium keeps squared, arcade shapes but has smooth edges. A pixel font, Jersey 10, was tried first and was hard to read.
- **The font is served with the game,** from the `@fontsource/oxanium` package. Loading it from Google would send every player's address to a third party.

## Consequences

- `src/cabinet.css` must stay free of anything about 2048.
- A fix to one game's cabinet has to be copied to the other by hand.
- Moondust Mission, Stardust Sweep, and Shutbox keep their own looks.
- After the second game ships, compare the two copies. What stayed the same is what a shared package would hold, if one is worth having.

## Alternatives considered

- **A shared package now:** with only one game using it, we would be guessing at what the second one needs.
- **A separate look for each game:** more variety, but every new game would start its frame from nothing.
- **One look for every game on 99 Credits:** it would mean redoing three finished games that work well as they are.
