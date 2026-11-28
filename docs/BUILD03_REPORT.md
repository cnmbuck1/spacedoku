# Spacedoku Build 03 report

Built on Build 02. Date: 28 November 2026.

| First 6×6 (Level 1) | 9×9 with the Orange swatch selected |
|---|---|
| ![Level 1, First Light, 6×6](build03-6x6-level1.jpg) | ![First Find, 9×9, Orange outlined over a white X, a red X and a found alien](build03-9x9-swatch.jpg) |

*Emulated iPhone 14 viewport. Right: Red and Orange aliens found (both swatches checked). The Orange outline covers
a found alien, a red miss, two white Xs and the open Orange crystals. The other colors are dimmed slightly but stay
readable.*

## 1. Opening pack

The pack has ten levels. It starts with three 6×6 lessons and adds one board size at a time. Difficulty is set by
the reasoning a board needs, not by its size, so each new size starts easy again.

| # | Name | Size | Grade | Teaching goal |
|---|---|---|---|---|
| 1 | First Light | 6×6 | 1 Intro | Red has one crystal. Reveal it, cross out its row and column, and the next color has one crystal left. The chain continues to the end. |
| 2 | Color Corral | 6×6 | 2 Easy | Isolating a color. All Yellow crystals sit in row 1, so row 1's alien is Yellow. This level introduces the swatches. |
| 3 | Crossroads | 6×6 | 2 Easy | Rows, columns and colors together, with one opening nudge and then no further prompts. |
| 4 | Wider Field | 7×7 | 1 Intro | The Level 1 idea on a larger board. Teal joins the palette. |
| 5 | Boxed In | 7×7 | 2 Easy | Isolation in both directions: a color that fits in one row, and a column that is all one color. |
| 6 | Orange Joins | 8×8 | 2 Easy | A chain of isolation steps. Orange joins the palette. |
| 7 | Pair Play | 8×8 | 3 Medium | Two colors that fit inside the same two columns use both columns up. |
| 8 | First Find | 9×9 | 2 Easy | The Build 01 board. Violet joins the palette. |
| 9 | Color Lock | 9×9 | 2 Easy | The Build 01 board. |
| 10 | Chain of Deductions | 9×9 | 3 Medium | The Build 01 board. |

- **Inline lessons.** Each level shows one short instruction at a time. An instruction moves on when the player
  does what it asks: reveals a named alien, crosses out a named row, column or color, or taps a named swatch. If
  the player goes ahead on their own, the lesson skips forward. It never moves backward, even after an Undo.
  - Level 1 has five steps: reveal Red, cross out row 1 and column 6, reveal White, cross out its lines, then
    "keep going".
  - Level 2 has five steps: tap the Yellow swatch, cross out row 1, reveal Red, cross out its lines, then a closing
    tip.
  - From Level 3 on, a level gets one nudge, then one line.
- **Written paths.** `docs/DEDUCTION_PATHS.md` holds, for every level, the board, the solver's answer, the lesson,
  a walkthrough and the deducer's full step list.
- **How the levels were chosen.** The 6×6, 7×7 and 8×8 layouts came from the generator. The lesson search
  (`npm run search`) filtered them; for example, Level 1 had to give a single obvious next find after each of its
  first three cross-outs. I then checked each one by hand and played it in the emulator.
- **No hints needed.** All ten levels can be solved without hints. Paid hints and rewarded-ad hints are not in
  this build.

### Palettes

Every N×N board uses exactly N colors, always in the same order. Smaller boards leave out the colors that are
hardest to tell apart on a phone:

| Size | Colors |
|---|---|
| 6×6 | Red, Yellow, Green, Blue, Magenta, White |
| 7×7 | adds Teal |
| 8×8 | adds Orange |
| 9×9 | adds Violet |

"Pink" is renamed Magenta. When the generator assigns colors, it keeps easily confused pairs from sharing long
borders. Red and Magenta are the most confusable pair, and Red–Orange, Orange–Yellow, Blue–Violet and
Violet–Magenta are next.

## 2. Swatches

- **Layout.** "Found 2/9" is replaced by one BLOQ-gem swatch per board color, in palette order: six to nine
  swatches. "Misses 0/3" stays as its own pill.
- **Checks.** A found color gets a white check badge, and its gem stays at full color.
- **Outlining a color.** Tapping a swatch draws a cyan ring around every tile of that color, including tiles with
  white Xs, red misses and revealed aliens. The other tiles are dimmed slightly. Tapping the same swatch again
  clears the outline, and tapping another switches it.
