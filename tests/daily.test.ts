// Daily Puzzle: the pool passes every board check, each date maps to one fixed board, progress/streak/gifts and the
// clock guard, and the share text.
import { describe, expect, it } from 'vitest';
import { DailyProgress, giftFor, nextBigGift } from '../src/game/dailyProgress';
import { formatTime, shareResult } from '../src/game/dailyShare';
import { HintWallet, StubRewardedAds } from '../src/game/wallet';
import { LEVELS } from '../src/puzzle/boards';
import { EXPANSION, HARD, PLATEAU, SAMPLE, SHAPED, SUMMIT } from '../src/puzzle/campaign';
import { canonicalKey, validateRecord } from '../src/puzzle/catalog';
import { DAILY_POOL, DAILY_SLOTS, dailyLevel, dailyRecord, dayDate, dayNumber, dayOf, slotKey } from '../src/puzzle/daily';
import { checkSolution, parseColorArt } from '../src/puzzle/rules';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const result = (tl = 'fff') => ({ ms: 61000, misses: 0, hints: 0, reveals: 0, tl });

describe('daily pool', () => {
  it('every board passes the catalog validator at its slot grade (unique, no-touch, no-guess)', () => {
    const slots = new Set(DAILY_SLOTS.map(slotKey));
    for (const r of DAILY_POOL) {
      expect(validateRecord(r), r.id).toEqual([]);
      expect(slots.has(slotKey(r)), r.id).toBe(true);
      expect(checkSolution(parseColorArt(r.art), r.solution)).toBeNull();
    }
  }, 120000);

  it('has no duplicates, among dailies or with any campaign level', () => {
    const campaign = new Set([...LEVELS.map((l) => canonicalKey(l.colors)), ...[...SAMPLE, ...EXPANSION, ...HARD, ...SUMMIT, ...PLATEAU, ...SHAPED].map((r) => canonicalKey(parseColorArt(r.art)))]);
    const seen = new Set<string>();
    for (const r of DAILY_POOL) {
      const k = canonicalKey(parseColorArt(r.art));
      expect(campaign.has(k), r.id).toBe(false);
      expect(seen.has(k), r.id).toBe(false);
      seen.add(k);
    }
  });

  it('gives a different board every day for a year, by weekday slot', () => {
    const ids = new Set<string>();
    for (let d = 0; d < 365; d++) {
      const r = dailyRecord(d);
      const slot = DAILY_SLOTS[dayDate(d).weekday];
      expect([r.n, r.grade]).toEqual([slot.n, slot.grade]);
      ids.add(r.id);
    }
    expect(ids.size).toBe(365);
  });

  it('is the same board for the same date, whatever the time of day', () => {
    const a = dailyLevel(dayNumber(new Date(2027, 2, 14, 0, 5)));
    const b = dailyLevel(dayNumber(new Date(2027, 2, 14, 23, 55)));
    expect(a.id).toBe(b.id);
    expect(a.number).toBe(dayOf(2027, 3, 14) + 1);
  });
});

describe('day numbers', () => {
  it('Daily #1 is Dec 6 2026, and days stay whole across daylight saving', () => {
    expect(dayNumber(new Date(2026, 11, 6, 9))).toBe(0);
    expect(dayNumber(new Date(2027, 2, 13, 12))).toBe(dayNumber(new Date(2027, 2, 15, 12)) - 2); // US DST starts Mar 14
    expect(dayNumber(new Date(2027, 10, 6, 23, 59))).toBe(dayNumber(new Date(2027, 10, 8, 0, 1)) - 2);
    expect(dayDate(0)).toEqual({ y: 2026, m: 12, d: 6, weekday: 0 });
    expect(dayOf(2027, 1, 1)).toBe(26);
  });
});

