// Alien collection (Chris, 2026-12-08). Every ten levels a new species of alien hides under the crystals: levels
// 1–10 are Blips, 11–20 the next species, and so on, so clearing each boss (every 10th level) discovers the next one.
// Every alien the player finds is counted toward its species in the gallery. All designs are drawn in code from a
// few original traits (src/render/crystal.ts drawAlien). No DOM here, so it is unit tested.

import type { AlienLook } from '../render/crystal';

export interface Species { name: string; blurb: string; look?: AlienLook }

/** Thirty species, one per block of ten levels (300 levels). Species 0, Blip, is the original alien. */
export const SPECIES: Species[] = [
  { name: 'Blip', blurb: 'The first alien anyone found. Curious, friendly, always waving.' },
  { name: 'Zuzu', blurb: 'Two eyes, twice the curiosity.', look: { body: ['#E4F2FF', '#8FC4FF', '#3F72B8'], eyes: 2, antenna: 'bobble', tip: '#FFE48A' } },
  { name: 'Pip', blurb: 'Tiny horns, big heart.', look: { body: ['#FFE6F2', '#FF9CCB', '#B4497F'], eyes: 1, antenna: 'horns', tip: '#FFF3C4' } },
  { name: 'Orbo', blurb: 'Wide as a moon and just as calm.', look: { body: ['#FFF2D6', '#FFC86B', '#B27A1E'], eyes: 2, antenna: 'single', tip: '#7DF0FF', wide: 1.22 } },
  { name: 'Trill', blurb: 'Sees in three directions at once.', look: { body: ['#EEE4FF', '#B79BFF', '#6646B8'], eyes: 3, antenna: 'none' } },
  { name: 'Moss', blurb: 'Grows a little every time it naps.', look: { body: ['#E9FFD6', '#A6E07A', '#527F2E'], eyes: 2, antenna: 'curl', tip: '#FFB2D9', spots: true } },
  { name: 'Fizz', blurb: 'Hums when it is happy, which is always.', look: { body: ['#D9FFFB', '#6FE6DA', '#22877F'], eyes: 1, antenna: 'stalks', tip: '#FFFFFF' } },
  { name: 'Ember', blurb: 'Warm to the touch, warmer to friends.', look: { body: ['#FFE4D6', '#FF9466', '#B4472A'], eyes: 2, antenna: 'horns', tip: '#FFE48A', ears: true } },
  { name: 'Nim', blurb: 'Listens with its pointy ears.', look: { body: ['#F1F4F8', '#C3CCD8', '#6D7889'], eyes: 1, antenna: 'none', ears: true } },
  { name: 'Quark', blurb: 'Small, quick and impossible to pin down.', look: { body: ['#FFFBD6', '#F4E36B', '#9C8A1F'], eyes: 3, antenna: 'single', tip: '#FF8FB4' } },
  { name: 'Lumo', blurb: 'Glows softly in the dark.', look: { body: ['#E0FFF1', '#7BF0B9', '#2C9466'], eyes: 2, antenna: 'stalks', tip: '#FFF3C4', spots: true } },
  { name: 'Brix', blurb: 'Sturdy, square-ish and proud of it.', look: { body: ['#F4E7DD', '#C9A48A', '#7A5640'], eyes: 2, antenna: 'horns', tip: '#E8F7FF', wide: 1.18 } },
  { name: 'Vela', blurb: 'Sails between crystals on solar wind.', look: { body: ['#E6EEFF', '#9DB2FF', '#4A5DBF'], eyes: 1, antenna: 'curl', tip: '#7DF0FF', ears: true } },
  { name: 'Mochi', blurb: 'Soft, round and a little sleepy.', look: { body: ['#FFF0F4', '#FFC2D2', '#C1738A'], eyes: 2, antenna: 'none', wide: 1.25, blush: 'rgba(255,110,150,0.5)' } },
  { name: 'Zap', blurb: 'Crackles when it laughs.', look: { body: ['#F2FFD6', '#D6F25C', '#7D9420'], eyes: 3, antenna: 'bobble', tip: '#7DF0FF' } },
  { name: 'Coral', blurb: 'Collects shiny things from every crystal.', look: { body: ['#FFE9E2', '#FF8F7A', '#B4503F'], eyes: 1, antenna: 'stalks', tip: '#FFE48A', spots: true } },
  { name: 'Drift', blurb: 'Floats more than it walks.', look: { body: ['#E4FBFF', '#A9E9F5', '#4F9AAD'], eyes: 2, antenna: 'curl', tip: '#FFFFFF', ears: true } },
  { name: 'Onyx', blurb: 'Rare, dark and secretly very shy.', look: { body: ['#9BA3B5', '#4A5163', '#1E2230'], eyes: 1, antenna: 'horns', tip: '#B79BFF', blush: 'rgba(183,155,255,0.45)' } },
  { name: 'Prism', blurb: 'Every eye a different color of light.', look: { body: ['#F6E6FF', '#E0A6FF', '#8A4CB8'], eyes: 3, antenna: 'stalks', tip: '#7DF0FF', ears: true } },
  { name: 'Nova', blurb: 'The brightest of the crystal aliens, so far.', look: { body: ['#FFFFFF', '#FFE9A8', '#C79A2E'], eyes: 2, antenna: 'bobble', tip: '#FF8FB4', spots: true, ears: true } },
  // Levels 201–300 (the summit): ten more species, Chris 2026-12-08.
  { name: 'Glint', blurb: 'Catches the light and never lets it go.', look: { body: ['#E8FDFF', '#8FE3FF', '#2D7FA6'], eyes: 1, antenna: 'single', tip: '#FFFFFF', spots: true } },
  { name: 'Wisp', blurb: 'Half alien, half daydream.', look: { body: ['#F4F0FF', '#CFC2F5', '#7B6AAE'], eyes: 2, antenna: 'curl', tip: '#B2FFF0', blush: 'rgba(190,150,255,0.45)' } },
  { name: 'Pebble', blurb: 'Patient as a stone, twice as stubborn.', look: { body: ['#EFEDE8', '#B9B2A4', '#6B6457'], eyes: 2, antenna: 'none', wide: 1.2, spots: true } },
  { name: 'Halo', blurb: 'Wears its antenna like a tiny crown.', look: { body: ['#FFF8DE', '#FFE08A', '#B8902A'], eyes: 1, antenna: 'bobble', tip: '#FFFFFF', ears: true } },
  { name: 'Sprout', blurb: 'Plants a seed in every crystal it visits.', look: { body: ['#ECFFE0', '#9BE87A', '#3F8A2B'], eyes: 3, antenna: 'curl', tip: '#FFB2D9' } },
  { name: 'Tidal', blurb: 'Moves in waves, sleeps in pools.', look: { body: ['#DDF6FF', '#5CC8F0', '#1E6E99'], eyes: 2, antenna: 'stalks', tip: '#E8FFF9', wide: 1.15 } },
  { name: 'Flick', blurb: 'Blinks faster than you can see.', look: { body: ['#FFEEDD', '#FFB36B', '#B06420'], eyes: 3, antenna: 'horns', tip: '#7DF0FF', blush: 'rgba(255,140,90,0.45)' } },
  { name: 'Rumble', blurb: 'Big voice, gentle heart.', look: { body: ['#F3E3E8', '#C98A9E', '#7A3F52'], eyes: 2, antenna: 'horns', tip: '#FFE48A', wide: 1.28, ears: true } },
  { name: 'Aurora', blurb: 'Shimmers green, pink and blue by turns.', look: { body: ['#E8FFF6', '#9AF0D0', '#B05FC8'], eyes: 2, antenna: 'stalks', tip: '#FF8FD8', spots: true, ears: true } },
  { name: 'Zenith', blurb: 'Found only at the very top of the climb.', look: { body: ['#FFFFFF', '#D8E6FF', '#5B6FC8'], eyes: 3, antenna: 'bobble', tip: '#FFE48A', ears: true, blush: 'rgba(160,180,255,0.5)' } },
];

