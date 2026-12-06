// The Daily Puzzle's shareable result, like Wordle's: no spoilers, just how the solve went, in emoji.
//
//   Crystalien Daily #12 · 8×8 Medium
//   👽👽❌👽💡👽👽👽👽
//   ⏱ 3:12 · 1 miss · 1 hint
//   💎 5-day streak

import type { DailyResult } from './dailyProgress';

const EMOJI: Record<string, string> = { f: '👽', x: '❌', h: '💡', r: '🔮' };

export function formatTime(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function shareResult(puzzle: number, n: number, label: string, r: DailyResult): string {
  const line = [...r.tl].map((c) => EMOJI[c] ?? '').join('');
  const used = [r.misses ? plural(r.misses, 'miss', 'misses') : 'no misses'];
  if (r.hints) used.push(plural(r.hints, 'hint'));
  if (r.reveals) used.push(plural(r.reveals, 'reveal'));
  if (r.tries > 1) used.push(`try ${r.tries}`);
  const out = [`Crystalien Daily #${puzzle} · ${n}×${n} ${label}`, line, `⏱ ${formatTime(r.ms)} · ${used.join(' · ')}`];
  if (r.streak > 1) out.push(`💎 ${r.streak}-day streak`);
  return out.join('\n');
}
