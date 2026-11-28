// Exhaustive solver: counts how many creature layouts satisfy the three rules.
// Used to prove each shipped board has exactly one answer. It knows nothing about the renderer.

import { N, type ColorGrid } from './rules';

export interface SolveResult {
  /** Number of solutions found, capped at `limit`. */
  count: number;
  /** The solutions found (column index per row), at most `limit`. */
  solutions: number[][];
}

/**
 * Counts solutions by placing one creature per row, tracking used columns and colors as bitmasks.
 * `limit` stops the search early (2 is enough to prove uniqueness). `blocked` cells cannot hold a creature.
 */
export function solve(grid: ColorGrid, limit = 2, blocked: ReadonlySet<number> = new Set()): SolveResult {
  const solutions: number[][] = [];
  const cols: number[] = new Array(N).fill(-1);
  const walk = (r: number, usedCols: number, usedRegs: number): void => {
    if (solutions.length >= limit) return;
    if (r === N) { solutions.push(cols.slice()); return; }
    for (let c = 0; c < N; c++) {
      const cell = r * N + c;
      const reg = grid[cell];
      if (usedCols & (1 << c) || usedRegs & (1 << reg) || blocked.has(cell)) continue;
      cols[r] = c;
      walk(r + 1, usedCols | (1 << c), usedRegs | (1 << reg));
      if (solutions.length >= limit) return;
    }
  };
  walk(0, 0, 0);
  return { count: solutions.length, solutions };
}

/** Solution as a sorted list of cell indices. */
export const solutionCells = (cols: readonly number[]) => cols.map((c, r) => r * N + c);
