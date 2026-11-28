# Spacedoku

**Find the nine creatures hiding under the crystal tiles.** A Cnmbuck Studios logic puzzle for iPhone (portrait),
built as a TypeScript web app wrapped with Capacitor, the same stack as BLOQ and Gravitor.

Build 02 is a small prototype: one screen, three hand-checked 9×9 boards, BLOQ's recessed board and gem
renders, and the mark → deduce → reveal loop. See [`docs/BUILD02_REPORT.md`](docs/BUILD02_REPORT.md) for what
changed and what still needs a physical iPhone, and [`docs/BUILD01_REPORT.md`](docs/BUILD01_REPORT.md) for the
boards' deduction paths.

## Rules

- One creature in every **row**.
- One creature in every **column**.
- One creature in every **color**.

Creatures may sit next to each other, diagonally included. The colors never change; only your marks and
reveals do.

## Controls

| | |
|---|---|
| **Tap** | Place or remove a white X. |
| **Drag** | Cross out every tile the finger passes over. A drag never erases. |
| **Double-tap** | Reveal an unmarked tile. On a tile with an X, a double-tap only clears the X. |
| **Undo mark** | Takes back the last tap or the whole last drag. Never undoes a reveal or a miss. |
| **Restart** | A fresh attempt: clear board, Found 0/9, Misses 0/3. |

A wrong reveal leaves a red X. The third miss ends the attempt and offers Retry.

Tap the wordmark five times to open the Playtest sheet (board picker, miss log, copy as JSON).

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
src/render/   Canvas 2D board: BLOQ Build 8 frame, compartments and gem renders (src/assets/gems), marks, aliens
src/game/gesture.ts  tap / double-tap / drag state machine
src/ui/       input (drag marking with a grid walk so fast swipes skip nothing), styles, icon/launch art
src/brand/    the Cnmbuck orb, copied unchanged from cnmbuck1/cnmbuckstudios-brand (sha256 checked)
tools/        authoring helpers: candidate board search and deduction-path printer (not shipped)
```

### The orb

`src/brand/cnmbuck-orb.ts` is the canonical brand-kit file, byte for byte. Check it with:

```sh
(cd src/brand && sha256sum -c cnmbuck-orb.ts.sha256)   # cnmbuck-orb.ts: OK
```
