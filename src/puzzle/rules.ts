// Spacedoku rules, shared by the solver, the deducer, the game state and the tests.
//
// A 9×9 board of crystal tiles in nine colors. Nine creatures hide under the tiles:
//   1. exactly one creature in every row,
//   2. exactly one creature in every column,
//   3. exactly one creature in every color region.
// Creatures may touch, diagonally or otherwise: there is no no-touch rule.

export const N = 9;
export const CELLS = N * N;

export const rowOf = (cell: number) => Math.floor(cell / N);
export const colOf = (cell: number) => cell % N;
export const cellAt = (r: number, c: number) => r * N + c;

/** The nine crystal colors. `key` is the letter used in board art. */
export interface CrystalColor { key: string; name: string }
export const COLORS: readonly CrystalColor[] = [
  { key: 'R', name: 'Red' },
  { key: 'O', name: 'Orange' },
  { key: 'Y', name: 'Yellow' },
  { key: 'G', name: 'Green' },
  { key: 'T', name: 'Teal' },
  { key: 'B', name: 'Blue' },
  { key: 'V', name: 'Violet' },
  { key: 'P', name: 'Pink' },
  { key: 'W', name: 'White' },
];

/** Region (color index 0..8) of every cell, row by row. */
export type ColorGrid = readonly number[];

/** Parse nine lines of nine color letters (spaces ignored) into a color grid. */
export function parseColorArt(art: readonly string[]): number[] {
  if (art.length !== N) throw new Error(`Board art has ${art.length} rows, expected ${N}`);
  const out: number[] = [];
  art.forEach((raw, r) => {
    const line = raw.replace(/\s+/g, '');
    if (line.length !== N) throw new Error(`Row ${r + 1} has ${line.length} cells, expected ${N}`);
    for (const ch of line) {
      const i = COLORS.findIndex((c) => c.key === ch);
      if (i < 0) throw new Error(`Unknown color letter "${ch}" in row ${r + 1}`);
      out.push(i);
    }
  });
  return out;
}

export function colorArt(grid: ColorGrid): string[] {
  const out: string[] = [];
  for (let r = 0; r < N; r++) out.push(grid.slice(r * N, r * N + N).map((i) => COLORS[i].key).join(''));
  return out;
}

/** Cells of each region. */
export function regionCells(grid: ColorGrid): number[][] {
  const out: number[][] = Array.from({ length: N }, () => []);
  grid.forEach((reg, cell) => out[reg].push(cell));
  return out;
}

/** Player-facing name of a cell: "row 3, column 7". */
export const cellName = (cell: number) => `row ${rowOf(cell) + 1}, column ${colOf(cell) + 1}`;

/**
 * Checks a set of creature locations against the three rules. Returns null when valid,
 * otherwise a description of the first broken rule.
 */
export function checkSolution(grid: ColorGrid, creatures: readonly number[]): string | null {
  if (creatures.length !== N) return `expected ${N} creatures, got ${creatures.length}`;
  const rows = new Set(creatures.map(rowOf));
  const cols = new Set(creatures.map(colOf));
  const regs = new Set(creatures.map((c) => grid[c]));
  if (rows.size !== N) return 'two creatures share a row';
  if (cols.size !== N) return 'two creatures share a column';
  if (regs.size !== N) return 'two creatures share a color';
  return null;
}
