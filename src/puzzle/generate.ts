// Seeded board generator. The same (size, seed) always produces the same board, so a catalog entry can be
// reproduced from its seed. It only proposes boards; tools/catalog.ts admits them through validateRecord.
//
//   1. pick a random alien layout (one per row and column, none touching) and grow N connected color groups from those tiles
//   2. move tiles across group borders until the exhaustive solver finds exactly one solution
//   3. give the groups that size's palette colors, keeping easily confused colors apart

import { PALETTES, VOID, colOf, rowOf, shapeMask, type BoardShape } from './rules';
import { solve } from './solver';

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function neighbours(cell: number, n: number): number[] {
  const r = rowOf(cell, n), c = colOf(cell, n);
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

function connected(grid: number[], n: number, reg: number): boolean {
  const start = grid.indexOf(reg);
  if (start < 0) return false;
  const total = grid.filter((g) => g === reg).length;
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) for (const k of neighbours(stack.pop()!, n)) if (grid[k] === reg && !seen.has(k)) { seen.add(k); stack.push(k); }
  return seen.size === total;
}

/** Step 1: groups 0..n-1 grown from a random permutation, so that permutation is always a valid answer. */
function grow(rand: () => number, n: number, singleton: boolean, mask: Set<number>): { grid: number[]; sol: number[] } {
  // A random alien layout with no two aliens touching (consecutive rows at least two columns apart).
  const perm = Array.from({ length: n }, (_, i) => i);
  do {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  } while (perm.some((c, r) => (r > 0 && Math.abs(c - perm[r - 1]) <= 1) || mask.has(r * n + c)));
  const sol = perm.map((c, r) => r * n + c);
  const grid = new Array<number>(n * n).fill(-1);
  for (const cell of mask) grid[cell] = VOID;
  sol.forEach((cell, reg) => { grid[cell] = reg; });
  const weight = Array.from({ length: n }, () => 0.3 + rand() * 1.7);
  if (singleton) weight[0] = 0;
  let left = n * n - n - mask.size;
  for (let guard = 0; left > 0 && guard < 100000; guard++) {
    let pick = rand() * weight.reduce((a, b) => a + b, 0);
    let reg = 0;
    while (reg < n - 1 && pick > weight[reg]) { pick -= weight[reg]; reg++; }
    const frontier: number[] = [];
    grid.forEach((g, cell) => { if (g === reg) for (const k of neighbours(cell, n)) if (grid[k] < 0) frontier.push(k); });
    if (!frontier.length) { weight[reg] *= 0.2; if (weight.every((w) => w < 1e-6)) break; continue; }
    grid[frontier[Math.floor(rand() * frontier.length)]] = reg;
    left--;
  }
  return { grid, sol };
}

/** Step 2: move border tiles between groups until exactly one solution remains. */
function anneal(rand: () => number, grid: number[], n: number, sol: number[], frozen: number): boolean {
  const seeds = new Set(sol);
  const sizes = Array.from({ length: n }, (_, i) => grid.filter((g) => g === i).length);
  const maxSize = Math.round(n * 2);
  let cost = solve(grid, 300).count;
  for (let it = 0; it < 60 * n * n && cost > 1; it++) {
    const cell = Math.floor(rand() * n * n);
    if (seeds.has(cell) || grid[cell] === frozen || grid[cell] === VOID) continue;
    const nbrs = neighbours(cell, n).map((k) => grid[k]).filter((g) => g !== grid[cell] && g !== frozen && g !== VOID);
    if (!nbrs.length) continue;
    const from = grid[cell], to = nbrs[Math.floor(rand() * nbrs.length)];
    if (sizes[from] <= 2 || sizes[to] >= maxSize) continue;
    grid[cell] = to;
    if (!connected(grid, n, from)) { grid[cell] = from; continue; }
    const next = solve(grid, 300).count;
    if (next === 0) { grid[cell] = from; continue; }
    if (next <= cost || rand() < 0.03) { cost = next; sizes[from]--; sizes[to]++; } else grid[cell] = from;
  }
  return cost === 1;
}

/** How easily two crystal colors are confused on a phone (indices as in COLORS). */
const CONFUSE: Record<string, number> = {
  '0-7': 4, '0-1': 3, '1-2': 3, '5-6': 3, '6-7': 3, '3-4': 2, '4-5': 2, '0-6': 1, '1-7': 1, '2-8': 1, '4-8': 1, '2-3': 1,
  '8-9': 1, '5-9': 1, '6-9': 1,
};
const confuse = (a: number, b: number) => CONFUSE[a < b ? `${a}-${b}` : `${b}-${a}`] ?? 0;

/** Step 3: palette colors for groups 0..n-1, keeping confusable colors from sharing long borders. */
function colorize(rand: () => number, grid: number[], n: number, singletonRed: boolean): number[] {
  const palette = PALETTES[n];
  const border = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  grid.forEach((g, cell) => { if (g !== VOID) for (const k of neighbours(cell, n)) if (grid[k] !== g && grid[k] !== VOID) border[g][grid[k]]++; });
  const cost = (assign: number[]) => {
    let s = 0;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (border[a][b]) s += border[a][b] * confuse(assign[a], assign[b]);
    return s;
  };
  let best: number[] = [];
  let bestCost = Infinity;
  for (let restart = 0; restart < 6; restart++) {
    const assign = palette.slice();
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [assign[i], assign[j]] = [assign[j], assign[i]]; }
    // A singleton group is red, as in the opening levels ("the color with only one tile").
    if (singletonRed) { const i = assign.indexOf(0); [assign[0], assign[i]] = [assign[i], assign[0]]; }
    let c = cost(assign);
    for (let it = 0; it < 300; it++) {
      const i = Math.floor(rand() * n), j = Math.floor(rand() * n);
      if (i === j || (singletonRed && (i === 0 || j === 0))) continue;
      [assign[i], assign[j]] = [assign[j], assign[i]];
      const d = cost(assign);
      if (d <= c) c = d; else [assign[i], assign[j]] = [assign[j], assign[i]];
    }
    if (c < bestCost) { bestCost = c; best = assign.slice(); }
  }
  return grid.map((g) => (g === VOID ? VOID : best[g]));
}

export interface GenerateOptions {
  /** Keep one color group to a single tile (an "only one tile" opening). Default: decided by the seed. */
  singleton?: boolean;
  /** A shaped board (cross or ring): those cells are void. Default square. */
  shape?: BoardShape;
}

/** One candidate board for (n, seed), or null if this seed did not reach a unique solution. */
export function generate(n: number, seed: number, opts: GenerateOptions = {}): number[] | null {
  const rand = rng(seed * 7919 + n);
  const singleton = opts.singleton ?? rand() < 0.3;
  const mask = shapeMask(opts.shape ?? 'square', n);
  const { grid, sol } = grow(rand, n, singleton, mask);
  if (grid.includes(-1)) return null;
  if (!anneal(rand, grid, n, sol, singleton ? 0 : -1)) return null;
  return colorize(rand, grid, n, singleton);
}
