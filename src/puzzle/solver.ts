// Exhaustive solver: counts how many alien layouts satisfy the three rules.
// Used to prove every board has exactly one answer. It knows nothing about the renderer or the deducer.

import { VOID, sizeOf, type ColorGrid } from './rules';

export interface SolveResult {
  /** Number of solutions found, capped at `limit`. */
  count: number;
  /** The solutions found (column index per row), at most `limit`. */
  solutions: number[][];
}

/**
 * Counts solutions by placing one alien per row, tracking used columns and colors as bitmasks, and skipping any
 * column within one of the previous row's alien (the no-touch rule; aliens in rows further apart cannot touch,
 * and two aliens never share a row). Rows are tried
 * in the given order, every column of every row is tried, so the search is exhaustive.
 * `limit` stops the search early (2 is enough to prove uniqueness). `blocked` cells cannot hold an alien.
 */
export function solve(grid: ColorGrid, limit = 2, blocked: ReadonlySet<number> = new Set()): SolveResult {
  const n = sizeOf(grid);
  const solutions: number[][] = [];
  const cols: number[] = new Array(n).fill(-1);
  const walk = (r: number, usedCols: number, usedRegs: number): void => {
    if (r === n) { solutions.push(cols.slice()); return; }
    for (let c = 0; c < n; c++) {
      const cell = r * n + c;
      const reg = grid[cell];
      if (usedCols & (1 << c) || usedRegs & (1 << reg) || blocked.has(cell)) continue;
      if (r > 0 && Math.abs(c - cols[r - 1]) <= 1) continue;
      cols[r] = c;
      walk(r + 1, usedCols | (1 << c), usedRegs | (1 << reg));
      if (solutions.length >= limit) return;
    }
  };
  // Void cells (shaped boards) are skipped by starting with the VOID bit already "used".
  walk(0, 0, 1 << VOID);
  return { count: solutions.length, solutions };
}

/** Solution as a list of cell indices, one per row. */
export const solutionCells = (cols: readonly number[]) => cols.map((c, r) => r * cols.length + c);
