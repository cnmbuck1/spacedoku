// The challenge samples (Chris, 2026-12-28): four ideas to try before any of them goes into the game. Nothing in the
// campaign, the Daily or the Weekend Set uses these twists. The boards are spares that no level uses.

import type { Level } from '../puzzle/boards';
import { SAMPLE } from '../puzzle/campaign';
import { deduceAt, type PuzzleRecord } from '../puzzle/catalog';
import { parseColorArt } from '../puzzle/rules';

/** The sample twists, on top of the game's own Twist values. */
export type LabTwist = 'nocross' | 'dark' | 'order' | 'onelife';

/** What a sample twist needs to start: the lamps (Lights out) or the color order (In order). */
export interface TwistSetup { lamps?: readonly number[]; order?: readonly number[] }

export interface LabLevel extends Level {
  boss: false;
  lab: { twist: LabTwist; slot: number; setup: TwistSetup };
}

export interface LabInfo {
  name: string;
  /** One line for the menu. */
  blurb: string;
  /** The strip under the board. */
  strip: string;
  /** The line above the board. */
  tip: string;
  /** The card before the board (trusted HTML). */
  rules: string[];
  /** Buttons this twist hides. */
  hide: ('btnUndo' | 'btnClear' | 'btnEliminate')[];
}

export const LAB: Record<LabTwist, LabInfo> = {
  nocross: {
    name: 'No crosses',
    blurb: 'No X marks at all. Work it out in your head and only reveal aliens.',
    strip: '<b>Double-tap</b> to reveal',
    tip: 'No X marks here. Hold the board in your head.',
    rules: ['<b>X marks are off.</b> Tapping and dragging do nothing.',
      'Work out where an alien is, then <b>double-tap</b> to reveal it.',
      'An empty crystal costs a miss, as usual. You have 3.'],
    hide: ['btnUndo', 'btnClear', 'btnEliminate'],
  },
  dark: {
    name: 'Lights out',
    blurb: 'The board starts dark. Every alien you find lights up the crystals around it.',
    strip: 'each alien <b>lights up</b> the board',
    tip: 'Start in the light. Rows, columns and "never touch" work in the dark too.',
    rules: ['Most of the board is <b>dark</b>, so you can\'t see those colors yet.',
      'Every alien you find <b>lights up</b> the crystals around it.',
      'You can still X or open a dark crystal. You never have to guess.'],
    hide: ['btnEliminate'],
  },
  order: {
    name: 'In order',
    blurb: 'The game names the color you have to find next, so you can\'t start with the easy ones.',
    strip: '',
    tip: 'Only the named color opens. Use X marks to keep track of the rest.',
    rules: ['The game names <b>one color at a time</b>.',
      'Only that color opens. Double-tapping another color does nothing and costs nothing.',
      'It may not be the easy one, so work out the others and <b>mark them with X\'s</b> as you go.'],
    hide: ['btnEliminate'],
  },
  onelife: {
    name: 'One life',
    blurb: 'Normal rules, but a single miss ends the board.',
    strip: '<b>one miss</b> ends the board',
    tip: 'Be sure before you double-tap.',
    rules: ['Play as usual: tap to mark, <b>double-tap</b> to reveal.',
      '<b>One miss ends it.</b> There are no spare tries.',
      'You never have to guess, so only open a crystal when you\'re sure.'],
    hide: [],
  },
};
export const LAB_TWISTS = Object.keys(LAB) as LabTwist[];

interface Pick { id: string; lamps?: number[] }
const PICKS: Record<LabTwist, Pick[]> = {
  nocross: [{ id: 's6-1uqqp5yvwsk' }, { id: 's7-0qz2dd9xpnn' }, { id: 's8-1owwdbtrejj' }],
  // Lamps found by search with solveDark: the dimmest starts that still finish with no guessing.
  dark: [{ id: 's7-2c71yhhedhw', lamps: [14, 46] }, { id: 's7-1rlfuuz9htz', lamps: [5, 41] }, { id: 's8-1ubzrtknkvd', lamps: [30, 0, 55] }],
  order: [{ id: 's7-1fs1g7t01cv' }, { id: 's8-1ze2i7ol01k' }, { id: 's9-1kgvvm01xs6' }],
  onelife: [{ id: 's7-16bbabasft4' }, { id: 's8-1ucdrzj4hoj' }, { id: 's9-1t95kensu1g' }],
};
export const SLOTS = 3;

/**
 * In order: the colors in the order the deducer finds them, shuffled in threes so the third-easiest comes first.
 * Any order can be finished without guessing, because opening an alien only confirms what logic already showed.
 */
export function colorOrder(r: PuzzleRecord): number[] {
  const grid = parseColorArt(r.art);
  const easy = deduceAt(grid, r.grade).steps.flatMap((s) => (s.place === undefined ? [] : [grid[s.place]]));
  const out: number[] = [];
  for (let i = 0; i < easy.length; i += 3) out.push(...easy.slice(i, i + 3).reverse());
  return out;
}

export function labLevel(twist: LabTwist, slot: number): LabLevel {
  const pick = PICKS[twist][slot];
  const r = SAMPLE.find((x) => x.id === pick.id);
  if (!r) throw new Error(`no spare board ${pick.id}`);
  return {
    id: `lab-${twist}-${r.id}`, number: slot + 1, name: LAB[twist].name, n: r.n, goal: 'Challenge sample',
    lesson: [{ text: LAB[twist].tip }], colors: parseColorArt(r.art), creatures: [...r.solution], seed: r.seed ?? 0,
    grade: r.grade, walkthrough: [], boss: false,
    lab: { twist, slot, setup: { lamps: pick.lamps, order: twist === 'order' ? colorOrder(r) : undefined } },
  };
}