- **No effect on play.** Swatch taps never change marks, reveals or misses (checked in the emulator).

## 3. Empty-group cue

The cue is computed from what the player can see (`PuzzleState.emptyGroups`). A row, column or color is flagged
when all of these are true:

- No alien has been found in it.
- Every one of its crystals is ruled out. A crystal is ruled out if it is crossed out, a confirmed miss, or shares
  a row, column or color with a found alien.

The cue is a dashed amber outline that fades in, plus a line under the board such as "No candidates left in row
4. Check your marks." It clears as soon as a candidate comes back.

It never uses the hidden layout and never erases a mark. Solved groups are never flagged, and a correct solve
never raises it (unit-tested). White Xs are drawn on top of everything except the swatch ring, so they read as
clearly as in Build 02.

![Row 4 fully crossed out on Level 3: amber outline and the inline message](build03-empty-row-cue.jpg)

## 4. Aliens

- **Reveal animation.** A revealed alien climbs out in 240 ms, plays one expression and is settled by 700 ms. The
  expression is a blink, an antenna wiggle or a startled wide-eyed hop, chosen per tile.
- **Color stays readable.** The alien is smaller than in Build 02 (80% of the tile), and a ring in the crystal's
  own color stays around it.
- **Input is never blocked.** In the emulator, a mark placed about 350 ms after a reveal registered while the
  animation was still playing.

Reveal, miss, the three-miss limit and Undo work exactly as in Build 02.

## 5. Puzzle pipeline

| Part | File |
|---|---|
| Rules, palettes, any size from 6 to 9 | `src/puzzle/rules.ts` |
| Exhaustive solver (bitmask backtracking over every column of every row) | `src/puzzle/solver.ts` |
| Human-style deducer, which writes a step trace | `src/puzzle/deduce.ts` |
| Grades, stable IDs, duplicate check, validator | `src/puzzle/catalog.ts` |
| Seeded generator | `src/puzzle/generate.ts` |
| CLI: `npm run catalog -- generate` and `validate` | `tools/catalog.ts` |
| Sample set: 160 puzzles, 40 per size | `src/puzzle/catalog/sample.json` |

**Grades** are defined by technique. A puzzle's grade is the lowest one whose techniques finish it, and the
validator checks that the grade below cannot:

| Grade | Techniques allowed |
|---|---|
| 1 Intro | the last open crystal of a row, column or color |
| 2 Easy | + a color inside one row or column, and the reverse |
| 3 Medium | + two colors sharing two rows or columns |
| 4 Hard | + three-way sets and "an alien here would empty a group" |

A `score` field also ranks puzzles within a grade by the length of their deduction chain.

**Admission checks.** A puzzle enters the catalog only if all of these pass:

- It has exactly N colors, all from that size's palette, and each color group is connected.
- The exhaustive solver finds exactly one solution, and it matches the stored one.
- The deducer, limited to the grade's techniques, finishes with no guessing and reaches that solution.
- The grade below cannot finish it.
- The ID matches the board.
- It is not a duplicate. Boards are compared after renaming colors in order of first appearance and trying all
  eight rotations and mirrors. So a recolored, rotated or mirrored copy gets the same ID and is rejected, including
  copies of opening-pack levels.

**Each record keeps** a stable ID (`s9-…`, a hash of that canonical form), the size, the generator seed (the same
size and seed always regenerate the same board, which is tested), the grade, the score, the color art, the
solution and the deduction trace.

### Validation results

**Sample set (shipped).** The 160 sample puzzles plus the ten pack levels pass every check, with 0 errors and 0
duplicates. Validation takes under a second in `tests/catalog.test.ts`.

| Size | Admitted | Grade 1 / 2 / 3 / 4 | Steps in the trace |
|---|---|---|---|
| 6×6 | 40 | 16 / 16 / 3 / 5 | 6–10 |
| 7×7 | 40 | 13 / 16 / 9 / 2 | 7–12 |
| 8×8 | 40 | 3 / 16 / 15 / 6 | 8–14 |
| 9×9 | 40 | 3 / 16 / 15 / 6 | 9–14 |

**Scale run (not committed).** I asked for 1,000 puzzles per size. The run also confirms the checks are doing
work: some boards with a unique solution were still rejected because the deducer could not finish them without
guessing, and the four duplicates the sample run caught were the generator seeds the 7×7 and 8×8 pack levels came from.

