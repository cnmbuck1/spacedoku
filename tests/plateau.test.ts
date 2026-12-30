// Levels 301–600 and the features that came with them (Chris, 2026-12-13): shaped boards, challenge twists,
// replay stars, planets, the weekend set and shiny aliens.
import { describe, expect, it } from 'vitest';
import { Collection, SHINY_CHANCE, SPECIES, VISITORS, shinyLook } from '../src/game/collection';
import { LEVELS_PER_PLANET, PLANETS, calmTheme, PlanetLog, planetForLevel, planetRange } from '../src/game/planets';
import { PuzzleState } from '../src/game/state';
import { StarBook, parMs, starCount, starSlots } from '../src/game/stars';
import { WEEKEND_POOL, WeekendProgress, daysToWeekend, visitorFor, weekendLevel, weekendOf, weekendRecords, weekendSlots } from '../src/game/weekend';
import { canonicalKey, makeRecord, validateRecord } from '../src/puzzle/catalog';
import { DEEP, EARLY, PLATEAU, SAMPLE, SHAPED, SUMMIT } from '../src/puzzle/campaign';
import { DAILY_POOL, dailyLevel, dailyTwist, dayDate, dayOf } from '../src/puzzle/daily';
import { deduce } from '../src/puzzle/deduce';
import { generate } from '../src/puzzle/generate';
import { VOID, checkSolution, colorArt, colorsOf, parseColorArt, regionCells, shapeMask, shapeOf } from '../src/puzzle/rules';
import { solve } from '../src/puzzle/solver';
import { LEVELS } from '../src/puzzle/boards';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('shaped boards', () => {
  it('masks a cross (corner bites) and a ring (a hole in the middle)', () => {
    expect(shapeMask('square', 9).size).toBe(0);
    expect(shapeMask('cross', 9).size).toBe(16);
    expect(shapeMask('cross', 10).size).toBe(36);
    expect(shapeMask('ring', 10).size).toBe(4);
    expect(shapeMask('ring', 9).size).toBe(5);
    expect(shapeMask('cross', 9).has(0)).toBe(true);
    expect(shapeMask('ring', 9).has(40)).toBe(true);
  });

  it('treats void cells as outside the board in art, colors, regions, the solver and the deducer', () => {
    const grid = generate(9, 2100003, { shape: 'cross' }) ?? generate(9, 2100001, { shape: 'cross' })!;
    expect(shapeOf(grid)).toBe('cross');
    expect(parseColorArt(colorArt(grid))).toEqual(grid);
    expect(colorArt(grid)[0].startsWith('..')).toBe(true);
    expect(colorsOf(grid)).not.toContain(VOID);
    expect(regionCells(grid).flat().some((c) => grid[c] === VOID)).toBe(false);
    const s = solve(grid, 2);
    expect(s.count).toBe(1);
    const cells = s.solutions[0].map((c, r) => r * 9 + c);
    expect(cells.some((c) => grid[c] === VOID)).toBe(false);
    expect(checkSolution(grid, cells)).toBeNull();
    const d = deduce(grid);
    expect(d.solved).toBe(true);
    expect(d.steps.flatMap((st) => st.eliminate).some((c) => grid[c] === VOID)).toBe(false);
  });

  it('never lets an alien sit outside the board', () => {
    const grid = parseColorArt(SHAPED[0].art);
    const sol = [...SHAPED[0].solution];
    const v = grid.indexOf(VOID);
    sol[Math.floor(v / grid.length ** 0.5)] = v;
    expect(checkSolution(grid, sol)).toMatch(/outside|row|column|color|touch/);
  });

  it('generates the same shaped board from the same seed, and square boards are unchanged by the shape option', () => {
    expect(generate(9, 2200001, { shape: 'ring' })).toEqual(generate(9, 2200001, { shape: 'ring' }));
    expect(generate(8, 40012)).toEqual(generate(8, 40012, { shape: 'square' }));
  });

  it('every shaped board passes the validator and has a known outline', () => {
    for (const r of SHAPED) {
      expect(validateRecord(r), r.id).toEqual([]);
      expect(['cross', 'ring', 'diamond', 'heart', 'face']).toContain(shapeOf(parseColorArt(r.art)));
    }
  }, 120000);
});

