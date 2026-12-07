// The full level list: the hand-made opening pack (levels 1–10), then the 160 validated sample puzzles as levels
// 11–170, then the expansion as levels 171–200 (8×8, 9×9 and the first 10×10 boards). The order is worked out here,
// deterministically, so the same build always plays the same sequence. Each catalog is ordered on its own, so adding
// the expansion never moves a level a player has already reached.
//
// After the pack, levels come in blocks of ten. The first nine of a block mix Easy and Medium boards (grades 1–3),
// rising and dipping. The 10th is the boss: the only Hard (grade 4) board in its block, so it is always a step up
// from the rest, with a BOSS tag and a "harder level" heads-up. The level after it is the easiest of the next
// block. Bosses get harder from block to block. Board sizes go 6×6 → 8×8 inside each of the first two blocks, then
// mix. Each catalog holds exactly one Hard board per block of ten.

import type { Level, LessonStep } from './boards';
import { LEVELS } from './boards';
import type { Grade, PuzzleRecord } from './catalog';
import { rng } from './generate';
import { parseColorArt } from './rules';
import sample from './catalog/sample.json';
import expansion from './catalog/expansion.json';

export const BLOCK = 10;

/** One number for how hard a board plays: grade first, then chain length and board size. */
export const playDifficulty = (r: PuzzleRecord) => r.score + (r.n - 6) * 120;

/** Which difficulty band (0 = easiest ninth, 8 = hardest ninth) of the regular boards fills positions 1–9. */
const BAND_AT = [0, 4, 1, 8, 2, 6, 3, 7, 5];
/** Board sizes for positions 1–9 of the first two blocks: small to large. */
const EARLY_SIZES = [6, 6, 7, 7, 7, 8, 8, 8, 8];
/** The grade a boss has, and that no other level in a block reaches. */
export const BOSS_GRADE: Grade = 4;
const EARLY_BLOCKS = 2;

/**
 * Order the records into blocks of ten (see the file comment). Pure and deterministic.
 * The Hard records are the bosses, easiest first, one per block. The rest are sorted by difficulty and cut into
 * nine bands; every block takes one record from each band, so it holds the full easy-to-medium range, and BAND_AT
 * puts them in a rise-and-dip order. Inside a band, earlier blocks take the easier records, so the game still gets
 * harder overall.
 */
export function orderRecords(records: readonly PuzzleRecord[], seed = 1, earlyBlocks = EARLY_BLOCKS): PuzzleRecord[] {
  const rand = rng(seed);
  const byDiff = (a: PuzzleRecord, b: PuzzleRecord) => playDifficulty(a) - playDifficulty(b) || (a.id < b.id ? -1 : 1);
  const bosses = records.filter((r) => r.grade === BOSS_GRADE).sort(byDiff);
  const sorted = records.filter((r) => r.grade !== BOSS_GRADE).sort(byDiff);
  if (sorted.length !== bosses.length * (BLOCK - 1)) {
    throw new Error(`need ${BLOCK - 1} regular boards per boss, got ${sorted.length} for ${bosses.length} bosses`);
  }
  const bands = BAND_AT.map(() => [] as PuzzleRecord[]);
  sorted.forEach((r, i) => bands[Math.min(BAND_AT.length - 1, Math.floor((i * BAND_AT.length) / sorted.length))].push(r));
  const out: PuzzleRecord[] = [];
  bosses.forEach((boss, b) => {
    const start = out.length;
    for (let j = 0; j < BLOCK - 1; j++) {
      const band = bands[BAND_AT[j]];
      let want: number;
      if (b < earlyBlocks) want = EARLY_SIZES[j];
      else {
        // A random size, weighted by what this band has left, never three of one size in a row (the boss that
        // follows position 9 counts too).
        const prev = out.slice(-2).map((r) => r.n);
        const next = j === BLOCK - 2 ? boss.n : -1;
        const ok = band.filter((r) => !(prev.length === 2 && prev[0] === r.n && prev[1] === r.n) && !(prev[1] === r.n && next === r.n));
        const from = ok.length ? ok : band;
        want = from[Math.floor(rand() * from.length)].n;
      }
      // Bands stay sorted easiest first, so taking the first match keeps the gentle climb across blocks.
      const k = band.findIndex((r) => r.n === want);
      out.push(band.splice(k >= 0 ? k : 0, 1)[0]);
    }
    // Early blocks grow the board steadily, even when a band had no board of the wanted size.
    if (b < earlyBlocks) out.splice(start, BLOCK - 1, ...out.slice(start).sort((x, y) => x.n - y.n));
    out.push(boss);
  });
  return out;
}

// ---- names and notes ----

