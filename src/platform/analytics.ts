// Anonymous play analytics through Firebase (Google Analytics for Firebase), to see how hard levels play across
// testers: time to win, misses, hints, fails. No account, name, email or advertising ID is ever sent; Firebase
// only knows a random app-instance id. On by default in iOS builds made with VITE_ANALYTICS=1 (CI sets it when
// the GOOGLE_SERVICE_INFO_PLIST secret exists); in the browser and in other builds every call is a no-op.

import { Capacitor } from '@capacitor/core';
import type { PlaytestEvent } from '../game/playtest';

const enabled = Capacitor.isNativePlatform() && import.meta.env.VITE_ANALYTICS === '1';

type Params = Record<string, string | number>;

/** The level being played, attached to every level event so reports can split by level, size, grade and boss. */
interface LevelContext { board: string; level: number; size: number; grade: number; boss: number; mode: 'campaign' | 'daily' }
let current: LevelContext | null = null;

export function setAnalyticsLevel(l: { id: string; number: number; n: number; grade: number; boss: boolean; daily?: unknown }) {
  current = { board: l.id, level: l.number, size: l.n, grade: l.grade, boss: l.boss ? 1 : 0, mode: l.daily ? 'daily' : 'campaign' };
}

let plugin: Promise<typeof import('@capacitor-firebase/analytics')> | null = null;

function send(name: string, params: Params) {
  if (!enabled) return;
  plugin ??= import('@capacitor-firebase/analytics');
  plugin.then(({ FirebaseAnalytics }) => FirebaseAnalytics.logEvent({ name, params })).catch(() => { /* never break play */ });
}

const secs = (ms: number) => Math.round(ms / 1000);

/** Maps a playtest event to a Firebase event. Returns null for events that stay on the device only. */
export function toAnalytics(e: PlaytestEvent, ctx: LevelContext | null = current): { name: string; params: Params } | null {
  const board = 'board' in e ? e.board : undefined;
  const lvl: Params = ctx && (board === undefined || board === ctx.board) ? { ...ctx } : board ? { board } : {};
  switch (e.type) {
    case 'start': return { name: 'level_start', params: lvl };
    case 'finish': return { name: 'level_complete', params: { ...lvl, seconds: secs(e.ms), misses: e.misses, hints: e.hints ?? 0, undos: e.undos, continues: e.continues ?? 0 } };
    case 'fail': return { name: 'level_fail', params: { ...lvl, seconds: secs(e.ms), found: e.found } };
    case 'restart': return { name: 'level_restart', params: { ...lvl, found: e.found } };
    case 'hint': return { name: 'hint_used', params: { ...lvl, kind: e.kind, found: e.found } };
    case 'streak-ad': return { name: 'streak_continue_ad', params: { ...lvl, streak: e.streak, earned: e.earned ? 1 : 0 } };
    case 'daily-solve': return { name: 'daily_complete', params: { ...lvl, day: e.day, seconds: secs(e.ms), misses: e.misses, counted: e.counted ? 1 : 0, streak: e.streak } };
    default: return null;
  }
}

export function track(e: PlaytestEvent) {
  if (!enabled) return;
  const out = toAnalytics(e);
  if (out) send(out.name, out.params);
}