describe('challenge twists', () => {
  const level = { ...LEVELS[2], boss: false };
  it('Crosses first: an X on an alien is refused and costs a miss, once per tile', () => {
    const st = new PuzzleState(level, () => 0, 'crosses');
    const alien = level.creatures[0];
    expect(st.toggleMark(alien)).toBe(false);
    expect(st.marks[alien]).toBe(false);
    expect(st.missCount).toBe(1);
    expect(st.toggleMark(alien)).toBe(false);
    expect(st.missCount).toBe(1);
    const empty = level.colors.findIndex((_, c) => !level.creatures.includes(c));
    expect(st.toggleMark(empty)).toBe(true);
    // A swipe across an alien skips it (and charges the miss).
    const other = level.creatures[1];
    const stroke = st.beginStroke(other);
    expect(stroke.end()).toEqual([]);
    expect(st.missCount).toBe(2);
    expect(st.reveal(level.creatures[2])).toBe('found');
  });

  it('three wrong marks end the attempt', () => {
    const st = new PuzzleState(level, () => 0, 'crosses');
    for (const c of level.creatures.slice(0, 3)) st.toggleMark(c);
    expect(st.failed).toBe(true);
    expect(st.over).toBe(true);
  });

  it('Crosses first: crossing every empty tile brings out every alien', () => {
    const st = new PuzzleState(level, () => 5, 'crosses');
    const empties = level.colors.map((_, c) => c).filter((c) => !level.creatures.includes(c));
    for (const c of empties.slice(0, -1)) st.toggleMark(c);
    expect(st.allCrossed).toBe(false);
    st.toggleMark(empties[empties.length - 1]);
    expect(st.allCrossed).toBe(true);
    expect(st.revealAll()).toEqual([...level.creatures].sort((a, b) => a - b));
    expect(st.complete).toBe(true);
  });

  it('Crosses first: a double-tap on an alien brings it out with no miss; the rest still pop out at the end', () => {
    const st = new PuzzleState(level, () => 5, 'crosses');
    expect(st.reveal(level.creatures[0])).toBe('found');
    expect(st.missCount).toBe(0);
    const empties = level.colors.map((_, c) => c).filter((c) => !level.creatures.includes(c));
    // A double-tap on an empty is a miss, and that tile counts as crossed.
    expect(st.reveal(empties[0])).toBe('empty');
    expect(st.missCount).toBe(1);
    for (const c of empties.slice(1)) st.toggleMark(c);
    expect(st.allCrossed).toBe(true);
    expect(st.revealAll()).toEqual([...level.creatures].slice(1).sort((a, b) => a - b));
    expect(st.complete).toBe(true);
  });

  it('a normal board never refuses an X', () => {
    const st = new PuzzleState(level, () => 0);
    expect(st.toggleMark(level.creatures[0])).toBe(true);
    expect(st.missCount).toBe(0);
  });

  it('every Wednesday Daily has a twist, Crosses first every second week; other days have none', () => {
    const wed = [0, 1, 2, 3, 4, 5, 6].map((d) => 10 + d).find((d) => dayDate(d).weekday === 3)!;
    expect(dailyTwist(wed)).not.toBe('none');
    expect(dailyTwist(wed + 7)).not.toBe(dailyTwist(wed));
    const year = Array.from({ length: 52 }, (_, w) => dailyTwist(wed + 7 * w));
    expect(year.filter((_, w) => w % 2 === (year[0] === 'crosses' ? 0 : 1)).every((t) => t === 'crosses')).toBe(true);
    expect(year.filter((t) => t === 'dark').length).toBeGreaterThan(8);
    expect(year.filter((t) => t === 'nocross').length).toBeGreaterThan(8);
    for (let d = wed + 1; d < wed + 7; d++) expect(dailyTwist(d)).toBe('none');
    const lvl = dailyLevel(wed);
    expect(lvl.daily.twist).toBe(dailyTwist(wed));
    expect(lvl.daily.label).toMatch(/No crosses|Lights out|Crosses first/);
  });
});