| Size | Admitted | Seeds tried | Unique solution but needs guessing (rejected) | Grade 1 / 2 / 3 / 4 | Time |
|---|---|---|---|---|---|
| 6×6 | 1,000 | 5,046 | 4 | 400 / 400 / 129 / 71 | 19 s |
| 7×7 | 1,000 | 2,696 | 5 | 313 / 400 / 219 / 68 | 35 s |
| 8×8 | 1,000 | 2,336 | 9 | 159 / 400 / 332 / 109 | 2.6 min |
| 9×9 | 1,000 | 2,324 | 13 | 99 / 400 / 365 / 136 | 17 min |

Re-validating all 4,000 plus the pack with `catalog validate` found 0 errors and 0 duplicates, in 1.8 s. Grades 1
and 2 were capped at 40% of each size so that harder grades get a fair share; the "seeds tried" count includes
seeds skipped for that cap. Generation is single-threaded, so a catalog of several thousand levels per size is
an overnight job on one machine, or minutes split across cores.

## 6. Verification

**No physical iPhone was available, and no first-time player has tried the game.** Everything below ran in
Playwright's device emulation with real touch taps and drags:

- iPhone 14 (390×664 pt viewport)
- iPhone SE 1st gen (320×568)
- iPhone SE 3rd gen (375×667)

There are also 88 unit tests (Vitest).

- [ ] **Pending, needs a person:** a first-time player solves the opening 6×6 without coaching and can explain
  their early reveals.
- [x] **Every size fits in portrait.** The board and controls fit on all three emulated phones. Cell sizes:

  | Board | iPhone 14 | SE 3rd gen | SE 1st gen |
  |---|---|---|---|
  | 6×6 and 7×7 | 51 pt | 49 pt | 41 pt |
  | 8×8 | 45 pt | 43 pt | 36 pt |
  | 9×9 | 40 pt | 38 pt | 32 pt |

  The palette reads clearly with marks, misses and aliens on screen together; see the screenshots above. In this
  render, Red and Magenta differ in both hue and brightness, but this still needs a check on a real screen.
- [x] **Swatches.** Swatches gain checks as aliens are found and clear on Retry. A selected swatch also clears on
  Retry. Outlining works on marked, missed and revealed tiles and never changes the board.
- [x] **Empty-group cue.** Crossing out every crystal in a row flags it, and Undo clears the flag. A correct
  solve and solved groups never raise it.
- [x] **No accidental misses or reveals.** I ran a 260-action normal-solving fuzz on 6×6 and on 9×9 (rapid
  neighbouring taps, drags, a tap right after a drag, mark corrections, double-taps on marked tiles): 0 accidental
  reveals on either board. Deliberate reveals registered once. The alien animation never blocked the next input.
- [x] **Pack and sample checks.** The opening pack and the generated sample pass the uniqueness, no-guess and
  duplicate checks.
- [x] **Every level played.** All ten levels were played to the finish card with 0 misses. Levels 1 and 2 were
  played by following their lessons step by step, on all three emulated phones.
- [ ] **On a physical iPhone:** all of the above by hand, especially the Red and Magenta contrast and the 32 pt
  9×9 cells on a 4-inch SE.

### Fixed during testing

The board did not re-fit when the lesson text changed between two and three lines. Taps then landed one row off
on the iPhone SE emulator. The board now re-measures whenever its area changes (`ResizeObserver`). On short
screens, the header, swatches and text are tighter, so the 9×9 cells on a 1st-gen SE went from 29 pt to 32 pt.

Undo also stayed greyed out after a drag until the next tap. It now updates when the drag ends.

## 7. Open issues and likely sticking points

- **Accidental reveals.** The Build 02 case still stands: two taps on the same unmarked tile within 280 ms reveal
  it. The fuzz found no new cases.
- **Where a first-time player may stick** (a guess from the design, to confirm in playtests):
  - **Level 1, step 2** asks for row 1 and column 6 together. A player who crosses out only row 1 will see the
    instruction stay up. Column 6 needs five more Xs.
  - **Level 3** has only one abstract nudge. Its first move is spotting that Green's two crystals share column 2.
    If players stall there, a second lesson step pointing at Green is easy to add.
  - The empty-group cue only catches a wrong X once it empties a whole group. A wrong X that leaves the group
    with a candidate gives no warning, by design.
- **Paid hints and rewarded ads** are deferred as requested. The deducer's step trace already names the row,
  column or color behind each move, which is what a first hint would point to.
