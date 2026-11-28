// Authoring helper (not part of the game). Searches for candidate board layouts that fit a lesson profile,
// so a designer can pick one, check it by hand and paste it into src/puzzle/boards.ts.
// The game itself ships only hand-picked, fixed boards; there is no procedural generation in Build 01.
//
//   GEN=1 PROFILE=firstFind SEED=1 npx vitest run tools/generate.spec.ts
import { writeFileSync } from 'node:fs';
import { test } from 'vitest';
import { deduce } from '../src/puzzle/deduce';
import { N, CELLS, colorArt, rowOf, colOf } from '../src/puzzle/rules';
import { solve } from '../src/puzzle/solver';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function grow(rand: () => number, frozen: number): { grid: number[]; sol: number[] } {
  const perm = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const sol = perm.map((c, r) => r * N + c);
  const grid = new Array<number>(CELLS).fill(-1);
  sol.forEach((cell, reg) => { grid[cell] = reg; });
  const weight = Array.from({ length: N }, () => 0.3 + rand() * 1.7);
  if (frozen >= 0) weight[frozen] = 0;
  let left = CELLS - N;
  let guard = 0;
  while (left > 0 && guard++ < 100000) {
    let pick = rand() * weight.reduce((a, b) => a + b, 0);
    let reg = 0;
    while (pick > weight[reg]) { pick -= weight[reg]; reg++; }
    const frontier: number[] = [];
    grid.forEach((g, cell) => {
      if (g !== reg) return;
      const r = rowOf(cell), c = colOf(cell);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < N && cc >= 0 && cc < N && grid[rr * N + cc] < 0) frontier.push(rr * N + cc);
      }
    });
    if (!frontier.length) { weight[reg] *= 0.2; continue; }
    grid[frontier[Math.floor(rand() * frontier.length)]] = reg;
    left--;
  }
  return { grid, sol };
}

function connected(grid: number[], reg: number): boolean {
  const cells = grid.flatMap((g, i) => (g === reg ? [i] : []));
  if (cells.length === 0) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const cell = stack.pop()!;
    const r = rowOf(cell), c = colOf(cell);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc, k = rr * N + cc;
      if (rr >= 0 && rr < N && cc >= 0 && cc < N && grid[k] === reg && !seen.has(k)) { seen.add(k); stack.push(k); }
    }
  }
  return seen.size === cells.length;
}

/** Moves boundary tiles between neighbouring colors until the board has a single solution. */
function anneal(rand: () => number, grid: number[], sol: number[], frozen: number): boolean {
  const seeds = new Set(sol);
  let cost = solve(grid, 400).count;
  for (let it = 0; it < 4000 && cost > 1; it++) {
    const cell = Math.floor(rand() * CELLS);
    if (seeds.has(cell) || grid[cell] === frozen) continue;
    const r = rowOf(cell), c = colOf(cell);
    const nbrs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dr, dc]) => [r + dr, c + dc])
      .filter(([rr, cc]) => rr >= 0 && rr < N && cc >= 0 && cc < N).map(([rr, cc]) => grid[rr * N + cc])
      .filter((g) => g !== grid[cell] && g !== frozen);
    if (!nbrs.length) continue;
    const from = grid[cell], to = nbrs[Math.floor(rand() * nbrs.length)];
    if (grid.filter((g) => g === from).length <= 3 || grid.filter((g) => g === to).length >= 16) continue;
    grid[cell] = to;
    if (!connected(grid, from)) { grid[cell] = from; continue; }
    const next = solve(grid, 400).count;
    if (next === 0) { grid[cell] = from; continue; }
    if (next <= cost || rand() < 0.03) cost = next; else grid[cell] = from;
  }
  return cost === 1;
}

type Profile = 'firstFind' | 'colorLock' | 'chain';

function fits(profile: Profile, grid: number[]): { ok: boolean; score: number } {
  const sizes = Array.from({ length: N }, (_, i) => grid.filter((g) => g === i).length);
  if (sizes.some((s) => s > 18)) return { ok: false, score: 0 };
  if (solve(grid).count !== 1) return { ok: false, score: 0 };
  const easy = deduce(grid, { maxSet: 1, contradiction: false });
  if (profile === 'firstFind') {
    if (sizes.filter((s) => s === 1).length !== 1 || sizes.filter((s) => s === 2).length > 1) return { ok: false, score: 0 };
    if (!easy.solved) return { ok: false, score: 0 };
    // After the first find, the next step should come from the cross-outs it creates.
    return { ok: easy.steps[0].kind === 'single', score: easy.steps.length - easy.uses.lock };
  }
  if (sizes.some((s) => s < 3)) return { ok: false, score: 0 };
  if (profile === 'colorLock') {
    if (!easy.solved) return { ok: false, score: 0 };
    const first = easy.steps[0];
    if (first.kind !== 'lock' || !first.text.startsWith('Every open')) return { ok: false, score: 0 };
    return { ok: easy.uses.lock >= 4, score: easy.uses.lock * 2 + easy.steps.length };
  }
  if (easy.solved) return { ok: false, score: 0 };
  const hard = deduce(grid, { maxSet: 2, contradiction: true });
  if (!hard.solved) return { ok: false, score: 0 };
  return { ok: hard.uses.set + hard.uses.contradiction >= 2, score: hard.steps.length + 3 * (hard.uses.set + hard.uses.contradiction) };
}

test.skipIf(!process.env.GEN)('generate candidates', () => {
  const profile = (process.env.PROFILE ?? 'firstFind') as Profile;
  const rand = rng(Number(process.env.SEED ?? 1));
  const found: { score: number; art: string[]; steps: string[] }[] = [];
  for (let i = 0; i < Number(process.env.TRIES ?? 200) && found.length < 6; i++) {
    const frozen = profile === 'firstFind' ? Math.floor(rand() * N) : -1;
    const { grid, sol } = grow(rand, frozen);
    if (grid.includes(-1)) continue;
    if (!anneal(rand, grid, sol, frozen)) continue;
    const f = fits(profile, grid);
    if (!f.ok) continue;
    const d = deduce(grid, { maxSet: profile === 'chain' ? 2 : 1, contradiction: profile === 'chain' });
    found.push({ score: f.score, art: colorArt(grid), steps: d.steps.map((s) => `${s.kind}: ${s.text}`) });
  }
  found.sort((a, b) => b.score - a.score);
  const out = found.map((f) => `score ${f.score}\n${f.art.join('\n')}\n${f.steps.join('\n')}`).join('\n\n');
  writeFileSync(process.env.OUT ?? 'candidates.txt', `${found.length} candidates\n\n${out}\n`);
}, 600000);
