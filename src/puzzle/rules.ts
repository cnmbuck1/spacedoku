// Spacedoku rules, shared by the solver, the deducer, the generator, the game state and the tests.
//
// An N×N board (N = 6 to 10) of crystal tiles in exactly N colors. N aliens hide under the tiles:
//   1. exactly one alien in every row,
//   2. exactly one alien in every column,
//   3. exactly one alien in every color group,
//   4. no two aliens touch, not even diagonally.
//
// A board is a flat row-major array of color indices into COLORS; its size is sqrt(length).

export const MIN_N = 6;
export const MAX_N = 10;
export const SIZES = [6, 7, 8, 9, 10] as const;

export const rowOf = (cell: number, n: number) => Math.floor(cell / n);
export const colOf = (cell: number, n: number) => cell % n;
export const cellAt = (r: number, c: number, n: number) => r * n + c;

/** True when two different cells touch, sides or corners. */
export const touching = (a: number, b: number, n: number) =>
  a !== b && Math.abs(rowOf(a, n) - rowOf(b, n)) <= 1 && Math.abs(colOf(a, n) - colOf(b, n)) <= 1;

/** The up to eight cells touching a cell. */
export function neighbours8(cell: number, n: number): number[] {
  const r = rowOf(cell, n), c = colOf(cell, n);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = r + dr, cc = c + dc;
    if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

/** The ten crystal colors, in the fixed order the swatches use. `key` is the letter used in board art. */
export interface CrystalColor { key: string; name: string }
export const COLORS: readonly CrystalColor[] = [
  { key: 'R', name: 'Red' },
  { key: 'O', name: 'Orange' },
  { key: 'Y', name: 'Yellow' },
  { key: 'G', name: 'Green' },
  { key: 'T', name: 'Teal' },
  { key: 'B', name: 'Blue' },
  { key: 'V', name: 'Violet' },
  { key: 'P', name: 'Magenta' },
  { key: 'W', name: 'White' },
  { key: 'K', name: 'Onyx' },
];

/**
 * The crystal colors each board size uses, in swatch order. Smaller boards drop the colors that are easiest to
 * confuse on a phone: Violet first (between Blue and Magenta), then Orange (between Red and Yellow), then Teal.
 * Only 10×10 adds Onyx, a dark smoky stone that differs from the others by brightness rather than hue.
 */
export const PALETTES: Record<number, readonly number[]> = {
  6: [0, 2, 3, 5, 7, 8], // Red Yellow Green Blue Magenta White
  7: [0, 2, 3, 4, 5, 7, 8], // + Teal
  8: [0, 1, 2, 3, 4, 5, 7, 8], // + Orange
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8], // + Violet
  10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], // + Onyx
};

/** Color index of every cell, row by row. */
export type ColorGrid = readonly number[];

/** Board size of a grid. */
export function sizeOf(grid: ColorGrid): number {
  const n = Math.round(Math.sqrt(grid.length));
  if (n * n !== grid.length) throw new Error(`Grid of ${grid.length} cells is not square`);
  return n;
}

/** The distinct colors on a board, in swatch order. */
export const colorsOf = (grid: ColorGrid): number[] => [...new Set(grid)].sort((a, b) => a - b);

/** Parse N lines of N color letters (spaces ignored) into a color grid. */
export function parseColorArt(art: readonly string[]): number[] {
  const n = art.length;
  if (n < MIN_N || n > MAX_N) throw new Error(`Board art has ${n} rows, expected ${MIN_N} to ${MAX_N}`);
  const out: number[] = [];
  art.forEach((raw, r) => {
    const line = raw.replace(/\s+/g, '');
    if (line.length !== n) throw new Error(`Row ${r + 1} has ${line.length} cells, expected ${n}`);
    for (const ch of line) {
      const i = COLORS.findIndex((c) => c.key === ch);
      if (i < 0) throw new Error(`Unknown color letter "${ch}" in row ${r + 1}`);
      out.push(i);
    }
  });
  return out;
}

export function colorArt(grid: ColorGrid): string[] {
  const n = sizeOf(grid);
  const out: string[] = [];
  for (let r = 0; r < n; r++) out.push(grid.slice(r * n, r * n + n).map((i) => COLORS[i].key).join(''));
  return out;
}

/** Cells of each color, indexed by color (unused colors get an empty list). */
export function regionCells(grid: ColorGrid): number[][] {
  const out: number[][] = Array.from({ length: COLORS.length }, () => []);
  grid.forEach((reg, cell) => out[reg].push(cell));
  return out;
}

/** Player-facing name of a cell: "row 3, column 7". */
export const cellName = (cell: number, n: number) => `row ${rowOf(cell, n) + 1}, column ${colOf(cell, n) + 1}`;

/**
 * Checks a set of alien locations against the three rules. Returns null when valid,
 * otherwise a description of the first broken rule.
 */
export function checkSolution(grid: ColorGrid, creatures: readonly number[]): string | null {
  const n = sizeOf(grid);
  if (colorsOf(grid).length !== n) return `expected ${n} colors, got ${colorsOf(grid).length}`;
  if (creatures.length !== n) return `expected ${n} aliens, got ${creatures.length}`;
  const rows = new Set(creatures.map((c) => rowOf(c, n)));
  const cols = new Set(creatures.map((c) => colOf(c, n)));
  const regs = new Set(creatures.map((c) => grid[c]));
  if (rows.size !== n) return 'two aliens share a row';
  if (cols.size !== n) return 'two aliens share a column';
  if (regs.size !== n) return 'two aliens share a color';
  for (const a of creatures) for (const b of creatures) if (a < b && touching(a, b, n)) return 'two aliens touch';
  return null;
}

/** True when every color group is one orthogonally connected piece. */
export function regionsConnected(grid: ColorGrid): boolean {
  const n = sizeOf(grid);
  for (const cells of regionCells(grid)) {
    if (!cells.length) continue;
    const set = new Set(cells);
    const seen = new Set([cells[0]]);
    const stack = [cells[0]];
    while (stack.length) {
      const c = stack.pop()!;
      const r = rowOf(c, n), k = colOf(c, n);
      for (const x of [r > 0 ? c - n : -1, r < n - 1 ? c + n : -1, k > 0 ? c - 1 : -1, k < n - 1 ? c + 1 : -1]) {
        if (x >= 0 && set.has(x) && !seen.has(x)) { seen.add(x); stack.push(x); }
      }
    }
    if (seen.size !== cells.length) return false;
  }
  return true;
}
