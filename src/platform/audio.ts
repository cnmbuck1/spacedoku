// Sound effects and music, synthesized live with Web Audio: no audio files, nothing licensed.
// iPhone: the session is "ambient", so the ring/silent switch mutes it and it mixes with the player's own music.

export type SfxKind = 'mark' | 'unmark' | 'select' | 'found' | 'miss' | 'clear' | 'streak' | 'praise' | 'hint' | 'fail';

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let reverb: ConvolverNode;
/** The music's own hall. It feeds musicBus, so the music's echoes follow its volume and stop when it does. */
let musicHall: ConvolverNode;
let soundOn = true;
let musicOn = false;

/** A–minor pentatonic, the one scale every chime and sparkle uses, so nothing ever clashes with the music. */
const PENTA = [0, 3, 5, 7, 10];
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const pentaNote = (base: number, step: number) => base + 12 * Math.floor(step / 5) + PENTA[((step % 5) + 5) % 5];

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    // Safari 16.4+: honor the silent switch and mix with other apps' audio.
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (s) s.type = 'ambient';
  } catch { /* older WebKit */ }
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = soundOn ? 1 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
  reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 2.4);
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  reverb.connect(wet).connect(master);
  musicHall = ctx.createConvolver();
  musicHall.buffer = impulse(ctx, 3.4);
  const musicWet = ctx.createGain(); musicWet.gain.value = 0.7;
  musicHall.connect(musicWet).connect(musicBus);
  return ctx;
}

/** A soft, dark hall: decaying stereo noise. */
function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

/** Call from the first touch: iOS starts audio only inside a user gesture. */
export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') {
    c.resume().catch(() => {});
    // iOS WebKit also wants a sound started inside the gesture before the context really plays.
    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch { /* closed */ }
  }
  if (musicOn) startMusic();
}

export function setSoundEnabled(on: boolean) {
  soundOn = on;
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.02);
}

export function setMusicEnabled(on: boolean) {
  musicOn = on;
  if (on) { if (ctx) startMusic(); } else stopMusic();
}

// ---- Building blocks ----

/** A bell/crystal voice: sine + a bright partial, fast attack, long decay, part of it into the hall. */
function bell(at: number, f: number, gain: number, decay = 0.9, wet = 0.5, bus: AudioNode = sfxBus) {
  const c = ctx!;
  const out = c.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(gain, at + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  out.connect(bus);
  const send = c.createGain(); send.gain.value = wet; out.connect(send).connect(reverb);
  for (const [mult, g, type] of [[1, 1, 'sine'], [2.76, 0.28, 'sine'], [5.4, 0.08, 'triangle']] as const) {
    const o = c.createOscillator(); o.type = type; o.frequency.value = f * mult;
    const og = c.createGain(); og.gain.value = g;
    o.connect(og).connect(out);
    o.start(at); o.stop(at + decay + 0.05);
  }
}

/**
 * The music's chime (Chris, 2026-12-26: the bells sat too far forward): a slow, rounded attack, no metallic partials
 * and a lowpass, mostly heard through the hall, so it glows behind the pad instead of ringing over it.
 */
function chime(at: number, f: number, gain: number, decay = 3) {
  const c = ctx!;
  const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1300; filt.Q.value = 0.2;
  const out = c.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(gain, at + 0.09);
  out.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  const dry = c.createGain(); dry.gain.value = 0.45;
  filt.connect(out); out.connect(dry).connect(musicBus); out.connect(musicHall);
  for (const [mult, g] of [[1, 1], [2, 0.1]] as const) {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
    const og = c.createGain(); og.gain.value = g;
    o.connect(og).connect(filt); o.start(at); o.stop(at + decay + 0.05);
  }
}

/** A pitched blip with a pitch glide, for ticks and thuds. */
function blip(at: number, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(sfxBus);
  o.start(at); o.stop(at + dur + 0.02);
}

/** A soft sine thump on any bus (the music's pulse). */
function blipOn(bus: AudioNode, at: number, f0: number, f1: number, dur: number, gain: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus); o.start(at); o.stop(at + dur + 0.05);
}

/** A short burst of filtered noise. */
function noise(at: number, dur: number, gain: number, freq: number, q = 0.8) {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(at);
}

// ---- Sound effects ----