const ADJ = ['Quiet', 'Hidden', 'Silver', 'Distant', 'Frozen', 'Glowing', 'Crimson', 'Drifting', 'Twin', 'Outer',
  'Lost', 'Shimmering', 'Sleeping', 'Northern', 'Velvet', 'Bright', 'Secret', 'Spiral', 'Golden', 'Misty'];
const NOUN = ['Orbit', 'Nebula', 'Comet', 'Crater', 'Moon', 'Rings', 'Belt', 'Drift', 'Harbor', 'Meadow', 'Canyon',
  'Lagoon', 'Station', 'Beacon', 'Garden', 'Ridge', 'Valley', 'Cluster', 'Reef', 'Shore'];

/** Heads-up lines for the boss level that closes each block of ten. */
export const BOSS_NOTES = [
  'Thinking-cap time. Antennae up!',
  'Boss board! These aliens hid extra well.',
  'Brain-bender ahead. No timer, so take it slow.',
  'Deep-space difficulty. Every X counts.',
  'The aliens are playing hard to find on this one.',
  'Antenna-scratcher incoming. You\'ve got this.',
  'Hard one! Mark what you\'re sure of and look again.',
  'Tough crowd. The aliens brought their best hiding spots.',
  'Big-brain board ahead. Grab a snack first.',
  'Warning: highly sneaky aliens detected.',
  'Puzzle storm incoming. Slow and steady wins.',
  'These aliens took hide-and-seek lessons.',
  'Mission rating: tricky. Trust your Xs.',
  'Galaxy-brain time. Look for pairs and trios.',
  'Hardest of the bunch. Breathe, then scan every color.',
  'Final boss energy. You\'ve trained for this.',
];

/** A tip for each grade, shown once the first alien is found (or from the start on non-boss levels). */
const TIPS: Record<Grade, string[]> = {
  1: ['Find a color with one open crystal, reveal it, cross out.', 'Look for a row, column or color with only one crystal left.'],
  2: ['A color boxed into one row or column claims that line.', 'A crystal that touches every open crystal of a group can\'t hold an alien.'],
  3: ['If two colors can only place aliens in the same two rows, cross out all other colors in those rows.', 'Look for a pair of colors squeezed into the same two lines.'],
  4: ['If an alien here would leave a color nowhere to go, it isn\'t here.', 'Look for three colors sharing three lines, and test tiles that would empty a group.'],
};

export interface CampaignLevel extends Level {
  /** The hardest level of its block of ten. */
  boss: boolean;
}

function toLevel(r: PuzzleRecord, number: number, name: string, boss: boolean, bossIndex: number): CampaignLevel {
  const tips = TIPS[r.grade];
  const tip = tips[number % tips.length];
  const lesson: LessonStep[] = boss
    ? [{ text: BOSS_NOTES[bossIndex % BOSS_NOTES.length], until: { found: 1 } }, { text: tip }]
    : [{ text: tip }];
  return {
    id: r.id, number, name, n: r.n, goal: `Grade ${r.grade} practice`, lesson,
    colors: parseColorArt(r.art), creatures: [...r.solution], seed: r.seed ?? 0, grade: r.grade, walkthrough: [], boss,
  };
}

/**
 * Shuffle seed for the expansion's sizes, picked so the first 10×10 (level 173) is an easy one, the first expansion
 * boss is a 10×10, and no size shows up three times in a row.
 */
const EXPANSION_SEED = 1;

/** The whole campaign: pack levels first (never bosses), then the ordered sample, then the ordered expansion. */
export function buildCampaign(pack: readonly Level[], records: readonly PuzzleRecord[], extra: readonly PuzzleRecord[] = []): CampaignLevel[] {
  const ordered = [...orderRecords(records), ...orderRecords(extra, EXPANSION_SEED, 0)];
  // Unique names from the word lists, in a fixed shuffled order.
  const rand = rng(77);
  const names: string[] = [];
  for (const a of ADJ) for (const nn of NOUN) names.push(`${a} ${nn}`);
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const out: CampaignLevel[] = pack.map((l) => ({ ...l, boss: false }));
  let bosses = 0;
  ordered.forEach((r, i) => {
    const boss = (i + 1) % BLOCK === 0;
    out.push(toLevel(r, pack.length + i + 1, names[i], boss, boss ? bosses++ : 0));
  });
  return out;
}

export const SAMPLE = (sample as { puzzles: PuzzleRecord[] }).puzzles;
export const EXPANSION = (expansion as { puzzles: PuzzleRecord[] }).puzzles;
export const CAMPAIGN: CampaignLevel[] = buildCampaign(LEVELS, SAMPLE, EXPANSION);
