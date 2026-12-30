// Anonymous play analytics through Firebase (Google Analytics for Firebase), to see how hard levels play across
// testers: time to win, misses, hints, fails. No account, name, email or advertising ID is ever sent; Firebase
// only knows a random app-instance id. On by default in iOS builds made with VITE_ANALYTICS=1 (CI sets it when
// the GOOGLE_SERVICE_INFO_PLIST secret exists); in the browser and in other builds every call is a no-op.

import { Capacitor } from '@capacitor/core';
import { isTestFlight } from './store';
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

/**
 * Loads Firebase and labels this install before the first event goes out: user property install_source is 'tester'
 * for a sandbox receipt (TestFlight, and normally App Review), 'app_store' for anything else.
 */
async function connect() {
  const m = await import('@capacitor-firebase/analytics');
  const value = (await isTestFlight()) ? 'tester' : 'app_store';
  await m.FirebaseAnalytics.setUserProperty({ key: 'install_source', value }).catch(() => { /* events still count */ });
  return m;
}

function send(name: string, params: Params) {
  if (!enabled) return;
  plugin ??= connect();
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
    case 'shape-first': return { name: 'shape_first', params: { shape: e.shape } };
    case 'review-ask': return { name: 'review_prompt', params: { level: e.level } };
    case 'clear': return { name: 'board_clear', params: { ...lvl, marks: e.marks, found: e.found } };
    case 'hint': return { name: 'hint_used', params: { ...lvl, kind: e.kind, found: e.found } };
    case 'streak-ad': return { name: 'streak_continue_ad', params: { ...lvl, streak: e.streak, earned: e.earned ? 1 : 0 } };
    case 'daily-solve': return { name: 'daily_complete', params: { ...lvl, day: e.day, seconds: secs(e.ms), misses: e.misses, counted: e.counted ? 1 : 0, streak: e.streak } };
    // First-time guide funnel (level 1): begin, each step, complete or skip.
    case 'guide': return e.stage === 'red' ? { name: 'tutorial_begin', params: {} } : { name: 'tutorial_step', params: { step: e.stage, found: e.found, misses: e.misses } };
    case 'guide-done': return { name: 'tutorial_complete', params: { seconds: secs(e.ms), misses: e.misses } };
    case 'guide-skip': return { name: 'tutorial_skip', params: { step: e.stage } };
    case 'guide-open': return { name: 'tutorial_reopen', params: {} };
    // The first touch on the board during the guide, and single taps on the crystal it says to double-tap.
    case 'guide-touch': return { name: 'tutorial_first_touch', params: { target: e.target ? 1 : 0 } };
    case 'guide-tap-twice': return { name: 'tutorial_tap_twice', params: { step: e.stage } };
    case 'guide-tip': return { name: 'tutorial_tip', params: { found: e.found } };
    // Retention: each day the app is opened, as days since first open.
    case 'app-day': return { name: 'app_day', params: { day: e.day } };
    // Quit points: the app went to the background or the menu with a board unfinished.
    case 'leave': return { name: 'level_quit', params: { ...lvl, screen: e.screen, found: e.found, misses: e.misses, seconds: secs(e.ms) } };
    case 'goal': return { name: 'goal_complete', params: { kind: e.kind } };
    case 'goal-claim': return { name: 'goal_claim', params: { kind: e.kind } };
    case 'unlock': return { name: 'alien_unlock', params: { species: e.species, name: e.name } };
    case 'shiny': return { name: 'alien_shiny', params: { species: e.species } };
    case 'planet-arrive': return { name: 'planet_arrive', params: { planet: e.planet, level: e.level } };
    case 'planet-complete': return { name: 'planet_complete', params: { planet: e.planet } };
    case 'campaign-complete': return { name: 'campaign_complete', params: { level: e.level } };
    case 'challenge-skip': return { name: 'challenge_skip', params: lvl };
    case 'challenge-pay': return { name: 'challenge_reward', params: { ...lvl, hint: e.hint ? 1 : 0, reveal: e.reveal ? 1 : 0 } };
    case 'weekend-start': return { name: 'weekend_start', params: { slot: e.slot } };
    case 'weekend-clear': return { name: 'weekend_complete', params: { slot: e.slot, seconds: secs(e.ms), misses: e.misses, set: e.set, visitor: e.visitor } };
    case 'map-play': return { name: 'map_play', params: { level: e.level, replay: e.replay ? 1 : 0 } };
    case 'reminders': return { name: 'reminders', params: { on: e.on ? 1 : 0, from: e.from, granted: e.granted === undefined ? -1 : e.granted ? 1 : 0 } };
    default: return null;
  }
}

/** Retention milestones get their own event too (retention_d1, retention_d7, retention_d30), for one-glance funnels. */
export function milestoneEvent(day: number): string | null {
  return [1, 3, 7, 14, 30].includes(day) ? `retention_d${day}` : null;
}

export function track(e: PlaytestEvent) {
  if (!enabled) return;
  const out = toAnalytics(e);
  if (out) send(out.name, out.params);
  if (e.type === 'app-day') { const m = milestoneEvent(e.day); if (m) send(m, { day: e.day }); }
}
