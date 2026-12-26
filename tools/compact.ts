// Builds the compact-color catalogs for levels 101–600 (Chris, 2026-12-16: colors should sit in 3–4 rows or columns,
// so players can rule out whole rows and columns by color, and the game should be easier overall).
//
//   1. generate raw pools with `npm run catalog -- generate --compact ...` (see tools/catalog.ts), squares and shapes
//   2. npm run compact -- split /tmp/gen/c*.json -- /tmp/gen/s*.json
//   3. npm run compact -- trim
//
// Step 2 merges and de-duplicates the raw boards and splits the squares into the deep end (101–200), summit (201–300)
// and plateau (301–600) pools: src/puzzle/catalog/compact-deep.json, compact-summit.json, compact-plateau.json and
// compact-shaped.json. Step 3 (a fresh run, so the game's campaign loads those pools) builds the campaign from them
// and keeps only the boards the campaign uses, checking that the trimmed pools build the very same campaign.
// The split: Experts are only bosses now, so the easiest Experts go to the deep end, the toughest to the summit and
// the rest to the plateau (whose bosses must not out-do the summit's). Other boards are dealt by size and grade, three
// to the plateau for every one to the deep end and the summit, keeping each pool's spread the same.
import { readFileSync, writeFileSync } from 'node:fs';
import { canonicalKey, type PuzzleRecord } from '../src/puzzle/catalog';
import { parseColorArt } from '../src/puzzle/rules';

