// Alien collection (Chris, 2026-12-08). Every ten levels a new species of alien hides under the crystals: levels
// 1–10 are Blips, 11–20 the next species, and so on, so clearing each boss (every 10th level) discovers the next one.
// Every alien the player finds is counted toward its species in the gallery. All designs are drawn in code from a
// few original traits (src/render/crystal.ts drawAlien). No DOM here, so it is unit tested.

import type { AlienLook } from '../render/crystal';

export interface Species { name: string; blurb: string; look?: AlienLook }

/** Sixty species, one per block of ten levels (600 levels). Species 0, Blip, is the original alien. */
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
  // Levels 301–600 (Chris 2026-12-13): thirty more, five per planet, with new head-tops (leaf, star, halo, crest,
  // feelers, trio) and extras (stripes, freckles, a forehead crystal, a fang or a tongue) so they look new.
  // Planet Coralis, 301–350: the reef.
  { name: 'Splish', blurb: 'Blows bubbles when it giggles.', look: { body: ['#E2FBFF', '#7FDDF2', '#2A8AA6'], eyes: 2, antenna: 'feelers', tip: '#FFFFFF', freckles: true, mouth: 'tongue' } },
  { name: 'Kelp', blurb: 'Sways with every current, even on land.', look: { body: ['#E6FFE9', '#7CD99A', '#2F7F4E'], eyes: 1, antenna: 'leaf', tip: '#B9F27A', stripes: true } },
  { name: 'Nautli', blurb: 'Carries a little spiral of the sea on its head.', look: { body: ['#FFF1E4', '#FFB98A', '#B5603A'], eyes: 2, antenna: 'curl', tip: '#FFFFFF', stripes: true, mouth: 'fang' } },
  { name: 'Pearl', blurb: 'Shy, shiny and worth the wait.', look: { body: ['#FFFFFF', '#E9E4F7', '#8B84B0'], eyes: 1, antenna: 'halo', tip: '#FFF4D6', gem: '#FFD6EC', blush: 'rgba(255,170,210,0.5)' } },
  { name: 'Finn', blurb: 'Swims through crystal like it is water.', look: { body: ['#E3F0FF', '#86AEF5', '#3554A8'], eyes: 2, antenna: 'crest', tip: '#7DF0FF', wide: 1.15 } },
  // Planet Mossveil, 351–400: the jungle.
  { name: 'Fern', blurb: 'Unfurls a little more each morning.', look: { body: ['#FBFFE0', '#D6E86B', '#7C8A22'], eyes: 3, antenna: 'leaf', tip: '#5FCF6B', wide: 1.18, freckles: true, mouth: 'tongue' } },
  { name: 'Bramble', blurb: 'Prickly outside, soft as moss inside.', look: { body: ['#F3E8F5', '#B98AC4', '#5E3A6E'], eyes: 3, antenna: 'crest', tip: '#A8E36F', mouth: 'fang' } },
  { name: 'Truffle', blurb: 'Smells adventure from three crystals away.', look: { body: ['#F2E6DA', '#B88D68', '#6A4A2F'], eyes: 2, antenna: 'none', wide: 1.24, freckles: true, mouth: 'tongue', ears: true } },
  { name: 'Petal', blurb: 'Blooms bright the moment you find it.', look: { body: ['#FFEFF6', '#FF9FCB', '#B84A7E'], eyes: 1, antenna: 'star', tip: '#FFE48A', blush: 'rgba(255,120,170,0.5)' } },
  { name: 'Thistle', blurb: 'Keeps watch with its three bright eyes.', look: { body: ['#EEE9FF', '#A99CF0', '#4F43A0'], eyes: 3, antenna: 'trio', tip: '#E4FF8A', stripes: true } },
  // Planet Duneva, 401–450: the desert.
  { name: 'Mirage', blurb: 'Now you see it, now you crossed it out.', look: { body: ['#FFF7E0', '#FFD98A', '#B88A2E'], eyes: 2, antenna: 'feelers', tip: '#FF9C6B', stripes: true } },
  { name: 'Pricklet', blurb: 'Hugs carefully.', look: { body: ['#E4FFF6', '#6FD6B0', '#26806A'], eyes: 1, antenna: 'crest', tip: '#FFB2D9', spots: true } },
  { name: 'Scorch', blurb: 'Naps on the hottest crystal it can find.', look: { body: ['#FFE6DC', '#FF8A5C', '#A83D1E'], eyes: 2, antenna: 'horns', tip: '#FFE48A', gem: '#FFE48A', mouth: 'fang' } },
  { name: 'Dusty', blurb: 'Leaves tiny footprints everywhere.', look: { body: ['#F4EEE6', '#CDB89C', '#7D6A50'], eyes: 2, antenna: 'trio', tip: '#7DF0FF', wide: 1.18, ears: true, mouth: 'tongue' } },
  { name: 'Sol', blurb: 'Rises with the twin suns of Duneva.', look: { body: ['#FFFBE0', '#FFE36B', '#C48A12'], eyes: 1, antenna: 'star', tip: '#FFFFFF', blush: 'rgba(255,170,80,0.5)' } },
  // Planet Nebulon, 451–500: the nebula.
  { name: 'Wobble', blurb: 'Made mostly of cosmic jelly.', look: { body: ['#FBE8FF', '#E39BF5', '#8A3AA6'], eyes: 3, antenna: 'feelers', tip: '#7DF0FF', wide: 1.2, mouth: 'tongue' } },
  { name: 'Quasar', blurb: 'Beams light out of both antennae.', look: { body: ['#E6F0FF', '#8FB0FF', '#3446B0'], eyes: 1, antenna: 'trio', tip: '#FFFFFF', gem: '#7DF0FF' } },
  { name: 'Plume', blurb: 'Trails stardust wherever it floats.', look: { body: ['#FFE9F1', '#FF9BBE', '#A83A66'], eyes: 2, antenna: 'leaf', tip: '#FFD6F5', stripes: true, freckles: true } },
  { name: 'Vortex', blurb: 'Spins until it gets dizzy, then spins back.', look: { body: ['#E2FFF8', '#5FE3C8', '#1E7A6A'], eyes: 2, antenna: 'halo', tip: '#FF8FD8', stripes: true, mouth: 'fang' } },
  { name: 'Umbra', blurb: 'Lives in the shadow of a star, and likes it.', look: { body: ['#A9A3C2', '#544B78', '#221C3A'], eyes: 2, antenna: 'star', tip: '#FFE48A', gem: '#B79BFF', blush: 'rgba(183,155,255,0.45)' } },
  // Planet Aurelis, 501–550: the ice lights.
  { name: 'Glacier', blurb: 'Very old, very slow, very wise.', look: { body: ['#F2FCFF', '#BFE9F7', '#5A9EB8'], eyes: 1, antenna: 'crest', tip: '#FFFFFF', wide: 1.26, freckles: true } },
  { name: 'Borea', blurb: 'Brings the northern wind wherever it goes.', look: { body: ['#E8FFF4', '#8AF0C4', '#2A8F6A'], eyes: 2, antenna: 'feelers', tip: '#D6B2FF', gem: '#D6B2FF' } },
  { name: 'Flurry', blurb: 'Never the same shape twice.', look: { body: ['#FFFFFF', '#DCE8FF', '#7A8FC4'], eyes: 3, antenna: 'star', tip: '#BDF7FF', mouth: 'tongue' } },
  { name: 'Ripple', blurb: 'Glows in waves of green and violet.', look: { body: ['#F0EBFF', '#B6A2FF', '#2F9F86'], eyes: 2, antenna: 'trio', tip: '#8AF0C4', stripes: true, ears: true } },
  { name: 'Polaris', blurb: 'Always points the way home.', look: { body: ['#FFFBEA', '#FFF0B3', '#9C8A4A'], eyes: 1, antenna: 'halo', tip: '#BDF7FF', gem: '#7DF0FF', ears: true } },
  // Planet Lumen Prime, 551–600: the starlight at the end of the map.
  { name: 'Lux', blurb: 'Lights up any crystal it sits in.', look: { body: ['#FFFFF2', '#FFF5B8', '#C9A93A'], eyes: 2, antenna: 'star', tip: '#FFFFFF', freckles: true, blush: 'rgba(255,200,120,0.5)' } },
  { name: 'Orbit', blurb: 'Has its own tiny moon.', look: { body: ['#E9EEFF', '#A8B6FF', '#4855B8'], eyes: 1, antenna: 'halo', tip: '#FFE48A', wide: 1.16, mouth: 'fang' } },
  { name: 'Comet', blurb: 'Always in a hurry, always smiling.', look: { body: ['#E4FFFF', '#7DF0FF', '#2A8EA6'], eyes: 2, antenna: 'feelers', tip: '#FFFFFF', stripes: true, mouth: 'tongue' } },
  { name: 'Radiant', blurb: 'Wears a crown of light and a crystal heart.', look: { body: ['#FFF0FA', '#FFB8E6', '#A8488A'], eyes: 3, antenna: 'crest', tip: '#FFE48A', gem: '#FFFFFF', ears: true } },
  { name: 'Infinity', blurb: 'The last alien on the map. Or is it?', look: { body: ['#FFFFFF', '#E6E0FF', '#6A5AD0'], eyes: 3, antenna: 'trio', tip: '#FFE48A', gem: '#7DF0FF', stripes: true, ears: true, blush: 'rgba(200,180,255,0.5)' } },
];

