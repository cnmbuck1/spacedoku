# Spacedoku Build 03 report

Built on Build 02. Date: 28 November 2026.

**Revision (same day), after Chris's review:**

- **Aliens never touch, diagonals included.** Chris found a board where the green and blue aliens touched
  diagonally. The rule is now enforced everywhere: the solver, the deducer, the generator, the validator and the
  on-screen rule ("One alien per row, column and color. Aliens never touch."). This replaces the Build Sheet 01
  rule, which allowed diagonal neighbours. All ten levels and the whole sample set were rebuilt under it.
- **More alien animation.** The reveal is now a 1.45 s sequence, and found aliens keep doing small things while
  you play (section 4).
- **The alien replaces the check.** A found color's swatch now shows a small alien badge instead of a check mark.

| First 6×6 (Level 1) | 9×9 with the Orange swatch selected | Level 1, second alien mid-reveal |
|---|---|---|
| ![Level 1, First Light, 6×6](build03-6x6-level1.jpg) | ![First Find, 9×9, Orange outlined over white Xs, a red X and a found alien](build03-9x9-swatch.jpg) | ![Level 1 with Red and Green found; the Green alien smiles mid-hop](build03-reveal-anim.jpg) |

*Emulated iPhone 14 viewport. Middle: Red and Orange aliens found, so both swatches carry an alien badge. The
Orange outline covers a found alien, a red miss, white Xs and the open Orange crystals. Right: the Green alien
mid-reveal, smiling, with its row, column, color and the crystals touching the Red alien crossed out.*

## 1. Opening pack

The pack has ten levels. It starts with three 6×6 lessons and adds one board size at a time. Difficulty is set by
the reasoning a board needs, not by its size, so each new size starts easy again.

| # | Name | Size | Grade | Teaching goal |
|---|---|---|---|---|
| 1 | First Light | 6×6 | 1 Intro | Red has one crystal. Reveal it, cross out its row, column and the crystals touching it, and Green has one crystal left. The chain continues to the end. |
| 2 | Color Corral | 6×6 | 2 Easy | Isolating a color. All Yellow crystals sit in column 1, so column 1's alien is Yellow. This level introduces the swatches. |
| 3 | Crossroads | 6×6 | 2 Easy | Rows, columns and colors together, plus a crystal that touches every open crystal of a line. One opening nudge, then one line. |
| 4 | Wider Field | 7×7 | 1 Intro | The Level 1 idea on a larger board. Teal joins the palette. |
| 5 | Boxed In | 7×7 | 2 Easy | Isolation in both directions: a color that fits in one row, and a row that is all one color. |
| 6 | Orange Joins | 8×8 | 2 Easy | A chain of isolation and touching steps. Orange joins the palette. |
| 7 | Pair Play | 8×8 | 3 Medium | Two colors that fit inside the same two rows use both rows up. |
| 8 | First Find | 9×9 | 2 Easy | Opens on a one-crystal Red. Violet joins the palette. |
| 9 | Color Lock | 9×9 | 2 Easy | No free crystal: opens by isolating a color inside one column. |
| 10 | Chain of Deductions | 9×9 | 3 Medium | A long chain that needs pairs of colors sharing two rows or columns. |

The three 9×9 levels are new: the Build 01 boards were made for the old rule, which allowed diagonal neighbours.

- **Inline lessons.** Each level shows one short instruction at a time. An instruction moves on when the player
  does what it asks: reveals a named alien, crosses out a named row, column or color, or taps a named swatch. If
  the player goes ahead on their own, the lesson skips forward. It never moves backward, even after an Undo.
  - Level 1 has five steps: reveal Red, cross out its row, column and the crystals touching it, reveal Green,
    cross out the same for Green, then "keep going".
  - Level 2 has five steps: tap the Yellow swatch, cross out the rest of column 1, reveal Green, cross out its
    lines and neighbours, then a closing tip.
  - From Level 3 on, a level gets one nudge, then one line.
- **Written paths.** `docs/DEDUCTION_PATHS.md` holds, for every level, the board, the solver's answer, the lesson,
  a walkthrough and the deducer's full step list.
- **How the levels were chosen.** The 6×6, 7×7 and 8×8 layouts came from the generator. The lesson search
  (`npm run search`) filtered them; for example, Level 1 had to give a single obvious next find after each of its
  first three cross-outs. The 9×9 levels also came from the generator this time. I then checked each one by hand and played it in the emulator.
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
- **Alien badges.** When a color's alien is found, the same alien pops into a round badge on that color's swatch,
  where the check used to be. The gem stays at full color.
- **Outlining a color.** Tapping a swatch draws a cyan ring around every tile of that color, including tiles with
  white Xs, red misses and revealed aliens. The other tiles are dimmed slightly. Tapping the same swatch again
  clears the outline, and tapping another switches it.
- **No effect on play.** Swatch taps never change marks, reveals or misses (checked in the emulator).

## 3. Empty-group cue

The cue is computed from what the player can see (`PuzzleState.emptyGroups`). A row, column or color is flagged
when all of these are true:

- No alien has been found in it.
- Every one of its crystals is crossed out or a confirmed miss. (Revised 2026-12-23: a crystal that only a found
  alien rules out no longer counts, because flagging it gave that deduction away.)

The cue is a dashed amber outline that fades in, plus a line under the board such as "No candidates left in row
4. Check your marks." It clears as soon as a candidate comes back.

It never uses the hidden layout and never erases a mark. Solved groups are never flagged, and a correct solve
never raises it (unit-tested). White Xs are drawn on top of everything except the swatch ring, so they read as
clearly as in Build 02.

![Row 4 fully crossed out on Level 3: amber outline and the inline message](build03-empty-row-cue.jpg)

