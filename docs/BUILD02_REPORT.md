# Spacedoku Build 02 report

Built on Build 01. Date: 28 November 2026. The rules, the three boards, their unique solutions and their no-guess
paths are unchanged.

![Gameplay: BLOQ board and gems with an alien, white marks and a red miss](build02-gameplay.jpg)

*Emulated iPhone 14 viewport. Row 1, column 8 is a found alien. Row 5, column 5 is a miss with a red X. Row 1
and column 8 carry white Xs, plus one more X at row 7, column 7.*

## 1. BLOQ assets used

Build 01 looked only at BLOQ's `main` branch, which stops at Build 4 and has metal tiles. BLOQ's crystal work
lives on its later build branches. Spacedoku now uses BLOQ **Build 8** (branch `build-5` of `cnmbuck1/bloq`,
which carries Builds 5 to 8). That is the most recent build of the crystal look; the Build 9 branch changes
only an animation file.

| BLOQ source (branch `build-5`) | Used in Spacedoku | Loaded from |
|---|---|---|
| `src/assets/gems/{ruby,amber,topaz,emerald,aqua,sapphire,amethyst,pink,diamond}.webp`: path-traced gem renders (Blender Cycles, `tools/render/crystal_scene.py`) | The nine crystal colors, copied byte for byte (`SOURCE.sha256`) | `src/assets/gems/`, inlined by `src/render/gems.ts` |
| `src/assets/gems/compartment.webp`: one recessed cell rendered at one pitch | The board's recessed cells, tiled 9×9 | same |
| `src/render/gems.ts`: loader, `GEM_SPAN`, `GEM_RISE` | Loader and seating constants, with BLOQ's material mapping replaced by the nine colors | `src/render/gems.ts` |
| `src/render/blocks.ts` `paintBoard8`: gunmetal frame, bevel, tiled compartment field, cyan corner brackets | Copied, with the field generalized from 8×8 to 9×9 | `src/render/crystal.ts` `paintBoard8` |
| `src/render/blocks.ts` `paintGem8` and `gemRect`: the stone at 94% of the cell over a contact shadow | Copied | `src/render/crystal.ts` `drawGem`, `src/render/gems.ts` `gemRect` |
| BLOQ's additive self-brightening of a stone (clears and placement) | Reveal flash and the finish light wave | `src/render/crystal.ts` `brightenGem` |
| `GameView.resize` Build 8 proportions (slim frame, pad) | Board layout | `src/render/boardView.ts` `resize` |

Color mapping: Red = ruby, Orange = amber, Yellow = golden topaz, Green = emerald, Teal = aquamarine,
Blue = royal sapphire, Violet = amethyst, Pink = pink sapphire, White = diamond.

### Color tuning for the phone

The renders are unchanged on disk. Two stones get a channel gain at load time, applied to a copy
(`TUNE` in `src/render/gems.ts`):

- **Yellow vs orange.** BLOQ's golden topaz averages hue 37°, too close to amber at 22°. Yellow is pushed to
  about 53°.
- **Red vs pink.** Pink is lifted lighter and cooler: 315° at lightness 0.51, against ruby at 357° and 0.44. The
  two now differ in brightness as well as hue.

Region boundaries are drawn over the stones' edges as a dark groove with a bright core, so color groups also read
by shape. The Build 01 drawn crystals remain only as a fallback if the images fail to decode.

## 2. Marking and revealing

The Reveal button and reveal mode are gone. The gesture logic is one state machine with no DOM
(`src/game/gesture.ts`), and `tests/gesture.test.ts` tests it with a fake clock.

- **Single tap** toggles a white X. It is held for 280 ms (`DOUBLE_TAP_MS`) so that a second tap on the same tile
  can become a double-tap with no X flashing in between. A faint ring shows on the tile during that wait. Touching
  a different tile, starting a drag, or a cancelled touch commits the tap at once, so quick taps on different tiles
  stay independent.