describe('daily progress', () => {
  it('counts days in a row, breaks on two missed days, and keeps the best', () => {
    const p = new DailyProgress(mem());
    expect(p.solve(10, result())!.streak).toBe(1);
    expect(p.solve(11, result())!.streak).toBe(2);
    expect(p.streak(12)).toBe(2); // today not solved yet: the streak still stands
    expect(p.streak(14)).toBe(0); // two whole days missed
    expect(p.solve(14, result())!.streak).toBe(1);
    expect(p.best).toBe(2);
  });

  it('forgives one missed day a week (streak freeze)', () => {
    const p = new DailyProgress(mem());
    for (const d of [10, 11]) p.solve(d, result());
    expect(p.endsTonight(12)).toBe(false); // a freeze would cover today
    expect(p.streak(13)).toBe(2); // day 12 missed, frozen
    expect(p.frozenDays(13)).toEqual([12]);
    expect(p.freezeReady(13)).toBe(false);
    expect(p.endsTonight(13)).toBe(true); // yesterday used the freeze
    expect(p.solve(13, result())!.streak).toBe(3); // frozen days don't count
    for (const d of [14, 15, 16, 17, 18]) p.solve(d, result());
    expect(p.streak(18)).toBe(8);
    expect(p.freezeReady(19)).toBe(true); // a week since the last freeze
    // Another miss within a week of a freeze ends it.
    const q = new DailyProgress(mem());
    for (const d of [1, 2, 4, 5]) q.solve(d, result()); // 3 frozen
    expect(q.streak(6)).toBe(4);
    expect(q.streak(7)).toBe(0); // day 6 missed too, only 3 days after the last freeze
    expect(q.solve(7, result())!.streak).toBe(1);
  });

  it('records a day once; a replay changes nothing', () => {
    const p = new DailyProgress(mem());
    p.check(5);
    expect(p.solve(5, result('ff'))).not.toBeNull();
    expect(p.solve(5, result('fffx'))).toBeNull();
    expect(p.result(5)!.tl).toBe('ff');
  });

  it('counts failed tries before the solve', () => {
    const p = new DailyProgress(mem());
    p.addTry(3); p.addTry(3);
    expect(p.solve(3, result())!.tries).toBe(3);
  });

  it('gifts: a Hint every day, more on day 7 and day 30', () => {
    expect(giftFor(1)).toEqual({ eliminate: 1, alien: 0 });
    expect(giftFor(7)).toEqual({ eliminate: 2, alien: 1 });
    expect(giftFor(14)).toEqual({ eliminate: 2, alien: 1 });
    expect(giftFor(30)).toEqual({ eliminate: 3, alien: 3 });
    expect([nextBigGift(0), nextBigGift(7), nextBigGift(28), nextBigGift(30)]).toEqual([7, 14, 30, 35]);
    const p = new DailyProgress(mem());
    for (let d = 0; d < 6; d++) p.solve(d, result());
    expect(p.solve(6, result())!.gift).toEqual(giftFor(7));
  });

  it('a gift lands in the hint wallet', () => {
    const w = new HintWallet(new StubRewardedAds(async () => true), mem());
    const before = [w.count('eliminate'), w.count('alien')];
    w.grant(giftFor(7));
    expect([w.count('eliminate'), w.count('alien')]).toEqual([before[0] + 2, before[1] + 1]);
  });

  it('clock guard: a date set back more than a day records nothing until real time catches up', () => {
    const store = mem();
    const p = new DailyProgress(store);
    expect(p.check(100)).toBe(true);
    expect(p.check(99)).toBe(true); // one day back is allowed (time zones)
    expect(p.check(95)).toBe(false);
    expect(p.solve(95, result())).toBeNull();
    // Farming the future then going back: the future days are spent, the past ones locked.
    p.solve(120, result());
    const again = new DailyProgress(store);
    expect(again.check(101)).toBe(false);
    expect(again.solve(101, result())).toBeNull();
    expect(again.check(120)).toBe(true);
  });

  it('saves and loads', () => {
    const store = mem();
    new DailyProgress(store).solve(4, result());
    const p = new DailyProgress(store);
    expect(p.solved(4)).toBe(true);
    expect(p.streak(5)).toBe(1);
  });
});

describe('share text', () => {
  it('shows the solve as emoji with no spoilers', () => {
    const text = shareResult(12, 8, 'Medium', { ms: 192000, misses: 1, hints: 1, reveals: 0, tries: 1, tl: 'ffxhffffff', streak: 5, gift: giftFor(5) });
    expect(text).toBe('Crystalien Daily #12 · 8×8 Medium\n👽👽❌💡👽👽👽👽👽👽\n⏱ 3:12 · 1 miss · 1 hint\n💎 5-day streak');
    expect(shareResult(1, 7, 'Easy', { ms: 59000, misses: 2, hints: 0, reveals: 1, tries: 2, tl: 'fr', streak: 1, gift: giftFor(1) }))
      .toBe('Crystalien Daily #1 · 7×7 Easy\n👽🔮\n⏱ 0:59 · 2 misses · 1 reveal · try 2');
    expect(formatTime(3600000)).toBe('60:00');
  });
});
