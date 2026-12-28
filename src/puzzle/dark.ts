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

interface Unit { kind: 0 | 1 | 2; cells: number[] }

/** Plays the board from the starting lamps, using only what shows, and lights the area round each alien found. */
export function solveDark(grid: ColorGrid, lamps: readonly number[]): DarkResult {
  const n = sizeOf(grid);
  const lit = litFrom(lamps, n);
  let known = knownFrom(grid, lit);
  const open = grid.map(() => true);
  const placed: number[] = [];
  const uses = { lock: 0, pair: 0, touch: 0, empty: 0 };
  const colors = colorsOf(grid);
  const lines: Unit[] = [];
  for (let i = 0; i < n; i++) {
    lines.push({ kind: 0, cells: grid.flatMap((_, k) => (rowOf(k, n) === i ? [k] : [])) });
    lines.push({ kind: 1, cells: grid.flatMap((_, k) => (colOf(k, n) === i ? [k] : [])) });
  }
  /** Everything an alien on `cell` rules out, as far as the player can see. */
  const reach = (cell: number) => {
    const out = new Set(neighbours8(cell, n));
    grid.forEach((color, k) => {
      if (rowOf(k, n) === rowOf(cell, n) || colOf(k, n) === colOf(cell, n) || (known.has(cell) && color === grid[cell])) out.add(k);
    });
    out.delete(cell);
    return out;
  };
  const isPlaced = (u: Unit) => u.cells.some((k) => placed.includes(k));
  const cands = (u: Unit) => u.cells.filter((k) => open[k]);
  const cross = (cells: Iterable<number>) => { let hit = false; for (const k of cells) if (open[k]) { open[k] = false; hit = true; } return hit; };

  const step = (): boolean => {
    // Newly lit crystals can belong to an alien found earlier.
    for (const a of placed) if (cross(reach(a))) return true;
    const colorUnits = colors.map((c): Unit => ({ kind: 2, cells: grid.flatMap((x, k) => (x === c && known.has(k) ? [k] : [])) }));
    // A color certainly holds an alien among its known crystals only once all of it is lit, so its border is closed.
    const whole = colorUnits.filter((_, i) => grid.every((x, k) => x !== colors[i] || lit.has(k)));
    // Groups that certainly hold an alien still to be found.
    const sure = [...lines, ...whole].filter((u) => !isPlaced(u));
    for (const u of sure) {
      const c = cands(u);
      if (c.length === 1) {
        placed.push(c[0]);
        for (const k of litBy(c[0], n)) lit.add(k);
        known = knownFrom(grid, lit);
        cross(reach(c[0]));
        open[c[0]] = false;
        return true;
      }
    }
    // One or two groups that fit inside as many groups of another kind clear the rest of those. A partly lit color can be
    // the outer group: its known crystals share one alien.
    const outer = [...lines, ...colorUnits];
    const holds = (o: Unit, k: number) => o.cells.includes(k);
    for (const u of sure) for (const o of outer) {
      if (o.kind === u.kind || !cands(u).every((k) => holds(o, k))) continue;
      if (cross(o.cells.filter((k) => !u.cells.includes(k)))) { uses.lock++; return true; }
    }
    for (const u of sure) {
      for (const k of open.flatMap((on, i) => (on ? [i] : []))) {
        if (u.cells.includes(k)) continue;
        const near = neighbours8(k, n);
        if (cands(u).every((c) => near.includes(c))) { cross([k]); uses.touch++; return true; }
      }
    }
    for (let i = 0; i < sure.length; i++) for (let j = i + 1; j < sure.length; j++) {
      if (sure[i].kind !== sure[j].kind) continue;
      const both = [...cands(sure[i]), ...cands(sure[j])];
      for (const kind of [0, 1, 2]) {
        if (kind === sure[i].kind) continue;
        const os = outer.filter((o) => o.kind === kind);
        const hit = os.filter((o) => both.some((k) => holds(o, k)));
        if (hit.length !== 2 || !both.every((k) => hit.some((o) => holds(o, k)))) continue;
        if (cross(hit.flatMap((o) => o.cells).filter((k) => !both.includes(k)))) { uses.pair++; return true; }
      }
    }
    for (const k of open.flatMap((on, i) => (on ? [i] : []))) {
      const gone = reach(k);
      if (sure.some((u) => !u.cells.includes(k) && cands(u).every((c) => gone.has(c)))) { cross([k]); uses.empty++; return true; }
    }
    return false;
  };
  while (placed.length < n && step()) { /* keep going */ }
  return { solved: placed.length === n, placed, uses };
}
