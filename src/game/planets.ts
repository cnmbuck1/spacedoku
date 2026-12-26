// Planets (Chris, 2026-12-13): the campaign is a map of planets, fifty levels each (twelve to level 600, twenty to
// level 1000 since 2026-12-19, twenty-eight to level 1400 since 2026-12-26). Every planet has its own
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
  arp?: { step: number; pattern: 'up' | 'updown' | 'random' | 'bass'; voice: 'pluck' | 'bell' | 'marimba' | 'glass' | 'chip'; octave: number; gain: number };
  beat?: 'shaker' | 'drum' | 'tick' | 'bubbles' | 'clock';
  trem?: number;
  drone?: boolean;
}

/**
 * The calm mix every planet plays through (Chris, 2026-12-26: bells too far forward, wants something more settling).
 * A chord lasts 10 to 13 seconds, about the pace of a slow breath; the pattern voice and sparkles are slower, lower and
 * quieter, and the fast shimmer becomes a slow sway over a low, steady hum. Each planet keeps its own chords, voice and percussion.
 */
export function calmTheme(t: MusicTheme): MusicTheme {
  const ringing = t.arp && (t.arp.voice === 'bell' || t.arp.voice === 'glass');
  return {
    ...t,
    bar: Math.min(13, Math.max(10, t.bar + 1.5)),
    sparkle: t.sparkle - 12,
    sparkleGap: t.sparkleGap * 2.4,
    pulse: t.pulse * 0.7,
    drone: true,
    trem: t.trem ? Math.min(0.3, t.trem) : t.trem,
    arp: t.arp && {
      ...t.arp,
      step: Math.max(ringing ? 1 : 0.6, t.arp.step * (ringing ? 2 : 1.7)),
      octave: Math.min(1, t.arp.octave),
      gain: t.arp.gain * (ringing ? 0.5 : 0.6),
    },
  };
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
export type Motif = 'stars' | 'glints' | 'embers' | 'snow' | 'leaves' | 'gold' | 'bubbles' | 'fireflies' | 'sand' | 'nebula' | 'aurora' | 'starfield'
  // Levels 601–1000 (Chris, 2026-12-19): a new kind of sky for each of the eight new planets.
  | 'rain' | 'prisms' | 'ash' | 'spores' | 'comets' | 'petals' | 'vortex' | 'shards'
  // Levels 1001–1400 (Chris, 2026-12-26): eight more, for the galaxy past the homeworld.
  | 'sprinkles' | 'gears' | 'notes' | 'lightning' | 'lanterns' | 'pixels' | 'ghosts' | 'pulsar';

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
  { name: 'Lumen Prime', tagline: 'Where starlight begins and the old star charts end.', sky: '#1B1F38', accent: '#FFF0B3',
    music: { chords: [FMAJ7, G6SUS, AM9, CMAJ7], bar: 10, wave: 'sawtooth', sparkle: 84, sparkleGap: 2.4, pulse: 0.02, arp: { step: 0.25, pattern: 'up', voice: 'pluck', octave: 1, gain: 0.04 }, beat: 'tick', drone: true }, scene: { motif: 'starfield', top: '#25295A', ground: '#E8D9A0', mote: '#FFF6D0', rings: true } },
  // Levels 601–1000 (Chris, 2026-12-19): past the edge of the old map. Each has its own sky motif and music.
  { name: 'Tidelock', tagline: 'An ocean world where it never stops raining.', sky: '#0C1E33', accent: '#5FC8FF',
    music: { chords: [DM9, FMAJ7, AM9, EM7], bar: 10, wave: 'sine', sparkle: 79, sparkleGap: 2.6, pulse: 0.02, arp: { step: 0.48, pattern: 'updown', voice: 'marimba', octave: 0, gain: 0.07 }, beat: 'bubbles', trem: 2.4 }, scene: { motif: 'rain', top: '#133B5E', ground: '#1F5E8A', mote: '#BFE6FF', suns: 0 } },
  { name: 'Prismara', tagline: 'A glass world that splits every sunbeam into colors.', sky: '#141E2E', accent: '#9FF3FF',
    music: { chords: [CMAJ7, AMADD, FLYD, G6SUS], bar: 11, wave: 'triangle', sparkle: 88, sparkleGap: 1.8, pulse: 0, arp: { step: 0.22, pattern: 'up', voice: 'bell', octave: 2, gain: 0.03 }, trem: 7 }, scene: { motif: 'prisms', top: '#24405A', ground: '#C6F4FF', mote: '#FFFFFF', suns: 1 } },
  { name: 'Cindera', tagline: 'Volcanoes, lava rivers and very warm aliens.', sky: '#2A120E', accent: '#FF6A4A',
    music: { chords: [AM9, EM7, DM9, AM9], bar: 7, wave: 'sawtooth', sparkle: 74, sparkleGap: 4, pulse: 0.045, arp: { step: 0.36, pattern: 'bass', voice: 'pluck', octave: 0, gain: 0.08 }, beat: 'drum', drone: true }, scene: { motif: 'ash', top: '#4A1A12', ground: '#B8381E', mote: '#C9B8B0' } },
  { name: 'Gloomhollow', tagline: 'Deep caves lit by glowing spores.', sky: '#0E1A1C', accent: '#7DFFB2',
    music: { chords: [EM7, AM9, EM7, FLYD], bar: 12, wave: 'sine', sparkle: 81, sparkleGap: 3.6, pulse: 0.03, arp: { step: 0.7, pattern: 'random', voice: 'glass', octave: 1, gain: 0.035 }, beat: 'tick', drone: true }, scene: { motif: 'spores', top: '#123236', ground: '#264A3E', mote: '#7DFFB2' } },
  { name: 'Vega Station', tagline: 'A space station where comets fly past the windows.', sky: '#111A33', accent: '#7DA8FF',
    music: { chords: [G6SUS, CMAJ7, FMAJ7, AM9], bar: 8, wave: 'triangle', sparkle: 84, sparkleGap: 2.8, pulse: 0.02, arp: { step: 0.2, pattern: 'up', voice: 'pluck', octave: 1, gain: 0.035 }, beat: 'tick' }, scene: { motif: 'comets', top: '#1E2E5E', ground: '#59647E', mote: '#DDE8FF', rings: true } },
  { name: 'Bloomara', tagline: 'A garden planet. Petals float on the breeze.', sky: '#2A1428', accent: '#FF8FC8',
    music: { chords: [FMAJ7, CMAJ7, DM9, G6SUS], bar: 9, wave: 'triangle', sparkle: 86, sparkleGap: 2.4, pulse: 0, arp: { step: 0.3, pattern: 'updown', voice: 'marimba', octave: 1, gain: 0.07 }, beat: 'shaker' }, scene: { motif: 'petals', top: '#4E2148', ground: '#8E3F7A', mote: '#FFB8DD', suns: 2 } },
  { name: 'Voidreach', tagline: 'The quiet dark, swirling around a sleeping black hole.', sky: '#0C0A1A', accent: '#B48CFF',
    music: { chords: [DM9, FLYD, EM7, DM9], bar: 13, wave: 'sine', sparkle: 76, sparkleGap: 3.2, pulse: 0.025, arp: { step: 0.9, pattern: 'random', voice: 'bell', octave: 1, gain: 0.04 }, trem: 0.3, drone: true }, scene: { motif: 'vortex', top: '#1C1438', ground: '#2E2450', mote: '#D9C7FF' } },
  { name: 'Crystara', tagline: 'The crystal homeworld, where every alien began.', sky: '#13203A', accent: '#7DF0FF',
    music: { chords: [AM9, FMAJ7, CMAJ7, G6SUS], bar: 9, wave: 'sawtooth', sparkle: 88, sparkleGap: 1.6, pulse: 0.02, arp: { step: 0.26, pattern: 'updown', voice: 'glass', octave: 2, gain: 0.03 }, beat: 'shaker', drone: true }, scene: { motif: 'shards', top: '#1F3A66', ground: '#59DDEB', mote: '#E8FDFF', rings: true, suns: 1 } },
  // Levels 1001–1400 (Chris, 2026-12-26): through the gate behind the homeworld, a new galaxy of stranger worlds.
  { name: 'Sugarloom', tagline: 'Through the gate, a new galaxy. The first world is made of candy.', sky: '#2A1626', accent: '#FFC1E3',
    music: { chords: [CMAJ7, FMAJ7, G6SUS, AMADD], bar: 8, wave: 'triangle', sparkle: 88, sparkleGap: 2, pulse: 0, arp: { step: 0.26, pattern: 'updown', voice: 'marimba', octave: 2, gain: 0.05 }, beat: 'shaker' }, scene: { motif: 'sprinkles', top: '#5A2F52', ground: '#E79AC0', mote: '#FFFFFF' } },
  { name: 'Cogspire', tagline: 'A clockwork planet. Every gear turns another.', sky: '#241A10', accent: '#E8A857',
    music: { chords: [AM9, G6SUS, FMAJ7, EM7], bar: 8, wave: 'triangle', sparkle: 79, sparkleGap: 3.4, pulse: 0.02, arp: { step: 0.5, pattern: 'up', voice: 'pluck', octave: 0, gain: 0.05 }, beat: 'clock' }, scene: { motif: 'gears', top: '#4A3318', ground: '#8A5E2C', mote: '#E8A857' } },
  { name: 'Harmonia', tagline: 'The whole planet hums, and the crystals sing along.', sky: '#191838', accent: '#9C8BFF',
    music: { chords: [FMAJ7, CMAJ7, AM9, DM9], bar: 10, wave: 'sine', sparkle: 84, sparkleGap: 1.7, pulse: 0, arp: { step: 0.33, pattern: 'up', voice: 'bell', octave: 1, gain: 0.05 }, beat: 'tick', trem: 4 }, scene: { motif: 'notes', top: '#2E2C70', ground: '#5A4FC0', mote: '#D6CEFF', rings: true } },
  { name: 'Stormcrest', tagline: 'Thunder rolls all day. The aliens find it relaxing.', sky: '#151B26', accent: '#F4EE6A',
    music: { chords: [DM9, EM7, AM9, FLYD], bar: 9, wave: 'sawtooth', sparkle: 74, sparkleGap: 4.2, pulse: 0.05, arp: { step: 0.62, pattern: 'bass', voice: 'pluck', octave: 0, gain: 0.07 }, beat: 'drum', trem: 1.2, drone: true }, scene: { motif: 'lightning', top: '#2F3C52', ground: '#46566E', mote: '#C9D8F0' } },
  { name: 'Lanternia', tagline: 'It is festival night here, every night.', sky: '#26121C', accent: '#FF7A6B',
    music: { chords: [AMADD, FMAJ7, G6SUS, AM9], bar: 11, wave: 'sine', sparkle: 81, sparkleGap: 2.4, pulse: 0.02, arp: { step: 0.55, pattern: 'updown', voice: 'pluck', octave: 1, gain: 0.05 }, trem: 0.6 }, scene: { motif: 'lanterns', top: '#4C1E33', ground: '#8C3340', mote: '#FFB35C', suns: 1 } },
  { name: 'Pixelon', tagline: 'An arcade world drawn one square at a time.', sky: '#0D1F1A', accent: '#3DFF8B',
    music: { chords: [AM9, FMAJ7, G6SUS, CMAJ7], bar: 8, wave: 'triangle', sparkle: 81, sparkleGap: 3, pulse: 0, arp: { step: 0.18, pattern: 'up', voice: 'chip', octave: 1, gain: 0.022 }, beat: 'drum' }, scene: { motif: 'pixels', top: '#12382E', ground: '#1F6E4C', mote: '#3DFF8B' } },
  { name: 'Spookara', tagline: 'A haunted moon. The ghosts are very polite.', sky: '#1C1230', accent: '#FFA63D',
    music: { chords: [EM7, DM9, EM7, AM9], bar: 12, wave: 'sine', sparkle: 76, sparkleGap: 3, pulse: 0.025, arp: { step: 0.8, pattern: 'updown', voice: 'glass', octave: 1, gain: 0.04 }, beat: 'clock', trem: 5.5, drone: true }, scene: { motif: 'ghosts', top: '#3A2160', ground: '#4B2E5E', mote: '#F1ECFF', suns: 1 } },
  { name: 'Omegara', tagline: 'A spinning star at the edge of everything.', sky: '#121B30', accent: '#E6F0FF',
    music: { chords: [FLYD, AM9, CMAJ7, G6SUS], bar: 12, wave: 'sawtooth', sparkle: 88, sparkleGap: 1.5, pulse: 0.035, arp: { step: 0.38, pattern: 'up', voice: 'glass', octave: 2, gain: 0.03 }, beat: 'drum', drone: true }, scene: { motif: 'pulsar', top: '#33487A', ground: '#8FA8D8', mote: '#FFFFFF', rings: true } },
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
