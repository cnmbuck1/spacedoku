// Win streak: levels cleared in a row without running out of misses, saved on the device.
// Running out of misses puts the streak at risk: it is saved as broken at once (so quitting the app can't dodge it),
// and a rewarded video on the Out-of-misses bar can restore it and continue the level, once per attempt.
// Restart and Undo never touch the streak. No DOM here, so it is unit tested.

const KEY = 'crystalien.streak.v1';

/** Streak lengths that get a bigger moment on the finish card. */
export function isMilestone(n: number) { return n === 3 || n === 5 || (n >= 10 && n % 5 === 0); }

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export class Streak {
  /** Levels cleared in a row. */
  count = 0;
  /** Longest streak ever. */
  best = 0;
  /** The streak that the last loss broke, which a rewarded video can still save. 0 when nothing is at risk. */
  atRisk = 0;

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(KEY) ?? 'null');
      if (s && Number.isInteger(s.count) && Number.isInteger(s.best)) { this.count = Math.max(0, s.count); this.best = Math.max(this.count, s.best); }
    } catch { /* corrupt or blocked storage: start at 0 */ }
  }

  /** A level was cleared. Returns the new streak and whether it beat the old best. */
  win(): { count: number; newBest: boolean } {
    this.atRisk = 0;
    this.count++;
    const newBest = this.count > this.best && this.count > 1;
    this.best = Math.max(this.best, this.count);
    this.save();
    return { count: this.count, newBest };
  }

  /** Out of misses: the streak ends now, but stays saveable until the player moves on. */
  lose() {
    if (this.count > 0) this.atRisk = this.count;
    this.count = 0;
    this.save();
  }

  /** The player watched the video: the streak they had before the loss comes back. */
  restore(): boolean {
    if (this.atRisk <= 0) return false;
    this.count = this.atRisk;
    this.atRisk = 0;
    this.save();
    return true;
  }

  /** The player moved on without saving it (Retry, another level): the broken streak can no longer come back. */
  settle() { this.atRisk = 0; }

  private save() {
    try { this.store?.setItem(KEY, JSON.stringify({ count: this.count, best: this.best })); } catch { /* private mode */ }
  }
}
