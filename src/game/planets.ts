// Planets (Chris, 2026-12-13): the campaign is a map of twelve planets, fifty levels each. Every planet has its own
// sky color, board accent and music, and a card welcomes the player when they arrive. Five species of alien live on
// each planet (one per block of ten levels, see collection.ts). No DOM here, so it is unit tested.

/** How a planet's music differs: its chord loop, pace, pad voice and how often crystal sparkles fall. */
export interface MusicTheme {
  /** Chord loop, MIDI notes, low and wide. All in A minor / C major, so the chimes never clash. */
  chords: number[][];
  /** Seconds per chord. */
  bar: number;
  /** Pad oscillator. */
  wave: OscillatorType;
  /** Lowest sparkle note (MIDI, on the A-minor pentatonic) and seconds between sparkles, on average. */
  sparkle: number;
  sparkleGap: number;
  /** A slow pulse on the root under the pad (0 = none). */
  pulse: number;
  /** The planet's signature voice, percussion, tremolo and drone (see src/platform/audio.ts). */
  arp?: { step: number; pattern: 'up' | 'updown' | 'random' | 'bass'; voice: 'pluck' | 'bell' | 'marimba' | 'glass'; octave: number; gain: number };
  beat?: 'shaker' | 'drum' | 'tick' | 'bubbles';
  trem?: number;
  drone?: boolean;
}

export interface Planet {
  name: string;
  /** One line for the arrival card. */
  tagline: string;
  /** Sky glow behind the board, and the board's corner strips. */
  sky: string;
  accent: string;
  music: MusicTheme;
  /** The scene behind the board (src/render/planetSky.ts): what drifts in the sky and the planet on the horizon. */
  scene: Scene;
}

/** What moves in a planet's sky. */
export type Motif = 'stars' | 'glints' | 'embers' | 'snow' | 'leaves' | 'gold' | 'bubbles' | 'fireflies' | 'sand' | 'nebula' | 'aurora' | 'starfield';

export interface Scene {
  motif: Motif;
  /** Top of the sky (brighter than `sky`) and the planet's surface on the horizon. */
  top: string;
  ground: string;
  /** Particle color. */
  mote: string;
  /** Rings on the horizon planet; extra suns or moons in the sky. */
  rings?: boolean;
  suns?: number;
}

export const LEVELS_PER_PLANET = 50;

const AM9 = [45, 52, 59, 60, 64], FMAJ7 = [41, 48, 52, 57, 64], CMAJ7 = [48, 55, 59, 64, 67], G6SUS = [43, 50, 55, 60, 64];
const DM9 = [38, 45, 52, 53, 60], EM7 = [40, 47, 50, 55, 59], FLYD = [41, 48, 55, 59, 64], AMADD = [45, 52, 57, 59, 64];

