// Asking for an App Store rating (Chris, 2026-12-13). Apple's own sheet (SKStoreReviewController) only: no custom
// "do you like the game?" pre-prompt, which App Review rejects. iOS itself shows it at most 3 times a year and may
// show nothing; we just pick good moments. No DOM here, so it is unit tested.

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const REVIEW_KEY = 'crystalien.review.v1';

/** Played on at least this many different days, and reached this level, before the first ask. */
// Looser since 2026-12-28 (Chris): 2 days and level 10. It was level 15 from 2026-12-19, and 3 days and level 20 before.
export const REVIEW_MIN_DAYS = 2;
export const REVIEW_MIN_LEVEL = 10;
/** Days between asks, and asks at most ever from our side (iOS caps it at 3 a year too). */
export const REVIEW_GAP_DAYS = 60;
export const REVIEW_MAX_ASKS = 3;

/**
 * A happy moment: a boss cleared with at most one miss, a planet finished, or a clean board on a win streak of 3, 6,
 * 9... (since 2026-12-19; it was a flawless boss or a streak of 5, 10...).
 */
export interface ReviewMoment { boss: boolean; streak: number; misses: number; hints: number; planetDone?: boolean }

export class ReviewPolicy {
  private days = 0;
  private lastDay = -1;
  private asked: number[] = [];
  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(REVIEW_KEY) ?? 'null');
      if (s) { this.days = Number(s.days) || 0; this.lastDay = Number(s.lastDay ?? -1); this.asked = Array.isArray(s.asked) ? s.asked.map(Number) : []; }
    } catch { /* fresh */ }
  }

  /** Call once per launch (and on each new day): counts the different days the game was played. */
  open(today: number) {
    if (today === this.lastDay) return;
    this.lastDay = today; this.days++;
    this.save();
  }

  /** Whether to show Apple's rating sheet now. Records the ask when true. */
  shouldAsk(today: number, maxLevel: number, m: ReviewMoment): boolean {
    if (this.days < REVIEW_MIN_DAYS || maxLevel < REVIEW_MIN_LEVEL) return false;
    if (this.asked.length >= REVIEW_MAX_ASKS) return false;
    const last = this.asked[this.asked.length - 1];
    if (last !== undefined && today - last < REVIEW_GAP_DAYS) return false;
    const happy = !!m.planetDone || (m.boss && m.misses <= 1) || (m.misses === 0 && m.streak >= 3 && m.streak % 3 === 0);
    if (!happy) return false;
    this.asked.push(today);
    this.save();
    return true;
  }

  private save() {
    try { this.store?.setItem(REVIEW_KEY, JSON.stringify({ days: this.days, lastDay: this.lastDay, asked: this.asked })); } catch { /* private mode */ }
  }
}