- **Double-tap** means the second tap touches down within 280 ms of the first lifting, on the same tile.
  - If the tile was unmarked when the first tap began, it is revealed.
  - If it had an X, the X is cleared once and no miss is spent.
  - Revealed tiles ignore taps and double-taps; both counters stay unchanged.
- **Drag** marks the starting tile and every tile it crosses, once each, and never erases. A drag clears any
  pending double-tap, and the next tap starts fresh.
- **Undo mark** reverses the last tap or whole drag. It never touches reveals or misses.
- **Restart** (and Retry) start a fresh attempt: the board is clear and both counters are back to zero.

## 3. Hits and misses

- **Correct reveal.** The stone flashes and the alien climbs out onto the tile, blinks and stays there until the
  attempt ends. The gameplay orb capsule is gone; the orb remains in the wordmark, the icon and the launch image.
- **Miss.** The tile flashes red and shakes, then keeps a bold red X on a darkened stone that still shows its
  color.
- **Counters.** **Found n/9** and **Misses n/3** sit together at the top. Misses one and two let play continue.
  The third shows its red X, then a Retry bar replaces the controls, so the whole board stays visible.

## 4. Teaching

- **Clues.** Board 1 opens with "Find the color with only one tile. Double-tap that tile to reveal the alien."
  After the first correct reveal it becomes "Now cross out that alien's row, column and color. Tap or drag to
  mark." Boards 2 and 3 have their own opening and follow-up clues.
- **How-to line.** "**Tap** or **drag** to mark · **Double-tap** to reveal" sits directly under the board.
- **Layout.** Undo and Restart share one row now that the Reveal button is gone. The board takes the freed room:
  about 95% of the width, as in BLOQ Build 8, with 40 pt cells on iPhone 14 and 33 pt on iPhone SE.

## 5. Verification

**No physical iPhone was available.** Everything below ran in Playwright's iPhone 14 and iPhone SE device
emulation (touch events, the real double-tap timing), plus unit tests.

- [x] Rapid marking of neighbouring tiles, unmark and re-mark of the same tile, a double-tap on a marked tile, a
  drag across the board, and a tap right after a drag. None spends a miss. Covered by unit tests and by a 260-action
  "normal solving" run in the emulator with 0 accidental reveals.
- [x] A double-tap on a known correct tile and on a known empty tile each produce exactly one result. Both stay
  visible, and repeated taps leave both counters unchanged (unit tests and emulator).
- [x] Play continues after misses one and two; the third ends the attempt; Retry is clean (0/9, 0/3, no marks).
  Undo affects marks only (emulator: two Undos after two misses left Misses at 2/3).
- [x] Colors, white Xs, red Xs and aliens read at a glance in the screenshot above and on a fully marked board.
- [x] All three boards played in the emulator along their documented deduction paths: 9/9 found, 0 misses, the
  clue advances after the first find, and the finish card appears. Done on both iPhone 14 and iPhone SE.
- [ ] **On a physical iPhone:** all of the above by hand.

### Remaining accidental-reveal case

Any two taps on the same unmarked tile within 280 ms reveal it. That is the double-tap. In the emulated
normal-solving run this happened only when the script tapped the same tile again sooner than a person
reasonably would. The early runs found three such script artefacts, which I removed. With same-tile re-taps at
330 ms or more, there were 0 reveals.

Two real-world risks to watch on the phone:

1. **"Did my tap register?"** Because a single tap's X appears about 280 ms after the finger lifts, a player
   who taps again fast thinking the first tap was missed will reveal. The press ring is there to prevent this,
   but it needs checking by hand.
2. **Mark corrections are safe by construction.** A player can't see the first X until the window has closed,
   so unmarking it is always a second, separate tap.

If either shows up in playtests, the levers are: a shorter window (220 ms), requiring both taps within a
smaller distance, or showing the X immediately and replacing it with the reveal on the second tap (a brief
flash, which Build 02 asked to avoid).
