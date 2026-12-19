import { describe, expect, it } from 'vitest';
import { REVIEW_GAP_DAYS, REVIEW_MAX_ASKS, ReviewPolicy } from '../src/game/review';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const boss = { boss: true, streak: 1, misses: 0, hints: 0 };

describe('rating prompt', () => {
  it('waits for two days of play and level 15, then asks at a happy moment', () => {
    const s = mem(); const r = new ReviewPolicy(s);
    r.open(100); r.open(100);
    expect(r.shouldAsk(100, 40, boss)).toBe(false);
    r.open(101);
    expect(r.shouldAsk(101, 14, boss)).toBe(false);
    expect(r.shouldAsk(101, 40, { ...boss, misses: 2 })).toBe(false);
    expect(r.shouldAsk(101, 40, { boss: false, streak: 4, misses: 0, hints: 0 })).toBe(false);
    expect(r.shouldAsk(101, 40, { boss: false, streak: 3, misses: 1, hints: 0 })).toBe(false);
    expect(r.shouldAsk(101, 40, { ...boss, misses: 1 })).toBe(true);
    // Remembered across launches; then a long gap before the next ask.
    const again = new ReviewPolicy(s);
    expect(again.shouldAsk(101 + REVIEW_GAP_DAYS - 1, 60, boss)).toBe(false);
    expect(again.shouldAsk(101 + REVIEW_GAP_DAYS, 60, { boss: false, streak: 6, misses: 0, hints: 2 })).toBe(true);
  });

  it('asks when a planet is finished, even with misses', () => {
    const r = new ReviewPolicy(mem());
    r.open(1); r.open(2);
    expect(r.shouldAsk(2, 50, { boss: true, streak: 1, misses: 2, hints: 0, planetDone: true })).toBe(true);
  });

  it('asks at most three times ever', () => {
    const r = new ReviewPolicy(mem());
    for (const d of [1, 2, 3]) r.open(d);
    let asks = 0;
    for (let d = 3; d < 3 + REVIEW_GAP_DAYS * 10; d += REVIEW_GAP_DAYS) if (r.shouldAsk(d, 100, boss)) asks++;
    expect(asks).toBe(REVIEW_MAX_ASKS);
  });
});
