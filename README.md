# Crystalien

*A sudoku-style alien hunt.* (Repo and code still use the working name Spacedoku.)

**Find the nine creatures hiding under the crystal tiles.** A Cnmbuck Studios logic puzzle for iPhone (portrait),
built as a TypeScript web app wrapped with Capacitor, the same stack as BLOQ and Gravitor.

Build 03 opens with a hand-reviewed pack of ten levels that teach one idea at a time on a 6×6 board, then grow
through 7×7 and 8×8 to 9×9. Levels 11–170 are the 160 validated sample puzzles, in blocks of ten that mix easy and
hard and end on a "boss" level (list in [`docs/LEVELS.md`](docs/LEVELS.md)). The game remembers the current level
between launches. A generator and validator build graded, de-duplicated puzzles for all four sizes. See
[`docs/BUILD03_REPORT.md`](docs/BUILD03_REPORT.md) for what changed and what still needs a physical iPhone,
[`docs/DEDUCTION_PATHS.md`](docs/DEDUCTION_PATHS.md) for every level's no-guess path, and the Build 01 and 02
reports for earlier decisions.

## Rules

An N×N board (6 to 9) has exactly N crystal colors and hides N aliens:

- One alien in every **row**.
- One alien in every **column**.
- One alien in every **color**.

- No two aliens **touch**, not even diagonally.

The colors never change; only your marks and reveals do.

## Controls

| | |
|---|---|
| **Tap** | Place or remove a white X. |
| **Drag** | Cross out every tile the finger passes over. A drag never erases. |
| **Double-tap** | Reveal an unmarked tile. On a tile with an X, a double-tap only clears the X. |
| **Undo mark** | Takes back the last tap or the whole last drag. Never undoes a reveal or a miss. |
| **Restart** | A fresh attempt: clear board, Found 0/9, Misses 0/3. |

| **Swatch** | Outline every crystal of that color. Tap again to clear. Never changes the board. |

A wrong reveal leaves a red X. The third miss ends the attempt and offers Retry. A swatch gets a check when its
color's alien is found. If a row, column or color has no possible alien left, it gets a soft amber outline and
the line under the board says so.

## Daily Puzzle

The calendar button in the header opens the Daily: one board a day, the same for every player, picked from the
device's local date with no server (`src/puzzle/daily.ts`). Each weekday has a slot, from 7×7 Easy on Monday to
9×9 Hard on Sunday, filled from a pool of 371 validated boards (`src/puzzle/catalog/daily.json`, built by
`npm run daily`; a year before any board repeats, none of them a campaign level). Solving it extends the daily
streak shown on the calendar and gives a gift: +1 Hint every day, +1 Reveal and 2 Hints every 7th day, 3 Reveals
and 3 Hints every 30th. Share Result opens the share sheet with a Wordle-style emoji line (👽 found, ❌ miss,
💡 Hint, 🔮 Reveal). A device date set back more than a day records nothing (`src/game/dailyProgress.ts`). The
Daily never touches the level win streak or the saved campaign level.

In TestFlight and dev copies, tap the wordmark five times to open the Playtest sheet (level picker, miss and lesson
log, copy as JSON). App Store copies ignore the taps.

## Run it

```sh
npm install
npm run dev            # http://localhost:5173 (also on your LAN, so you can open it on a phone)
npm test               # unit tests, including board validation (Vitest)
npm run validate       # opening pack + sample catalog: colors, unique solution, no-guess path, grade, duplicates
npm run catalog -- generate --per-size 40 --out src/puzzle/catalog/sample.json
npm run catalog -- validate src/puzzle/catalog/sample.json
npm run search -- intro 6   # authoring: candidate boards for one lesson (also isolate, combine, grade N G)
npm run paths          # rewrite docs/DEDUCTION_PATHS.md
npm run typecheck
npm run build          # web build in dist/
npm run build:preview  # one self-contained HTML file in preview/spacedoku.html
npm run assets         # re-render resources/icon-1024.png and splash-2732.png from the game's drawing code
```

### iPhone

The Xcode project is committed in `ios/` (Crystalien, bundle id `com.cnmbuckstudios.crystalien`, portrait, iPhone only, version 1.0.0). The web build in
`ios/App/App/public` is generated, so run `npm run ios:sync` after any web change.

```sh
npm run ios:sync       # web build + copy into ios/
npm run ios:open       # open in Xcode (Mac only)
```

App icon and launch image come from `resources/` (`npm run assets`); copy them into
`ios/App/App/Assets.xcassets` without an alpha channel (App Store Connect rejects icons with one).
`ios/App/App/PrivacyInfo.xcprivacy` declares no tracking and no data collected, and `Info.plist` sets
`ITSAppUsesNonExemptEncryption = NO`, so builds skip the export compliance question.

### TestFlight

`.github/workflows/testflight.yml` builds on a macOS 26 runner and uploads to TestFlight. Run it from
Actions > TestFlight > Run workflow. It needs four repository secrets: `APP_STORE_CONNECT_KEY_ID`,
`APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY` (the whole .p8 file) and `APPLE_TEAM_ID`.
Signing is automatic through the API key. The build number is the workflow run number; raise
`BUILD_OFFSET` if a build was ever uploaded with a higher number from Xcode. Bump the marketing
version with `MARKETING_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`.

## Layout

```
src/puzzle/   rules and palettes, opening pack (boards.ts), solver (exhaustive), deducer (no-guess path),
              catalog.ts (grades, puzzle IDs, duplicate check, validator), generate.ts (seeded generator),
              catalog/sample.json (generated sample set), campaign.ts (level order, boss levels, names)
src/game/     puzzle state (marks, reveals, undo, misses, empty-group check), lessons, playtest log
src/render/   Canvas 2D board: BLOQ Build 8 frame, compartments and gem renders (src/assets/gems), marks, aliens
src/game/gesture.ts  tap / double-tap / drag state machine
src/ui/       swatches, input (drag marking with a grid walk so fast swipes skip nothing), styles, icon/launch art
tools/        catalog CLI, lesson search, deduction-path printer (not shipped)
```
