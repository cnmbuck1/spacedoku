import { describe, expect, it } from 'vitest';
import { PRAISE_GAP_MS, PRAISE_PER_BOARD, PraisePolicy, idleNudgeMs } from '../src/game/praise';

describe('PraisePolicy', () => {
  it('praises every real technique, locks included, but never a non-deduction', () => {
    const p = new PraisePolicy();
    expect(p.pick(null, 0)).toBeNull();
    expect(p.pick('lock', 0)).not.toBeNull();
  });
  it('waits the full gap, caps per board, and never repeats a line back to back', () => {
    const p = new PraisePolicy();
    const a = p.pick('touch', 0);
    expect(p.pick('touch', PRAISE_GAP_MS - 1)).toBeNull();
    const b = p.pick('touch', PRAISE_GAP_MS);
    expect(b).not.toBeNull(); expect(b).not.toBe(a);
    let t = PRAISE_GAP_MS;
    for (let i = 2; i < PRAISE_PER_BOARD; i++) expect(p.pick('set', (t += PRAISE_GAP_MS))).not.toBeNull();
    expect(p.pick('set', (t += PRAISE_GAP_MS))).toBeNull();
    p.reset();
    expect(p.pick('set', (t += PRAISE_GAP_MS))).not.toBeNull();
  });
});

describe('idle nudge timing', () => {
  it('waits 20 s on 6×6 up to 30 s on 10×10', () => {
    expect(idleNudgeMs(6)).toBe(20_000);
    expect(idleNudgeMs(8)).toBe(25_000);
    expect(idleNudgeMs(10)).toBe(30_000);
  });
});