/** `n`: for 'found', how many aliens are found so far, so each find rings a step higher. */
export function sfx(kind: SfxKind, n = 0) {
  if (!soundOn) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.005;
  const jitter = 1 + (Math.random() - 0.5) * 0.06;
  switch (kind) {
    case 'mark': blip(t, 1500 * jitter, 950, 0.045, 0.09, 'triangle'); noise(t, 0.03, 0.05, 3200, 1.2); return;
    case 'unmark': blip(t, 900 * jitter, 700, 0.04, 0.06, 'triangle'); return;
    case 'select': blip(t, 880 * jitter, 1180, 0.06, 0.06); return;
    case 'found': {
      // A rising crystal chime: two quick notes, then the alien's note ringing out.
      const top = pentaNote(69, 3 + n);
      bell(t, hz(top - 7), 0.12, 0.5);
      bell(t + 0.07, hz(top - 3), 0.13, 0.6);
      bell(t + 0.14, hz(top), 0.17, 1.4, 0.7);
      blip(t, 220, 330, 0.12, 0.08); // a little "boop" from Blip
      return;
    }
    case 'miss':
      blip(t, 180, 62, 0.32, 0.32);
      noise(t, 0.18, 0.12, 420, 0.7);
      blip(t + 0.02, 233, 110, 0.22, 0.06, 'square');
      return;
    case 'fail':
      [0, 0.22, 0.44].forEach((d, i) => blip(t + d, hz(57 - i * 3), hz(55 - i * 3), 0.4, 0.12, 'triangle'));
      return;
    case 'clear': {
      // Up the scale, then a ringing chord.
      for (let i = 0; i < 7; i++) bell(t + i * 0.075, hz(pentaNote(69, i)), 0.11, 0.7);
      const end = t + 7 * 0.075 + 0.04;
      for (const m of [69, 76, 81, 84]) bell(end, hz(m), 0.09, 2.6, 0.8);
      return;
    }
    case 'streak':
      for (let i = 0; i < 10; i++) bell(t + 0.9 + i * 0.045, hz(pentaNote(81, i)), 0.06, 0.9, 0.9);
      return;
    case 'praise': bell(t, hz(81), 0.08, 0.6); bell(t + 0.09, hz(88), 0.09, 0.9); return;
    case 'hint': bell(t, hz(76), 0.07, 0.7, 0.8); bell(t + 0.12, hz(72), 0.06, 0.9, 0.8); return;
  }
}

// ---- Music: a slow, generative space pad that swells like a breath, with faint chimes behind it. Never the same twice. ----

/** Each planet has its own loop (src/game/planets.ts). Default: Pebblon's Am9 · Fmaj7 · Cmaj7 · G6sus, low and wide. */
export interface MusicTheme {
  chords: number[][]; bar: number; wave: OscillatorType; sparkle: number; sparkleGap: number; pulse: number;
  /** A voice that plays the chord's notes in a pattern, every `step` seconds: what makes each planet recognizable. */
  arp?: { step: number; pattern: 'up' | 'updown' | 'random' | 'bass'; voice: 'pluck' | 'bell' | 'marimba' | 'glass' | 'chip'; octave: number; gain: number };
  /** Soft percussion on the arp's grid. */
  beat?: 'shaker' | 'drum' | 'tick' | 'bubbles' | 'clock';
  /** Pad tremolo (Hz), for shimmer or water. 0 = steady. */
  trem?: number;
  /** A low held root under everything. */
  drone?: boolean;
}
let theme: MusicTheme = {
  chords: [[45, 52, 59, 60, 64], [41, 48, 52, 57, 64], [48, 55, 59, 64, 67], [43, 50, 55, 60, 64]],
  bar: 11, wave: 'sawtooth', sparkle: 69, sparkleGap: 7, pulse: 0,
};
/** Switch the music to a planet's loop; the next chord picks it up, so the change is a smooth crossfade. */
export function setMusicTheme(t: MusicTheme) { if (t !== theme) { theme = t; chordIx = 0; } }
let musicTimer = 0;
let nextBar = 0;
let chordIx = 0;
let nextSparkle = 0;
let nextStep = 0;
let stepIx = 0;

