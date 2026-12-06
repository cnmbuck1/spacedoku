// The two hints, shown to players as Hint and Reveal (internally 'eliminate' and 'alien', which are also the
// saved wallet keys). Both read only what the player can see plus the hidden layout, and both teach through the
// no-guess deducer where they can, so a hint is always the next step a careful player could have found.
//
//   Hint       crosses out tiles that cannot hold an alien. First the "cleanup" tiles (the row, column and color
//              of a found alien and the tiles touching it). If those are all crossed already, it plays the
//              deducer's simplest next step from the player's position and crosses out what that step rules out.
//   Reveal     reveals one alien: the one the deducer would find next, so it lands where the logic is heading.
//
// Wrong white Xs (an X on an alien) are ignored as knowledge, never revealed, so a hint cannot leak where the
// player went wrong. A hint never costs a miss and never touches the undo stack.

import { deduce, type Step } from '../puzzle/deduce';
import { cellName, colOf, neighbours8, rowOf } from '../puzzle/rules';
import type { Group, PuzzleState } from './state';

export type HintKind = 'eliminate' | 'alien';

export interface EliminateHint {
  /** Tiles to cross out (all currently unmarked and unopened). */
  cells: number[];
  /** A forced alien the step points at, to highlight (not revealed). */
  focus?: number;
  /** Player-facing explanation of why these tiles can't hide an alien. */
  text: string;
  /** Rows, columns or colors the reasoning is about, to outline on the board. */
  why: Group[];
  /** The deducer technique used, or 'cleanup' / 'fallback'. */
  kind: Step['kind'] | 'cleanup' | 'fallback';
}

/** What the player knows for certain: found aliens, misses and correct white Xs. */
function knowledge(st: PuzzleState) {
  const aliens = new Set(st.board.creatures);
  const out = [...st.misses];
  st.marks.forEach((m, c) => { if (m && !aliens.has(c)) out.push(c); });
  return { creatures: [...st.found], out };
}

/** Open (unmarked, unopened) tiles in a found alien's row, column or color, or touching it. */
export function cleanupCells(st: PuzzleState): number[] {
  const { n } = st;
  const colors = st.board.colors;
  const out = new Set<number>();
  for (const a of st.found) {
    for (let c = 0; c < n * n; c++) {
      if (c !== a && (rowOf(c, n) === rowOf(a, n) || colOf(c, n) === colOf(a, n) || colors[c] === colors[a])) out.add(c);
    }
    for (const c of neighbours8(a, n)) out.add(c);
  }
  return [...out].filter((c) => !st.marks[c] && !st.isRevealed(c)).sort((a, b) => a - b);
}

/** The next Eliminate hint, or null when there is nothing left to cross out (or the attempt is over). */
export function eliminateHint(st: PuzzleState): EliminateHint | null {
  if (st.over) return null;
  const clean = cleanupCells(st);
  if (clean.length) {
    return {
      kind: 'cleanup', cells: clean, why: [],
      text: clean.length === 1
        ? 'This tile shares a row, column or color with a found alien, or touches one. That group already has its alien, and aliens never touch, so it is empty.'
        : 'Each of these shares a row, column or color with a found alien, or touches one. Those groups already have their alien, and aliens never touch, so these are all empty.',
    };
  }
  const { n } = st;
  const unmarked = (c: number) => !st.marks[c] && !st.isRevealed(c);
  const res = deduce(st.board.colors, { start: knowledge(st), maxSteps: 1 });
  const step = res.steps[0];
  if (step) {
    const cells = step.eliminate.filter(unmarked).sort((a, b) => a - b);
    if (step.kind === 'single' && step.place !== undefined) {
      // A forced alien: cross out what it rules out, and point at it so the player reveals it themselves.
      const lead = step.text.split(', at ')[0];
      const at = cellName(step.place, n);
      return {
        kind: 'single', cells, focus: step.place, why: step.why ?? [],
        text: cells.length
          ? `${lead}, at ${at}, so its alien must be there. That alien's row, column, color and touching tiles can't hold another one, so they're crossed out. Double-tap ${at} to reveal it.`
          : `${lead}, at ${at}, so its alien must be there. Double-tap it to reveal it.`,
      };
    }
    if (cells.length) return { kind: step.kind, cells, text: step.text, why: step.why ?? [] };
  }
  // The deducer stalled (should not happen on a validated board): cross out a few safe tiles in the tightest group.
  const aliens = new Set(st.board.creatures);
  const safe = st.marks.map((_, c) => c).filter((c) => unmarked(c) && !aliens.has(c));
  if (!safe.length) return null;
  const byRow = new Map<number, number[]>();
  for (const c of safe) byRow.set(rowOf(c, n), [...(byRow.get(rowOf(c, n)) ?? []), c]);
  const pick = [...byRow.values()].sort((a, b) => a.length - b.length)[0].slice(0, 3);
  return { kind: 'fallback', cells: pick, why: [], text: `${pick.length === 1 ? 'This tile has' : 'These tiles have'} no alien under ${pick.length === 1 ? 'it' : 'them'}.` };
}

/** The alien the Alien hint reveals: the next one the deducer finds from the player's position. */
export function alienHint(st: PuzzleState): number | null {
  if (st.over) return null;
  const res = deduce(st.board.colors, { start: knowledge(st) });
  const next = res.steps.find((s) => s.place !== undefined && !st.found.has(s.place))?.place;
  if (next !== undefined) return next;
  return st.board.creatures.find((c) => !st.found.has(c)) ?? null;
}

/** How clever a player's own X was: 'trivial' (cleanup or a forced alien's cross-outs), or the technique it took. */
export type MarkSkill = 'lock' | 'set' | 'touch' | 'contradiction';

/** How far ahead (deducer steps) a player's X still counts as a deduction, not a lucky guess. */
const LOOKAHEAD = 4;

/**
 * Judges X's the player just placed. Returns the hardest technique among them when every new X is on an empty
 * tile and at least one is a real deduction (the cleanup around a found alien is never a deducer step, and a forced
 * alien's cross-outs don't count) that the deducer reaches within a few steps from the position before the X's. Otherwise null, so
 * plain cleanup and lucky guesses never get praise.
 */
export function trickyMarks(st: PuzzleState, cells: number[]): MarkSkill | null {
  if (!cells.length || st.over) return null;
  const aliens = new Set(st.board.creatures);
  if (cells.some((c) => aliens.has(c))) return null;
  const fresh = new Set(cells);
  const k = knowledge(st);
  k.out = k.out.filter((c) => !fresh.has(c));
  const res = deduce(st.board.colors, { start: k, maxSteps: LOOKAHEAD });
  const rank: MarkSkill[] = ['lock', 'touch', 'set', 'contradiction'];
  let best = -1;
  for (const step of res.steps) {
    if (step.kind === 'single') continue;
    if (step.eliminate.some((c) => fresh.has(c))) best = Math.max(best, rank.indexOf(step.kind));
  }
  return best < 0 ? null : rank[best];
}
