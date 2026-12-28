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
import { parseColorArt, shapeOf, type BoardShape } from './rules';
import { LAMPS, type Challenge } from './twists';
import sample from './catalog/sample.json';
import early from './catalog/early.json';
import compactDeep from './catalog/compact-deep.json';
import compactSummit from './catalog/compact-summit.json';
import compactPlateau from './catalog/compact-plateau.json';
import compactShaped from './catalog/compact-shaped.json';
import compactFrontier from './catalog/compact-frontier.json';
import compactFrontierShaped from './catalog/compact-frontier-shaped.json';
import compactExpanse from './catalog/compact-expanse.json';
import compactExpanseShaped from './catalog/compact-expanse-shaped.json';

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

/** Shaped boards (cross or ring): the rules are the same, the board just has a different outline. */
const SHAPE_TIPS = [
  'A shaped board! Same rules: one alien per row, column and color. Short rows run out of room fast.',
  'Rows and columns near the gaps have fewer crystals. Start there.',
];

/** Heads-up lines for the plateau's bosses (levels 310–600). */
const PLATEAU_BOSS_NOTES = [
  'Boss board. The locals know every hiding spot.',
  'Big one ahead. Scan each color before you mark.',
  'Expert board. Follow one alien to the next.',
  'Boss time. If a guess tempts you, look for a chain instead.',
  'These aliens dug deep. Take your time.',
  'Boss board. Pairs first, then the chains.',
  'A tricky one. Trust your Xs and keep going.',
  'Boss ahead. The answer is in there, no guessing needed.',
  'Expert hiding spots detected. Antennae up!',
  'Last board of the set. Make it count.',
];

