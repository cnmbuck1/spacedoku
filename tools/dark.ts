// Finds the starting lights for every board Lights out can be played on, and writes src/puzzle/catalog/dark.json.
// Run: npm run dark
//
// A start is kept only when solveDark finishes the board from it with no guessing. The fewest lamps win, and of those the
// start that lights closest to TARGET of the board. The campaign, the Daily and the weekend set run side by side.

import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WEEKEND_POOL } from '../src/game/weekend';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { DAILY_POOL } from '../src/puzzle/daily';
import { litFrom, solveDark } from '../src/puzzle/dark';
import { rng } from '../src/puzzle/generate';
import { VOID, parseColorArt, sizeOf, type ColorGrid } from '../src/puzzle/rules';

type Starts = Record<string, number[]>;
const TARGET = 0.42;
/** Starts tried for each number of lamps (a fixed random sample), and the most of the board one may light. */
const FIRST = { tries: 500, max: 0.62 }, HARDER = { tries: 1500, max: 0.7 };

function lampsFor(grid: ColorGrid, { tries, max } = FIRST): number[] | null {
  const n = sizeOf(grid);
  if (grid.includes(VOID)) return null;
  const rand = rng(n * 1000 + grid[0]);
  for (const lamps of tries > FIRST.tries ? [3, 4, 5] : [1, 2, 3, 4, 5]) {
    const starts = Array.from({ length: tries }, () => [...new Set(Array.from({ length: lamps }, () => Math.floor(rand() * grid.length)))].sort((a, b) => a - b))
      .map((at) => ({ at, share: litFrom(at, n).size / grid.length })).filter((x) => x.share <= max)
      .sort((x, y) => Math.abs(x.share - TARGET) - Math.abs(y.share - TARGET));
    for (const { at } of starts) if (solveDark(grid, at).solved) return at;
  }
  return null;
}

// Campaign: each planet's challenge levels that aren't Crosses first are shared between No crosses and Lights out.
// Lights out takes the biggest one with a start, and every 10×10: No crosses is all memory, so it keeps the smaller boards.
function campaign(half: number): Starts {
  const out: Starts = {};
  const free = CAMPAIGN.filter((l) => l.challenge && Math.floor((l.number - 601) / 10) % 2 === 0);
  for (const planet of new Set(free.map((l) => Math.floor((l.number - 1) / 50)))) {
    if (planet % 2 !== half) continue;
    const mine = free.filter((l) => Math.floor((l.number - 1) / 50) === planet)
      .sort((a, b) => b.n - a.n || b.grade - a.grade || b.number - a.number);
    let taken = 0;
    // A second, longer search for the 10×10 boards, and for a planet still without a Lights out level.
    for (const [l, how] of [...mine.map((l) => [l, FIRST] as const), ...mine.map((l) => [l, HARDER] as const)]) {
      if (out[l.id] || (taken && l.n < 10)) continue;
      const lamps = lampsFor(l.colors, how);
      if (lamps) { out[l.id] = lamps; taken++; }
      console.error(`planet ${planet + 1}: ${l.number} ${l.n}×${l.n} ${lamps ? `lamps ${lamps}, ${Math.round((100 * litFrom(lamps, l.n).size) / l.colors.length)}% lit` : 'no start'}`);
    }
  }
  return out;
}

function pool(name: string, records: { id: string; art: string[] }[]): Starts {
  const out: Starts = {};
  for (const r of records) { const lamps = lampsFor(parseColorArt(r.art)); if (lamps) out[r.id] = lamps; }
  console.error(`${name}: ${Object.keys(out).length} of ${records.length} boards have a start`);
  return out;
}

const JOBS = {
  campaign0: () => campaign(0),
  campaign1: () => campaign(1),
  daily: () => pool('daily', DAILY_POOL.filter((r) => r.n === 8 && r.grade === 2)),
  // Only the boards the weekend's middle slot can use (see weekendRecords).
  weekend: () => pool('weekend', WEEKEND_POOL.filter((r) => !r.art.some((l) => l.includes('.'))).filter((r, i) => i % 2 === 0 && !(r.n === 8 && r.grade <= 3))),
};
const job = process.argv[2] as keyof typeof JOBS | undefined;
if (job) console.log(JSON.stringify(JOBS[job]()));
else {
  const run = (name: string) => new Promise<[string, Starts]>((ok, fail) => {
    execFile(process.execPath, [fileURLToPath(import.meta.url), name], (e, out, log) => { process.stdout.write(log); if (e) fail(e); else ok([name, JSON.parse(out)]); });
  });
  const { campaign0, campaign1, ...events } = Object.fromEntries(await Promise.all(Object.keys(JOBS).map(run)));
  writeFileSync('src/puzzle/catalog/dark.json', `${JSON.stringify({ campaign: { ...campaign0, ...campaign1 }, ...events })}\n`);
}
