// Finds the starting lights for every board Lights out can be played on, and writes src/puzzle/catalog/dark.json.
// Run: npm run dark
//
// A start is kept only when solveDark finishes the board from it with no guessing. A start already in dark.json that passes
// stays as it is. Otherwise a search adds lamps until the board can be finished, takes away the ones it doesn't need, and
// keeps the start that lights the least of the board. The jobs run side by side.

import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WEEKEND_POOL } from '../src/game/weekend';
import { CAMPAIGN } from '../src/puzzle/campaign';
import { DAILY_POOL } from '../src/puzzle/daily';
import { litFrom, solveDark } from '../src/puzzle/dark';
import { rng } from '../src/puzzle/generate';
import { VOID, parseColorArt, sizeOf, type ColorGrid } from '../src/puzzle/rules';
import { LAMPS } from '../src/puzzle/twists';

type Starts = Record<string, number[]>;
/** Searches per board, and the most of it a start may light. A campaign level with no start yet gets the longer search. */
const FIRST = { tries: 1200, max: 0.7 }, HARDER = { tries: 25000, max: 0.75 };
/** The most lamps, and the least of the board a start may light. */
const MOST_LAMPS = 9, MIN = 0.3;

function lampsFor(grid: ColorGrid, now?: readonly number[], { tries, max } = FIRST): number[] | null {
  if (grid.includes(VOID)) return null;
  if (now && solveDark(grid, now).solved) return [...now];
  const n = sizeOf(grid);
  const rand = rng(n * 1000 + grid[0]);
  const share = (at: readonly number[]) => litFrom(at, n).size / grid.length;
  let best: number[] | null = null, least = max;
  for (let t = 0; t < tries; t++) {
    let at: number[] = [];
    let solved = false;
    while (!solved && at.length < MOST_LAMPS) {
      const lit = litFrom(at, n);
      const dark = grid.map((_, k) => k).filter((k) => !lit.has(k));
      at.push(dark[Math.floor(rand() * dark.length)]);
      const s = share(at);
      if (s > least) break;
      solved = s >= MIN && solveDark(grid, at).solved;
    }
    if (!solved) continue;
    for (const k of [...at]) {
      const less = at.filter((x) => x !== k);
      if (share(less) >= MIN && solveDark(grid, less).solved) at = less;
    }
    if (share(at) < least || !best) { best = at.sort((a, b) => a - b); least = share(at); }
  }
  return best;
}

// Which campaign levels play Lights out is settled (the ones in dark.json): players hold stars and Hints from them.
function campaign(part: number): Starts {
  const out: Starts = {};
  for (const [i, l] of CAMPAIGN.filter((x) => LAMPS.campaign[x.id]).entries()) {
    if (i % 2 !== part) continue;
    const lamps = lampsFor(l.colors, LAMPS.campaign[l.id]) ?? lampsFor(l.colors, undefined, HARDER);
    if (!lamps) throw new Error(`Level ${l.number} has no fair start`);
    out[l.id] = lamps;
    console.error(`${l.number} ${l.n}×${l.n} lamps ${lamps}, ${Math.round((100 * litFrom(lamps, l.n).size) / l.colors.length)}% lit${String(lamps) === String(LAMPS.campaign[l.id]) ? '' : ' (new)'}`);
  }
  return out;
}

function pool(name: 'daily' | 'weekend', records: { id: string; art: string[] }[]): Starts {
  const out: Starts = {};
  for (const r of records) { const lamps = lampsFor(parseColorArt(r.art), LAMPS[name][r.id]); if (lamps) out[r.id] = lamps; }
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