/** Level names for 301–600: each planet has its own words. */
const PLANET_WORDS: [string[], string[]][] = [
  [['Coral', 'Tidal', 'Sunken', 'Bubbling', 'Pearl', 'Drifting', 'Salty', 'Lantern', 'Rippled', 'Deep'], ['Reef', 'Lagoon', 'Grotto', 'Shoal', 'Kelp Bed', 'Atoll', 'Current', 'Cove', 'Sandbar', 'Trench']],
  [['Mossy', 'Tangled', 'Misty', 'Hidden', 'Leafy', 'Humming', 'Rainy', 'Vine', 'Wild', 'Dewy'], ['Hollow', 'Thicket', 'Canopy', 'Grove', 'Bramble', 'Clearing', 'Falls', 'Glade', 'Root', 'Path']],
  [['Sunny', 'Dusty', 'Golden', 'Shifting', 'Twin Sun', 'Sandy', 'Copper', 'Windy', 'Amber', 'Quiet'], ['Dune', 'Mesa', 'Oasis', 'Canyon', 'Butte', 'Arch', 'Flats', 'Ridge', 'Wash', 'Spire']],
  [['Pink', 'Swirling', 'Glowing', 'Cosmic', 'Velvet', 'Hazy', 'Bright', 'Dreaming', 'Stellar', 'Soft'], ['Cloud', 'Pillar', 'Veil', 'Haze', 'Cradle', 'Plume', 'Stream', 'Eddy', 'Nursery', 'Halo']],
  [['Frozen', 'Shimmering', 'Polar', 'Crystal', 'Silent', 'Northern', 'Icy', 'Pale', 'Dancing', 'Frosted'], ['Floe', 'Fjord', 'Glacier', 'Lights', 'Shelf', 'Tundra', 'Berg', 'Sound', 'Cap', 'Drift']],
  [['Radiant', 'Golden', 'Starlit', 'Endless', 'Brilliant', 'Distant', 'Gleaming', 'Shining', 'Dawning', 'Silver'], ['Gate', 'Crown', 'Beacon', 'Horizon', 'Spark', 'Lantern', 'Summit', 'Edge', 'Star', 'Crest']],
  // Levels 601–1000 (Chris, 2026-12-19).
  [['Rainy', 'Stormy', 'Grey', 'Pattering', 'Rolling', 'Foggy', 'Wet', 'Drizzly', 'Briny', 'Drumming'], ['Sea', 'Swell', 'Harbor', 'Breakwater', 'Puddle', 'Squall', 'Tide Pool', 'Pier', 'Wave', 'Inlet']],
  [['Glass', 'Rainbow', 'Mirror', 'Clear', 'Prism', 'Bright', 'Polished', 'Sparkling', 'Crystal', 'Gleaming'], ['Spire', 'Hall', 'Garden', 'Bridge', 'Dome', 'Arcade', 'Terrace', 'Window', 'Tower', 'Maze']],
  [['Molten', 'Smoky', 'Red', 'Scorched', 'Rumbling', 'Ashen', 'Glowing', 'Burning', 'Black', 'Hot'], ['Crater', 'Vent', 'Caldera', 'Flow', 'Cone', 'Ridge', 'Fissure', 'Plain', 'Spring', 'Peak']],
  [['Echoing', 'Dim', 'Glowing', 'Dripping', 'Deep', 'Mossy', 'Winding', 'Hidden', 'Hushed', 'Lantern'], ['Cavern', 'Tunnel', 'Grotto', 'Chamber', 'Hollow', 'Passage', 'Pool', 'Burrow', 'Vault', 'Den']],
  [['Upper', 'Lower', 'Orbital', 'Docking', 'Main', 'Comet', 'Signal', 'Solar', 'Quiet', 'Night'], ['Deck', 'Bay', 'Ring', 'Module', 'Hatch', 'Corridor', 'Lab', 'Dock', 'Hub', 'Window']],
  [['Blooming', 'Sunny', 'Petal', 'Honey', 'Rose', 'Wild', 'Sweet', 'Lazy', 'Dewy', 'Painted'], ['Meadow', 'Garden', 'Orchard', 'Hedge', 'Arbor', 'Field', 'Bower', 'Lawn', 'Patch', 'Path']],
  [['Silent', 'Dark', 'Endless', 'Far', 'Swirling', 'Hollow', 'Starless', 'Drifting', 'Lonely', 'Velvet'], ['Void', 'Rim', 'Spiral', 'Deep', 'Expanse', 'Edge', 'Gulf', 'Horizon', 'Eddy', 'Reach']],
  [['Crystal', 'First', 'Ancient', 'Shining', 'Sacred', 'Gem', 'Royal', 'Clear', 'Brilliant', 'Home'], ['Hall', 'Heart', 'Throne', 'Spire', 'Cradle', 'Grove', 'Chamber', 'Garden', 'Crown', 'Gate']],
  // Levels 1001–1400 (Chris, 2026-12-26).
  [['Sugary', 'Minty', 'Sticky', 'Fizzy', 'Frosted', 'Caramel', 'Bubblegum', 'Toffee', 'Sprinkled', 'Marshmallow'], ['Hill', 'River', 'Forest', 'Cottage', 'Swirl', 'Lane', 'Fudge', 'Mill', 'Drop', 'Counter']],
  [['Brass', 'Ticking', 'Winding', 'Whirring', 'Copper', 'Steam', 'Rusty', 'Geared', 'Clockwork', 'Turning'], ['Workshop', 'Tower', 'Engine', 'Wheel', 'Spring', 'Pendulum', 'Foundry', 'Dial', 'Lift', 'Alley']],
  [['Singing', 'Echoing', 'Soft', 'Humming', 'Jazzy', 'Chiming', 'Swinging', 'Lullaby', 'Bright', 'Rolling'], ['Chorus', 'Stage', 'Melody', 'Verse', 'Organ', 'Bell', 'Encore', 'Rhythm', 'Duet', 'Hall']],
  [['Thundering', 'Charged', 'Crackling', 'Windy', 'Electric', 'Dark', 'Restless', 'Howling', 'Flashing', 'Wild'], ['Cloud', 'Front', 'Squall', 'Rod', 'Cliff', 'Gale', 'Peak', 'Tempest', 'Mast', 'Eye']],
  [['Paper', 'Floating', 'Festival', 'Candlelit', 'Warm', 'Rosy', 'Midnight', 'Drifting', 'Wishing', 'Silk'], ['Lantern', 'Bridge', 'Market', 'Canal', 'Courtyard', 'Parade', 'Pagoda', 'Street', 'Pier', 'Garden']],
  [['Pixel', 'Neon', 'Bonus', 'Turbo', 'Secret', 'Retro', 'Glitchy', 'Lucky', 'Hidden', 'Super'], ['Stage', 'Arcade', 'Warp', 'Castle', 'Maze', 'Zone', 'Cabinet', 'Dungeon', 'Joyride', 'Speedway']],
  [['Spooky', 'Creaky', 'Haunted', 'Moonlit', 'Foggy', 'Pumpkin', 'Whispering', 'Crooked', 'Giggling', 'Shadowy'], ['Manor', 'Attic', 'Patch', 'Cellar', 'Stairs', 'Gate', 'Hollow', 'Graveyard', 'Library', 'Woods']],
  [['Blazing', 'Pulsing', 'Final', 'Boundless', 'Radiant', 'White', 'Farthest', 'Timeless', 'Burning', 'Spinning'], ['Pulsar', 'Beacon', 'Corona', 'Flare', 'Star', 'Halo', 'Beam', 'Core', 'Horizon', 'Light']],
];

