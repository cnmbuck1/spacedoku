# Spacedoku Build 01 report

Playable iPhone portrait prototype of the mark → deduce → reveal loop. Date: 28 November 2026.

## What's in it

- **One screen** that opens straight onto board 1: wordmark, **Found n / 9**, board title with a one-line hint,
  the board, a one-line rule reminder and three controls (Undo, **Reveal**, Restart).
- **Three original 9×9 boards** (First Find, Color Lock, Chain of Deductions), each proven to have exactly one
  solution and a no-guess deduction path. See [DEDUCTION_PATHS.md](DEDUCTION_PATHS.md).
- **Rules:** one creature per row, column and color. Diagonal (and any) adjacency is allowed; there is no
  no-touch rule anywhere in the solver, deducer or game.
- **Correct reveal:** the tile's Cnmbuck orb capsule pops up lit (orb halo on), Blip, the Build 01 alien, climbs
  out, blinks and ducks back, and the capsule settles to a compact size that stays on the tile. The found counter
  flashes.
- **Wrong reveal:** the tile shakes, flashes, shows "Empty" and keeps a ringed X. Progress is untouched. Each miss
  is logged with how long Reveal had been armed (very short gaps point to accidental taps).
- **Finish:** a wave of light crosses the crystals from the top left, then a card offers **Next Puzzle** (primary)
  and **Replay**. Board 3's primary button returns to board 1.
- **Playtest sheet:** tap the wordmark five times. Board picker, summary (boards finished, Next vs Replay
  choices, wrong reveals and how many came within 0.7 s of arming Reveal) and Copy Log (JSON).
- **App icon and launch image** in `resources/`, drawn from the game's own code with the orb unchanged.

Deferred, as the build sheet asks: shops, lives, boosters, daily challenges, procedural generation, sound.

## BLOQ reuse

BLOQ (`cnmbuck1/bloq`) was inspected read-only and is untouched. Spacedoku is a separate repo with its own
puzzle state and input handling.

| BLOQ part | Used in Spacedoku |
|---|---|
| `render/blocks.ts` `paintFrame` (machined frame, recessed well, cyan corner strips) | Copied into `render/crystal.ts`. The corner strips and frame edge now light up while Reveal is armed. |
| `render/blocks.ts` `paintMetal` tile construction (four chamfers lit from the top left around a face) | Re-cut as a crystal: colored chamfers, translucent table, two facet lines, one soft sparkle. No glow or bloom. |
| Sprite cache keyed by size and device pixel ratio | Same approach for the 9 colors × normal/marked. |
| `platform/haptics.ts` | Copied unchanged (Capacitor Haptics on iPhone, `navigator.vibrate` on the web). |
| `brand/orb-wordmark.ts`, `tools/single-file.mjs`, `tools/render-assets.cjs`, Vite and Capacitor setup, button styles | Copied and renamed. |

**Note:** BLOQ has no crystal materials. Its blocks are anodized metal and its Pulse Blocks are dark glass, so
the "crystal" look here is BLOQ's tile geometry with new gem shading rather than a reused material. If there is a
crystal asset in another project you meant, point me at it.

## Board design and validation

Boards are stored in `src/puzzle/boards.ts` as a color grid (letters) plus a separate list of hidden creature
cells; the renderer only ever reads the colors. `tests/boards.test.ts` checks, for every board:

1. nine connected color regions on a full 9×9 grid;
2. the exhaustive solver (`puzzle/solver.ts`) finds **exactly one** solution, and it equals the stored hidden layout;
3. the human-style deducer (`puzzle/deduce.ts`) finishes the board **without guessing**, using only the
   techniques that board allows;
4. a written walkthrough exists.

It also checks each lesson: First Find has exactly one single-tile color and its first reveal exposes the second;
Color Lock has no single-tile color and must open with two color-in-a-row locks (Violet in row 9, then Blue in
row 8); Chain of Deductions can't be finished with single locks but can with pairs (two colors squeezed into two
rows or columns), over 14 steps.

The layouts were found with an authoring search (`tools/generate.spec.ts`, not shipped) that grows random
regions around a chosen answer and nudges borders until the board is unique, then hand-picked and walked
through. Board 2 is transposed from its candidate so the lesson reads as a row.

## Input details

- Marking acts on touch-down, so a tap feels instant. A tap on an X removes it only if the finger lifts on the
  same tile; leaving the tile turns it into a drag, which keeps that X.
- Fast swipes: every pointer sample, including the coalesced samples iOS batches between frames, is joined to the
  previous one with a supercover grid walk, so every tile under the path is marked once. Passing exactly through a
  tile corner marks both side tiles.
- A system-cancelled touch keeps what it marked and never erases.
- Reveal needs a tap that starts and ends on the same tile. Tapping a marked or opened tile is refused with a hint
  and Reveal stays armed. A drag while armed cancels Reveal and does nothing.

## Tests

`npm test`: 30 tests (board validation and lessons, mark/drag/undo/reveal state rules, swipe path walking).

Browser checks (Playwright, iPhone SE / 14 / 15 Pro Max viewports): fast two-sample swipes across a full row and
column marked every tile on both paths; a drag while Reveal was armed revealed nothing and marked nothing; all three boards
finish and Next Puzzle moves on; a fully marked board keeps each color's hue under the X.

## Needs a physical iPhone

- One-thumb marking feel and fast-swipe behaviour on real touch hardware (the logic is tested; the feel isn't).
- Tile size: about 39 pt on a 6.1" phone, 32 pt on an iPhone SE, below Apple's 44 pt guidance. Watch for
  mis-taps on the SE.
- Whether new players find the first creature and can explain why, and whether they choose Next Puzzle
  (the Playtest sheet records both).