// ---- Shiny variants (Chris, 2026-12-13): now and then a found alien is a rare shiny one. ----

/** Chance that a found alien is shiny. Rare: about one board in ten has one. */
export const SHINY_CHANCE = 1 / 80;

const hueOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.08) return -1; // grey or white: no real hue
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

/** A species' shiny look: the same shape in gold with a sheen and twinkles (lavender for species already gold). */
export function shinyLook(look: AlienLook | undefined): AlienLook {
  const base: AlienLook = look ?? { body: ['#D8FFE2', '#9FE7B4', '#4E9E71'], eyes: 1, antenna: 'bobble' };
  const h = hueOf(base.body[1]);
  const goldAlready = h >= 35 && h <= 62;
  const body: [string, string, string] = goldAlready ? ['#FFFFFF', '#E3D4FF', '#7F5FD0'] : ['#FFFFFF', '#FFE08A', '#C9861E'];
  return { ...base, body, shiny: true, blush: 'rgba(255,150,190,0.5)' };
}

/**
 * Weekend visitors (Chris, 2026-12-13): one-off aliens that only come for a weekend. Clear that weekend's challenge
 * set to add its visitor to the gallery. They take turns, one per weekend.
 */
export const VISITORS: Species[] = [
  { name: 'Ziggy', blurb: 'Zigzags in, zigzags out. Only here for the weekend.', look: { body: ['#FFF4E0', '#FFB84D', '#B86A12'], eyes: 2, antenna: 'star', tip: '#7DF0FF', stripes: true, mouth: 'tongue', gem: '#7DF0FF' } },
  { name: 'Noodle', blurb: 'Long antennae, longer stories.', look: { body: ['#F0FFE6', '#B2F06B', '#5A9A22'], eyes: 1, antenna: 'feelers', tip: '#FF8FD8', wide: 1.2, freckles: true, gem: '#FF8FD8' } },
  { name: 'Bloop', blurb: 'Says "bloop" and nothing else. Very wise.', look: { body: ['#E6F6FF', '#7FC8FF', '#2A6FB8'], eyes: 3, antenna: 'halo', tip: '#FFE48A', mouth: 'tongue', gem: '#FFE48A' } },
  { name: 'Wink', blurb: 'Knows a secret about every board.', look: { body: ['#FFEAF7', '#FF8FCF', '#A83A7E'], eyes: 1, antenna: 'leaf', tip: '#B2FFF0', blush: 'rgba(255,120,180,0.6)', gem: '#B2FFF0' } },
  { name: 'Sprocket', blurb: 'Built itself out of spare crystal parts.', look: { body: ['#EEF1F5', '#AEB8C6', '#56606E'], eyes: 2, antenna: 'trio', tip: '#FFB547', stripes: true, gem: '#FFB547', ears: true } },
  { name: 'Mango', blurb: 'Sweet, sunny and always on holiday.', look: { body: ['#FFF6DC', '#FFC94D', '#D0631E'], eyes: 2, antenna: 'leaf', tip: '#6FD66B', wide: 1.18, mouth: 'tongue', gem: '#6FD66B' } },
  { name: 'Pogo', blurb: 'Bounces from board to board.', look: { body: ['#E8FFFB', '#6FF0DA', '#1E8F7E'], eyes: 2, antenna: 'bobble', tip: '#FF8FB4', freckles: true, mouth: 'fang', gem: '#FF8FB4' } },
  { name: 'Jinx', blurb: 'Swaps colors when no one is looking.', look: { body: ['#F2E8FF', '#B98AFF', '#2FA6A0'], eyes: 3, antenna: 'crest', tip: '#FFE48A', stripes: true, gem: '#FFE48A' } },
  { name: 'Ollie', blurb: 'Rolls everywhere. Has never walked.', look: { body: ['#FFEDE6', '#FF9F85', '#B4503F'], eyes: 1, antenna: 'none', wide: 1.3, freckles: true, ears: true, gem: '#FFFFFF' } },
  { name: 'Pixel', blurb: 'A little blocky, a lot of fun.', look: { body: ['#E6FFE9', '#5CE07A', '#1E7A35'], eyes: 2, antenna: 'single', tip: '#FFFFFF', stripes: true, mouth: 'fang', gem: '#FFFFFF' } },
  { name: 'Tango', blurb: 'Dances when it finds a friend.', look: { body: ['#FFE6EC', '#FF7A9C', '#A82A4E'], eyes: 2, antenna: 'curl', tip: '#FFE48A', blush: 'rgba(255,200,120,0.55)', gem: '#FFE48A', ears: true } },
  { name: 'Cosmo', blurb: 'Has visited every planet on the map. Twice.', look: { body: ['#EDF0FF', '#9FA8FF', '#3E3A9C'], eyes: 3, antenna: 'star', tip: '#FFE48A', freckles: true, gem: '#7DF0FF', ears: true } },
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
  private shinies: number[] = [];
  private visitors: number[] = [];

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(COLLECTION_KEY) ?? 'null');
      const nums = (a: unknown) => (Array.isArray(a) ? a.map((x: unknown) => Math.max(0, Number(x) | 0)) : []);
      this.found = nums(s?.found);
      this.shinies = nums(s?.shiny);
      this.visitors = nums(s?.visitors);
    } catch { /* fresh */ }
  }

  add(species: number, shiny = false) {
    this.found[species] = (this.found[species] ?? 0) + 1;
    if (shiny) this.shinies[species] = (this.shinies[species] ?? 0) + 1;
    this.save();
  }

  /** A weekend visitor joins the collection (one per weekend set cleared). */
  addVisitor(v: number) {
    this.visitors[v] = (this.visitors[v] ?? 0) + 1;
    this.save();
  }

  private save() {
    try { this.store?.setItem(COLLECTION_KEY, JSON.stringify({ found: this.found, shiny: this.shinies, visitors: this.visitors })); } catch { /* private mode */ }
  }

  count(species: number) { return this.found[species] ?? 0; }
  shinyCount(species: number) { return this.shinies[species] ?? 0; }
  visitorCount(v: number) { return this.visitors[v] ?? 0; }
  get shinyTotal() { return this.shinies.reduce((a, b) => a + (b ?? 0), 0); }
  get total() { return this.found.reduce((a, b) => a + (b ?? 0), 0); }
}
