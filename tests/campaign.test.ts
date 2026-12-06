// The full level list: the pack first, then all 160 sample puzzles and the 30-board expansion (levels 171–200, with
// the first 10×10 boards), in blocks of ten that mix easy and hard, each ending on its hardest "boss" level, followed
// by an easier one.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/puzzle/boards';
import { canonicalKey, validateRecord } from '../src/puzzle/catalog';
import { BLOCK, CAMPAIGN, buildCampaign, playDifficulty } from '../src/puzzle/campaign';
import sample from '../src/puzzle/catalog/sample.json';
import expansion from '../src/puzzle/catalog/expansion.json';
import type { PuzzleRecord } from '../src/puzzle/catalog';

const sampleRecs = (sample as { puzzles: PuzzleRecord[] }).puzzles;
const extraRecs = (expansion as { puzzles: PuzzleRecord[] }).puzzles;
const recs = [...sampleRecs, ...extraRecs];
const byId = new Map(recs.map((r) => [r.id, r]));
const diff = (id: string) => playDifficulty(byId.get(id)!);
const rest = CAMPAIGN.slice(LEVELS.length);

describe('campaign', () => {
  it('is the pack followed by every sample and expansion puzzle once, numbered in order, with unique names', () => {
    expect(CAMPAIGN).toHaveLength(LEVELS.length + recs.length);
    expect(CAMPAIGN.slice(0, LEVELS.length).map((l) => l.id)).toEqual(LEVELS.map((l) => l.id));
    expect(new Set(rest.map((l) => l.id))).toEqual(new Set(recs.map((r) => r.id)));
    CAMPAIGN.forEach((l, i) => expect(l.number).toBe(i + 1));
    expect(new Set(CAMPAIGN.map((l) => l.name)).size).toBe(CAMPAIGN.length);
    expect(new Set(CAMPAIGN.map((l) => canonicalKey(l.colors))).size).toBe(CAMPAIGN.length);
  });

  it('runs to level 200, keeps levels 1–170 where they were, and brings in 10×10 only in the expansion', () => {
    expect(CAMPAIGN).toHaveLength(200);
    expect(CAMPAIGN.slice(0, 170).map((l) => l.id)).toEqual(buildCampaign(LEVELS, sampleRecs).map((l) => l.id));
    expect(new Set(CAMPAIGN.slice(170).map((l) => l.id))).toEqual(new Set(extraRecs.map((r) => r.id)));
    expect(CAMPAIGN.slice(0, 170).some((l) => l.n === 10)).toBe(false);
    const tens = CAMPAIGN.slice(170).filter((l) => l.n === 10);
    expect(tens.length).toBeGreaterThanOrEqual(10);
    // The first 10×10 is a gentle one, and it comes early in the first expansion block.
    expect(tens[0].grade).toBe(2);
    expect(tens[0].number).toBeLessThanOrEqual(175);
    for (const l of CAMPAIGN.slice(170)) expect(l.grade).toBeGreaterThanOrEqual(2);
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
      // The boss is the only Hard board in its block, so it is a full grade above every other level there.
      expect(boss.grade).toBe(4);
      for (const l of block.slice(0, -1)) expect(l.grade).toBeLessThan(boss.grade);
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

  it('grows the board through the first two blocks, then mixes sizes', () => {
    for (let b = 0; b < 2; b++) {
      const sizes = rest.slice(b * BLOCK, (b + 1) * BLOCK - 1).map((l) => l.n);
      expect(sizes).toEqual([...sizes].sort((a, c) => a - c));
    }
    const later = rest.slice(2 * BLOCK, sampleRecs.length).map((l) => l.n);
    expect(later.some((n, i) => i > 0 && n < later[i - 1])).toBe(true);
    // Three of one size in a row only happens when a band has nothing else left, near the end.
    const triples = later.filter((n, i) => i > 1 && n === later[i - 1] && n === later[i - 2]).length;
    expect(triples).toBeLessThanOrEqual(2);
    const extra = rest.slice(sampleRecs.length).map((l) => l.n);
    expect(extra.some((n, i) => i > 1 && n === extra[i - 1] && n === extra[i - 2])).toBe(false);
  });

  it('gives each boss a heads-up line before the first find', () => {
    for (const l of rest.filter((x) => x.boss)) {
      expect(l.lesson[0].until).toEqual({ found: 1 });
      expect(l.lesson[0].text.length).toBeGreaterThan(10);
    }
  });

  it('is deterministic', () => {
    expect(buildCampaign(LEVELS, sampleRecs, extraRecs).map((l) => l.id)).toEqual(CAMPAIGN.map((l) => l.id));
  });
});
