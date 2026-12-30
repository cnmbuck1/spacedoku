// Lights out: which crystals are lit, and a check that a board can be finished from what is lit, with no guessing.
//
// Only lit crystals show. A lit crystal has a border wherever its color ends, and where its color carries on into the dark
// a little of the color spills over that edge, so a player can tell that it goes on but not how far (Chris, 2026-12-28:
// with nothing it was hard to tell where colors stop, and a glow over the whole color took the challenge away). Rows,
// columns and "aliens never touch" still work in the dark. The check below only uses what a player could see.

import { colOf, colorsOf, neighbours8, rowOf, sizeOf, type ColorGrid } from './rules';

/** How far the light reaches (squared), so it covers about a third of any board: 21 crystals on 8×8, 25 on 9×9, 37 on 10×10. */
const REACH = (n: number) => (n <= 8 ? 5 : n === 9 ? 8 : 10);

/** Crystals lit by an alien (or a starting lamp) on `cell`. */
export function litBy(cell: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if ((r - rowOf(cell, n)) ** 2 + (c - colOf(cell, n)) ** 2 <= REACH(n)) out.push(r * n + c);
  }
  return out;
}

export const litFrom = (cells: readonly number[], n: number) => new Set(cells.flatMap((c) => litBy(c, n)));

/** The crystals whose color a player can tell: the lit ones, and the dark ones a lit crystal's color spills into. */
export function knownFrom(grid: ColorGrid, lit: ReadonlySet<number>): Set<number> {
  const n = sizeOf(grid);
  const out = new Set(lit);
  for (const k of lit) for (const m of neighbours4(k, n)) if (grid[m] === grid[k]) out.add(m);
  return out;
}

const neighbours4 = (k: number, n: number) => neighbours8(k, n).filter((m) => rowOf(m, n) === rowOf(k, n) || colOf(m, n) === colOf(k, n));

export interface DarkResult {
  solved: boolean;
  /** Aliens in the order they can be found. */
  placed: number[];
  /** Eliminations by technique: a harder board uses more of the later ones. */
  uses: { lock: number; pair: number; touch: number; empty: number };
}

/** A row, a column, or the crystals of one color whose color a player can tell. */
export interface DarkUnit { type: 'row' | 'col' | 'color'; index: number; cells: number[] }

/** What a player can work with: what is lit, the aliens found, and the crystals not ruled out yet. */
export interface DarkView { grid: ColorGrid; lit: ReadonlySet<number>; found: readonly number[]; open: readonly boolean[] }

/** The next thing a player can work out, from what shows alone. */
export type DarkStep =
  /** Aliens already found rule these crystals out. */
  | { kind: 'cleanup'; cells: number[] }
  /** Only one open crystal is left in `why`: its alien is on `place`. */
  | { kind: 'single'; place: number; why: DarkUnit[]; cells: number[] }
  /** `why` rules out `cells`. For lock and pair, `where` is what its aliens have to be in. */
  | { kind: 'lock' | 'pair' | 'touch' | 'empty'; why: DarkUnit[]; where: DarkUnit[]; cells: number[] };

