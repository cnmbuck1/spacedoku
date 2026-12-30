// Playtest record, kept on the device (localStorage). Answers the playtest questions: are misses accidental
// double-taps or guesses, and do players choose Next Puzzle after finishing a board?

import { track } from '../platform/analytics';

export type PlaytestEvent =
  | { type: 'start'; board: string }
  | { type: 'found'; board: string; cell: number; at: number }
  | { type: 'miss'; board: string; cell: number; at: number; gap: number; found: number; misses: number }
  | { type: 'clear-by-double-tap'; board: string; cell: number }
  | { type: 'fail'; board: string; ms: number; found: number }
  | { type: 'menu'; from: 'finish' | 'fail' | 'game'; board: string; afterMs?: number }
  | { type: 'purchase'; id: string; state: string }
  | { type: 'restore'; count: number }
  | { type: 'interstitial'; board: string }
  | { type: 'setting'; key: 'haptics' | 'sound' | 'music' | 'reminders' | 'progress'; on: boolean }
  | { type: 'streak-ask'; board: string; streak: number }
  | { type: 'retry'; board: string; streakLost?: number }
  | { type: 'restart'; board: string; found: number; streakLost?: number }
  | { type: 'clear'; board: string; marks: number; found: number }
  | { type: 'review-ask'; level: number }
  | { type: 'shape-first'; shape: string }
  | { type: 'finish'; board: string; ms: number; misses: number; undos: number; hints?: number; streak?: number; continues?: number }
  | { type: 'hint'; board: string; kind: 'eliminate' | 'alien'; found: number; left: number }
  | { type: 'hint-nudge'; board: string; found: number }
  | { type: 'praise'; board: string; skill: string; cells: number }
  | { type: 'hint-ad-offer'; board: string; kind: 'eliminate' | 'alien' }
  | { type: 'hint-shop-offer'; board: string; kind: 'eliminate' | 'alien' }
  | { type: 'hint-ad'; board: string; kind: 'eliminate' | 'alien'; earned: boolean }
  | { type: 'next'; board: string; afterMs: number }
  | { type: 'replay'; board: string; afterMs: number }
  | { type: 'lesson'; board: string; step: number; found: number; misses: number }
  | { type: 'empty-group'; board: string; groups: string }
  | { type: 'streak-offer'; board: string; streak: number }
  | { type: 'streak-ad'; board: string; streak: number; earned: boolean }
  | { type: 'daily-open'; day: number; solved: boolean }
  | { type: 'daily-start'; day: number; board: string }
  | { type: 'daily-solve'; day: number; ms: number; misses: number; counted: boolean; streak: number }
  | { type: 'daily-share'; day: number; how: string }
  | { type: 'guide'; stage: string; found: number; misses: number }
  | { type: 'guide-skip'; stage: string }
  | { type: 'guide-open'; restarted: boolean }
  | { type: 'guide-touch'; target: boolean }
  | { type: 'guide-tap-twice'; stage: string }
  | { type: 'guide-tip'; found: number }
  | { type: 'guide-done'; ms: number; misses: number }
  | { type: 'app-day'; day: number }
  | { type: 'leave'; screen: string; board: string; found: number; misses: number; ms: number }
  | { type: 'goal'; kind: 'daily' | 'weekly' }
  | { type: 'goal-claim'; kind: 'daily' | 'weekly' }
  | { type: 'unlock'; species: number; name: string }
  | { type: 'gallery-open'; found: number }
  | { type: 'goals-open'; done: number }
  | { type: 'reminders'; on: boolean; granted?: boolean; from: string }
  // Levels 301–600 features (Chris, 2026-12-13).
  | { type: 'shiny'; species: number; board: string }
  | { type: 'wrong-mark'; board: string; cell: number; misses: number; twist: string }
  | { type: 'crosses-done'; board: string; ms: number }
  | { type: 'twist-intro'; board: string; twist: string }
  | { type: 'challenge-skip'; board: string }
  | { type: 'challenge-pay'; board: string; hint: boolean; reveal: boolean }
  | { type: 'campaign-complete'; level: number }
  | { type: 'planet-complete'; planet: number }
  | { type: 'planet-arrive'; planet: number; level: number }
  | { type: 'weekend-open'; sat: number; done: number }
  | { type: 'weekend-start'; sat: number; slot: number; board: string }
  | { type: 'weekend-clear'; sat: number; slot: number; ms: number; misses: number; set: number; visitor: number }
  | { type: 'map-open'; planet: number }
  | { type: 'map-play'; level: number; replay: boolean };

const KEY = 'spacedoku.playtest.v1';
const MAX = 2000;

function load(): (PlaytestEvent & { t: string })[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export function logEvent(e: PlaytestEvent) {
  const all = load();
  all.push({ ...e, t: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX))); } catch { /* storage full or blocked */ }
  track(e);
}

export function playtestLog() { return load(); }
export function clearPlaytestLog() { try { localStorage.removeItem(KEY); } catch { /* blocked */ } }

/** Short readable summary for the Playtest sheet. */
export function summarize(): string {
  const all = load();
  if (!all.length) return 'No playtest events yet.';
  const misses = all.filter((e) => e.type === 'miss') as Extract<PlaytestEvent, { type: 'miss' }>[];
  const fails = all.filter((e) => e.type === 'fail').length;
  const finishes = all.filter((e) => e.type === 'finish').length;
  const nexts = all.filter((e) => e.type === 'next').length;
  const replays = all.filter((e) => e.type === 'replay').length;
  const lines = [
    `Boards finished: ${finishes}. After finishing: Next ${nexts}, Replay ${replays}.`,
    `Misses: ${misses.length}. Attempts ended by a third miss: ${fails}.`,
    `Empty-group warnings: ${all.filter((e) => e.type === 'empty-group').length}.`,
    `Hints used: Eliminate ${all.filter((e) => e.type === 'hint' && e.kind === 'eliminate').length}, Alien ${all.filter((e) => e.type === 'hint' && e.kind === 'alien').length}. Videos watched: ${all.filter((e) => e.type === 'hint-ad' && e.earned).length}.`,
    '',
    ...all.slice(-60).map((e) => `${e.t.slice(11, 19)} ${JSON.stringify({ ...e, t: undefined })}`),
  ];
  return lines.join('\n');
}
