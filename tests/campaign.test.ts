// The full level list. Levels 1–100 (the climb) are frozen: the pack, then the first 90 of the ordered sample, in
// blocks of ten whose boss is the only Hard board. From 101 every board is compact (each color sits in a few rows or
// columns) and blocks are mostly Medium with two or three Hard boards; every boss is Expert (Chris, 2026-12-16).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, validateRecord } from '../src/puzzle/catalog';
import { BLOCK, CAMPAIGN, CLIMB_LEVELS, DEEP, EARLY, EARLY_SHAPE_FIRST, EXPANSE, EXPANSE_FIRST, FRONTIER, FRONTIER_FIRST, PLATEAU, PLATEAU_FIRST, SAMPLE, SHAPED, SUMMIT, SUMMIT_FIRST, buildCampaign, playDifficulty } from '../src/puzzle/campaign';
import { COMPACT_SPAN, groupSpan } from '../src/puzzle/generate';
import { colorsOf, parseColorArt, shapeOf } from '../src/puzzle/rules';
import type { PuzzleRecord } from '../src/puzzle/catalog';

const recs: PuzzleRecord[] = [...SAMPLE, ...DEEP, ...SUMMIT, ...PLATEAU, ...SHAPED, ...EARLY, ...FRONTIER.squares, ...FRONTIER.shaped, ...EXPANSE.squares, ...EXPANSE.shaped];
const byId = new Map(recs.map((r) => [r.id, r]));
const diff = (id: string) => playDifficulty(byId.get(id)!);
const rest = CAMPAIGN.slice(LEVELS.length);
const climb = CAMPAIGN.slice(LEVELS.length, CLIMB_LEVELS);
const deep = CAMPAIGN.slice(CLIMB_LEVELS, SUMMIT_FIRST - 1);
const summit = CAMPAIGN.slice(SUMMIT_FIRST - 1, PLATEAU_FIRST - 1);
const plateau = CAMPAIGN.slice(PLATEAU_FIRST - 1, FRONTIER_FIRST - 1);
const frontierLevels = CAMPAIGN.slice(FRONTIER_FIRST - 1, EXPANSE_FIRST - 1);
const expanseLevels = CAMPAIGN.slice(EXPANSE_FIRST - 1);
/** Levels 1–200 as shipped (build with PR 14); they never move. */
const frozen = JSON.parse(readFileSync('tests/fixtures/levels-1-200.json', 'utf8')) as string[];
/** Levels 1–300 as shipped in 1.0 (before levels 301–600). Only 1–100 still hold (101–300 went compact, 2026-12-16). */
const frozen300 = JSON.parse(readFileSync('tests/fixtures/levels-1-300.json', 'utf8')) as string[];
/** Levels 1–600 as shipped in 1.1.1 (before levels 601–1000, Chris 2026-12-19). Players are mid-way, so they never move. */
const frozen600 = JSON.parse(readFileSync('tests/fixtures/levels-1-600.json', 'utf8')) as string[];
/** Levels 1–1000 as shipped in 1.2.0 (before levels 1001–1400, Chris 2026-12-26). */
const frozen1000 = JSON.parse(readFileSync('tests/fixtures/levels-1-1000.json', 'utf8')) as string[];
const score = (id: string) => byId.get(id)!.score;
const blocksOf = <T>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / BLOCK) }, (_, b) => xs.slice(b * BLOCK, (b + 1) * BLOCK));