export function darkStep({ grid, lit, found, open }: DarkView): DarkStep | null {
  const n = sizeOf(grid);
  const known = knownFrom(grid, lit);
  const all = grid.map((_, k) => k);
  const lines: DarkUnit[] = Array.from({ length: n }, (_, i): DarkUnit[] => [
    { type: 'row', index: i, cells: all.filter((k) => rowOf(k, n) === i) },
    { type: 'col', index: i, cells: all.filter((k) => colOf(k, n) === i) },
  ]).flat();
  /** Everything an alien on `cell` rules out, as far as the player can see. */
  const reach = (cell: number) => {
    const near = neighbours8(cell, n);
    return new Set(all.filter((k) => k !== cell && (near.includes(k) || rowOf(k, n) === rowOf(cell, n) || colOf(k, n) === colOf(cell, n)
      || (known.has(cell) && known.has(k) && grid[k] === grid[cell]))));
  };
  const still = (cells: Iterable<number>) => [...new Set(cells)].filter((k) => open[k] && !found.includes(k)).sort((a, b) => a - b);

  // Newly lit crystals can belong to an alien found earlier, so this looks at every alien each time.
  const clean = still(found.flatMap((a) => [...reach(a)]));
  if (clean.length) return { kind: 'cleanup', cells: clean };

  const colorUnits = colorsOf(grid).map((c): DarkUnit => ({ type: 'color', index: c, cells: all.filter((k) => grid[k] === c && known.has(k)) }));
  // A color certainly holds an alien among its known crystals only once all of it is lit, so its border is closed.
  const whole = colorUnits.filter((u) => all.every((k) => grid[k] !== u.index || lit.has(k)));
  // Groups that certainly hold an alien still to be found.
  const sure = [...lines, ...whole].filter((u) => !u.cells.some((k) => found.includes(k))).map((u) => ({ u, left: still(u.cells) }));
  for (const { u, left } of sure) if (left.length === 1) return { kind: 'single', place: left[0], why: [u], cells: [] };

  // One or two groups that fit inside as many groups of another kind clear the rest of those. A partly lit color can be
  // the outer group: its known crystals share one alien.
  const outer = [...lines, ...colorUnits];
  for (const { u, left } of sure) for (const o of outer) {
    if (o.type === u.type || !left.every((k) => o.cells.includes(k))) continue;
    const cells = still(o.cells.filter((k) => !u.cells.includes(k)));
    if (cells.length) return { kind: 'lock', why: [u], where: [o], cells };
  }
  const openCells = still(all);
  for (const { u, left } of sure) {
    const cells = openCells.filter((k) => { const near = neighbours8(k, n); return !u.cells.includes(k) && left.every((c) => near.includes(c)); });
    if (cells.length) return { kind: 'touch', why: [u], where: [], cells };
  }
  for (let i = 0; i < sure.length; i++) for (let j = i + 1; j < sure.length; j++) {
    const a = sure[i], b = sure[j];
    if (a.u.type !== b.u.type) continue;
    const both = [...a.left, ...b.left];
    for (const type of ['row', 'col', 'color'] as const) {
      if (type === a.u.type) continue;
      const hit = outer.filter((o) => o.type === type && both.some((k) => o.cells.includes(k)));
      if (hit.length !== 2 || !both.every((k) => hit.some((o) => o.cells.includes(k)))) continue;
      const cells = still(hit.flatMap((o) => o.cells).filter((k) => !both.includes(k)));
      if (cells.length) return { kind: 'pair', why: [a.u, b.u], where: hit, cells };
    }
  }
  const gone = new Map(openCells.map((k) => [k, reach(k)]));
  for (const { u, left } of sure) {
    const cells = openCells.filter((k) => !u.cells.includes(k) && left.every((c) => gone.get(k)!.has(c)));
    if (cells.length) return { kind: 'empty', why: [u], where: [], cells };
  }
  return null;
}

/** Plays the board from the starting lamps, using only what shows, and lights the area round each alien found. */
export function solveDark(grid: ColorGrid, lamps: readonly number[]): DarkResult {
  const n = sizeOf(grid);
  const lit = litFrom(lamps, n);
  const open = grid.map(() => true);
  const placed: number[] = [];
  const uses = { lock: 0, pair: 0, touch: 0, empty: 0 };
  while (placed.length < n) {
    const step = darkStep({ grid, lit, found: placed, open });
    if (!step) break;
    for (const k of step.cells) open[k] = false;
    if (step.kind === 'single') {
      placed.push(step.place);
      for (const k of litBy(step.place, n)) lit.add(k);
    } else if (step.kind !== 'cleanup') uses[step.kind]++;
  }
  return { solved: placed.length === n, placed, uses };
}