/** Levels 601–1000 (Chris, 2026-12-19): the frontier, eight more planets at the plateau's difficulty. */
export const FRONTIER_FIRST = 601;
/** Levels 1001–1400 (Chris, 2026-12-26): the expanse, eight planets in a new galaxy, still at the plateau's difficulty. */
export const EXPANSE_FIRST = 1001;
/** Level 1000 was the last board in 1.2; now the gate to the new galaxy opens there. */
const GATE_NOTE = 'The last board on the homeworld. Something is glowing behind it...';
/** The last board of the game gets its own heads-up. */
const FINAL_NOTE = 'The very last board. Every alien on the map is watching!';

/**
 * A name for plateau level `number` (301–1400), from its planet's words in a fixed shuffled order, skipping any name
 * already in `taken` (levels 1–300 and earlier planets), which it then joins.
 */
function plateauName(number: number, taken: Set<string>): string {
  const k = number - PLATEAU_FIRST;
  const planet = Math.floor(k / 50);
  const [adj, noun] = PLANET_WORDS[planet % PLANET_WORDS.length];
  const rand = rng(301 + planet);
  const all: string[] = [];
  for (const a of adj) for (const nn of noun) all.push(`${a} ${nn}`);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const name = all.find((x) => !taken.has(x)) ?? `${all[k % all.length]} ${number}`;
  taken.add(name);
  return name;
}

export interface CampaignLevel extends Level {
  /** The hardest level of its block of ten. */
  boss: boolean;
  /**
   * A challenge level (601+, Chris 2026-12-19): one per block plays a twist. The player can take the challenge for a
   * bonus star or play the board normally.
   */
  challenge?: Challenge;
  /** Lights out: where the light starts. */
  lamps?: readonly number[];
}

