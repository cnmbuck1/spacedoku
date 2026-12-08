// Day-N retention for analytics (Chris, 2026-12-08): the first day the app was opened is remembered, and each later
// day the app is opened is reported once with how many days it is after that first day, so Firebase can show D1, D7
// and D30 return rates directly. Reset progress keeps the first day (it is the install, not the progress).

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const RETENTION_KEY = 'crystalien.retention.v1';

/** Milestone days reported as their own events (retention_d1 and so on). */
export const RETENTION_MILESTONES = [1, 3, 7, 14, 30];

/**
 * Call when the app opens or comes back. Returns the day index since first open (0 on the first day) the first time
 * the app is seen on that day, or null if this day was already counted.
 */
export function visit(today: number, store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null): number | null {
  let s: { first: number; last: number } | null = null;
  try { s = JSON.parse(store?.getItem(RETENTION_KEY) ?? 'null'); } catch { /* fresh */ }
  if (!s || !Number.isFinite(s.first)) s = { first: today, last: today - 1 };
  if (today <= s.last) return null;
  s.last = today;
  try { store?.setItem(RETENTION_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  return Math.max(0, today - s.first);
}
