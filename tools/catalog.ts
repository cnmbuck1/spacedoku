// Catalog pipeline CLI: generate, validate and de-duplicate puzzles for every supported size.
//
//   npm run catalog -- generate --per-size 40 --out src/puzzle/catalog/sample.json
//   npm run catalog -- validate src/puzzle/catalog/sample.json
//   npm run catalog -- generate --sizes 9 --per-size 1000 --out /tmp/big.json     (throughput run)
//
// Every admitted puzzle passed validateRecord (N colors, exhaustive uniqueness, a no-guess path at its grade, the
// grade below fails) and is not a duplicate (recolor, rotation or mirror) of anything already admitted, including
// the hand-made opening pack.
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, makeRecord, validateCatalog, validateRecord, type PuzzleRecord } from '../src/puzzle/catalog';
import { generate } from '../src/puzzle/generate';
import { SIZES } from '../src/puzzle/rules';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name: string, def: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };

function generateCmd() {
  const sizes = opt('sizes', SIZES.join(',')).split(',').map(Number);
  const perSize = Number(opt('per-size', '40'));
  const seedStart = Number(opt('seed', '1'));
  const out = opt('out', 'src/puzzle/catalog/sample.json');
  // Balance the grades: no grade takes more than its share until the others run dry.
  const share = Number(opt('grade-share', '0.4'));
  const seen = new Set(LEVELS.map((l) => canonicalKey(l.colors)));
  const recs: PuzzleRecord[] = [];
  const report: string[] = [];
  for (const n of sizes) {
    const t0 = Date.now();
    const mine: PuzzleRecord[] = [];
    let tried = 0, unique = 0, dup = 0, rejected = 0, overShare = 0;
    for (let seed = seedStart; mine.length < perSize && seed < seedStart + perSize * 200; seed++) {
      tried++;
      const grid = generate(n, seed);
      if (!grid) continue;
      unique++;
      const rec = makeRecord(grid, seed);
      if (!rec || validateRecord(rec).length) { rejected++; continue; }
      const key = canonicalKey(grid);
      if (seen.has(key)) { dup++; continue; }
      const sameGrade = mine.filter((m) => m.grade === rec.grade).length;
      if (sameGrade >= Math.ceil(perSize * share) && seed < seedStart + perSize * 60) { overShare++; continue; }
      seen.add(key);
      mine.push(rec);
    }
    mine.sort((a, b) => a.score - b.score);
    recs.push(...mine);
    const grades = [1, 2, 3, 4].map((g) => `${g}:${mine.filter((m) => m.grade === g).length}`).join(' ');
    report.push(`${n}×${n}: ${mine.length} admitted from ${tried} seeds (${unique} unique-solution candidates, ${rejected} unsolvable without guessing, ${dup} duplicates, ${overShare} skipped for grade balance). Grades ${grades}. ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    console.log(report[report.length - 1]);
  }
  writeFileSync(out, `${JSON.stringify({ version: 1, generated: new Date().toISOString().slice(0, 10), puzzles: recs }, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
  console.log(`wrote ${recs.length} puzzles to ${out}`);
}

function validateCmd() {
  const file = args[1] ?? 'src/puzzle/catalog/sample.json';
  const data = JSON.parse(readFileSync(file, 'utf8')) as { puzzles: PuzzleRecord[] };
  const pack = LEVELS.map((l) => makeRecord(l.colors, null)!);
  const t0 = Date.now();
  const { errors, bySize } = validateCatalog([...pack, ...data.puzzles]);
  for (const [n, b] of Object.entries(bySize)) console.log(`${n}×${n}: ${b.count} puzzles, grades ${JSON.stringify(b.grades)}`);
  console.log(errors.length ? errors.join('\n') : `all ${pack.length + data.puzzles.length} puzzles pass (${Date.now() - t0} ms)`);
  if (errors.length) process.exit(1);
}

if (cmd === 'generate') generateCmd();
else if (cmd === 'validate') validateCmd();
else { console.log('usage: catalog generate|validate [...]'); process.exit(2); }
