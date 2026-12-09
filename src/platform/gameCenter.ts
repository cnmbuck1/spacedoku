// Game Center leaderboards through the app's own native plugin (ios/App/App/GameCenterPlugin.swift).
// In a browser there is no Game Center: every call is a no-op and showLeaderboards resolves false.

import { Capacitor, registerPlugin } from '@capacitor/core';

interface GameCenterPlugin {
  signIn(): Promise<{ authenticated: boolean; name?: string; error?: string }>;
  submitScore(o: { leaderboardId: string; score: number }): Promise<void>;
  showLeaderboards(o: { leaderboardId?: string }): Promise<void>;
}

/** Leaderboard ids. Create these in App Store Connect (Game Center) with exactly these ids. */
export const LEADERBOARDS = {
  /** Longest run of levels cleared without running out of misses. High score wins. */
  bestStreak: 'crystalien.beststreak',
  /** Highest campaign level cleared. High score wins. */
  levels: 'crystalien.levels',
  /** Longest run of Daily Puzzles solved on consecutive days. High score wins. */
  dailyStreak: 'crystalien.dailystreak',
} as const;

const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
const GC = native ? registerPlugin<GameCenterPlugin>('GameCenter') : null;
let signedIn = false;
/** GameKit's reason for the last failed sign-in, shown to the player when Leaderboards can't open. */
let gcError = '';
export const gameCenterError = () => gcError;
let signing: Promise<boolean> | null = null;

/** Signs the player in to Game Center (iOS shows its own banner or sheet). Safe to call more than once. */
export function gameCenterSignIn(): Promise<boolean> {
  if (!GC) return Promise.resolve(false);
  if (signedIn) return Promise.resolve(true);
  signing ??= GC.signIn().then((r) => { gcError = r.error ?? ''; return (signedIn = r.authenticated); }).catch((e) => { gcError = String(e?.message ?? e); return false; }).finally(() => { signing = null; });
  return signing;
}

/** Posts a score. Game Center keeps each player's best, so posting the current value is fine. */
export function submitScore(id: string, score: number) {
  if (!GC || !signedIn || !(score > 0)) return;
  GC.submitScore({ leaderboardId: id, score: Math.floor(score) }).catch(() => { /* offline: the next post catches up */ });
}

/** Opens Game Center's leaderboards. Resolves false where there is no Game Center or the player isn't signed in. */
export async function showLeaderboards(): Promise<boolean> {
  if (!GC) return false;
  if (!(await gameCenterSignIn())) return false;
  try { await GC.showLeaderboards({}); return true; } catch { return false; }
}

export const hasGameCenter = () => !!GC;
