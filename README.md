# Spacedoku

**Find the nine creatures hiding under the crystal tiles.** A Cnmbuck Studios logic puzzle for iPhone (portrait),
built as a TypeScript web app wrapped with Capacitor, the same stack as BLOQ and Gravitor.

Build 01 is a deliberately small prototype: one screen, three hand-checked 9×9 boards and the basic
mark → deduce → reveal loop. See [`docs/BUILD01_REPORT.md`](docs/BUILD01_REPORT.md) for what is in it,
the deduction path for each board and what still needs a physical iPhone.

## Rules

- One creature in every **row**.
- One creature in every **column**.
- One creature in every **color**.

Creatures may sit next to each other, diagonally included. The colors never change; only your marks and
reveals do.

## Controls

| | |
|---|---|
| **Mark** (default) | Tap a tile to place or remove an X. Drag to cross out many tiles in one stroke; a drag never erases. |
| **Reveal** | Tap **Reveal**, then tap an unmarked tile. Right or wrong, the game drops back to Mark mode. A drag while Reveal is armed cancels it. |
| **Undo** | Takes back the last tap or the whole last drag. |
| **Restart** | Back to the starting board. |

Tap the wordmark five times to open the Playtest sheet (board picker, wrong-reveal log, copy as JSON).

## Run it

```sh
npm install
npm run dev            # http://localhost:5173 (also on your LAN, so you can open it on a phone)
npm test               # unit tests, including board validation (Vitest)
npm run validate       # just the board checks: unique solution + no-guess deduction path
npm run typecheck
npm run build          # web build in dist/
npm run build:preview  # one self-contained HTML file in preview/spacedoku.html
npm run assets         # re-render resources/icon-1024.png and splash-2732.png from the game's drawing code
```

### iPhone

Needs a Mac with Xcode.

```sh
npx cap add ios        # first time only: creates ios/
npm run ios:sync
npm run ios:open
```

Drop `resources/icon-1024.png` and `resources/splash-2732.png` into the Xcode asset catalog, or run
`npx @capacitor/assets generate --ios`.

## Layout

```
src/puzzle/   rules, boards (color grids + hidden locations), solver (counts solutions), deducer (no-guess path)
src/game/     puzzle state (marks, reveals, undo, miss log) and the on-device playtest log
src/render/   Canvas 2D board: BLOQ frame and tile construction re-cut as crystals, X marks, orb capsule, Blip
src/ui/       input (drag marking with a grid walk so fast swipes skip nothing), styles, icon/launch art
src/brand/    the Cnmbuck orb, copied unchanged from cnmbuck1/cnmbuckstudios-brand (sha256 checked)
tools/        authoring helpers: candidate board search and deduction-path printer (not shipped)
```

### The orb

`src/brand/cnmbuck-orb.ts` is the canonical brand-kit file, byte for byte. Check it with:

```sh
(cd src/brand && sha256sum -c cnmbuck-orb.ts.sha256)   # cnmbuck-orb.ts: OK
```