describe('Clear board (replaces Restart)', () => {
  const level = { ...LEVELS[2], boss: false };
  const empties = level.colors.map((_, c) => c).filter((c) => !level.creatures.includes(c));

  it('takes off every X as one undo step and keeps found aliens, misses and the clock', () => {
    let t = 0;
    const st = new PuzzleState(level, () => t);
    expect(st.reveal(level.creatures[0])).toBe('found');
    expect(st.reveal(empties[0])).toBe('empty');
    for (const c of empties.slice(1, 6)) st.toggleMark(c);
    t = 9000;
    expect(st.clearMarks()).toEqual(empties.slice(1, 6));
    expect(st.marks.some(Boolean)).toBe(false);
    expect(st.found.has(level.creatures[0])).toBe(true);
    expect(st.missCount).toBe(1);
    expect(st.startedAt).toBe(0);
    expect(st.undo()).toEqual(empties.slice(1, 6));
    expect(empties.slice(1, 6).every((c) => st.marks[c])).toBe(true);
    expect(st.clearMarks().length).toBe(5);
    expect(st.clearMarks()).toEqual([]);
  });

  it('keeps refused X misses', () => {
    const st = new PuzzleState(level, () => 0, 'crosses');
    st.toggleMark(level.creatures[0]);
    st.toggleMark(empties[0]);
    st.clearMarks();
    expect(st.missCount).toBe(1);
    st.toggleMark(level.creatures[0]);
    expect(st.missCount).toBe(1);
  });

  it('under Crosses first, the board still completes after a clear and re-cross', () => {
    const st = new PuzzleState(level, () => 0, 'crosses');
    for (const c of empties.slice(0, -1)) st.toggleMark(c);
    st.clearMarks();
    expect(st.allCrossed).toBe(false);
    for (const c of empties) st.toggleMark(c);
    expect(st.allCrossed).toBe(true);
    st.revealAll();
    expect(st.complete).toBe(true);
  });

  it('does nothing once the attempt is over', () => {
    const st = new PuzzleState(level, () => 0, 'crosses');
    st.toggleMark(empties[0]);
    for (const c of level.creatures.slice(0, 3)) st.toggleMark(c);
    expect(st.over).toBe(true);
    expect(st.clearMarks()).toEqual([]);
  });
});

describe('replay stars', () => {
  it('par times grow with board size and grade', () => {
    expect(parMs(6, 1)).toBeLessThan(parMs(9, 3));
    expect(parMs(10, 5)).toBeGreaterThan(parMs(10, 4));
    expect(parMs(9, 4) % 5000).toBe(0);
  });

  it('keeps the best stars per level and says which are new', () => {
    const b = new StarBook(mem());
    const par = parMs(9, 4);
    expect(b.record(250, 9, 4, { ms: par + 1000, misses: 2 })).toEqual(['clear']);
    expect(starCount(b.get(250))).toBe(1);
    expect(b.record(250, 9, 4, { ms: par - 1000, misses: 1 })).toEqual(['fast']);
    expect(b.record(250, 9, 4, { ms: par * 2, misses: 0 })).toEqual(['clean']);
    expect(b.record(250, 9, 4, { ms: par * 2, misses: 0 })).toEqual([]);
    expect(starCount(b.get(250))).toBe(3);
    expect(b.get(250)!.bestMs).toBe(par - 1000);
    expect(b.total()).toBe(3);
    expect(b.total(1, 200)).toBe(0);
  });

  it('survives a relaunch', () => {
    const store = mem();
    new StarBook(store).record(12, 7, 2, { ms: 1000, misses: 0 });
    expect(starCount(new StarBook(store).get(12))).toBe(3);
  });

  it('keeps each star in its own place, with a fourth place on challenge levels', () => {
    const store = mem();
    const b = new StarBook(store);
    const shown = (level: number, challenge = false) => starSlots(new StarBook(store).get(level), challenge).map((x) => (x.on ? '★' : '☆')).join('');
    b.record(20, 9, 4, { ms: 1000, misses: 1 }); // a miss leaves its gap in the middle
    expect(shown(20)).toBe('★☆★');
    b.record(604, 9, 4, { ms: parMs(9, 4) * 2, misses: 3 }, true); // slow, with misses, but took the challenge
    expect(shown(604, true)).toBe('★☆☆★');
    b.record(605, 9, 4, { ms: 1000, misses: 0 }); // three stars played normally: the challenge place stays open
    expect(shown(605, true)).toBe('★★★☆');
    expect(shown(1)).toBe('☆☆☆');
    expect(shown(606, true)).toBe('☆☆☆☆');
  });
});

