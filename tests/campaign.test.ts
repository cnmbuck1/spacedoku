// The full level list. Levels 1–100 (the climb) are frozen: the pack, then the first 90 of the ordered sample, in
// blocks of ten whose boss is the only Hard board. Levels 101–200 (the deep end) lean on Medium and Hard boards and
// every boss is Expert, a full grade above anything else in the game.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, validateRecord } from '../src/puzzle/catalog';
import { BLOCK, CAMPAIGN, CLIMB_LEVELS, EARLY, EARLY_SHAPE_FIRST, EXPANSION, HARD, PLATEAU, PLATEAU_FIRST, SAMPLE, SHAPED, SUMMIT, SUMMIT_FIRST, buildCampaign, playDifficulty } from '../src/puzzle/campaign';
import { parseColorArt, shapeOf } from '../src/puzzle/rules';
import type { PuzzleRecord } from '../src/puzzle/catalog';

const recs: PuzzleRecord[] = [...SAMPLE, ...EXPANSION, ...HARD, ...SUMMIT, ...PLATEAU, ...SHAPED, ...EARLY];
const byId = new Map(recs.map((r) => [r.id, r]));
const diff = (id: string) => playDifficulty(byId.get(id)!);
const rest = CAMPAIGN.slice(LEVELS.length);
const climb = CAMPAIGN.slice(LEVELS.length, CLIMB_LEVELS);
const deep = CAMPAIGN.slice(CLIMB_LEVELS, SUMMIT_FIRST - 1);
const summit = CAMPAIGN.slice(SUMMIT_FIRST - 1, PLATEAU_FIRST - 1);
const plateau = CAMPAIGN.slice(PLATEAU_FIRST - 1);
/** Levels 1–200 as shipped (build with PR 14); they never move. */
const frozen = JSON.parse(readFileSync('tests/fixtures/levels-1-200.json', 'utf8')) as string[];
/** Levels 1–300 as shipped in 1.0 (before levels 301–600); they never move either. */
const frozen300 = JSON.parse(readFileSync('tests/fixtures/levels-1-300.json', 'utf8')) as string[];
const score = (id: string) => byId.get(id)!.score;
const blocksOf = <T>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / BLOCK) }, (_, b) => xs.slice(b * BLOCK, (b + 1) * BLOCK));

describe('campaign', () => {
  it('runs to level 600, numbered in order, with unique boards and names, each puzzle as validated', () => {
    expect(CAMPAIGN).toHaveLength(600);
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
  }, 240000);

  // Chris (2026-12-13) let levels 1–300 change for one thing only: a shaped board in each block of ten from level 12,
  // of the same size and grade as the square board it replaced. Everything else stays as shipped.
  it('keeps levels 1–300 as shipped, apart from one same-size, same-grade shaped board per block from level 12', () => {
    const was = (i: number) => byId.get(frozen300[i]) ?? LEVELS.find((l) => l.id === frozen300[i]);
    expect(frozen.every((id, i) => id === frozen300[i])).toBe(true);
    const changed: number[] = [];
    CAMPAIGN.slice(0, PLATEAU_FIRST - 1).forEach((l, i) => {
      if (l.id === frozen300[i]) return;
      changed.push(l.number);
      expect(shapeOf(l.colors), `level ${l.number}`).not.toBe('square');
      const old = was(i)!;
      expect(l.n).toBe(old.n);
      expect(l.grade).toBe(old.grade);
      expect(l.boss).toBe(false);
    });
    expect(changed[0]).toBe(EARLY_SHAPE_FIRST);
    expect(changed.length).toBe((PLATEAU_FIRST - 1 - LEVELS.length) / BLOCK);
    for (let b = 1; b < (PLATEAU_FIRST - 1) / BLOCK; b++) expect(changed.filter((n) => Math.floor((n - 1) / BLOCK) === b)).toHaveLength(1);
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

  it('is clearly harder past level 100: more Medium and Hard, no Intro, no 6×6, bosses get harder', () => {
    const share = (ls: typeof rest, g: number) => ls.filter((l) => !l.boss && l.grade >= g).length / ls.filter((l) => !l.boss).length;
    expect(share(deep, 3)).toBeGreaterThan(share(climb, 3) + 0.25);
    expect(share(deep, 4)).toBeGreaterThan(0.35);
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

  it('is mostly Hard and Expert from level 201, with more 10×10 boards and Expert bosses that keep rising', () => {
    expect(summit).toHaveLength(100);
    const regular = summit.filter((l) => !l.boss);
    expect(regular.filter((l) => l.grade >= 4).length / regular.length).toBeGreaterThanOrEqual(0.75);
    expect(regular.filter((l) => l.grade === 5).length).toBe(20);
    for (const l of summit) { expect(l.grade).toBeGreaterThanOrEqual(3); expect(l.n).toBeGreaterThanOrEqual(8); }
    expect(summit.filter((l) => l.n === 10).length).toBeGreaterThan(deep.filter((l) => l.n === 10).length);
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
    expect(buildCampaign(LEVELS, SAMPLE, [...EXPANSION, ...HARD], 600, SUMMIT, PLATEAU, SHAPED, EARLY).map((l) => l.id)).toEqual(CAMPAIGN.map((l) => l.id));
    // Without the early shapes, levels 1–300 are exactly the 1.0 list.
    expect(buildCampaign(LEVELS, SAMPLE, [...EXPANSION, ...HARD], 300, SUMMIT).map((l) => l.id)).toEqual(frozen300);
  });

  it('levels 301–600 are no harder than the summit: same grade mix, same typical boards, bosses within its range', () => {
    expect(plateau).toHaveLength(300);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const regular = (ls: typeof rest) => ls.filter((l) => !l.boss);
    for (const g of [3, 4, 5]) {
      const share = (ls: typeof rest) => regular(ls).filter((l) => l.grade === g).length / regular(ls).length;
      expect(Math.abs(share(plateau) - share(summit)), `grade ${g} share`).toBeLessThan(0.02);
      const avg = (ls: typeof rest) => mean(regular(ls).filter((l) => l.grade === g).map((l) => diff(l.id)));
      // Typical boards of each grade sit within 4% of the summit's (regular Experts: never harder, within 8%).
      if (g < 5) expect(Math.abs(avg(plateau) - avg(summit)) / avg(summit), `grade ${g} difficulty`).toBeLessThan(0.04);
      else { expect(avg(plateau)).toBeLessThanOrEqual(avg(summit)); expect(avg(plateau)).toBeGreaterThan(avg(summit) * 0.92); }
    }
    for (const l of plateau) { expect(l.grade).toBeGreaterThanOrEqual(3); expect(l.n).toBeGreaterThanOrEqual(8); }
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
