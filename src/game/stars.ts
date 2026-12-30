// Replay stars (Chris, 2026-12-13): every cleared campaign level can earn up to three stars, and old levels can be
// replayed from the planet map to collect the ones that got away. Optional: stars never gate progress.
//   ★ cleared   ★ no misses   ★ under the level's par time
// No DOM here, so it is unit tested.

import type { Grade } from '../puzzle/catalog';

export interface StarResult { ms: number; misses: number }
/** `challenge`: the bonus star for clearing a 601+ challenge level with its twist on (Chris, 2026-12-19) and no misses (2026-12-30). */
export interface LevelStars { clear: boolean; clean: boolean; fast: boolean; bestMs: number; challenge?: boolean }

/** Seconds per open tile at each grade: about how long a steady player takes. */
const PACE: Record<Grade, number> = { 1: 0.9, 2: 1.2, 3: 1.6, 4: 2.2, 5: 3 };

/** The par time for a board, in ms, rounded to 5 seconds. */
export function parMs(n: number, grade: Grade): number {
  return Math.round((n * n * PACE[grade]) / 5) * 5000;
}

export const starCount = (s: LevelStars | undefined) => (s ? Number(s.clear) + Number(s.clean) + Number(s.fast) : 0);

export type StarKey = 'clear' | 'clean' | 'fast' | 'challenge';
const STAR_LABEL: Record<StarKey, string> = { clear: 'cleared', clean: 'no misses', fast: 'under par', challenge: 'challenge' };

/**
 * A level's star places, left to right, in the finish card's order (Chris, 2026-12-28). Each star keeps its own place,
 * so a missed one leaves a gap instead of the others closing up. Challenge levels have a fourth place.
 */
export function starSlots(s: LevelStars | undefined, challenge = false): { key: StarKey; label: string; on: boolean }[] {
  const keys: StarKey[] = challenge ? ['clear', 'clean', 'fast', 'challenge'] : ['clear', 'clean', 'fast'];
  return keys.map((key) => ({ key, label: STAR_LABEL[key], on: !!s?.[key] }));
}

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const STARS_KEY = 'crystalien.stars.v1';

/** Best stars per campaign level number, saved on the device. */
export class StarBook {
  private by = new Map<number, LevelStars>();
  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(STARS_KEY) ?? 'null') as Record<string, [number, number]> | null;
      // Saved compactly: level → [star bits, best ms].
      if (s && typeof s === 'object') for (const [k, [bits, ms]] of Object.entries(s)) {
        this.by.set(Number(k), { clear: !!(bits & 1), clean: !!(bits & 2), fast: !!(bits & 4), bestMs: Number(ms) || 0, challenge: !!(bits & 8) });
      }
    } catch { /* fresh */ }
  }

  get(level: number): LevelStars | undefined { return this.by.get(level); }

  /** Records a clear. Returns the stars newly earned by this clear (empty when nothing improved). */
  record(level: number, n: number, grade: Grade, r: StarResult, challenge = false): ('clear' | 'clean' | 'fast' | 'challenge')[] {
    const old = this.by.get(level) ?? { clear: false, clean: false, fast: false, bestMs: 0 };
    const now = { clear: true, clean: r.misses === 0, fast: r.ms <= parMs(n, grade), challenge };
    const gained = (['clear', 'clean', 'fast', 'challenge'] as const).filter((k) => now[k] && !old[k]);
    const next: LevelStars = {
      clear: true, clean: old.clean || now.clean, fast: old.fast || now.fast,
      bestMs: old.bestMs ? Math.min(old.bestMs, r.ms) : r.ms, challenge: !!old.challenge || challenge,
    };
    this.by.set(level, next);
    this.save();
    return gained;
  }

  /** Stars on levels first..last. */
  total(first = 1, last = Infinity): number {
    let t = 0;
    for (const [k, s] of this.by) if (k >= first && k <= last) t += starCount(s);
    return t;
  }

  /** Challenge bonus stars on levels first..last (they don't count toward the three per level). */
  bonus(first = 1, last = Infinity): number {
    let t = 0;
    for (const [k, s] of this.by) if (k >= first && k <= last && s.challenge) t++;
    return t;
  }

  private save() {
    const out: Record<number, [number, number]> = {};
    for (const [k, s] of this.by) out[k] = [Number(s.clear) | (Number(s.clean) << 1) | (Number(s.fast) << 2) | (Number(!!s.challenge) << 3), s.bestMs];
    try { this.store?.setItem(STARS_KEY, JSON.stringify(out)); } catch { /* private mode */ }
  }
}
