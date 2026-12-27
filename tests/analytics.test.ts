import { describe, expect, it } from 'vitest';
import { milestoneEvent, setAnalyticsLevel, toAnalytics } from '../src/platform/analytics';

describe('analytics mapping', () => {
  setAnalyticsLevel({ id: 'c-123', number: 140, n: 9, grade: 4, boss: true });

  it('sends level context, time and misses on a win', () => {
    expect(toAnalytics({ type: 'finish', board: 'c-123', ms: 200_400, misses: 2, undos: 1, hints: 0, streak: 5, continues: 0 })).toEqual({
      name: 'level_complete',
      params: { board: 'c-123', level: 140, size: 9, grade: 4, boss: 1, mode: 'campaign', seconds: 200, misses: 2, hints: 0, undos: 1, continues: 0 },
    });
  });

  it('maps fails and hints, and keeps per-tap events on the device', () => {
    expect(toAnalytics({ type: 'fail', board: 'c-123', ms: 61_000, found: 4 })?.name).toBe('level_fail');
    expect(toAnalytics({ type: 'hint', board: 'c-123', kind: 'alien', found: 3, left: 1 })?.params.kind).toBe('alien');
    expect(toAnalytics({ type: 'miss', board: 'c-123', cell: 4, at: 1000, gap: 300, found: 1, misses: 1 })).toBeNull();
    expect(toAnalytics({ type: 'found', board: 'c-123', cell: 4, at: 1000 })).toBeNull();
  });

  it('does not attach another level\'s context', () => {
    expect(toAnalytics({ type: 'start', board: 'other' })?.params).toEqual({ board: 'other' });
  });

  it('maps the guide\'s first touch and single taps', () => {
    expect(toAnalytics({ type: 'guide-touch', target: true })).toEqual({ name: 'tutorial_first_touch', params: { target: 1 } });
    expect(toAnalytics({ type: 'guide-tap-twice', stage: 'red' })).toEqual({ name: 'tutorial_tap_twice', params: { step: 'red' } });
  });

  it('marks daily boards', () => {
    setAnalyticsLevel({ id: 'd-30', number: 30, n: 8, grade: 2, boss: false, daily: { day: 30 } });
    expect(toAnalytics({ type: 'daily-solve', day: 30, ms: 90_000, misses: 0, counted: true, streak: 3 })?.params)
      .toMatchObject({ mode: 'daily', size: 8, seconds: 90, counted: 1 });
  });
});

describe('funnel events', () => {
  it('maps the first-time guide, retention days and quit points', () => {
    expect(toAnalytics({ type: 'guide', stage: 'red', found: 0, misses: 0 })?.name).toBe('tutorial_begin');
    expect(toAnalytics({ type: 'guide', stage: 'row', found: 1, misses: 0 })).toEqual({ name: 'tutorial_step', params: { step: 'row', found: 1, misses: 0 } });
    expect(toAnalytics({ type: 'guide-done', ms: 61_000, misses: 1 })?.name).toBe('tutorial_complete');
    expect(toAnalytics({ type: 'guide-skip', stage: 'green' })?.params).toEqual({ step: 'green' });
    expect(toAnalytics({ type: 'app-day', day: 7 })?.params).toEqual({ day: 7 });
    expect(milestoneEvent(7)).toBe('retention_d7');
    expect(milestoneEvent(30)).toBe('retention_d30');
    expect(milestoneEvent(5)).toBeNull();
    expect(toAnalytics({ type: 'leave', screen: 'board', board: 'x', found: 2, misses: 1, ms: 30_000 })?.name).toBe('level_quit');
  });
});