/** Levels per species. */
export const LEVELS_PER_SPECIES = 10;

/** The species hiding in campaign level `number` (1-based). */
export function speciesForLevel(number: number): number {
  return Math.min(SPECIES.length - 1, Math.max(0, Math.floor((number - 1) / LEVELS_PER_SPECIES)));
}

/** Species discovered after clearing up to level `maxLevel`: Blip, plus one per boss cleared. */
export function unlockedCount(maxLevel: number): number {
  return Math.min(SPECIES.length, 1 + Math.floor(Math.max(0, maxLevel) / LEVELS_PER_SPECIES));
}

/** The species a newly cleared level discovers (clearing level 10 discovers species 1), or null. */
export function unlockedBy(levelNumber: number, previousMax: number): number | null {
  if (levelNumber <= previousMax || levelNumber % LEVELS_PER_SPECIES !== 0) return null;
  const k = levelNumber / LEVELS_PER_SPECIES;
  return k < SPECIES.length ? k : null;
}

/** The next species to discover after clearing up to level `maxLevel`: clear its boss level (`level`), and `done` of
 *  the `of` levels leading up to it are already cleared. Null once every species is found. */
export function nextUnlock(maxLevel: number): { species: number; level: number; done: number; of: number } | null {
  const k = unlockedCount(maxLevel);
  if (k >= SPECIES.length) return null;
  const level = k * LEVELS_PER_SPECIES;
  return { species: k, level, done: Math.max(0, Math.min(LEVELS_PER_SPECIES, maxLevel - (level - LEVELS_PER_SPECIES))), of: LEVELS_PER_SPECIES };
}

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const COLLECTION_KEY = 'crystalien.collection.v1';

/** Aliens found per species, saved on the device. */
export class Collection {
  private found: number[] = [];

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(COLLECTION_KEY) ?? 'null');
      if (Array.isArray(s?.found)) this.found = s.found.map((x: unknown) => Math.max(0, Number(x) | 0));
    } catch { /* fresh */ }
  }

  add(species: number) {
    this.found[species] = (this.found[species] ?? 0) + 1;
    try { this.store?.setItem(COLLECTION_KEY, JSON.stringify({ found: this.found })); } catch { /* private mode */ }
  }

  count(species: number) { return this.found[species] ?? 0; }
  get total() { return this.found.reduce((a, b) => a + (b ?? 0), 0); }
}
