// The full level list: the pack first, then all 160 sample puzzles in blocks of ten that mix easy and hard, each
// ending on its hardest "boss" level, followed by an easier one.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, validateRecord } from '../src/puzzle/catalog';
import { BLOCK, CAMPAIGN, buildCampaign, playDifficulty } from '../src/puzzle/campaign';
import sample from '../src/puzzle/catalog/sample.json';
import type { PuzzleRecord } from '../src/puzzle/catalog';

const recs = (sample as { puzzles: PuzzleRecord[] }).puzzles;
const byId = new Map(recs.map((r) => [r.id, r]));
const diff = (id: string) => playDifficulty(byId.get(id)!);
const rest = CAMPAIGN.slice(LEVELS.length);

describe('campaign', () => {
  it('is the pack followed by every sample puzzle once, numbered in order, with unique names', () => {
    expect(CAMPAIGN).toHaveLength(LEVELS.length + recs.length);
    expect(CAMPAIGN.slice(0, LEVELS.length).map((l) => l.id)).toEqual(LEVELS.map((l) => l.id));
    expect(new Set(rest.map((l) => l.id))).toEqual(new Set(recs.map((r) => r.id)));
    CAMPAIGN.forEach((l, i) => expect(l.number).toBe(i + 1));
    expect(new Set(CAMPAIGN.map((l) => l.name)).size).toBe(CAMPAIGN.length);
    expect(new Set(CAMPAIGN.map((l) => canonicalKey(l.colors))).size).toBe(CAMPAIGN.length);
  });

  it('keeps each puzzle exactly as validated', () => {
    for (const l of rest) {
      const r = byId.get(l.id)!;
      expect(validateRecord(r)).toEqual([]);
      expect([...l.creatures]).toEqual(r.solution);
      expect(l.grade).toBe(r.grade);
      expect(l.lesson.length).toBeGreaterThan(0);
    }
  });

  it('ends every block of ten on its hardest level, marked as a boss, then drops to an easier one', () => {
    for (let b = 0; b * BLOCK < rest.length; b++) {
      const block = rest.slice(b * BLOCK, (b + 1) * BLOCK);
      const boss = block[block.length - 1];
      expect(boss.boss).toBe(true);
      expect(block.filter((l) => l.boss)).toHaveLength(1);
      for (const l of block.slice(0, -1)) expect(diff(l.id)).toBeLessThan(diff(boss.id));
      const next = rest[(b + 1) * BLOCK];
      if (next) expect(next.grade).toBeLessThan(boss.grade);
    }
    expect(CAMPAIGN.slice(0, LEVELS.length).some((l) => l.boss)).toBe(false);
  });

  it('mixes easy and hard in every block and never puts two hard levels in a row', () => {
    for (let b = 0; b * BLOCK < rest.length; b++) {
      const grades = rest.slice(b * BLOCK, (b + 1) * BLOCK).map((l) => l.grade);
      expect(Math.min(...grades)).toBeLessThanOrEqual(2);
    }
    for (let i = 1; i < rest.length; i++) expect(rest[i - 1].grade === 4 && rest[i].grade === 4).toBe(false);
  });

  it('grows the board 6×6 to 9×9 in the first two blocks, then mixes sizes', () => {
    for (let b = 0; b < 2; b++) {
      const sizes = rest.slice(b * BLOCK, (b + 1) * BLOCK).map((l) => l.n);
      expect(sizes).toEqual([...sizes].sort((a, c) => a - c));
    }
    const later = rest.slice(2 * BLOCK).map((l) => l.n);
    expect(later.some((n, i) => i > 0 && n < later[i - 1])).toBe(true);
    // Three of one size in a row only happens when a band has nothing else left, near the end.
    const triples = later.filter((n, i) => i > 1 && n === later[i - 1] && n === later[i - 2]).length;
    expect(triples).toBeLessThanOrEqual(2);
  });

  it('gives each boss a heads-up line before the first find', () => {
    for (const l of rest.filter((x) => x.boss)) {
      expect(l.lesson[0].until).toEqual({ found: 1 });
      expect(l.lesson[0].text.length).toBeGreaterThan(10);
    }
  });

  it('is deterministic', () => {
    expect(buildCampaign(LEVELS, recs).map((l) => l.id)).toEqual(CAMPAIGN.map((l) => l.id));
  });
});