describe('planets', () => {
  it('twenty-eight planets of fifty levels cover all 1400 levels', () => {
    expect(PLANETS).toHaveLength(28);
    expect(PLANETS.length * LEVELS_PER_PLANET).toBe(1400);
    expect(new Set(PLANETS.map((p) => p.name)).size).toBe(28);
    expect(new Set(PLANETS.map((p) => p.scene.motif)).size).toBe(28);
    expect(planetForLevel(1)).toBe(0);
    expect(planetForLevel(50)).toBe(0);
    expect(planetForLevel(51)).toBe(1);
    expect(planetForLevel(301)).toBe(6);
    expect(planetForLevel(600)).toBe(11);
    expect(planetForLevel(601)).toBe(12);
    expect(planetForLevel(1000)).toBe(19);
    expect(planetForLevel(1001)).toBe(20);
    expect(planetForLevel(1400)).toBe(27);
    expect(planetRange(6)).toEqual({ first: 301, last: 350 });
    expect(planetRange(19)).toEqual({ first: 951, last: 1000 });
  });

  it('shows each arrival card once, never for the first planet, and also for the planet a player is already on', () => {
    const log = new PlanetLog(mem());
    expect(log.arrival(1)).toBeNull();
    expect(log.arrival(250)).toBe(4);
    log.markSeen(4);
    expect(log.arrival(250)).toBeNull();
    expect(log.arrival(251)).toBe(5);
  });

  it("keeps every planet loop in the game's key (A minor / C major notes only)", () => {
    const inKey = new Set([0, 2, 4, 5, 7, 9, 11]); // C D E F G A B
    for (const p of PLANETS) for (const ch of p.music.chords) for (const m of ch) expect(inKey.has(m % 12), `${p.name} ${m}`).toBe(true);
  });
});

describe('calm music', () => {
  it('breathes slowly on every planet, with chimes slower, lower and quieter than the raw theme, still in key', () => {
    for (const { name, music } of PLANETS) {
      const m = calmTheme(music);
      expect(m.bar, name).toBeGreaterThanOrEqual(10);
      expect(m.bar, name).toBeLessThanOrEqual(13);
      expect(m.sparkleGap, name).toBeGreaterThan(music.sparkleGap * 2);
      expect(music.sparkle - m.sparkle, name).toBe(12);
      expect(m.trem ?? 0, name).toBeLessThanOrEqual(0.3);
      expect(m.chords).toBe(music.chords);
      if (!m.arp) continue;
      expect(m.arp.step, name).toBeGreaterThanOrEqual(0.6);
      expect(m.arp.octave, name).toBeLessThanOrEqual(1);
      expect(m.arp.gain, name).toBeLessThan(music.arp!.gain);
      expect(m.arp.voice).toBe(music.arp!.voice);
    }
  });
});

