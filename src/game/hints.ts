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

import { darkStep, type DarkUnit } from '../puzzle/dark';
import { deduce, type Step } from '../puzzle/deduce';
import { COLORS, colOf, neighbours8, rowOf } from '../puzzle/rules';
import type { Group, PuzzleState } from './state';

export type HintKind = 'eliminate' | 'alien';

export interface EliminateHint {
  /** Tiles to cross out (all currently unmarked and unopened). */
  cells: number[];
  /** A forced alien the step points at, to highlight (not revealed). */
  focus?: number;
  /** Player-facing explanation of why these tiles can't hide an alien. */
  text: string;
  /** Rows, columns or colors the reasoning is about (they pulse on the board). */
  why: Group[];
  /** Rows, columns or colors being cleared (outlined), when that differs from `why`. */
  where?: Group[];
  /** The deducer technique used, or 'cleanup' / 'fallback'. */
  kind: Step['kind'] | 'cleanup' | 'fallback' | 'pair' | 'empty';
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
  return [...out].filter((c) => !st.isVoid(c) && !st.marks[c] && !st.isRevealed(c)).sort((a, b) => a - b);
}

/** The next Eliminate hint, or null when there is nothing left to cross out (or the attempt is over). */
export function eliminateHint(st: PuzzleState): EliminateHint | null {
  if (st.over) return null;
  if (st.lit) return darkHint(st, st.lit);
  const clean = cleanupCells(st);
  if (clean.length) {
    return {
      kind: 'cleanup', cells: clean, why: [],
      text: 'A found alien rules out its row, column, color and neighbors.',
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
      return { kind: 'single', cells, focus: step.place, why: step.why ?? [], text: shortText(step) };
    }
    if (cells.length) return { kind: step.kind, cells, text: shortText(step), why: step.why ?? [], where: step.where };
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

/**
 * Lights out (Chris, 2026-12-30): the next step a player could work out from what shows, dark tiles counted. It never
 * points at an alien: when a row or column is down to one open tile, it only says which row or column to look at. It
 * can't use, name or light up anything about a color the player can't see yet.
 */
function darkHint(st: PuzzleState, lit: ReadonlySet<number>): EliminateHint | null {
  const known = knowledge(st);
  const out = new Set(known.out);
  const step = darkStep({ grid: st.board.colors, lit, found: known.creatures, open: st.marks.map((_, c) => !out.has(c)) });
  if (!step) return null;
  if (step.kind === 'cleanup') return { kind: 'cleanup', cells: step.cells, why: [], text: 'A found alien rules out its row, column, color and neighbors.' };
  const group = ({ type, index }: DarkUnit): Group => ({ type, index });
  const why = step.why.map(group), x = why[0];
  const here = groupName(x);
  const cells = step.cells;
  if (step.kind === 'single') {
    // Outlined, not pulsed: the pulse fills only open tiles, so it would land on the alien.
    const base = { kind: step.kind, cells, why: [], where: why };
    // An X the player put on the alien: the group looks full, so say that instead of "one left".
    if (st.marks[step.place]) return { ...base, text: `${x.type === 'color' ? `Every ${here} tile` : `Every tile in ${here}`} is crossed out, so one of those X's is wrong.` };
    return { ...base, text: x.type === 'color' ? `Look at ${here}. Only one of its tiles is still open.` : `Look at ${here}. Count the dark tiles too: only one is still open.` };
  }
  // Only rows and columns are outlined as `where`: lighting up a color would show its dark tiles.
  const where = step.where.filter((u) => u.type !== 'color').map(group);
  const y = step.where[0] && group(step.where[0]);
  const text = {
    lock: x.type === 'color' ? `Every open ${here} tile is in ${groupName(y)}. The rest of it is empty.`
      : `Every open tile in ${here} is ${groupName(y)}. Other ${groupName(y)} tiles are empty.`,
    pair: `These 2 ${plural(x)} fill ${y?.type === 'color' ? step.where.map((u) => groupName(group(u))).join(' and ') : `these 2 ${plural(y)}`}. The rest is empty.`,
    touch: x.type === 'color' ? `An alien here would touch every open ${here} tile.` : `An alien here would touch every open tile in ${here}.`,
    empty: `An alien here would leave ${here} nowhere to go.`,
  }[step.kind];
  return { kind: step.kind, cells, why, where, text };
}

/** "Orange", "this row" or "this column", for the short hint lines (never row or column numbers). */
function groupName(g: Group | undefined, the = 'this'): string {
  if (!g) return 'this group';
  return g.type === 'color' ? COLORS[g.index].name : `${the} ${g.type === 'row' ? 'row' : 'column'}`;
}
const plural = (g: Group | undefined) => (!g ? 'groups' : g.type === 'color' ? 'colors' : g.type === 'row' ? 'rows' : 'columns');

/**
 * About ten words, pointing at what's lit on the board rather than naming row or column numbers. The reason group
 * pulses and the crossed-out tiles flash, so the line only has to say how they connect.
 */
export function shortText(step: Step): string {
  const x = step.why?.[0], y = step.where?.[0];
  switch (step.kind) {
    case 'single':
      return x?.type === 'color'
        ? `Only one ${COLORS[x.index].name} tile left. Its alien is here!`
        : `Only one open tile in ${groupName(x)}. Its alien is here!`;
    case 'lock':
      if (x?.type === 'color') return `Every open ${COLORS[x.index].name} tile is in ${groupName(y)}. The rest is empty.`;
      if (y?.type === 'color') return `This ${x?.type === 'row' ? 'row' : 'column'}'s alien must be ${COLORS[y.index].name}. Other ${COLORS[y.index].name} tiles are empty.`;
      return `This ${x?.type === 'row' ? 'row' : 'column'} fits inside ${groupName(y, 'that')}. The rest is empty.`;
    case 'set': {
      const k = step.k ?? 2;
      return `These ${k} ${plural(x)} fill these ${k} ${plural(y)}. The rest is empty.`;
    }
    case 'touch':
      return x?.type === 'color'
        ? `An alien here would touch every open ${COLORS[x.index].name} tile.`
        : `An alien here would touch every open tile in ${groupName(x)}.`;
    case 'contradiction':
      return `An alien here would leave ${groupName(x)} nowhere to go.`;
    case 'chain':
      return `An alien here starts a chain that leaves ${groupName(x)} empty.`;
  }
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
export type MarkSkill = 'lock' | 'set' | 'touch' | 'contradiction' | 'chain';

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
  const rank: MarkSkill[] = ['lock', 'touch', 'set', 'contradiction', 'chain'];
  let best = -1;
  for (const step of res.steps) {
    if (step.kind === 'single') continue;
    if (step.eliminate.some((c) => fresh.has(c))) best = Math.max(best, rank.indexOf(step.kind));
  }
  return best < 0 ? null : rank[best];
}