describe('campaign', () => {
  it('runs to level 1400, numbered in order, with unique boards and names, each puzzle as validated', () => {
    expect(CAMPAIGN).toHaveLength(1400);
    expect(CAMPAIGN.slice(0, LEVELS.length).map((l) => l.id)).toEqual(LEVELS.map((l) => l.id));
    CAMPAIGN.forEach((l, i) => expect(l.number).toBe(i + 1));
    expect(new Set(CAMPAIGN.map((l) => l.name)).size).toBe(CAMPAIGN.length);
    expect(new Set(CAMPAIGN.map((l) => canonicalKey(l.colors))).size).toBe(CAMPAIGN.length);
    for (const l of rest) {
      const r = byId.get(l.id)!;
      expect(validateRecord(r), l.id).toEqual([]);
      expect([...l.creatures]).toEqual(r.solution);
      expect(l.grade).toBe(r.grade);
      expect(l.lesson.length).toBeGreaterThan(0);
    }
  }, 480000);

  it('keeps levels 1–600 exactly as shipped in 1.1.1', () => {
    expect(CAMPAIGN.slice(0, 600).map((l) => l.id)).toEqual(frozen600);
    expect(CAMPAIGN.slice(0, 600).some((l) => l.challenge)).toBe(false);
  });

  it('keeps levels 1–1000 exactly as shipped in 1.2.0', () => {
    expect(CAMPAIGN.slice(0, 1000).map((l) => l.id)).toEqual(frozen1000);
  });

  // Chris (2026-12-13) let levels 1–300 change for a shaped board in each block of ten from level 12, of the same size
  // and grade as the square board it replaced. On 2026-12-16 levels 101–300 were rebuilt compact; 1–100 stay as shipped.
  it('keeps levels 1–100 as shipped, apart from one same-size, same-grade shaped board per block from level 12', () => {
    const was = (i: number) => byId.get(frozen300[i]) ?? LEVELS.find((l) => l.id === frozen300[i]);
    expect(frozen.every((id, i) => id === frozen300[i])).toBe(true);
    const changed: number[] = [];
    CAMPAIGN.slice(0, CLIMB_LEVELS).forEach((l, i) => {
      if (l.id === frozen300[i]) return;
      changed.push(l.number);
      expect(shapeOf(l.colors), `level ${l.number}`).not.toBe('square');
      const old = was(i)!;
      expect(l.n).toBe(old.n);
      expect(l.grade).toBe(old.grade);
      expect(l.boss).toBe(false);
    });
    expect(changed[0]).toBe(EARLY_SHAPE_FIRST);
    expect(changed.length).toBe((CLIMB_LEVELS - LEVELS.length) / BLOCK);
    for (let b = 1; b < CLIMB_LEVELS / BLOCK; b++) expect(changed.filter((n) => Math.floor((n - 1) / BLOCK) === b)).toHaveLength(1);
  });

  it('ends every block on a boss that is a full grade above the rest of its block, then drops to an easier one', () => {
    for (const block of blocksOf(rest)) {
      const boss = block[block.length - 1];
      expect(boss.boss).toBe(true);
      expect(block.filter((l) => l.boss)).toHaveLength(1);
      for (const l of block.slice(0, -1)) {
        if (boss.number >= SUMMIT_FIRST) {
          // Summit blocks hold Expert boards too; the boss is still the hardest of them to reason through.
          expect(l.grade).toBeLessThanOrEqual(boss.grade);
          if (l.grade === boss.grade) expect(score(l.id)).toBeLessThan(score(boss.id));
        } else {
          expect(l.grade).toBeLessThan(boss.grade);
          expect(diff(l.id)).toBeLessThan(diff(boss.id));
        }
      }
    }
    for (const block of blocksOf(summit)) expect(block[BLOCK - 1].grade).toBe(5);
    for (const block of blocksOf(climb)) expect(block[BLOCK - 1].grade).toBe(4);
    for (const block of blocksOf(deep)) expect(block[BLOCK - 1].grade).toBe(5);
    for (let i = BLOCK; i < rest.length; i += BLOCK) expect(rest[i].grade).toBeLessThan(rest[i - 1].grade);
    expect(CAMPAIGN.slice(0, LEVELS.length).some((l) => l.boss)).toBe(false);
  });

  it('steps up past level 100 without a wall: mostly Medium, two or three Hard per block, no Intro, no 6×6', () => {
    const share = (ls: typeof rest, g: number) => ls.filter((l) => !l.boss && l.grade >= g).length / ls.filter((l) => !l.boss).length;
    expect(share(deep, 3)).toBeGreaterThan(share(climb, 3) + 0.25);
    expect(share(deep, 4)).toBeGreaterThan(0.2);
    for (const block of blocksOf(deep)) expect(block.filter((l) => !l.boss && l.grade >= 4).length).toBeLessThanOrEqual(3);
    for (const l of deep) { expect(l.grade).toBeGreaterThanOrEqual(2); expect(l.n).toBeGreaterThanOrEqual(7); }
    for (const l of CAMPAIGN.slice(150, 200)) expect(l.n).toBeGreaterThanOrEqual(8);
    // Each half of the deep end is harder on average than the one before.
    const avg = (ls: typeof rest) => ls.reduce((s, l) => s + diff(l.id), 0) / ls.length;
    expect(avg(CAMPAIGN.slice(150, 200))).toBeGreaterThan(avg(CAMPAIGN.slice(100, 150)));
    expect(avg(CAMPAIGN.slice(100, 150))).toBeGreaterThan(avg(climb));
    // Expert bosses get harder to reason through as the levels climb.
    const bosses = deep.filter((l) => l.boss).map((l) => byId.get(l.id)!.score);
    expect(bosses).toEqual([...bosses].sort((a, b) => a - b));
    expect(deep.filter((l) => l.n === 10).length).toBeGreaterThanOrEqual(12);
  });

  it('from level 201 is mostly Medium with three Hard boards per block, Expert only for the bosses, which keep rising', () => {
    expect(summit).toHaveLength(100);
    const regular = summit.filter((l) => !l.boss);
    for (const block of blocksOf(summit)) {
      expect(block.filter((l) => !l.boss && l.grade === 4)).toHaveLength(3);
      expect(block.filter((l) => !l.boss && l.grade === 3)).toHaveLength(5);
    }
    expect(regular.filter((l) => l.grade === 5)).toHaveLength(0);
    for (const l of summit) { expect(l.grade).toBeGreaterThanOrEqual(2); expect(l.n).toBeGreaterThanOrEqual(8); }
    // A mix of sizes: about a fifth 8×8, half 9×9, a quarter 10×10.
    for (const n of [8, 9, 10]) expect(summit.filter((l) => l.n === n).length, `${n}×${n}`).toBeGreaterThanOrEqual(15);
    const bosses = summit.filter((l) => l.boss).map((l) => score(l.id));
    expect(bosses).toEqual([...bosses].sort((a, b) => a - b));
    // Summit bosses are tougher than the deep end's, on average and at the top.
    const deepBosses = deep.filter((l) => l.boss).map((l) => score(l.id));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(bosses)).toBeGreaterThan(mean(deepBosses) + 200);
    expect(bosses[bosses.length - 1]).toBeGreaterThan(Math.max(...deepBosses));
  });

  it('never puts two Hard boards side by side outside a boss (levels 11–200)', () => {
    for (let i = 1; i < SUMMIT_FIRST - 1 - LEVELS.length; i++) {
      if (rest[i].boss || rest[i - 1].boss) continue;
      expect(rest[i - 1].grade >= 4 && rest[i].grade >= 4, `level ${rest[i].number}`).toBe(false);
    }
  });

  it('grows the board through the first two blocks, then mixes sizes', () => {
    for (let b = 0; b < 2; b++) {
      const sizes = rest.slice(b * BLOCK, (b + 1) * BLOCK - 1).map((l) => l.n);
      expect(sizes).toEqual([...sizes].sort((a, c) => a - c));
    }
    const later = rest.slice(2 * BLOCK).map((l) => l.n);
    expect(later.some((n, i) => i > 0 && n < later[i - 1])).toBe(true);
    const deepSizes = deep.map((l) => l.n);
    const triples = deepSizes.filter((n, i) => i > 1 && n === deepSizes[i - 1] && n === deepSizes[i - 2]).length;
    expect(triples).toBeLessThanOrEqual(3);
  });

  it('gives each boss a heads-up line before the first find', () => {
    for (const l of rest.filter((x) => x.boss)) {
      expect(l.lesson[0].until).toEqual({ found: 1 });
      expect(l.lesson[0].text.length).toBeGreaterThan(10);
    }
  });

  it('is deterministic', () => {
    expect(buildCampaign(LEVELS, SAMPLE, DEEP, 1400, SUMMIT, PLATEAU, SHAPED, EARLY, FRONTIER, EXPANSE).map((l) => l.id)).toEqual(CAMPAIGN.map((l) => l.id));
    expect(buildCampaign(LEVELS, SAMPLE, DEEP, 600, SUMMIT, PLATEAU, SHAPED, EARLY).map((l) => l.id)).toEqual(frozen600);
    expect(buildCampaign(LEVELS, SAMPLE, DEEP, 1000, SUMMIT, PLATEAU, SHAPED, EARLY, FRONTIER).map((l) => l.id)).toEqual(frozen1000);
    // Without the early shapes, levels 1–100 are exactly the 1.0 list.
    expect(buildCampaign(LEVELS, SAMPLE, DEEP, 100).map((l) => l.id)).toEqual(frozen300.slice(0, CLIMB_LEVELS));
  });

  it('levels 301–600 are no harder than the summit: same grade mix, same typical boards, bosses within its range', () => {
    expect(plateau).toHaveLength(300);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const regular = (ls: typeof rest) => ls.filter((l) => !l.boss);
    for (const g of [2, 3, 4]) {
      const share = (ls: typeof rest) => regular(ls).filter((l) => l.grade === g).length / regular(ls).length;
      expect(Math.abs(share(plateau) - share(summit)), `grade ${g} share`).toBeLessThan(0.02);
      const avg = (ls: typeof rest) => mean(regular(ls).filter((l) => l.grade === g).map((l) => diff(l.id)));
      // Typical boards of each grade are no harder than the summit's (within 2%), and not much easier (within 15%).
      expect(avg(plateau), `grade ${g} difficulty`).toBeLessThan(avg(summit) * 1.02);
      expect(avg(plateau), `grade ${g} difficulty`).toBeGreaterThan(avg(summit) * 0.85);
    }
    for (const l of plateau) { expect(l.grade).toBeGreaterThanOrEqual(2); expect(l.n).toBeGreaterThanOrEqual(8); }
    const bosses = plateau.filter((l) => l.boss).map((l) => score(l.id));
    const summitBosses = summit.filter((l) => l.boss).map((l) => score(l.id));
    expect(bosses).toHaveLength(30);
    expect(Math.max(...bosses)).toBeLessThanOrEqual(Math.max(...summitBosses));
    expect(mean(bosses)).toBeLessThanOrEqual(mean(summitBosses) + 150);
    // No climb: each planet's levels are about as hard as the next.
    const planets = blocksOf(plateau).reduce<typeof rest[]>((acc, b, i) => { (acc[Math.floor(i / 5)] ??= []).push(...b); return acc; }, []);
    const avgs = planets.map((ls) => mean(ls.map((l) => diff(l.id))));
    expect(Math.max(...avgs) - Math.min(...avgs)).toBeLessThan(0.05 * mean(avgs));
    // Inside each planet the bosses rise; the next planet starts lower again.
    for (const ls of planets) {
      const bs = ls.filter((l) => l.boss).map((l) => score(l.id));
      expect(bs).toEqual([...bs].sort((a, b) => a - b));
    }
  });

  it.each([['601–1000', frontierLevels], ['1001–1400', expanseLevels]])('levels %s are no harder than the summit either, with bosses within its range', (_, late) => {
    expect(late).toHaveLength(400);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const regular = (ls: typeof rest) => ls.filter((l) => !l.boss);
    for (const g of [2, 3, 4]) {
      const share = (ls: typeof rest) => regular(ls).filter((l) => l.grade === g).length / regular(ls).length;
      expect(Math.abs(share(late) - share(summit)), `grade ${g} share`).toBeLessThan(0.02);
      const avg = (ls: typeof rest) => mean(regular(ls).filter((l) => l.grade === g).map((l) => diff(l.id)));
      expect(avg(late), `grade ${g} difficulty`).toBeLessThan(avg(summit) * 1.02);
      expect(avg(late), `grade ${g} difficulty`).toBeGreaterThan(avg(summit) * 0.85);
    }
    for (const l of late) { expect(l.grade).toBeGreaterThanOrEqual(2); expect(l.n).toBeGreaterThanOrEqual(8); }
    const bosses = late.filter((l) => l.boss);
    expect(bosses).toHaveLength(40);
    for (const b of bosses) expect(b.grade).toBe(5);
    const summitBosses = summit.filter((l) => l.boss).map((l) => score(l.id));
    expect(Math.max(...bosses.map((l) => score(l.id)))).toBeLessThanOrEqual(Math.max(...summitBosses));
  });

  it('opens a gate at level 1000 and keeps the last-board note for level 1400', () => {
    expect(CAMPAIGN[999].lesson[0].text).toMatch(/last board on the homeworld/);
    expect(CAMPAIGN[1399].lesson[0].text).toMatch(/very last board/);
    expect(CAMPAIGN.filter((l) => /very last board/.test(l.lesson[0].text))).toHaveLength(1);
  });

  it('puts ten shaped boards on every planet past 1000, always with a crown, a butterfly and a UFO', () => {
    const shaped = expanseLevels.filter((l) => shapeOf(l.colors) !== 'square');
    expect(shaped).toHaveLength(80);
    expect(shaped.some((l) => l.boss)).toBe(false);
    for (let p = 0; p < 8; p++) {
      const mine = shaped.filter((l) => Math.floor((l.number - EXPANSE_FIRST) / 50) === p).map((l) => shapeOf(l.colors));
      expect(mine).toHaveLength(10);
      for (const s of ['crown', 'butterfly', 'ufo'] as const) expect(mine).toContain(s);
    }
    for (const s of ['star', 'moon', 'rocket'] as const) expect(shaped.filter((l) => shapeOf(l.colors) === s).length).toBeGreaterThanOrEqual(5);
    // The first new outline arrives in the first ten levels.
    expect(expanseLevels.slice(0, 10).some((l) => ['crown', 'butterfly', 'ufo'].includes(shapeOf(l.colors)))).toBe(true);
  });

  it('puts eight shaped boards on every planet from 601 to 1000, including a star, a crescent moon and a rocket', () => {
    const shaped = frontierLevels.filter((l) => shapeOf(l.colors) !== 'square');
    expect(shaped).toHaveLength(64);
    for (const s of ['star', 'moon', 'rocket'] as const) expect(shaped.filter((l) => shapeOf(l.colors) === s)).toHaveLength(8);
    expect(shaped.some((l) => l.boss)).toBe(false);
    for (let p = 0; p < 8; p++) {
      const mine = shaped.filter((l) => Math.floor((l.number - FRONTIER_FIRST) / 50) === p).map((l) => shapeOf(l.colors));
      expect(mine).toHaveLength(8);
      for (const s of ['star', 'moon', 'rocket'] as const) expect(mine).toContain(s);
    }
  });

  it('has one challenge level per block from 601, on a square, non-boss board, Crosses first every second time', () => {
    const blocks = blocksOf([...frontierLevels, ...expanseLevels]);
    blocks.forEach((b, i) => {
      const ch = b.filter((l) => l.challenge);
      expect(ch, `block from ${b[0].number}`).toHaveLength(1);
      expect(ch[0].boss).toBe(false);
      expect(shapeOf(ch[0].colors)).toBe('square');
      if (i % 2) expect(ch[0].challenge).toBe('crosses');
      else expect(ch[0].n > 9 ? ['dark', 'crosses'] : ['nocross', 'dark']).toContain(ch[0].challenge);
    });
    // Every planet has all three challenges, and No crosses stays off the 10×10 boards.
    for (let p = 0; p < blocks.length / 5; p++) {
      const mine = blocks.slice(p * 5, p * 5 + 5).flat().filter((l) => l.challenge);
      expect(new Set(mine.map((l) => l.challenge)).size, `planet of ${mine[0].number}`).toBe(3);
      expect(mine.some((l) => l.challenge === 'nocross' && l.n > 9)).toBe(false);
    }
  });

  // Chris (2026-12-16): colors that sprawl over 5–6 rows and columns make boards hard to read. From level 101 every
  // color fits in four lines one way (five the other on 9×9 and 10×10), so pairs and trios of colors lock rows.
  it('keeps every color of every board from level 101 inside a few rows or columns', () => {
    for (const l of CAMPAIGN.slice(CLIMB_LEVELS)) {
      const span = COMPACT_SPAN[l.n];
      for (const c of colorsOf(l.colors)) {
        const [h, w] = groupSpan(l.colors, l.n, c);
        expect(Math.min(h, w), `level ${l.number} color ${c}`).toBeLessThanOrEqual(span.short);
        expect(Math.max(h, w), `level ${l.number} color ${c}`).toBeLessThanOrEqual(span.long);
      }
    }
  });

  it('keeps one shaped board in every block of levels 101–300, never the boss', () => {
    for (const block of blocksOf(CAMPAIGN.slice(CLIMB_LEVELS, PLATEAU_FIRST - 1))) {
      const shaped = block.filter((l) => shapeOf(l.colors) !== 'square');
      expect(shaped, `block from ${block[0].number}`).toHaveLength(1);
      expect(shaped[0].boss).toBe(false);
    }
  });

  it('puts five shaped boards on every planet past 300 (crosses and rings, plus a diamond, heart or face), at the grade of the slot', () => {
    const shaped = plateau.filter((l) => shapeOf(l.colors) !== 'square');
    expect(shaped).toHaveLength(30);
    expect(shaped.filter((l) => shapeOf(l.colors) === 'cross')).toHaveLength(9);
    expect(shaped.filter((l) => shapeOf(l.colors) === 'ring')).toHaveLength(9);
    for (const s of ['diamond', 'heart', 'face'] as const) expect(shaped.filter((l) => shapeOf(l.colors) === s)).toHaveLength(4);
    expect(shaped.some((l) => l.boss)).toBe(false);
    for (let p = 0; p < 6; p++) expect(shaped.filter((l) => Math.floor((l.number - PLATEAU_FIRST) / 50) === p)).toHaveLength(5);
    for (const l of shaped) expect(l.lesson[0].text).toMatch(/shape|gaps/i);
    expect(shapeOf(parseColorArt(SHAPED[0].art))).not.toBe('square');
  });
});
