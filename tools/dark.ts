// Finds the starting lights for every board Lights out can be played on, and writes src/puzzle/catalog/dark.json.
// Run: npm run dark
//
// A start is kept only when solveDark finishes the board from it with no guessing. Of those, the one whose opening shows
// closest to TARGET of the board wins: dim enough to be a challenge, bright enough to have a way in (Chris, 2026-12-28:
// the first version was a little tough). One lamp when it can be done, otherwise two, then three.

import { writeFileSync } from 'node:fs';
import { WEEKEND_POOL } from '../src/game/weekend';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { DAILY_POOL } from '../src/puzzle/daily';
import { litFrom, seenFrom, solveDark } from '../src/puzzle/dark';
import { rng } from '../src/puzzle/generate';
import { VOID, parseColorArt, sizeOf, type ColorGrid } from '../src/puzzle/rules';

const TARGET = 0.45, MIN = 0.3, MAX = 0.65;

function lampsFor(grid: ColorGrid, three = false): number[] | null {
  const n = sizeOf(grid);
  if (grid.includes(VOID)) return null;
  const shown = (lamps: number[]) => seenFrom(grid, litFrom(lamps, n)).size / grid.length;
  const cells = grid.map((_, c) => c);
  const sets = [
    cells.map((a) => [a]),
    cells.flatMap((a) => cells.slice(a + 1).map((b) => [a, b])),
  ];
  // Three lamps have too many combinations to try them all: a fixed random sample.
  if (three) {
    const rand = rng(n * 1000 + grid[0]);
    const pick = () => Math.floor(rand() * cells.length);
    sets.push(Array.from({ length: 4000 }, () => [...new Set([pick(), pick(), pick()])].sort((a, b) => a - b)));
  }
  for (const tries of sets) {
    const ranked = tries.map((lamps) => ({ lamps, s: shown(lamps) })).filter((x) => x.s >= MIN && x.s <= MAX)
      .sort((x, y) => Math.abs(x.s - TARGET) - Math.abs(y.s - TARGET));
    for (const { lamps } of ranked.slice(0, 700)) if (solveDark(grid, lamps).solved) return lamps;
  }
  return null;
}

const out: Record<'campaign' | 'daily' | 'weekend', Record<string, number[]>> = { campaign: {}, daily: {}, weekend: {} };

// Campaign: each planet's challenge levels that aren't Crosses first are shared between No crosses and Lights out.
// Lights out takes the biggest one with a start, and every 10×10: No crosses is all memory, so it keeps the smaller boards.
const free = CAMPAIGN.filter((l) => l.challenge && l.challenge !== 'crosses'); // the ones that were No wrong marks through 1.3.1
for (const planet of new Set(free.map((l) => Math.floor((l.number - 1) / 50)))) {
  const mine = free.filter((l) => Math.floor((l.number - 1) / 50) === planet);
  const found = mine.map((l) => ({ l, lamps: lampsFor(l.colors, l.n === 10) }));
  const can = found.filter((x) => x.lamps).sort((a, b) => b.l.n - a.l.n || b.l.grade - a.l.grade || b.l.number - a.l.number);
  const take = can.filter((x, i) => i === 0 || x.l.n === 10);
  for (const x of take) out.campaign[x.l.id] = x.lamps!;
  console.log(`planet ${planet + 1}: ${found.map((x) => `${x.l.number} ${x.l.n}g${x.l.grade} ${x.lamps ? `lamps ${x.lamps}` : 'none'}${take.includes(x) ? ' DARK' : ''}`).join(' | ')}`);
}
for (const [key, pool] of [['daily', DAILY_POOL.filter((r) => r.n === 8 && r.grade === 2)], ['weekend', WEEKEND_POOL]] as const) {
  let miss = 0, two = 0;
  for (const r of pool) {
    const grid = parseColorArt(r.art);
    if (grid.includes(VOID)) continue;
    const lamps = lampsFor(grid);
    if (lamps) { out[key][r.id] = lamps; if (lamps.length > 1) two++; } else miss++;
  }
  console.log(`${key}: ${Object.keys(out[key]).length} boards with a start (${two} with two lamps), ${miss} without`);
}
writeFileSync('src/puzzle/catalog/dark.json', `${JSON.stringify(out)}\n`);
