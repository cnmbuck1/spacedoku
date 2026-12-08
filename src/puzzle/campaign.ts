// The full level list, worked out here deterministically so the same build always plays the same sequence.
//
// Levels 1–100 ("the climb"): the hand-made opening pack (1–10), then the first 90 of the ordered sample. In each
// block of ten the first nine mix Easy and Medium boards (grades 1–3), rising and dipping, and the 10th is the
// boss: the only Hard (grade 4) board in its block, with a BOSS tag and a "harder level" heads-up. Board sizes go
// 6×6 → 8×8 inside each of the first two blocks, then mix. These levels are frozen (tests/fixtures).
//
// Levels 101–200 ("the deep end", Chris 2026-12-06: past 100 should be harder and bosses harder): blocks lean on
// Medium and Hard boards, no Intro boards and no 6×6, and every boss is Expert (grade 5), a full grade above
// anything else in the game, needing chains. 101–150 blocks hold 2 Easy, 4 Medium, 3 Hard; 151–200 blocks hold
// 1 Easy, 3 Medium, 5 Hard and only 8×8 and up. The pool is the rest of the sample, the expansion and the hard
// catalog; the hardest boards of each grade are picked, and handed out easiest first so the climb continues.

import type { Level, LessonStep } from './boards';
import { LEVELS } from './boards';
import type { Grade, PuzzleRecord } from './catalog';
import { rng } from './generate';
import { parseColorArt } from './rules';
import sample from './catalog/sample.json';
import expansion from './catalog/expansion.json';
import hard from './catalog/hard.json';
import summit from './catalog/summit.json';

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
  5: ['Try an alien here and follow what it forces. If a group runs dry, it isn\'t here.', 'Expert board: follow the chain. One alien forces the next.'],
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

/** Levels 1–100 stay as they were; the deep end starts at 101. */
export const CLIMB_LEVELS = 100;
export const EXPERT_GRADE: Grade = 5;

/** Grades of positions 1–9 in a deep-end block, rising and dipping, never two Hard boards side by side. */
const DEEP_PATTERNS: { from: number; grades: Grade[]; minN: number }[] = [
  { from: 101, grades: [3, 4, 2, 3, 4, 3, 2, 3, 4], minN: 7 },
  { from: 151, grades: [4, 3, 4, 2, 4, 3, 4, 3, 4], minN: 8 },
];

/**
 * The deep end (levels 101–200, see the file comment): `blocks` blocks of ten from the pool. Pure and
 * deterministic. Throws if the pool can't fill a block, so a catalog change can't quietly soften the game.
 */
