// Playtest record, kept on the device (localStorage). Answers the Build 01 questions: are wrong reveals
// accidental taps or guesses, and do players choose Next Puzzle after finishing a board?

export type PlaytestEvent =
  | { type: 'start'; board: string }
  | { type: 'found'; board: string; cell: number; at: number }
  | { type: 'miss'; board: string; cell: number; at: number; armedFor: number; found: number }
  | { type: 'restart'; board: string; found: number }
  | { type: 'finish'; board: string; ms: number; misses: number; undos: number }
  | { type: 'next'; board: string; afterMs: number }
  | { type: 'replay'; board: string; afterMs: number };

const KEY = 'spacedoku.playtest.v1';
const MAX = 2000;

function load(): (PlaytestEvent & { t: string })[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export function logEvent(e: PlaytestEvent) {
  const all = load();
  all.push({ ...e, t: new Date().toISOString() });
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX))); } catch { /* storage full or blocked */ }
}

export function playtestLog() { return load(); }
export function clearPlaytestLog() { try { localStorage.removeItem(KEY); } catch { /* blocked */ } }

/** Short readable summary for the Playtest sheet. */
export function summarize(): string {
  const all = load();
  if (!all.length) return 'No playtest events yet.';
  const misses = all.filter((e) => e.type === 'miss') as Extract<PlaytestEvent, { type: 'miss' }>[];
  const fast = misses.filter((m) => m.armedFor < 700).length;
  const finishes = all.filter((e) => e.type === 'finish').length;
  const nexts = all.filter((e) => e.type === 'next').length;
  const replays = all.filter((e) => e.type === 'replay').length;
  const lines = [
    `Boards finished: ${finishes}. After finishing: Next ${nexts}, Replay ${replays}.`,
    `Mistaken reveals: ${misses.length} (${fast} within 0.7 s of arming Reveal).`,
    '',
    ...all.slice(-60).map((e) => `${e.t.slice(11, 19)} ${JSON.stringify({ ...e, t: undefined })}`),
  ];
  return lines.join('\n');
}
