// Authoring helper for the hand-reviewed opening pack (not shipped). Searches generator seeds for boards that fit
// one lesson, prints the candidates with their deduction paths, and a designer picks one and checks it by hand.
//
//   npm run search -- intro 6        one red tile, singles only, one obvious next move after each cross-out
//   npm run search -- isolate 6      no single tiles; must open by isolating a color inside one row or column
//   npm run search -- combine 6      row, column and color locks all needed
//   npm run search -- singleton 9    one red tile opens it, the next find follows, any grade up to 2
//   npm run search -- grade 7 2      any 7×7 board at grade 2
import { writeFileSync } from 'node:fs';
import { deduceAt, gradeOf } from '../src/puzzle/catalog';
import type { DeduceResult } from '../src/puzzle/deduce';
import { generate } from '../src/puzzle/generate';
import { colorArt, colorsOf, regionCells } from '../src/puzzle/rules';

const [profile = 'intro', nArg = '6', gArg = '2'] = process.argv.slice(2);
const n = Number(nArg);
const tries = Number(process.env.TRIES ?? 4000);
const seed0 = Number(process.env.SEED ?? 1);

/** How many "last open tile" moves are visible before each placement of the trace (1 = a single clear path). */
function choices(grid: number[], d: DeduceResult): number[] {
  const open = new Array(n * n).fill(true);
  const found = new Set<number>();
  const units: number[][] = [];
  for (let i = 0; i < n; i++) units.push(Array.from({ length: n }, (_, c) => i * n + c), Array.from({ length: n }, (_, r) => r * n + i));
  for (const c of colorsOf(grid)) units.push(regionCells(grid)[c]);
  const out: number[] = [];
  for (const st of d.steps) {
    if (st.place !== undefined) {
      const singles = new Set<number>();
      for (const u of units) {
        if (u.some((c) => found.has(c))) continue;
        const cs = u.filter((c) => open[c] && !found.has(c));
        if (cs.length === 1) singles.add(cs[0]);
      }
      out.push(singles.size);
      found.add(st.place);
    }
    for (const c of st.eliminate) open[c] = false;
  }
  return out;
}

const found: { score: number; text: string }[] = [];
for (let seed = seed0; seed < seed0 + tries && found.length < 12; seed++) {
  const want = profile === 'intro' || profile === 'singleton';
  const grid = generate(n, seed, { singleton: want ? true : profile === 'grade' ? undefined : false });
  if (!grid) continue;
  const g = gradeOf(grid);
  if (!g) continue;
  const sizes = colorsOf(grid).map((c) => regionCells(grid)[c].length);
  let score = 0;
  if (profile === 'intro') {
    if (g.grade !== 1) continue;
    const ch = choices(grid, g.result);
    // Red first and alone; then each of the next three finds is the only one on show.
    if (ch[0] !== 1 || ch.slice(1, 4).some((x) => x !== 1)) continue;
    if (sizes.filter((s) => s === 1).length !== 1 || Math.max(...sizes) > 10) continue;
    score = 10 - Math.max(...sizes) + ch.slice(4).filter((x) => x === 1).length;
  } else if (profile === 'singleton') {
    if (g.grade > 2 || sizes.filter((x) => x === 1).length !== 1) continue;
    const st = g.result.steps;
    if (st[0].kind !== 'single' || st[1].kind !== 'single') continue;
    score = st.filter((x) => x.kind === 'single').length - g.result.uses.touch;
  } else if (profile === 'isolate') {
    if (g.grade !== 2 || Math.min(...sizes) < 3) continue;
    const st = g.result.steps;
    if (st[0].kind !== 'lock' || !/^Every open \w+ tile is in (row|column)/.test(st[0].text)) continue;
    // After the isolation, the board should open up with plain finds.
    if (st[1].kind !== 'single') continue;
    score = 20 - g.result.uses.lock * 2 + st.filter((s) => s.kind === 'single').length;
  } else if (profile === 'combine') {
    if (g.grade !== 2 || Math.min(...sizes) < 2) continue;
    const locks = g.result.steps.filter((s) => s.kind === 'lock').map((s) => s.text.slice(0, 18));
    const kinds = new Set(g.result.steps.filter((s) => s.kind === 'lock').map((s) => /tile is in row/.test(s.text) ? 'color-row' : /tile is in column/.test(s.text) ? 'color-col' : 'line'));
    if (kinds.size < 2 || g.result.uses.lock < 3) continue;
    score = g.result.uses.lock * 3 + g.result.steps.length + locks.length;
  } else {
    if (g.grade !== Number(gArg)) continue;
    score = g.result.steps.length;
  }
  const d = deduceAt(grid, g.grade);
  found.push({ score, text: `seed ${seed} grade ${g.grade} score ${score} sizes ${sizes.join(',')}\n${colorArt(grid).join('\n')}\n${d.steps.map((s, i) => `${i + 1}. ${s.kind}: ${s.text}`).join('\n')}` });
}
found.sort((a, b) => b.score - a.score);
const out = process.env.OUT ?? `/tmp/search-${profile}-${n}.txt`;
writeFileSync(out, `${found.length} candidates\n\n${found.map((f) => f.text).join('\n\n')}\n`);
console.log(`${found.length} candidates -> ${out}`);
