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

if (args[0] === 'split') splitCmd();
else if (args[0] === 'trim') await trimCmd();
else { console.log('usage: compact split <squares...> -- <shaped...> | compact trim'); process.exit(2); }