export const PLANETS: Planet[] = [
  { name: 'Pebblon', tagline: 'Home rock. Where every crystal hunter starts.', sky: '#13202F', accent: '#59DDEB',
    music: { chords: [AM9, FMAJ7, CMAJ7, G6SUS], bar: 9, wave: 'sawtooth', sparkle: 81, sparkleGap: 3.2, pulse: 0 }, scene: { motif: 'stars', top: '#1D3550', ground: '#3B4C5E', mote: '#CFEFFF' } },
  { name: 'Glimmora', tagline: 'A violet world that hums at night.', sky: '#1E1734', accent: '#B79BFF',
    music: { chords: [FMAJ7, AM9, DM9, CMAJ7], bar: 10, wave: 'triangle', sparkle: 84, sparkleGap: 2.8, pulse: 0, arp: { step: 0.32, pattern: 'updown', voice: 'bell', octave: 1, gain: 0.035 }, trem: 5 }, scene: { motif: 'glints', top: '#3A2468', ground: '#5B3F9A', mote: '#D9C7FF', rings: true } },
  { name: 'Ashfall', tagline: 'Warm stones and slow orange sunsets.', sky: '#2A1A14', accent: '#FF9466',
    music: { chords: [AM9, DM9, EM7, AM9], bar: 8, wave: 'sawtooth', sparkle: 76, sparkleGap: 3.6, pulse: 0.03, arp: { step: 0.5, pattern: 'bass', voice: 'pluck', octave: 0, gain: 0.07 }, beat: 'drum', drone: true }, scene: { motif: 'embers', top: '#4F2617', ground: '#6E3420', mote: '#FFB066', suns: 1 } },
  { name: 'Frostmere', tagline: 'Ice crystals as far as the eye can see.', sky: '#122634', accent: '#A9E9F5',
    music: { chords: [CMAJ7, G6SUS, AMADD, FMAJ7], bar: 11, wave: 'sine', sparkle: 88, sparkleGap: 2.2, pulse: 0, arp: { step: 0.42, pattern: 'up', voice: 'glass', octave: 2, gain: 0.03 } }, scene: { motif: 'snow', top: '#1E4560', ground: '#9CCFE3', mote: '#F2FCFF' } },
  { name: 'Thornwick', tagline: 'Green, tangled and full of hiding places.', sky: '#132819', accent: '#8FD86A',
    music: { chords: [AM9, G6SUS, FLYD, EM7], bar: 9, wave: 'triangle', sparkle: 81, sparkleGap: 3, pulse: 0.025, arp: { step: 0.3, pattern: 'random', voice: 'marimba', octave: 1, gain: 0.08 }, beat: 'shaker' }, scene: { motif: 'leaves', top: '#1C4424', ground: '#2F6B35', mote: '#8FD86A' } },
  { name: 'Zenithra', tagline: 'The golden summit. The air is thin up here.', sky: '#2A2412', accent: '#FFD86B',
    music: { chords: [FLYD, CMAJ7, AMADD, G6SUS], bar: 10, wave: 'sawtooth', sparkle: 84, sparkleGap: 2.6, pulse: 0, arp: { step: 0.75, pattern: 'up', voice: 'bell', octave: 1, gain: 0.05 }, drone: true }, scene: { motif: 'gold', top: '#4E3F14', ground: '#9C7A2A', mote: '#FFE08A', suns: 1 } },
  { name: 'Coralis', tagline: 'A reef world. The crystals grow like coral here.', sky: '#0F2A33', accent: '#FF9C8A',
    music: { chords: [DM9, AM9, FMAJ7, EM7], bar: 9, wave: 'sine', sparkle: 81, sparkleGap: 2.4, pulse: 0.02, arp: { step: 0.36, pattern: 'random', voice: 'glass', octave: 1, gain: 0.03 }, beat: 'bubbles', trem: 3.2 }, scene: { motif: 'bubbles', top: '#0E4A5C', ground: '#E0736A', mote: '#BDF6FF' } },
  { name: 'Mossveil', tagline: 'A jungle under a green sky. Listen for rustling.', sky: '#16291A', accent: '#A8E36F',
    music: { chords: [AM9, EM7, FMAJ7, G6SUS], bar: 8, wave: 'triangle', sparkle: 76, sparkleGap: 3.4, pulse: 0.03, arp: { step: 0.28, pattern: 'random', voice: 'marimba', octave: 1, gain: 0.08 }, beat: 'tick' }, scene: { motif: 'fireflies', top: '#1C4A22', ground: '#3E7A2C', mote: '#E6FF7A' } },
  { name: 'Duneva', tagline: 'Twin suns, warm sand and buried crystals.', sky: '#2B2214', accent: '#FFC66B',
    music: { chords: [AMADD, DM9, AMADD, EM7], bar: 10, wave: 'sawtooth', sparkle: 79, sparkleGap: 3.8, pulse: 0.035, arp: { step: 0.4, pattern: 'bass', voice: 'pluck', octave: 1, gain: 0.06 }, beat: 'shaker', drone: true }, scene: { motif: 'sand', top: '#5A3E1A', ground: '#C99A55', mote: '#F5D49A', suns: 2 } },
  { name: 'Nebulon', tagline: 'Inside a nebula. Everything glows pink and blue.', sky: '#261633', accent: '#E39BF5',
    music: { chords: [FLYD, DM9, CMAJ7, AM9], bar: 12, wave: 'sine', sparkle: 86, sparkleGap: 2, pulse: 0, arp: { step: 0.6, pattern: 'random', voice: 'glass', octave: 1, gain: 0.035 }, trem: 0.4, drone: true }, scene: { motif: 'nebula', top: '#3F1C58', ground: '#7B4FA8', mote: '#FFC2F2', rings: true } },
  { name: 'Aurelis', tagline: 'Frozen seas under dancing lights.', sky: '#10272A', accent: '#8AF0C4',
    music: { chords: [CMAJ7, EM7, FMAJ7, G6SUS], bar: 11, wave: 'triangle', sparkle: 88, sparkleGap: 2.2, pulse: 0, arp: { step: 0.24, pattern: 'updown', voice: 'glass', octave: 2, gain: 0.02 }, trem: 6.5 }, scene: { motif: 'aurora', top: '#0E3A40', ground: '#BFE9F0', mote: '#8AF0C4' } },
  { name: 'Lumen Prime', tagline: 'The edge of the map, where starlight begins.', sky: '#1B1F38', accent: '#FFF0B3',
    music: { chords: [FMAJ7, G6SUS, AM9, CMAJ7], bar: 10, wave: 'sawtooth', sparkle: 84, sparkleGap: 2.4, pulse: 0.02, arp: { step: 0.25, pattern: 'up', voice: 'pluck', octave: 1, gain: 0.04 }, beat: 'tick', drone: true }, scene: { motif: 'starfield', top: '#25295A', ground: '#E8D9A0', mote: '#FFF6D0', rings: true } },
];

/** The planet of campaign level `number` (1-based). */
export function planetForLevel(number: number): number {
  return Math.min(PLANETS.length - 1, Math.max(0, Math.floor((number - 1) / LEVELS_PER_PLANET)));
}

/** First and last level of planet `p`. */
export const planetRange = (p: number) => ({ first: p * LEVELS_PER_PLANET + 1, last: (p + 1) * LEVELS_PER_PLANET });

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const PLANETS_KEY = 'crystalien.planets.v1';

/** Which planets' arrival cards the player has seen. */
export class PlanetLog {
  private seen = new Set<number>();
  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(PLANETS_KEY) ?? 'null');
      if (Array.isArray(s?.seen)) for (const p of s.seen) this.seen.add(Number(p));
    } catch { /* fresh */ }
  }
  /**
   * The arrival card to show when level `number` starts, or null. The first planet never gets one (the level 1
   * guide is the welcome); every other planet gets one the first time any of its levels starts, so a player who is
   * already deep in when this ships still meets the planet they're on.
   */
  arrival(number: number): number | null {
    const p = planetForLevel(number);
    if (p === 0 || this.seen.has(p)) return null;
    return p;
  }
  markSeen(p: number) {
    this.seen.add(p);
    try { this.store?.setItem(PLANETS_KEY, JSON.stringify({ seen: [...this.seen] })); } catch { /* private mode */ }
  }
}