const args = process.argv.slice(2);
const NAMES = ['compact-deep', 'compact-summit', 'compact-plateau', 'compact-shaped'];
const file = (name: string) => `src/puzzle/catalog/${name}.json`;
const read = (fs: string[]) => fs.flatMap((f) => (JSON.parse(readFileSync(f, 'utf8')) as { puzzles: PuzzleRecord[] }).puzzles);
const byScore = (a: PuzzleRecord, b: PuzzleRecord) => a.score - b.score || (a.id < b.id ? -1 : 1);
const write = (pools: PuzzleRecord[][]) => pools.forEach((xs, i) => {
  writeFileSync(file(NAMES[i]), `${JSON.stringify({ version: 1, generated: new Date().toISOString().slice(0, 10), puzzles: [...xs].sort(byScore) }, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
  console.log(`wrote ${xs.length} boards to ${file(NAMES[i])}`);
});

function splitCmd() {
  const files = args.slice(1);
  const at = files.indexOf('--');
  const seen = new Set<string>();
  const dedupe = (xs: PuzzleRecord[]) => xs.filter((r) => { const k = canonicalKey(parseColorArt(r.art)); if (seen.has(k)) return false; seen.add(k); return true; });
  const squares = dedupe(read(at < 0 ? files : files.slice(0, at)));
  const shaped = dedupe(read(at < 0 ? [] : files.slice(at + 1)));
  const deep: PuzzleRecord[] = [], summit: PuzzleRecord[] = [], plateau: PuzzleRecord[] = [];
  const experts = squares.filter((r) => r.grade === 5 && r.n >= 8).sort(byScore);
  const third = Math.floor(experts.length / 3);
  deep.push(...experts.slice(0, third));
  plateau.push(...experts.slice(third, experts.length - third));
  summit.push(...experts.slice(experts.length - third));
  const DEAL = [plateau, summit, plateau, deep, plateau];
  for (const n of [7, 8, 9, 10]) for (const g of [2, 3, 4]) {
    squares.filter((r) => r.n === n && r.grade === g).sort(byScore).forEach((r, i) => (n === 7 ? deep : DEAL[i % DEAL.length]).push(r));
  }
  write([deep, summit, plateau, shaped]);
}

async function trimCmd() {
  const { EARLY, SAMPLE, buildCampaign } = await import('../src/puzzle/campaign');
  const { LEVELS } = await import('../src/puzzle/boards');
  let pools = NAMES.map((n) => read([file(n)]));
  const build = (p: PuzzleRecord[][]) => buildCampaign(LEVELS, SAMPLE, p[0], 600, p[1], p[2], p[3], EARLY).map((l) => l.id);
  // The square boards the shaped ones stand in for still shape the campaign (they are dealt, then swapped), so keep them.
  const squares = (p: PuzzleRecord[][]) => buildCampaign(LEVELS, SAMPLE, p[0], 600, p[1], p[2], p[3]).map((l) => l.id);
  let ids = build(pools);
  for (let round = 0; ; round++) {
    const used = new Set([...ids, ...squares(pools)]);
    pools = pools.map((xs) => xs.filter((r) => used.has(r.id)));
    const again = build(pools);
    if (again.join() === ids.join()) break;
    if (round === 3) throw new Error('trimmed pools do not reproduce the campaign');
    ids = again;
  }
  write(pools);
}

// Levels 601–1000 (Chris, 2026-12-19), the frontier: fresh compact boards in their own two pools.
//   Raw pools (2026-12-19): `npm run catalog -- generate --compact --grade-share 1 --exclude <every catalog>` with
//   --counts 8:9999 --tries 2500 --seed 6100000, 9:9999 --tries 2500 --seed 6000000, 10:9999 --tries 1300 at seeds
//   6200000 and 6300000, and each of the eight shapes at 9:9999 --tries 1500 --seed 7000000 (--shape star, moon, ...).
//   4. npm run compact -- frontier /tmp/gen/f*.json -- /tmp/gen/s9-*.json   (merge, de-duplicate, write full pools)
//   5. npm run compact -- trim-frontier                                    (a fresh run: keep only what 601–1000 use)
// Levels 1001–1400 (Chris, 2026-12-26), the expanse, are made the same way in pools of their own:
//   Raw pools (2026-12-26): the same generate command with --counts 8:9999 --tries 2400 --seed 8100000, 9:9999 --tries
//   2400 --seed 8000000, 10:9999 --tries 1300 --seed 8200000, and each of the eleven shapes at 9:9999 --tries 900
//   --seed 9000000 (run in slices of the seed range, side by side).
//   npm run compact -- expanse <squares...> -- <shaped...>, then npm run compact -- trim-expanse
const FRONTIER_NAMES = ['compact-frontier', 'compact-frontier-shaped'];
const EXPANSE_NAMES = ['compact-expanse', 'compact-expanse-shaped'];
const writeNamed = (names: string[], pools: PuzzleRecord[][]) => pools.forEach((xs, i) => {
  writeFileSync(file(names[i]), `${JSON.stringify({ version: 1, generated: new Date().toISOString().slice(0, 10), puzzles: [...xs].sort(byScore) }, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
  console.log(`wrote ${xs.length} boards to ${file(names[i])}`);
});

/** Merge raw boards into the pools `names`, never repeating a board from the catalogs in `earlier`. */
function mergeCmd(names: string[], earlier: string[]) {
  const files = args.slice(1);
  const at = files.indexOf('--');
  const seen = new Set<string>();
  for (const name of earlier) for (const r of read([file(name)])) seen.add(canonicalKey(parseColorArt(r.art)));
  const dedupe = (xs: PuzzleRecord[]) => xs.filter((r) => { const k = canonicalKey(parseColorArt(r.art)); if (seen.has(k)) return false; seen.add(k); return true; });
  const squares = dedupe(read(at < 0 ? files : files.slice(0, at))).filter((r) => r.n >= 8 && r.grade >= 2);
  const shaped = dedupe(read(at < 0 ? [] : files.slice(at + 1))).filter((r) => r.n >= 8 && r.grade >= 2);
  writeNamed(names, [squares, shaped]);
}

/** Keep only the boards the campaign uses, checking that the trimmed pools build the very same levels. */
async function trimLateCmd(names: string[]) {
  const { EARLY, SAMPLE, DEEP, SUMMIT, PLATEAU, SHAPED, FRONTIER, TOTAL_LEVELS, FRONTIER_FIRST, EXPANSE_FIRST, buildCampaign } = await import('../src/puzzle/campaign');
  const { LEVELS } = await import('../src/puzzle/boards');
  const expanse = names === EXPANSE_NAMES;
  let pools = names.map((n) => read([file(n)]));
  const build = (p: PuzzleRecord[][]) => {
    const mine = { squares: p[0], shaped: p[1] };
    return (expanse
      ? buildCampaign(LEVELS, SAMPLE, DEEP, TOTAL_LEVELS, SUMMIT, PLATEAU, SHAPED, EARLY, FRONTIER, mine).slice(EXPANSE_FIRST - 1)
      : buildCampaign(LEVELS, SAMPLE, DEEP, EXPANSE_FIRST - 1, SUMMIT, PLATEAU, SHAPED, EARLY, mine).slice(FRONTIER_FIRST - 1)).map((l) => l.id);
  };
  const ids = build(pools);
  const used = new Set(ids);
  pools = pools.map((xs) => xs.filter((r) => used.has(r.id)));
  if (build(pools).join() !== ids.join()) throw new Error(`trimmed ${names[0]} pools do not reproduce the campaign`);
  writeNamed(names, pools);
}

if (args[0] === 'split') splitCmd();
else if (args[0] === 'trim') await trimCmd();
else if (args[0] === 'frontier') mergeCmd(FRONTIER_NAMES, [...NAMES, 'sample', 'early', 'daily', 'weekend']);
else if (args[0] === 'trim-frontier') await trimLateCmd(FRONTIER_NAMES);
else if (args[0] === 'expanse') mergeCmd(EXPANSE_NAMES, [...NAMES, ...FRONTIER_NAMES, 'sample', 'early', 'daily', 'weekend']);
else if (args[0] === 'trim-expanse') await trimLateCmd(EXPANSE_NAMES);
else { console.log('usage: compact split <squares...> -- <shaped...> | compact trim | compact frontier <squares...> -- <shaped...> | compact trim-frontier | compact expanse <squares...> -- <shaped...> | compact trim-expanse'); process.exit(2); }
