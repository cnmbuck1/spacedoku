// Catalog pipeline CLI: generate, validate and de-duplicate puzzles for every supported size.
//
//   npm run catalog -- generate --per-size 40 --out src/puzzle/catalog/sample.json
//   npm run catalog -- validate src/puzzle/catalog/sample.json
//   npm run catalog -- generate --sizes 9 --per-size 1000 --out /tmp/big.json     (throughput run)
//   (expansion.json, hard.json, summit.json, plateau.json and shaped.json were replaced by the compact-*.json catalogs
//   on 2026-12-16; their commands are kept for the record)
//   npm run catalog -- generate --counts 8:8,9:10,10:12 --seed 1000 --min-grade 2 --exclude src/puzzle/catalog/sample.json \
//     --out src/puzzle/catalog/expansion.json                                     (levels 171–200)
//   npm run catalog -- generate --counts 10:12 --seed 8000 --min-grade 4 --max-grade 4 --exclude ... (hard.json, Hard)
//   npm run catalog -- generate --counts 10:6 --seed 7000 --min-grade 5 --exclude ...                (hard.json, Expert)
//   npm run catalog -- validate src/puzzle/catalog/sample.json src/puzzle/catalog/expansion.json src/puzzle/catalog/hard.json
//   npm run catalog -- generate --compact --counts 9:9999 --tries 2000 --seed 3000000 --grade-share 1 --out /tmp/c9.json
//                                                                                  (compact colors, levels 101+)
//
// Every admitted puzzle passed validateRecord (N colors, exhaustive uniqueness, a no-guess path at its grade, the
// grade below fails) and is not a duplicate (recolor, rotation or mirror) of anything already admitted, including
// the hand-made opening pack.
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, makeRecord, validateCatalog, validateRecord, type PuzzleRecord } from '../src/puzzle/catalog';
import { COMPACT_SPAN, generate } from '../src/puzzle/generate';
import { SIZES, parseColorArt, type BoardShape } from '../src/puzzle/rules';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name: string, def: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };

function generateCmd() {
  // --counts 8:8,10:12 sets a count per size; otherwise --sizes with --per-size each.
  const counts = new Map<number, number>(opt('counts', '')
    ? opt('counts', '').split(',').map((x) => x.split(':').map(Number) as [number, number])
    : opt('sizes', SIZES.join(',')).split(',').map((n) => [Number(n), Number(opt('per-size', '40'))]));
  const seedStart = Number(opt('seed', '1'));
  const out = opt('out', 'src/puzzle/catalog/sample.json');
  // Balance the grades: no grade takes more than its share until the others run dry.
  const share = Number(opt('grade-share', '0.4'));
  // --min-grade 2 skips Intro boards (for late-game packs).
  const minGrade = Number(opt('min-grade', '1'));
  // --max-grade 3 skips Hard and Expert boards (kept for bosses and the deep end).
  const maxGrade = Number(opt('max-grade', '5'));
  // --shape cross, ring, diamond, heart or face: shaped boards (levels 301+).
  const shape = opt('shape', 'square') as BoardShape;
  // --compact: every color group fits in a few rows or columns (COMPACT_SPAN), levels 101+ since 2026-12-16.
  const compact = args.includes('--compact');
  // --tries: seeds to try per size (default 200 per wanted board).
  const tries = Number(opt('tries', '0'));
  const seen = new Set(LEVELS.map((l) => canonicalKey(l.colors)));
  // --exclude other catalogs, so a new pack never repeats a board already in the game.
  for (const f of opt('exclude', '').split(',').filter(Boolean)) {
    for (const r of (JSON.parse(readFileSync(f, 'utf8')) as { puzzles: PuzzleRecord[] }).puzzles) seen.add(canonicalKey(parseColorArt(r.art)));
  }
  const recs: PuzzleRecord[] = [];
  const report: string[] = [];
  for (const [n, perSize] of counts) {
    const t0 = Date.now();
    const mine: PuzzleRecord[] = [];
    let tried = 0, unique = 0, dup = 0, rejected = 0, overShare = 0;
    for (let seed = seedStart; mine.length < perSize && seed < seedStart + (tries || perSize * 200); seed++) {
      tried++;
      const grid = generate(n, seed, { shape, span: compact ? COMPACT_SPAN[n] : undefined });
      if (!grid) continue;
      unique++;
      const rec = makeRecord(grid, seed);
      if (!rec || validateRecord(rec).length) { rejected++; continue; }
      if (rec.grade < minGrade || rec.grade > maxGrade) { rejected++; continue; }
      const key = canonicalKey(grid);
      if (seen.has(key)) { dup++; continue; }
      const sameGrade = mine.filter((m) => m.grade === rec.grade).length;
      if (minGrade < maxGrade && sameGrade >= Math.ceil(perSize * share) && seed < seedStart + perSize * 60) { overShare++; continue; }
      seen.add(key);
      mine.push(rec);
    }
    mine.sort((a, b) => a.score - b.score);
    recs.push(...mine);
    const grades = [1, 2, 3, 4, 5].map((g) => `${g}:${mine.filter((m) => m.grade === g).length}`).join(' ');
    report.push(`${n}×${n}: ${mine.length} admitted from ${tried} seeds (${unique} unique-solution candidates, ${rejected} unsolvable without guessing, ${dup} duplicates, ${overShare} skipped for grade balance). Grades ${grades}. ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    console.log(report[report.length - 1]);
  }
  writeFileSync(out, `${JSON.stringify({ version: 1, generated: new Date().toISOString().slice(0, 10), puzzles: recs }, null, 0).replace(/\{"id"/g, '\n{"id"')}\n`);
  console.log(`wrote ${recs.length} puzzles to ${out}`);
}

function validateCmd() {
  // Every file named is checked, and duplicates are checked across all of them and the opening pack.
  const files = args.length > 1 ? args.slice(1) : ['src/puzzle/catalog/sample.json'];
  const puzzles = files.flatMap((f) => (JSON.parse(readFileSync(f, 'utf8')) as { puzzles: PuzzleRecord[] }).puzzles);
  const data = { puzzles };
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
