// The challenges (Chris). A twist changes how a board is played, never the board itself, so any level can be played with
// or without one. Used by the campaign's challenge levels (601+), the Wednesday Daily and the weekend set.
//   crosses  Crosses first: cross out every empty tile (an X on an alien is refused and costs a miss); when the last empty
//            tile gets its X, every alien still hidden pops out at once. A double-tap still opens a tile (2026-12-16:
//            refusing it read as broken), so a player sure of an alien can bring it out early.
//   nocross  No crosses: X marks are off, so the player keeps the board in their head and only reveals aliens.
//   dark     Lights out: only lit crystals show; every alien found lights up the ones around it (src/puzzle/dark.ts).
// No crosses and Lights out replaced No wrong marks in 1.4.0 (Chris, 2026-12-28: too close to normal play).

import dark from './catalog/dark.json';

export type Twist = 'none' | 'crosses' | 'nocross' | 'dark';
export type Challenge = Exclude<Twist, 'none'>;

export interface ChallengeInfo {
  name: string;
  /** One line for lists, and the line above the board. */
  note: string;
  /** The strip under the board (trusted HTML). */
  strip: string;
  /** The card before the board (trusted HTML). */
  rules: readonly string[];
  /**
   * Buttons with nothing to do under this twist: grayed out in their usual places, so Reveal never moves or grows (Chris,
   * 2026-12-28: a wide Reveal alone in the middle looked free). Lights out has no Hint, as its reasons would give dark colors away.
   */
  off: readonly ('btnUndo' | 'btnClear' | 'btnEliminate')[];
}

export const CHALLENGES: Record<Challenge, ChallengeInfo> = {
  crosses: {
    name: 'Crosses first',
    note: 'Cross out every empty crystal and the aliens come out. An X on an alien costs a miss.',
    strip: '<b>X</b> only empty crystals',
    rules: ['<b>Cross out</b> every empty crystal: tap or drag.',
      '<b>Don\'t X an alien.</b> That crystal refuses it, and it costs a miss.',
      'Cross the last empty one and <b>every alien pops out</b> on its own. Sure of one early? Double-tap it.'],
    off: [],
  },
  nocross: {
    name: 'No crosses',
    note: 'No X marks here. Hold the board in your head.',
    strip: '<b>Double-tap</b> to reveal',
    rules: ['<b>X marks are off.</b> Tapping once and dragging do nothing.',
      'Work out where an alien is, then <b>double-tap</b> to reveal it.',
      'An empty crystal costs a miss, as usual.'],
    off: ['btnUndo', 'btnClear', 'btnEliminate'],
  },
  dark: {
    name: 'Lights out',
    note: 'Start in the light. Every alien you find lights up more of the board.',
    strip: 'each alien <b>lights up</b> more',
    rules: ['Part of the board is <b>dark</b>, so you can\'t see those colors yet.',
      'Every alien you find <b>lights up</b> the crystals around it. A <b>white line</b> is where a color ends. Where it <b>spills into the dark</b>, it goes on.',
      'You can still X or open a dark crystal. You never have to guess.'],
    off: ['btnEliminate'],
  },
};

/**
 * Starting lights by board id, made by `npm run dark`: only boards that can be finished from them with no guessing are
 * listed. A campaign level listed here plays Lights out.
 */
export const LAMPS: { readonly [K in 'campaign' | 'daily' | 'weekend']: Readonly<Record<string, readonly number[]>> } = dark;