describe('weekend set', () => {
  it('is on Saturday and Sunday only', () => {
    const sat = dayOf(2026, 12, 12);
    expect(dayDate(sat).weekday).toBe(6);
    expect(weekendOf(sat)).toBe(sat);
    expect(weekendOf(sat + 1)).toBe(sat);
    for (let d = sat + 2; d < sat + 7; d++) expect(weekendOf(d)).toBeNull();
    expect(daysToWeekend(sat + 2)).toBe(5);
  });

  it('holds a shaped board and two square boards, different every weekend for a year, none from the campaign or Daily', () => {
    const sat = dayOf(2026, 12, 12);
    const campaign = new Set([...LEVELS.map((l) => canonicalKey(l.colors)), ...[...SAMPLE, ...EARLY, ...DEEP, ...SUMMIT, ...PLATEAU, ...SHAPED, ...DAILY_POOL].map((r) => canonicalKey(parseColorArt(r.art)))]);
    const ids = new Set<string>();
    const outlines = new Set<string>();
    for (let w = 0; w < 52; w++) {
      const recs = weekendRecords(sat + 7 * w);
      outlines.add(shapeOf(parseColorArt(recs[0].art)));
      if (w % 5 === 4) { expect([...outlines].sort()).toEqual(['cross', 'diamond', 'face', 'heart', 'ring']); outlines.clear(); }
      expect(shapeOf(parseColorArt(recs[1].art))).toBe('square');
      for (const r of recs) { ids.add(r.id); expect(campaign.has(canonicalKey(parseColorArt(r.art))), r.id).toBe(false); }
      const l = weekendLevel(sat + 7 * w, 2);
      expect(l.weekend.twist).toBe('crosses');
      expect(weekendLevel(sat + 7 * w, 1).weekend.twist).toBe(weekendSlots(sat)[1].twist === 'dark' === (w % 2 === 0) ? 'dark' : 'nocross');
      expect(new Set(recs.map((r) => r.id)).size).toBe(3);
    }
    // The shaped and Crosses first boards last a year; the middle challenge comes round again after about seven months.
    expect(ids.size).toBeGreaterThan(52 * 2 + 25);
  });

  it('every weekend board passes the validator', () => {
    for (const r of WEEKEND_POOL) expect(validateRecord(r), r.id).toEqual([]);
  }, 120000);

  it('brings the visitor once, when all three are cleared, and starts fresh next weekend', () => {
    const p = new WeekendProgress(mem());
    const sat = dayOf(2026, 12, 12);
    expect(p.clear(sat, 0)).toBe(false);
    expect(p.clear(sat, 2)).toBe(false);
    expect(p.count(sat)).toBe(2);
    expect(p.clear(sat, 1)).toBe(true);
    expect(p.clear(sat, 1)).toBe(false);
    expect(p.visitorCame(sat)).toBe(true);
    expect(p.count(sat + 7)).toBe(0);
    expect(p.clear(sat + 7, 0)).toBe(false);
    expect(p.visitorCame(sat)).toBe(false);
    expect(visitorFor(sat + 7)).not.toBe(visitorFor(sat));
  });
});

describe('aliens', () => {
  it('has twelve weekend visitors, named apart from every species', () => {
    expect(VISITORS).toHaveLength(12);
    const names = new Set([...SPECIES, ...VISITORS].map((s) => s.name));
    expect(names.size).toBe(SPECIES.length + VISITORS.length);
  });

  it('shiny aliens are rare, keep their shape and turn gold (lavender for gold species)', () => {
    expect(SHINY_CHANCE).toBeLessThanOrEqual(1 / 50);
    const s = shinyLook(SPECIES[30].look);
    expect(s.shiny).toBe(true);
    expect(s.antenna).toBe(SPECIES[30].look!.antenna);
    expect(s.body[1]).toBe('#FFE08A');
    const gold = SPECIES.find((x) => x.name === 'Sol')!;
    expect(shinyLook(gold.look).body[1]).not.toBe('#FFE08A');
    expect(shinyLook(undefined).shiny).toBe(true);
  });

  it('counts shinies and visitors in the collection, and keeps old saves', () => {
    const store = mem();
    store.setItem('crystalien.collection.v1', JSON.stringify({ found: [4, 2] }));
    const c = new Collection(store);
    c.add(1, true); c.addVisitor(3);
    const again = new Collection(store);
    expect(again.count(0)).toBe(4);
    expect(again.count(1)).toBe(3);
    expect(again.shinyCount(1)).toBe(1);
    expect(again.shinyTotal).toBe(1);
    expect(again.visitorCount(3)).toBe(1);
  });
});

describe('shaped record helpers', () => {
  it('a shaped board round-trips through makeRecord', () => {
    const r = SHAPED[0];
    const again = makeRecord(parseColorArt(r.art), r.seed);
    expect(again?.id).toBe(r.id);
    expect(again?.solution).toEqual(r.solution);
  });
});