## 4. Aliens

- **Reveal animation (1.45 s).** Sparkles burst from the crystal, the alien pops out with an overshoot, hops with a
  squash on landing, waves with a smile, and ends on an expression: a blink, an antenna wiggle or a startled
  wide-eyed hop, chosen per tile.
- **Idle life.** Every found alien does something small every 4 to 7 seconds: a blink, an antenna wiggle, a look
  around or a wave. The aliens take turns rather than moving together. Idle actions are off when the phone's
  Reduce Motion setting is on.
- **Color stays readable.** The alien is smaller than in Build 02 (80% of the tile), and a ring in the crystal's
  own color stays around it.
- **Input is never blocked.** In the emulator, a mark placed about 350 ms after a reveal registered while the
  animation was still playing. The finish card still appears 0.7 s after the last find.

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
| 1 Intro | the last open crystal of a row, column or color (after crossing out a found alien's row, column, color and neighbours) |
| 2 Easy | + a color inside one row or column, and the reverse; and a crystal that touches every open crystal of a row, column or color |
| 3 Medium | + two colors sharing two rows or columns |
| 4 Hard | + three-way sets and "an alien here would empty a group" |

A `score` field also ranks puzzles within a grade by the length of their deduction chain.

**Admission checks.** A puzzle enters the catalog only if all of these pass:

- It has exactly N colors, all from that size's palette, and each color group is connected.
- The exhaustive solver finds exactly one solution (one alien per row, column and color, none touching), and it
  matches the stored one. The stored solution is also re-checked against the rules.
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
| 6×6 | 40 | 7 / 16 / 6 / 11 | 6–22 |
| 7×7 | 40 | 1 / 16 / 13 / 10 | 7–26 |
| 8×8 | 40 | 0 / 16 / 11 / 13 | 10–25 |
| 9×9 | 40 | 0 / 12 / 12 / 16 | 11–30 |

The no-touch rule makes boards harder: grade 1 boards are now rare above 7×7, so the larger sizes start at Easy.

**Scale run (not committed).** I asked for 1,000 puzzles per size. The run also confirms the checks are doing
work: some boards with a unique solution were still rejected because the deducer could not finish them without
guessing.

| Size | Admitted | Seeds tried | Unique solution but needs guessing (rejected) | Grade 1 / 2 / 3 / 4 | Time |
|---|---|---|---|---|---|
| 6×6 | 1,000 | 2,296 | 94 | 142 / 400 / 236 / 222 | 7 s |
| 7×7 | 1,000 | 1,788 | 97 | 58 / 400 / 277 / 265 | 12 s |
| 8×8 | 1,000 | 1,472 | 111 | 26 / 400 / 284 / 290 | 36 s |
| 9×9 | 1,000 | 1,333 | 114 | 11 / 400 / 289 / 300 | 3.2 min |

Re-validating all 4,000 plus the sample and the pack (4,010 boards) with `catalog validate` found 0 errors and 0
duplicates, in 5.1 s. The no-touch rule also makes generation much faster, because it prunes the solver's search. Grades 1
and 2 were capped at 40% of each size so that harder grades get a fair share; the "seeds tried" count includes
seeds skipped for that cap. Generation is single-threaded, so a catalog of several thousand levels per size is
a few minutes per thousand boards on one machine.

## 6. Verification

**No physical iPhone was available, and no first-time player has tried the game.** Everything below ran in
Playwright's device emulation with real touch taps and drags:

- iPhone 14 (390×664 pt viewport)
- iPhone SE 1st gen (320×568)
- iPhone SE 3rd gen (375×667)

There are also 90 unit tests (Vitest), including one that no level's aliens touch.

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

  ![Level 6, 8×8, on the 1st-gen iPhone SE](build03-8x8-iphone-se.jpg)
- [x] **Swatches.** Swatches gain alien badges as aliens are found and clear on Retry. A selected swatch also clears on
  Retry. Outlining works on marked, missed and revealed tiles and never changes the board.
- [x] **No touching aliens.** Every pack level, all 160 sample puzzles and all 4,000 scale-run puzzles pass the
  validator with the no-touch rule; the stored solutions are checked against it too.
- [x] **Empty-group cue.** Crossing out every crystal in a row flags it, and Undo clears the flag. A correct
  solve and solved groups never raise it.
- [x] **No accidental misses or reveals.** After the revision I ran a 260-action normal-solving fuzz on 6×6 and on 9×9 (rapid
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

Undo also stayed greyed out after a drag until the next tap. It now updates when the drag ends. After the longer
reveal animation the finish card arrived late; it is now capped at 0.7 s after the last find.

## 7. Open issues and likely sticking points

- **Accidental reveals.** The Build 02 case still stands: two taps on the same unmarked tile within 280 ms reveal
  it. The fuzz found no new cases.
- **Where a first-time player may stick** (a guess from the design, to confirm in playtests):
  - **Level 1, step 2** asks for row 1, column 3 and the crystals touching the alien together. A player who
    crosses out only row 1 will see the instruction stay up until column 3 and the neighbours are done too.
  - **The touching rule is new to players.** Forgetting to cross out the diagonal neighbours is likely to be the
    most common slip. The lessons mention it at every early step, but it needs watching in playtests.
  - **Level 3** has only one abstract nudge, and it also asks for the "touches every open crystal" idea. If players
    stall there, a second lesson step pointing at the first move is easy to add.
  - The empty-group cue only catches a wrong X once it empties a whole group. A wrong X that leaves the group
    with a candidate gives no warning, by design.
- **Paid hints and rewarded ads** are deferred as requested. The deducer's step trace already names the row,
  column or color behind each move, which is what a first hint would point to.