function pad(at: number, notes: number[]) {
  const BAR = theme.bar;
  const c = ctx!;
  const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.4;
  filt.frequency.setValueAtTime(380, at);
  filt.frequency.linearRampToValueAtTime(820, at + BAR * 0.45);
  filt.frequency.linearRampToValueAtTime(420, at + BAR + 2);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  // Sine and triangle pads have fewer harmonics than a saw, so they get more gain to sit at the same loudness.
  const level = theme.wave === 'sawtooth' ? 0.052 : theme.wave === 'triangle' ? 0.072 : 0.092;
  // Each chord is one slow breath: in over the first part of the bar, out over the rest, into the next chord.
  g.gain.linearRampToValueAtTime(level, at + BAR * 0.42);
  g.gain.linearRampToValueAtTime(level * 0.5, at + BAR);
  g.gain.linearRampToValueAtTime(0, at + BAR + 2.5);
  let out: AudioNode = g;
  if (theme.trem) {
    // Tremolo: an LFO swings the pad's level.
    const tg = c.createGain(); tg.gain.value = 0.85;
    const lfo = c.createOscillator(); lfo.frequency.value = theme.trem;
    const depth = c.createGain(); depth.gain.value = 0.15;
    lfo.connect(depth).connect(tg.gain); lfo.start(at); lfo.stop(at + BAR + 2.6);
    g.connect(tg); out = tg;
  }
  filt.connect(g); out.connect(musicBus);
  const send = c.createGain(); send.gain.value = 0.7; out.connect(send).connect(musicHall);
  if (theme.drone) {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz(notes[0] - 12);
    const dg = c.createGain(); dg.gain.setValueAtTime(0, at); dg.gain.linearRampToValueAtTime(0.05, at + 2); dg.gain.setValueAtTime(0.05, at + BAR - 0.5); dg.gain.linearRampToValueAtTime(0, at + BAR + 1.5);
    o.connect(dg).connect(musicBus); o.start(at); o.stop(at + BAR + 1.6);
  }
  for (const m of notes) for (const det of [-6, 6]) {
    const o = c.createOscillator(); o.type = theme.wave; o.frequency.value = hz(m); o.detune.value = det;
    o.connect(filt); o.start(at); o.stop(at + BAR + 2.6);
  }
}

/** A hushed wash of air under each chord, rising and falling with it. */
function breath(at: number) {
  const c = ctx!, dur = theme.bar;
  const src = c.createBufferSource(); src.buffer = airBuffer(c); src.loop = true;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3;
  f.frequency.setValueAtTime(260, at); f.frequency.linearRampToValueAtTime(620, at + dur * 0.42); f.frequency.linearRampToValueAtTime(260, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.035, at + dur * 0.42); g.gain.linearRampToValueAtTime(0, at + dur);
  src.connect(f).connect(g).connect(musicBus);
  src.start(at); src.stop(at + dur + 0.05);
}
let air: AudioBuffer | null = null;
function airBuffer(c: AudioContext): AudioBuffer {
  if (air) return air;
  air = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
  const d = air.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return air;
}

function scheduleMusic() {
  const c = ctx;
  if (!c || !musicOn) return;
  const ahead = c.currentTime + 1.5;
  while (nextBar < ahead) {
    const chord = theme.chords[chordIx % theme.chords.length];
    pad(nextBar, chord);
    breath(nextBar);
    // A soft low root note to mark each chord.
    chime(nextBar + 0.2, hz(chord[0] + 12), 0.05, 5);
    // Some planets add a slow heartbeat on the root.
    if (theme.pulse > 0) for (let k = 0; k < 4; k++) blipOn(musicBus, nextBar + 0.5 + (k * theme.bar) / 4, hz(chord[0]), hz(chord[0]) * 0.98, 1.2, theme.pulse);
    chordIx++;
    nextBar += theme.bar;
  }
  const arp = theme.arp;
  if (arp || theme.beat) {
    const step = arp?.step ?? 0.5;
    if (nextStep < c.currentTime) nextStep = c.currentTime + 0.05;
    while (nextStep < ahead) {
      const chord = theme.chords[(chordIx - 1 + theme.chords.length) % theme.chords.length];
      if (arp) arpNote(nextStep, chord, arp, stepIx);
      if (theme.beat) beatHit(nextStep, theme.beat, stepIx);
      stepIx++;
      nextStep += step;
    }
  }
  while (nextSparkle < ahead) {
    chime(nextSparkle, hz(pentaNote(theme.sparkle, Math.floor(Math.random() * 6))), 0.014 + Math.random() * 0.01, 3.4);
    nextSparkle += theme.sparkleGap * (0.5 + Math.random());
  }
}