function toLevel(r: PuzzleRecord, number: number, name: string, boss: boolean, bossIndex: number, bossNote?: string): CampaignLevel {
  const tips = TIPS[r.grade];
  const shape = r.art.some((l) => l.includes('.'));
  const tip = shape ? SHAPE_TIPS[number % SHAPE_TIPS.length] : tips[number % tips.length];
  const lesson: LessonStep[] = boss
    ? [{ text: bossNote ?? BOSS_NOTES[bossIndex % BOSS_NOTES.length], until: { found: 1 } }, { text: tip }]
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
// Softer since 2026-12-16 (Chris: "some of the puzzles are too hard"): mostly Medium, two or three Hard, and only the
// boss is Expert. All boards from 101 on are compact (catalog/compact.json): every color sits in a few rows or columns.
const DEEP_PATTERNS: { from: number; grades: Grade[]; minN: number }[] = [
  { from: 101, grades: [3, 2, 3, 4, 3, 2, 3, 4, 3], minN: 7 },
  { from: 151, grades: [3, 4, 3, 2, 4, 3, 3, 4, 3], minN: 8 },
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
    // Deal them out: the hardest reasoning goes to the last block, respecting each block's size floor. Each pick is
    // the hardest board of the size the block has least of so far, so a block's sizes stay mixed.
    chosen.sort(byScore);
    for (let b = blocks - 1; b >= 0; b--) {
      for (let j = 0; j < need(b, grade); j++) {
        const have = (n: number) => out[b].filter((r) => r.n === n).length;
        let k = -1;
        for (let i = chosen.length - 1; i >= 0; i--) {
          if (chosen[i].n < plan[b].minN) continue;
          if (k < 0 || have(chosen[i].n) < have(chosen[k].n)) k = i;
        }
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

/**
 * Levels 201–600, positions 1–9 of every block. Was mostly Hard and Expert (2026-12-08); since 2026-12-16 it is 1 Easy,
 * 5 Medium and 3 Hard, with the Expert kept for the boss, on compact boards.
 */
const SUMMIT_GRADES: Grade[] = [3, 4, 3, 2, 4, 3, 4, 3, 3];
/** The grades that positions 1–9 can have, easiest first. */
const REGULAR_GRADES: Grade[] = [2, 3, 4, 5];
/** Board sizes of the regular boards from level 201 (2026-12-16), so 301–600 aren't nearly all 9×9. */
const SIZE_MIX: [number, number][] = [[8, 0.2], [9, 0.55], [10, 0.25]];

/**
 * `want` boards from `xs`, the first ones by `rank` within each size, in SIZE_MIX's shares (a size that runs short is
 * made up from the others, best ranked first).
 */
function takeMix(xs: readonly PuzzleRecord[], want: number, rank: (a: PuzzleRecord, b: PuzzleRecord) => number): PuzzleRecord[] {
  const quota = SIZE_MIX.map(([n, share]) => [n, Math.floor(want * share)] as const);
  const out: PuzzleRecord[] = [];
  for (const [n, q] of quota) out.push(...xs.filter((r) => r.n === n).sort(rank).slice(0, q));
  const taken = new Set(out.map((r) => r.id));
  out.push(...xs.filter((r) => !taken.has(r.id)).sort(rank).slice(0, want - out.length));
  return out;
}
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
    // Experts (the bosses) are the toughest; other grades take the toughest of each size in SIZE_MIX's shares.
    return g === EXPERT_GRADE ? xs.slice(xs.length - want) : takeMix(xs, want, (a, b) => byScore(b, a)).sort(byScore);
  };
  const count = (g: Grade) => SUMMIT_GRADES.filter((x) => x === g).length * blocks;
  const experts = of(EXPERT_GRADE, count(EXPERT_GRADE) + blocks);
  const bosses = experts.slice(-blocks);
  const deal: Record<number, PuzzleRecord[]> = { 2: of(2, count(2)), 3: of(3, count(3)), 4: of(4, count(4)), 5: experts.slice(0, -blocks) };
  const result: PuzzleRecord[] = [];
  for (let b = 0; b < blocks; b++) {
    const boss = bosses[b];
    // This block's boards of each grade: the next easiest ones.
    const mine = REGULAR_GRADES.map((g) => deal[g].splice(0, SUMMIT_GRADES.filter((x) => x === g).length));
    // Order them so as few sizes as possible repeat three in a row.
    let best: PuzzleRecord[] = [];
    let bestCost = Infinity;
    for (const t of orderings(mine)) {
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
 * Every way to order each grade's boards (one list per grade in REGULAR_GRADES), as fresh grade → boards maps.
 * Generated lazily, so a search that stops at the first good order stays cheap.
 */
function* orderings(mine: PuzzleRecord[][]): Generator<Record<number, PuzzleRecord[]>> {
  const perms = (xs: PuzzleRecord[]): PuzzleRecord[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  const ps = mine.map(perms);
  const idx = ps.map(() => 0);
  for (;;) {
    const t: Record<number, PuzzleRecord[]> = {};
    REGULAR_GRADES.forEach((g, i) => { t[g] = [...ps[i][idx[i]]]; });
    yield t;
    let i = ps.length - 1;
    while (i >= 0 && ++idx[i] === ps[i].length) { idx[i] = 0; i--; }
    if (i < 0) return;
  }
}

/** Levels 301–600 (the plateau, Chris 2026-12-13): "they don't need to be any harder". */
export const PLATEAU_FIRST = 301;
/** The summit (201–300) has ten bosses: its ten toughest Experts. */
const SUMMIT_BOSSES = 10;
/** Where a shaped board (cross or ring) takes a slot, by block inside each 50-level planet: [block, position]. */
const SHAPED_SLOTS: [number, number][] = [[1, 2], [3, 5], [4, 3]];
/** Two more per planet (Chris, 2026-12-13, "more unique shapes"): a diamond, a heart or an alien face, in turn. */
const NEW_SHAPE_SLOTS: [number, number][] = [[0, 0], [2, 2]];
const NEW_SHAPES = ['diamond', 'heart', 'face'] as const;

/**
 * The plateau: `blocks` blocks of ten at the summit's difficulty, not above it. Every block has the summit's grade
 * pattern (2 Medium, 5 Hard, 2 Expert, then an Expert boss). Boards are chosen nearest the summit's typical board of
 * each grade (by playDifficulty), then dealt so every block gets an even mix: no long climb, and the bosses rise
 * gently inside each planet and start over on the next. Three levels per planet are shaped boards (a cross or a
 * ring) of the same grade as the slot they take. Pure and deterministic; throws if a pool is short.
 */
export interface ExtraShapes {
  /** More shaped slots per planet, [block, position], each a grade the shapes below can fill. */
  slots: [number, number][];
  /** The outlines those slots take, in turn (shifted by one on each planet, so each slot sees every outline). */
  shapes: readonly BoardShape[];
}

/** Levels 601–1000: three more shaped slots per planet (all Medium positions) for the star, moon and rocket. */
export const FRONTIER_EXTRA: ExtraShapes[] = [{ slots: [[1, 7], [3, 8], [4, 0]], shapes: ['star', 'moon', 'rocket'] }];
/**
 * Levels 1001–1400: a crown, a butterfly and a UFO on every planet, one of them in its first block, and two of the
 * star, moon and rocket. All Medium positions.
 */
export const EXPANSE_EXTRA: ExtraShapes[] = [
  { slots: [[0, 7], [2, 8], [3, 8]], shapes: ['crown', 'butterfly', 'ufo'] },
  { slots: [[1, 7], [4, 0]], shapes: ['star', 'moon', 'rocket'] },
];

export function orderPlateau(pool: readonly PuzzleRecord[], shaped: readonly PuzzleRecord[], blocks: number, summit: readonly PuzzleRecord[], extras: readonly ExtraShapes[] = []): PuzzleRecord[] {
  const byId = (a: PuzzleRecord, b: PuzzleRecord) => (a.id < b.id ? -1 : 1);
  const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const target = (g: Grade) => median(summit.filter((r) => r.grade === g).map(playDifficulty));
  /** The summit's middle board of grade g and size n (or of grade g, if it has none of that size). */
  const targetAt = (g: Grade, n: number) => {
    const xs = summit.filter((r) => r.grade === g && r.n === n).map(playDifficulty);
    return xs.length ? median(xs) : target(g);
  };
  /** The `want` boards of grade g nearest the summit's middle for their size, easiest first. */
  const nearest = (from: readonly PuzzleRecord[], g: Grade, want: number) => {
    const xs = from.filter((r) => r.grade === g);
    if (xs.length < want) throw new Error(`plateau: needs ${want} grade ${g} boards, has ${xs.length}`);
    const off = (r: PuzzleRecord) => Math.abs(playDifficulty(r) - targetAt(g, r.n));
    return takeMix(xs, want, (a, b) => off(a) - off(b) || byId(a, b))
      .sort((a, b) => playDifficulty(a) - playDifficulty(b) || byId(a, b));
  };
  const perPlanet = 5;
  // Shaped slots first: those positions don't need a square board.
  const shapedSlots: { block: number; pos: number; grade: Grade }[] = [];
  for (let b = 0; b < blocks; b++) for (const [blk, pos] of SHAPED_SLOTS) if (b % perPlanet === blk) shapedSlots.push({ block: b, pos, grade: SUMMIT_GRADES[pos] });
  const newSlots: { block: number; pos: number; grade: Grade }[] = [];
  for (let b = 0; b < blocks; b++) for (const [blk, pos] of NEW_SHAPE_SLOTS) if (b % perPlanet === blk) newSlots.push({ block: b, pos, grade: SUMMIT_GRADES[pos] });
  const extraSlots: { block: number; pos: number; grade: Grade; shape: BoardShape }[] = [];
  for (const { slots, shapes } of extras) {
    let i = 0;
    for (let b = 0; b < blocks; b++) for (const [blk, pos] of slots) {
      if (b % perPlanet !== blk) continue;
      const shape = shapes[((i++ % slots.length) + Math.floor(b / perPlanet)) % shapes.length];
      extraSlots.push({ block: b, pos, grade: SUMMIT_GRADES[pos], shape });
    }
  }
  const allShaped = [...shapedSlots, ...newSlots, ...extraSlots];
  const isShaped = (b: number, pos: number) => allShaped.some((x) => x.block === b && x.pos === pos);
  /** Square boards of grade g that block b needs. */
  const need = (b: number, g: Grade) => SUMMIT_GRADES.filter((x, pos) => x === g && !isShaped(b, pos)).length;
  const count = (g: Grade) => Array.from({ length: blocks }, (_, b) => need(b, g)).reduce((a, c) => a + c, 0);
  // Bosses: the toughest Experts in the pool that are no tougher than the summit's toughest boss. The other Experts
  // are the ones nearest the summit's regular Experts, all easier than every boss, so each boss tops its block.
  const summitTop = Math.max(...summit.filter((r) => r.grade === EXPERT_GRADE).map((r) => r.score));
  const allExperts = pool.filter((r) => r.grade === EXPERT_GRADE && r.score <= summitTop).sort((a, b) => a.score - b.score || byId(a, b));
  if (allExperts.length < count(EXPERT_GRADE) + blocks) throw new Error(`plateau: needs ${count(EXPERT_GRADE) + blocks} Experts, has ${allExperts.length}`);
  const bossPool = allExperts.slice(-blocks);
  const summitRegular = summit.filter((r) => r.grade === EXPERT_GRADE).sort((a, b) => a.score - b.score).slice(0, -SUMMIT_BOSSES);
  const regularTarget = summitRegular.length ? median(summitRegular.map(playDifficulty)) : 0;
  const experts = [
    ...allExperts.slice(0, -blocks).filter((r) => r.score < bossPool[0].score)
      .sort((a, b) => Math.abs(playDifficulty(a) - regularTarget) - Math.abs(playDifficulty(b) - regularTarget) || byId(a, b))
      .slice(0, count(EXPERT_GRADE)),
    ...bossPool,
  ];
  if (experts.length < count(EXPERT_GRADE) + blocks) throw new Error('plateau: not enough Experts easier than the bosses');
  /** Deal sorted boards over the blocks so every block gets the same spread (snake order), each up to its need. */
  const dealOut = (xs: PuzzleRecord[], g: Grade): PuzzleRecord[][] => {
    const piles: PuzzleRecord[][] = Array.from({ length: blocks }, () => []);
    let i = 0, lap = 0;
    for (const x of xs) {
      for (;;) {
        const b = lap % 2 ? blocks - 1 - i : i;
        if (++i === blocks) { i = 0; lap++; }
        if (piles[b].length < need(b, g)) { piles[b].push(x); break; }
      }
    }
    return piles;
  };
  const snake = <T>(xs: T[], k: number): T[][] => {
    const piles: T[][] = Array.from({ length: k }, () => []);
    xs.forEach((x, i) => { const lap = Math.floor(i / k), j = i % k; piles[lap % 2 ? k - 1 - j : j].push(x); });
    return piles;
  };
  // Bosses: an even spread to each planet, rising inside it.
  const planets = Math.ceil(blocks / perPlanet);
  const bosses = snake(bossPool, planets).map((ps) => ps.sort((a, b) => a.score - b.score || byId(a, b))).flat();
  const deal: Record<number, PuzzleRecord[][]> = {
    2: dealOut(nearest(pool, 2, count(2)), 2),
    3: dealOut(nearest(pool, 3, count(3)), 3),
    4: dealOut(nearest(pool, 4, count(4)), 4),
    5: dealOut(experts.slice(0, -blocks).sort((a, b) => playDifficulty(a) - playDifficulty(b) || byId(a, b)), 5),
  };
  // Shaped boards: crosses and rings take turns, each nearest the summit's middle for its grade.
  // Shaped boards of 8×8 and up, like the rest of the plateau.
  const big = shaped.filter((r) => r.n >= 8);
  const shapes = { cross: big.filter((r) => shapeOf(parseColorArt(r.art)) === 'cross'), ring: big.filter((r) => shapeOf(parseColorArt(r.art)) === 'ring') };
  const shapedFor = new Map<string, PuzzleRecord>();
  const taken = new Set<string>();
  shapedSlots.forEach((slot, i) => {
    const from = (i % 2 ? shapes.ring : shapes.cross).filter((r) => !taken.has(r.id));
    const t = target(slot.grade);
    const r = from.filter((x) => x.grade === slot.grade).sort((a, b) => Math.abs(playDifficulty(a) - t) - Math.abs(playDifficulty(b) - t) || byId(a, b))[0];
    if (!r) throw new Error(`plateau: no ${i % 2 ? 'ring' : 'cross'} board of grade ${slot.grade} left`);
    taken.add(r.id);
    shapedFor.set(`${slot.block}:${slot.pos}`, r);
  });
  newSlots.forEach((slot, i) => {
    const shape = NEW_SHAPES[i % NEW_SHAPES.length];
    const t = target(slot.grade);
    const r = big.filter((x) => !taken.has(x.id) && x.grade === slot.grade && shapeOf(parseColorArt(x.art)) === shape)
      .sort((a, b) => Math.abs(playDifficulty(a) - t) - Math.abs(playDifficulty(b) - t) || byId(a, b))[0];
    if (!r) throw new Error(`plateau: no ${shape} board of grade ${slot.grade} left`);
    taken.add(r.id);
    shapedFor.set(`${slot.block}:${slot.pos}`, r);
  });
  extraSlots.forEach((slot) => {
    const { shape } = slot;
    const t = target(slot.grade);
    const r = big.filter((x) => !taken.has(x.id) && x.grade === slot.grade && shapeOf(parseColorArt(x.art)) === shape)
      .sort((a, b) => Math.abs(playDifficulty(a) - t) - Math.abs(playDifficulty(b) - t) || byId(a, b))[0];
    if (!r) throw new Error(`plateau: no ${shape} board of grade ${slot.grade} left`);
    taken.add(r.id);
    shapedFor.set(`${slot.block}:${slot.pos}`, r);
  });
  const result: PuzzleRecord[] = [];
  for (let b = 0; b < blocks; b++) {
    const boss = bosses[b];
    const mine = REGULAR_GRADES.map((g) => deal[g][b]);
    let best: PuzzleRecord[] = [];
    let bestCost = Infinity;
    for (const t of orderings(mine)) {
      const seq = SUMMIT_GRADES.map((g, pos) => shapedFor.get(`${b}:${pos}`) ?? t[g].shift()!);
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
/** From level 12 on, every block of ten up to 300 has one shaped board (Chris, 2026-12-13: shapes set us apart). */
export const EARLY_SHAPE_FIRST = 12;
/** Tried in turn inside a block (never the boss, never the level right after one). */
const EARLY_POS = [2, 5, 7, 4, 6, 3, 8, 9];
const EARLY_ROTATION_9 = ['heart', 'face', 'diamond', 'ring', 'cross'] as const;
const EARLY_ROTATION = ['ring', 'diamond', 'cross'] as const;

/**
 * Puts a shaped board into each block of levels 11–300, in place of a square board of the same size and grade (and
 * the nearest difficulty), so the curve doesn't move. Shapes take turns. Pure and deterministic.
 */
export function shapeEarly(ordered: PuzzleRecord[], packLen: number, earlyPool: readonly PuzzleRecord[], last = PLATEAU_FIRST - 1, latePool: readonly PuzzleRecord[] = earlyPool): PuzzleRecord[] {
  const out = [...ordered];
  // Boards already in the campaign (the plateau's shaped boards can come from the same pool) are never reused.
  const used = new Set<string>(ordered.map((r) => r.id));
  const shapeIs = new Map([...earlyPool, ...latePool].map((r) => [r.id, shapeOf(parseColorArt(r.art))]));
  let turn = 0;
  for (let first = packLen + 1; first + BLOCK - 1 <= last; first += BLOCK) {
    // Levels 101+ take compact shaped boards (2026-12-16); 11–100 keep theirs.
    const pool = first > CLIMB_LEVELS ? latePool : earlyPool;
    const block = (first - packLen - 1) / BLOCK;
    const order = first === packLen + 1 ? [EARLY_SHAPE_FIRST - first, ...EARLY_POS.map((p) => p - 1)] : EARLY_POS.map((_, k) => EARLY_POS[(k + block) % EARLY_POS.length] - 1);
    for (const off of order) {
      const i = first - packLen - 1 + off;
      if (off <= 0 || off >= BLOCK - 1 || !out[i]) continue;
      const cur = out[i];
      const rotation = cur.n === 9 ? EARLY_ROTATION_9 : EARLY_ROTATION;
      const want = rotation[turn % rotation.length];
      const fits = pool.filter((r) => !used.has(r.id) && r.n === cur.n && r.grade === cur.grade);
      const pick = (xs: PuzzleRecord[]) => xs.sort((a, b) => Math.abs(a.score - cur.score) - Math.abs(b.score - cur.score) || (a.id < b.id ? -1 : 1))[0];
      const r = pick(fits.filter((x) => shapeIs.get(x.id) === want)) ?? pick(fits);
      if (!r) continue;
      used.add(r.id); out[i] = r; turn++;
      break;
    }
  }
  return out;
}

/** The pools of the frontier (levels 601–1000) or the expanse (1001–1400): square boards and shaped boards. */
export interface FrontierPools { squares: readonly PuzzleRecord[]; shaped: readonly PuzzleRecord[] }

/** Positions tried in turn for a block's challenge level: Easy and Medium boards first, never the boss. */
const CHALLENGE_POS = [3, 5, 2, 7, 0, 8];

export function buildCampaign(pack: readonly Level[], records: readonly PuzzleRecord[], deepPool: readonly PuzzleRecord[] = [], total = 200, summitPool: readonly PuzzleRecord[] = [], plateauPool: readonly PuzzleRecord[] = [], shapedPool: readonly PuzzleRecord[] = [], earlyPool: readonly PuzzleRecord[] = [], frontier?: FrontierPools, expanse?: FrontierPools): CampaignLevel[] {
  const climb = orderRecords(records).slice(0, CLIMB_LEVELS - pack.length);
  const deepBlocks = Math.max(0, Math.min(total, SUMMIT_FIRST - 1) - CLIMB_LEVELS) / BLOCK;
  const summitBlocks = Math.max(0, Math.min(total, PLATEAU_FIRST - 1) - (SUMMIT_FIRST - 1)) / BLOCK;
  const plateauBlocks = Math.max(0, Math.min(total, FRONTIER_FIRST - 1) - (PLATEAU_FIRST - 1)) / BLOCK;
  const frontierBlocks = Math.max(0, Math.min(total, EXPANSE_FIRST - 1) - (FRONTIER_FIRST - 1)) / BLOCK;
  const expanseBlocks = Math.max(0, total - (EXPANSE_FIRST - 1)) / BLOCK;
  if (frontierBlocks > 0 && !frontier) throw new Error('levels past 600 need the frontier pools');
  if (expanseBlocks > 0 && !expanse) throw new Error('levels past 1000 need the expanse pools');
  const squares = [
    ...climb,
    ...(deepBlocks > 0 ? orderDeep(deepPool, deepBlocks) : []),
    ...(summitBlocks > 0 ? orderSummit(summitPool, summitBlocks) : []),
    ...(plateauBlocks > 0 ? orderPlateau(plateauPool, shapedPool, plateauBlocks, summitPool) : []),
    ...(frontierBlocks > 0 ? orderPlateau(frontier!.squares, frontier!.shaped, frontierBlocks, summitPool, FRONTIER_EXTRA) : []),
    ...(expanseBlocks > 0 ? orderPlateau(expanse!.squares, expanse!.shaped, expanseBlocks, summitPool, EXPANSE_EXTRA) : []),
  ];
  const ordered = earlyPool.length ? shapeEarly(squares, pack.length, earlyPool, Math.min(total, PLATEAU_FIRST - 1), shapedPool) : squares;
  // Unique names from the word lists, in a fixed shuffled order.
  const rand = rng(77);
  const names: string[] = [];
  for (const a of ADJ) for (const nn of NOUN) names.push(`${a} ${nn}`);
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const out: CampaignLevel[] = pack.map((l) => ({ ...l, boss: false }));
  const taken = new Set(out.map((l) => l.name));
  let bosses = 0;
  ordered.forEach((r, i) => {
    const number = pack.length + i + 1;
    const boss = (i + 1) % BLOCK === 0;
    if (number < PLATEAU_FIRST) out.push(toLevel(r, number, names[i], boss, boss ? bosses++ : 0));
    else out.push(toLevel(r, number, plateauName(number, taken), boss, 0, boss ? (number === total && number >= FRONTIER_FIRST ? FINAL_NOTE : number === EXPANSE_FIRST - 1 ? GATE_NOTE : PLATEAU_BOSS_NOTES[(number / BLOCK) % PLATEAU_BOSS_NOTES.length]) : undefined));
    if (number < PLATEAU_FIRST) taken.add(out[out.length - 1].name);
  });
  // Challenge levels from 601: one square board per block. Every second one is Crosses first. The ones between (No wrong
  // marks until 1.4.0) are Lights out where dark.json has a starting light, otherwise No crosses (Crosses first on
  // 10×10). Which levels are
  // challenges must not change: players hold bonus stars on them.
  for (let first = FRONTIER_FIRST; first + BLOCK - 1 <= out.length; first += BLOCK) {
    const block = (first - FRONTIER_FIRST) / BLOCK;
    const pos = CHALLENGE_POS.find((p) => shapeOf(out[first - 1 + p].colors) === 'square');
    if (pos === undefined) continue;
    const level = out[first - 1 + pos];
    if (block % 2) level.challenge = 'crosses';
    else if (LAMPS.campaign[level.id]) { level.challenge = 'dark'; level.lamps = LAMPS.campaign[level.id]; }
    else if (level.n > 9) level.challenge = 'crosses'; // No crosses is all memory, so 10×10 is too big for it
    else level.challenge = 'nocross';
  }
  return out;
}

export const SAMPLE = (sample as { puzzles: PuzzleRecord[] }).puzzles;
/** Shaped boards for levels 11–100, every size. */
export const EARLY = (early as { puzzles: PuzzleRecord[] }).puzzles;
// Levels 101–600 since 2026-12-16: compact boards, where every color sits in a few rows or columns (tools/compact.ts).
/** The deep end (levels 101–200). */
export const DEEP = (compactDeep as { puzzles: PuzzleRecord[] }).puzzles;
/** The summit (levels 201–300). */
export const SUMMIT = (compactSummit as { puzzles: PuzzleRecord[] }).puzzles;
/** The plateau (levels 301–600). */
export const PLATEAU = (compactPlateau as { puzzles: PuzzleRecord[] }).puzzles;
/** Shaped boards for levels 101–600 (cross, ring, diamond, heart, alien face). */
export const SHAPED = (compactShaped as { puzzles: PuzzleRecord[] }).puzzles;
/** The frontier (levels 601–1000): square boards, and shaped boards including the star, moon and rocket. */
export const FRONTIER: FrontierPools = {
  squares: (compactFrontier as { puzzles: PuzzleRecord[] }).puzzles,
  shaped: (compactFrontierShaped as { puzzles: PuzzleRecord[] }).puzzles,
};
/** The expanse (levels 1001–1400): square boards, and shaped boards including the crown, butterfly and UFO. */
export const EXPANSE: FrontierPools = {
  squares: (compactExpanse as { puzzles: PuzzleRecord[] }).puzzles,
  shaped: (compactExpanseShaped as { puzzles: PuzzleRecord[] }).puzzles,
};
/** How many levels the game has. */
export const TOTAL_LEVELS = 1400;
export const CAMPAIGN: CampaignLevel[] = buildCampaign(LEVELS, SAMPLE, DEEP, TOTAL_LEVELS, SUMMIT, PLATEAU, SHAPED, EARLY, FRONTIER, EXPANSE);
