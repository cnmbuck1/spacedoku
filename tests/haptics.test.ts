// Native haptics: every kind must reach a call iOS actually plays (Chris felt nothing on 2026-12-08).
import { describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/haptics', () => ({
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY' },
  NotificationType: { Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR' },
  Haptics: {
    impact: async (o: { style: string }) => { calls.push(`impact:${o.style}`); },
    notification: async (o: { type: string }) => { calls.push(`note:${o.type}`); },
    selectionChanged: async () => { calls.push('selectionChanged'); },
  },
}));

describe('haptics on iPhone', () => {
  it('never uses selectionChanged (silent without selectionStart) and makes find, miss and clear strong', async () => {
    vi.useFakeTimers();
    const { haptic } = await import('../src/platform/haptics');
    const run = (k: Parameters<typeof haptic>[0]) => { calls.length = 0; haptic(k); vi.advanceTimersByTime(1000); return calls.slice(); };
    expect(run('select')).toEqual(['impact:MEDIUM']);
    expect(run('record')).toEqual(['note:SUCCESS', 'impact:HEAVY']);
    expect(run('invalid')).toEqual(['impact:HEAVY', 'note:ERROR']);
    expect(run('levelup')).toEqual(['impact:HEAVY', 'impact:HEAVY', 'impact:HEAVY', 'note:SUCCESS']);
    for (const k of ['select', 'place', 'rotate', 'clear', 'multi', 'pulse', 'big', 'invalid', 'record', 'levelup', 'unlock', 'majorChain', 'overdrive', 'perfect', 'shield'] as const) {
      const c = run(k);
      expect(c.length).toBeGreaterThan(0);
      expect(c).not.toContain('selectionChanged');
    }
    vi.useRealTimers();
  });
});