/** One note of a planet's arpeggio voice. */
function arpNote(at: number, chord: number[], arp: NonNullable<MusicTheme['arp']>, i: number) {
  const c = ctx!;
  const tones = chord.slice(1);
  let m: number;
  switch (arp.pattern) {
    case 'up': m = tones[i % tones.length]; break;
    case 'updown': { const k = i % (tones.length * 2 - 2); m = tones[k < tones.length ? k : tones.length * 2 - 2 - k]; break; }
    case 'bass': m = [chord[0], chord[0] + 7, chord[0] + 12, chord[0] + 7][i % 4] - 12; if (i % 8 === 7) return; break;
    default: if (Math.random() < 0.35) return; m = tones[Math.floor(Math.random() * tones.length)];
  }
  const f = hz(m + 12 * arp.octave);
  const accent = i % 4 === 0 ? 1 : 0.7;
  if (arp.voice === 'bell') { chime(at, f, arp.gain * accent, 2.4); return; }
  if (arp.voice === 'glass') { chime(at, f, arp.gain * accent, 3.6); return; }
  // Pluck, marimba and chip (an arcade square wave, for Pixelon): a short decaying tone through a lowpass.
  const o = c.createOscillator(); o.type = arp.voice === 'pluck' ? 'sawtooth' : arp.voice === 'chip' ? 'square' : 'sine';
  o.frequency.value = f;
  const filt = c.createBiquadFilter(); filt.type = 'lowpass';
  filt.frequency.setValueAtTime(arp.voice === 'marimba' ? 2200 : 1300, at); filt.frequency.exponentialRampToValueAtTime(400, at + 0.35);
  const g = c.createGain();
  const dur = arp.voice === 'pluck' ? 0.45 : arp.voice === 'chip' ? 0.16 : 0.6;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(arp.gain * accent, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(filt).connect(g).connect(musicBus);
  const send = c.createGain(); send.gain.value = 0.5; g.connect(send).connect(musicHall);
  if (arp.voice === 'marimba') {
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 4;
    const g2 = c.createGain(); g2.gain.setValueAtTime(arp.gain * 0.08 * accent, at); g2.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    o2.connect(g2).connect(musicBus); o2.start(at); o2.stop(at + 0.1);
  }
  o.start(at); o.stop(at + dur + 0.02);
}

/** Soft percussion on the music bus. */
function beatHit(at: number, kind: NonNullable<MusicTheme['beat']>, i: number) {
  const c = ctx!;
  if (kind === 'drum') {
    if (i % 4 === 0) blipOn(musicBus, at, 110, 45, 0.6, 0.12);
    else if (i % 4 === 2 && Math.random() < 0.6) blipOn(musicBus, at, 150, 70, 0.35, 0.05);
    return;
  }
  if (kind === 'bubbles') {
    if (Math.random() < 0.55) return;
    const o = c.createOscillator(); o.type = 'sine';
    const f0 = 500 + Math.random() * 700;
    o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, at + 0.09);
    const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.018, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    o.connect(g).connect(musicBus); o.start(at); o.stop(at + 0.14);
    return;
  }
  if (kind === 'clock') {
    // Tick, tock: two soft wooden taps, the second lower.
    if (i % 2 === 0) blipOn(musicBus, at, i % 4 ? 620 : 830, i % 4 ? 540 : 740, 0.12, 0.02);
    return;
  }
  // Shaker and tick: filtered noise.
  const len = Math.floor(c.sampleRate * 0.06);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let k = 0; k < len; k++) d[k] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'tick' ? 7000 : 5000;
  const g = c.createGain();
  const gain = kind === 'tick' ? (i % 2 ? 0.006 : 0.012) : (i % 2 ? 0.01 : 0.018);
  g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + (kind === 'tick' ? 0.025 : 0.06));
  src.connect(f).connect(g).connect(musicBus); src.start(at);
}

function startMusic() {
  const c = ctx;
  if (!c || musicTimer) return;
  nextBar = Math.max(nextBar, c.currentTime + 0.1);
  nextSparkle = Math.max(nextSparkle, c.currentTime + 2);
  musicBus.gain.cancelScheduledValues(c.currentTime);
  musicBus.gain.setTargetAtTime(0.5, c.currentTime, 0.6);
  scheduleMusic();
  musicTimer = window.setInterval(scheduleMusic, 400);
}

function stopMusic() {
  window.clearInterval(musicTimer); musicTimer = 0;
  if (ctx) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
}

// In the background: stop scheduling and let the audio context sleep; pick up again on return.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { window.clearInterval(musicTimer); musicTimer = 0; ctx.suspend().catch(() => {}); }
  else ctx.resume().then(() => { if (musicOn) { nextBar = 0; nextSparkle = 0; startMusic(); } }).catch(() => {});
});