export function orderDeep(pool: readonly PuzzleRecord[], blocks: number, firstLevel = CLIMB_LEVELS + 1): PuzzleRecord[] {
  const byDiff = (a: PuzzleRecord, b: PuzzleRecord) => playDifficulty(a) - playDifficulty(b) || (a.id < b.id ? -1 : 1);
  // Inside a grade, how hard a board reasons (chain length, hard steps), not how big it is.
  const byScore = (a: PuzzleRecord, b: PuzzleRecord) => a.score - b.score || a.n - b.n || (a.id < b.id ? -1 : 1);
  const plan = Array.from({ length: blocks }, (_, b) => [...DEEP_PATTERNS].reverse().find((p) => firstLevel + b * BLOCK >= p.from)!);
  const need = (b: number, g: Grade) => (g === EXPERT_GRADE ? 1 : plan[b].grades.filter((x) => x === g).length);
  const out: PuzzleRecord[][] = plan.map(() => []);
  const used = new Set<string>();
  for (const grade of [EXPERT_GRADE, 4, 3, 2] as Grade[]) {
    // Choose the boards: the hardest of each size in turn (largest size first), so sizes stay mixed.
    const want = plan.reduce((s, _, b) => s + need(b, grade), 0);
    const bySize = new Map<number, PuzzleRecord[]>();
    for (const r of pool.filter((x) => x.grade === grade && x.n >= 7 && !used.has(x.id)).sort(byScore)) {
      bySize.set(r.n, [...(bySize.get(r.n) ?? []), r]);
    }
    const sizes = [...bySize.keys()].sort((a, b) => b - a);
    const chosen: PuzzleRecord[] = [];
    // Enough boards of 8×8 and up for the blocks that require them.
    const big = plan.reduce((s, p, b) => s + (p.minN >= 8 ? need(b, grade) : 0), 0);
    for (let i = 0; chosen.length < want && sizes.some((n) => bySize.get(n)!.length); i++) {
      const n = sizes[i % sizes.length];
      const bigSoFar = chosen.filter((r) => r.n >= 8).length;
      if (n < 8 && bigSoFar < big && sizes.some((m) => m >= 8 && bySize.get(m)!.length)) continue;
      const r = bySize.get(n)!.pop();
      if (r) chosen.push(r);
    }
    if (chosen.length < want) throw new Error(`deep end: needs ${want} grade ${grade} boards, has ${chosen.length}`);
    for (const r of chosen) used.add(r.id);
    // Deal them out: the hardest reasoning goes to the last block, respecting each block's size floor.
    chosen.sort(byScore);
    for (let b = blocks - 1; b >= 0; b--) {
      for (let j = 0; j < need(b, grade); j++) {
        let k = chosen.length - 1;
        while (k >= 0 && chosen[k].n < plan[b].minN) k--;
        if (k < 0) throw new Error(`deep end block ${b + 1}: no grade ${grade} board of ${plan[b].minN}×${plan[b].minN}+ left`);
        out[b].push(chosen.splice(k, 1)[0]);
      }
    }
  }
  // Lay out each block: the pattern's grades, boss last, sizes ordered so as few as possible repeat three in a row.
  const result: PuzzleRecord[] = [];
  out.forEach((blk, b) => {
    const boss = blk.find((r) => r.grade === EXPERT_GRADE)!;
    const pattern = plan[b].grades;
    const groups = ([2, 3, 4] as Grade[]).map((g) => blk.filter((r) => r.grade === g).sort(byDiff));
    let best: PuzzleRecord[] = [];
    let bestCost = Infinity;
    const perms = (xs: PuzzleRecord[]): PuzzleRecord[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
    const [p2, p3, p4] = groups.map(perms);
    for (const a of p2) for (const c of p3) for (const d of p4) {
      const take = { 2: [...a], 3: [...c], 4: [...d] } as Record<number, PuzzleRecord[]>;
      const seq = [...result.slice(-2), ...pattern.map((g) => take[g].shift()!), boss].map((r) => r.n);
      let cost = 0;
      for (let i = 2; i < seq.length; i++) if (seq[i] === seq[i - 1] && seq[i] === seq[i - 2]) cost += i > 2 && seq[i] === seq[i - 3] ? 3 : 1;
      if (cost < bestCost) {
        bestCost = cost;
        const t = { 2: [...a], 3: [...c], 4: [...d] } as Record<number, PuzzleRecord[]>;
        best = pattern.map((g) => t[g].shift()!);
        if (cost === 0) break;
      }
    }
    result.push(...best, boss);
  });
  return result;
}

/** Levels 201–300 (the summit, Chris 2026-12-08): positions 1–9 of every block, mostly Hard and Expert. */
const SUMMIT_GRADES: Grade[] = [4, 5, 3, 4, 4, 3, 5, 4, 4];
export const SUMMIT_FIRST = 201;

/**
 * The summit: `blocks` blocks of ten, each 2 Medium, 5 Hard and 2 Expert boards, then an Expert boss. The bosses
 * are the hardest Experts in the pool (by how hard they reason), rising block by block, so each boss still tops its
 * block. Within each grade, boards are handed out easiest first. Pure and deterministic; throws if the pool is short.
 */
export function orderSummit(pool: readonly PuzzleRecord[], blocks: number): PuzzleRecord[] {
  const byScore = (a: PuzzleRecord, b: PuzzleRecord) => a.score - b.score || a.n - b.n || (a.id < b.id ? -1 : 1);
  const of = (g: Grade, want: number) => {
    const xs = pool.filter((r) => r.grade === g).sort(byScore);
    if (xs.length < want) throw new Error(`summit: needs ${want} grade ${g} boards, has ${xs.length}`);
    return xs.slice(xs.length - want);
  };
  const count = (g: Grade) => SUMMIT_GRADES.filter((x) => x === g).length * blocks;
  const experts = of(EXPERT_GRADE, count(EXPERT_GRADE) + blocks);
  const bosses = experts.slice(-blocks);
  const deal: Record<number, PuzzleRecord[]> = { 3: of(3, count(3)), 4: of(4, count(4)), 5: experts.slice(0, -blocks) };
  const result: PuzzleRecord[] = [];
  const perms = (xs: PuzzleRecord[]): PuzzleRecord[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  for (let b = 0; b < blocks; b++) {
    const boss = bosses[b];
    // This block's boards of each grade: the next easiest ones.
    const mine = ([3, 4, 5] as Grade[]).map((g) => deal[g].splice(0, SUMMIT_GRADES.filter((x) => x === g).length));
    // Order them so as few sizes as possible repeat three in a row.
    let best: PuzzleRecord[] = [];
    let bestCost = Infinity;
    const [p3, p4, p5] = mine.map(perms);
    for (const a of p3) for (const c of p4) for (const d of p5) {
      const t = { 3: [...a], 4: [...c], 5: [...d] } as Record<number, PuzzleRecord[]>;
      const seq = SUMMIT_GRADES.map((g) => t[g].shift()!);
      const ns = [...result.slice(-2), ...seq, boss].map((r) => r.n);
      let cost = 0;
      for (let i = 2; i < ns.length; i++) if (ns[i] === ns[i - 1] && ns[i] === ns[i - 2]) cost += i > 2 && ns[i] === ns[i - 3] ? 3 : 1;
      if (cost < bestCost) { bestCost = cost; best = seq; if (cost === 0) break; }
    }
    result.push(...best, boss);
  }
  return result;
}

/**
 * The whole campaign: pack levels first (never bosses), then the ordered sample up to level 100, then the deep
 * end built from what's left of the sample plus the other catalogs.
 */
export function buildCampaign(pack: readonly Level[], records: readonly PuzzleRecord[], deepPool: readonly PuzzleRecord[] = [], total = 200, summitPool: readonly PuzzleRecord[] = []): CampaignLevel[] {
  const climb = orderRecords(records).slice(0, CLIMB_LEVELS - pack.length);
  const rest = orderRecords(records).slice(CLIMB_LEVELS - pack.length);
  const deepBlocks = Math.max(0, Math.min(total, SUMMIT_FIRST - 1) - CLIMB_LEVELS) / BLOCK;
  const summitBlocks = Math.max(0, total - (SUMMIT_FIRST - 1)) / BLOCK;
  const ordered = [
    ...climb,
    ...(deepBlocks > 0 ? orderDeep([...rest, ...deepPool], deepBlocks) : []),
    ...(summitBlocks > 0 ? orderSummit(summitPool, summitBlocks) : []),
  ];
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
/** Hard and Expert boards authored for the deep end (levels 101–200). */
export const HARD = (hard as { puzzles: PuzzleRecord[] }).puzzles;
/** Medium, Hard and Expert boards authored for the summit (levels 201–300). */
export const SUMMIT = (summit as { puzzles: PuzzleRecord[] }).puzzles;
export const CAMPAIGN: CampaignLevel[] = buildCampaign(LEVELS, SAMPLE, [...EXPANSION, ...HARD], 300, SUMMIT);
