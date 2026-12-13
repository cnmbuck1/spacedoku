// Builds the Daily Puzzle pool: src/puzzle/catalog/daily.json.
//
//   npm run daily                       (53 weeks: one board per weekday slot per week)
//   npm run daily -- --weeks 60 --seed 700000
//
// The game picks today's board from this pool by the date (src/puzzle/daily.ts), so every player gets the same
// board on the same day with no server. Each weekday has a slot (size and grade) in DAILY_SLOTS. Every board passes
// validateRecord (N colors, exactly one solution, a no-guess path at exactly its grade, no touching aliens) and is
// not a duplicate (recolor, rotation or mirror) of any campaign board or of another daily.
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, makeRecord, validateRecord, type PuzzleRecord } from '../src/puzzle/catalog';
import { DAILY_SLOTS, slotKey } from '../src/puzzle/daily';
import { generate } from '../src/puzzle/generate';
import { parseColorArt } from '../src/puzzle/rules';

const args = process.argv.slice(2);
const opt = (name: string, def: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const weeks = Number(opt('weeks', '53'));
const seedStart = Number(opt('seed', '500000'));
const out = opt('out', 'src/puzzle/catalog/daily.json');

const seen = new Set(LEVELS.map((l) => canonicalKey(l.colors)));
for (const f of ['src/puzzle/catalog/sample.json', 'src/puzzle/catalog/expansion.json', 'src/puzzle/catalog/hard.json', 'src/puzzle/catalog/summit.json', 'src/puzzle/catalog/plateau.json', 'src/puzzle/catalog/shaped.json', 'src/puzzle/catalog/weekend.json', 'src/puzzle/catalog/early.json']) {
  for (const r of (JSON.parse(readFileSync(f, 'utf8')) as { puzzles: PuzzleRecord[] }).puzzles) seen.add(canonicalKey(parseColorArt(r.art)));
}

// Slots that share a size and grade share one bucket (and one search).
const want = new Map<string, number>();
for (const s of DAILY_SLOTS) want.set(slotKey(s), (want.get(slotKey(s)) ?? 0) + weeks);

const recs: PuzzleRecord[] = [];
let seed = seedStart;
for (const [key, count] of want) {
  const [n, grade] = key.split('g').map(Number);
  const t0 = Date.now();
  const mine: PuzzleRecord[] = [];
  let tried = 0;
  for (; mine.length < count && tried < count * 400; seed++, tried++) {
    const grid = generate(n, seed);
    if (!grid) continue;
    const rec = makeRecord(grid, seed);
    if (!rec || rec.grade !== grade || validateRecord(rec).length) continue;
    const k = canonicalKey(grid);
    if (seen.has(k)) continue;
    seen.add(k);
    mine.push(rec);
  }
  if (mine.length < count) throw new Error(`${key}: only ${mine.length} of ${count} boards after ${tried} seeds`);
  recs.push(...mine);
  console.log(`${n}×${n} grade ${grade}: ${mine.length} boards from ${tried} seeds, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
writeFileSync(out, `${JSON.stringify({ version: 1, generated: new Date().toISOString().slice(0, 10), puzzles: recs }, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
console.log(`wrote ${recs.length} daily boards to ${out}`);
